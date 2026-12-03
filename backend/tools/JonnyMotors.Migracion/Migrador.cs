using JonnyMotors.Domain.Catalogo;
using JonnyMotors.Domain.Clientes;
using JonnyMotors.Domain.Common;
using JonnyMotors.Domain.Ordenes;
using JonnyMotors.Domain.Presupuestos;
using JonnyMotors.Domain.Vehiculos;
using JonnyMotors.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace JonnyMotors.Migracion;

public sealed class Resultado
{
    public Dictionary<string, (int Leidos, int Creados, int Omitidos)> Tablas { get; } = [];
    public List<string> Avisos { get; } = [];
    public void Anotar(string tabla, int leidos, int creados) => Tablas[tabla] = (leidos, creados, leidos - creados);
}

/// <summary>
/// Copia los datos del sistema anterior. Es idempotente: lo que ya existe (misma placa, documento, código o número) se omite,
/// así que puede correrse varias veces. Los números importados llevan el prefijo LEG- para no chocar con los nuevos.
/// </summary>
public sealed class Migrador(IOrigen origen, AppDbContext db, Action<string> log)
{
    public const string Prefijo = "LEG-";
    private readonly Resultado r = new();
    private readonly Dictionary<string, Marca> marcas = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<(string, string), Modelo> modelos = [];
    private readonly Dictionary<string, Cliente> clientes = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, Vehiculo> vehiculos = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, Servicio> servicios = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, DescuentoImpuesto> ajustes = new(StringComparer.OrdinalIgnoreCase);

    public async Task<Resultado> EjecutarAsync(CancellationToken ct = default)
    {
        await MarcasAsync(ct);
        await ClientesAsync(ct);
        await VehiculosAsync(ct);
        await ServiciosAsync(ct);
        await AjustesAsync(ct);
        await TipoCambioAsync(ct);
        await OrdenesAsync(ct);
        return r;
    }

    private async Task MarcasAsync(CancellationToken ct)
    {
        foreach (var m in await db.Marcas.Include(x => x.Modelos).ToListAsync(ct))
        {
            marcas[m.Nombre] = m;
            foreach (var mo in m.Modelos) modelos[(m.Nombre.ToUpperInvariant(), mo.Nombre.ToUpperInvariant())] = mo;
        }
        var slugs = marcas.Values.Select(m => m.Slug).ToHashSet();
        var codMarca = new Dictionary<string, Marca>(StringComparer.OrdinalIgnoreCase);
        var filas = origen.Leer("auto_marca");
        var creadas = 0;
        foreach (var f in filas)
        {
            var cod = f.Texto("cod_marca"); var nombre = Mapeo.Titulo(f.Texto("des_marca"));
            if (cod is null || nombre is null) continue;
            if (!marcas.TryGetValue(nombre, out var marca))
            {
                var slug = Mapeo.Slug(nombre); var s = slug; var n = 2;
                while (!slugs.Add(s)) s = $"{slug}-{n++}";
                marca = new Marca { Nombre = nombre, Slug = s };
                db.Marcas.Add(marca); marcas[nombre] = marca; creadas++;
            }
            codMarca[cod] = marca;
        }
        r.Anotar("auto_marca", filas.Count, creadas);
        MarcaPorCodigo = codMarca;

        var fm = origen.Leer("auto_modelo"); creadas = 0;
        foreach (var f in fm)
        {
            var nombre = Mapeo.Titulo(f.Texto("des_modelo"));
            if (nombre is null || f.Texto("cod_marca") is not { } cm || !codMarca.TryGetValue(cm, out var marca)) continue;
            var clave = (marca.Nombre.ToUpperInvariant(), nombre.ToUpperInvariant());
            if (!modelos.TryGetValue(clave, out var mo))
            {
                mo = new Modelo { Marca = marca, Nombre = nombre };
                marca.Modelos.Add(mo); modelos[clave] = mo; creadas++;
            }
            ModeloPorCodigo[(cm, f.Texto("cod_modelo") ?? "")] = mo;
        }
        r.Anotar("auto_modelo", fm.Count, creadas);
        await db.SaveChangesAsync(ct);
    }

    private Dictionary<string, Marca> MarcaPorCodigo = [];
    private readonly Dictionary<(string, string), Modelo> ModeloPorCodigo = [];

    private async Task ClientesAsync(CancellationToken ct)
    {
        foreach (var c in await db.Clientes.ToListAsync(ct)) clientes[c.NroDocumento] = c;
        var filas = origen.Leer("propietario"); var creados = 0;
        foreach (var f in filas)
        {
            var nro = f.Texto("nro_documento");
            if (nro is null || clientes.ContainsKey(nro)) continue;
            var email = f.Texto("des_correo") ?? f.Texto("des_email");
            var c = new Cliente
            {
                TipoDocumento = Mapeo.Documento(f.Texto("tip_documento"), nro),
                NroDocumento = Mapeo.Recortar(nro, 20)!,
                Nombres = Mapeo.Recortar(Mapeo.Titulo(f.Texto("des_nombres")) ?? nro, 100)!,
                Apellidos = Mapeo.Recortar(Mapeo.Titulo(f.Texto("des_apellidos")), 100),
                Direccion = Mapeo.Recortar(f.Texto("des_direccion"), 200),
                Distrito = f.Texto("des_distrito") is { } d && !d.All(char.IsDigit) ? Mapeo.Recortar(Mapeo.Titulo(d), 80) : null,
                Email = email is not null && email.Contains('@') ? Mapeo.Recortar(email.ToLowerInvariant(), 254) : null,
                Telefono1 = Mapeo.Recortar(f.Texto("nro_telefono1"), 20),
                Telefono2 = Mapeo.Recortar(f.Texto("nro_telefono2"), 20),
                FechaNacimiento = f.Fecha("fch_nacimiento") is { } fn && fn.Year > 1900 ? DateOnly.FromDateTime(fn) : null,
            };
            db.Clientes.Add(c); clientes[nro] = c; creados++;
        }
        r.Anotar("propietario", filas.Count, creados);
        await db.SaveChangesAsync(ct);
    }

    private async Task VehiculosAsync(CancellationToken ct)
    {
        foreach (var v in await db.Vehiculos.ToListAsync(ct)) vehiculos[v.Placa] = v;
        var filas = origen.Leer("auto"); var creados = 0; var sinDueno = 0; var sinMarca = 0;
        foreach (var f in filas)
        {
            var placa = f.Texto("nro_placa") is { } p ? Vehiculo.NormalizarPlaca(p) : null;
            if (string.IsNullOrEmpty(placa) || placa.Length > 12 || vehiculos.ContainsKey(placa)) continue;
            if (f.Texto("nro_doc") is not { } doc || !clientes.TryGetValue(doc, out var cliente)) { sinDueno++; continue; }
            if (f.Texto("cod_marca") is not { } cm || !MarcaPorCodigo.TryGetValue(cm, out var marca)) { sinMarca++; continue; }
            ModeloPorCodigo.TryGetValue((cm, f.Texto("cod_modelo") ?? ""), out var modelo);
            var anio = f.Entero("des_ano");
            var v = new Vehiculo
            {
                Placa = placa, Cliente = cliente, Marca = marca, Modelo = modelo,
                Color = Mapeo.Recortar(Mapeo.Titulo(f.Texto("des_color")), 40),
                Anio = anio is > 1950 and < 2100 ? anio : null,
                Vin = Mapeo.Recortar(f.Texto("des_chasis"), 30),
                NroMotor = Mapeo.Recortar(f.Texto("des_motor"), 30),
            };
            db.Vehiculos.Add(v); vehiculos[placa] = v; creados++;
        }
        r.Anotar("auto", filas.Count, creados);
        if (sinDueno > 0) r.Avisos.Add($"{sinDueno} autos sin propietario registrado (nro_doc): no se importaron.");
        if (sinMarca > 0) r.Avisos.Add($"{sinMarca} autos con marca desconocida: no se importaron.");
        await db.SaveChangesAsync(ct);
    }

    private async Task ServiciosAsync(CancellationToken ct)
    {
        foreach (var s in await db.Servicios.Where(s => s.Codigo != null && s.Codigo.StartsWith(Prefijo)).ToListAsync(ct)) servicios[s.Codigo![Prefijo.Length..]] = s;
        var filas = origen.Leer("servicios"); var creados = 0;
        foreach (var f in filas)
        {
            var cod = f.Texto("cod_servicio"); var nombre = f.Texto("des_servicio");
            if (cod is null || nombre is null || servicios.ContainsKey(cod)) continue;
            var s = new Servicio
            {
                Codigo = Mapeo.Recortar(Prefijo + cod, 20), NombreEs = Mapeo.Recortar(nombre, 150)!, NombreEn = Mapeo.Recortar(nombre, 150)!,
                Tipo = Mapeo.TipoServicio(f.Texto("tip_servrep")), Precio = f.Num("imp_importe") ?? 0, Moneda = Mapeo.Moneda(f.Texto("cod_moneda")),
                Activo = Mapeo.Activo(f.Texto("est_registro")), Orden = f.Entero("orden") ?? 0, ReservableOnline = false,
            };
            db.Servicios.Add(s); servicios[cod] = s; creados++;
        }
        await db.SaveChangesAsync(ct);
        // Paquetes: cod_servicioref apunta al servicio padre.
        foreach (var f in filas)
            if (f.Texto("cod_servicioref") is { } padre and not "0" && f.Texto("cod_servicio") is { } cod
                && servicios.TryGetValue(cod, out var s) && servicios.TryGetValue(padre, out var p) && p != s && p.PaqueteId is null)
                s.PaqueteId = p.Id;
        await db.SaveChangesAsync(ct);
        r.Anotar("servicios", filas.Count, creados);
    }

    private async Task AjustesAsync(CancellationToken ct)
    {
        var existentes = await db.DescuentosImpuestos.ToListAsync(ct);
        var filas = origen.Leer("dsctoimpto"); var creados = 0;
        foreach (var f in filas)
        {
            var cod = f.Texto("cod_dsctoimpto"); var nombre = f.Texto("des_dsctoimpto");
            if (cod is null || nombre is null) continue;
            var a = existentes.FirstOrDefault(x => string.Equals(x.Nombre, nombre, StringComparison.OrdinalIgnoreCase));
            if (a is null)
            {
                a = new DescuentoImpuesto
                {
                    Nombre = Mapeo.Recortar(nombre, 80)!, Abreviatura = Mapeo.Recortar(new string(nombre.Where(char.IsLetterOrDigit).ToArray()).ToUpperInvariant(), 10) is { Length: > 0 } ab ? ab : "AJ" + cod,
                    Tipo = Mapeo.TipoAjuste(f.Texto("tip_di")), Aplicacion = Mapeo.Aplicacion(f.Texto("tip_aplicacion")),
                    Valor = f.Num("imp_dsctoimpto") ?? 0, Activo = false, // se revisan y activan a mano en Configuración
                };
                db.DescuentosImpuestos.Add(a); existentes.Add(a); creados++;
            }
            ajustes[cod] = a;
        }
        r.Anotar("dsctoimpto", filas.Count, creados);
        await db.SaveChangesAsync(ct);
    }

    private async Task TipoCambioAsync(CancellationToken ct)
    {
        var filas = origen.Leer("tipo_cambio"); var creados = 0;
        var tc = filas.FirstOrDefault(f => f.Texto("cod_monedaextra") is null or "2")?.Num("imp_cambio");
        var hoy = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(-5));
        if (tc is > 0 && !await db.TiposCambio.AnyAsync(t => t.Fecha == hoy, ct))
        {
            db.TiposCambio.Add(new TipoCambio { Fecha = hoy, Valor = tc.Value }); creados++;
            await db.SaveChangesAsync(ct);
        }
        r.Anotar("tipo_cambio", filas.Count, creados);
    }

    private async Task OrdenesAsync(CancellationToken ct)
    {
        var existentes = (await db.OrdenesTrabajo.Where(o => o.Numero.StartsWith(Prefijo)).Select(o => o.Numero).ToListAsync(ct)).ToHashSet();
        var cab = origen.Leer("c_ordentrabajo");
        var det = origen.Leer("d_ordentrabajo").GroupBy(f => f.Texto("id_ot") ?? "").ToDictionary(g => g.Key, g => g.OrderBy(x => x.Entero("item") ?? 0).ToList());
        // d_dsctoimpto se insertaba sin nombres de columna: (id_ot, cod_dsctoimpto, imp_dsctoimpto, subtotal).
        var dsc = origen.Leer("d_dsctoimpto").GroupBy(f => Convert.ToString(f["id_ot"] ?? f.Pos(0)) ?? "").ToDictionary(g => g.Key, g => g.ToList());
        int creadas = 0, sinAuto = 0, lote = 0;
        foreach (var f in cab)
        {
            var nro = f.Texto("nro_ot"); var id = f.Texto("id_ot") ?? "";
            if (nro is null) continue;
            var numero = Mapeo.Recortar(Prefijo + nro, 20)!;
            if (existentes.Contains(numero)) continue;
            var placa = f.Texto("nro_placa") is { } p ? Vehiculo.NormalizarPlaca(p) : "";
            if (!vehiculos.TryGetValue(placa, out var vehiculo)) { sinAuto++; continue; }

            var ingreso = f.Fecha("fch_ingreso") ?? DateTime.Today;
            var salida = f.Fecha("fch_salida");
            var km = f.Entero("kilometraje");
            var ot = new OrdenTrabajo
            {
                Numero = numero, Vehiculo = vehiculo, FechaIngreso = Mapeo.Lima(ingreso), CreadoEn = Mapeo.Lima(ingreso),
                KilometrajeIngreso = km is >= 0 ? km : null,
                NotasRecepcion = f.Texto("des_recepcion"), InformeTecnico = f.Texto("des_informe"),
                Aseguradora = Mapeo.Recortar(f.Texto("des_ciaseguros"), 100),
            };
            if (km is > 0 && (vehiculo.Kilometraje ?? 0) < km) vehiculo.Kilometraje = km;

            var moneda = Mapeo.Moneda(f.Texto("OTRAPMFRAN"));
            var pr = new Presupuesto { Numero = numero, Moneda = moneda, TipoCambio = f.Num("OTRAPTCAMB") is decimal t and > 0 ? t : 1m, CreadoEn = Mapeo.Lima(ingreso) };
            foreach (var d in det.GetValueOrDefault(id) ?? [])
            {
                var cant = d.Num("otradciden") is decimal c and > 0 ? c : 1m;
                var total = d.Num("imp_costototal");
                var unit = d.Num("imp_costounit") is decimal u and > 0 ? u : total is > 0 ? Math.Round(total.Value / cant, 2) : 0m;
                var srv = d.Texto("cod_servicio") is { } cs ? servicios.GetValueOrDefault(cs) : null;
                var desc = d.Texto("des_comentario") ?? srv?.NombreEs ?? "Trabajo";
                pr.AgregarItem(Mapeo.Recortar(desc, 300)!, srv?.Tipo ?? Mapeo.TipoServicio(d.Texto("otradjtipo")), cant, unit, moneda, srv?.Id);
            }
            foreach (var d in dsc.GetValueOrDefault(id) ?? [])
            {
                var cod = Convert.ToString(d["cod_dsctoimpto"] ?? d.Pos(1));
                if (cod is null || !ajustes.TryGetValue(cod.Trim(), out var aj)) continue;
                pr.AgregarAjuste(aj);
                if (Fila.Decimal(d["imp_dsctoimpto"] ?? d.Pos(2)) is { } valor) pr.Ajustes[^1].Valor = valor;
            }
            if (pr.Items.Count > 0)
            {
                pr.ImportarComoAprobado(Mapeo.Lima(ingreso));
                ot.Presupuestos.Add(pr);
            }
            // Todo lo del sistema anterior queda como entregado: no aparece en el tablero del taller.
            ot.ImportarHistorica(Mapeo.Lima(salida ?? ingreso));
            db.OrdenesTrabajo.Add(ot); existentes.Add(numero); creadas++;
            if (++lote == 500) { await db.SaveChangesAsync(ct); db.ChangeTracker.Clear(); lote = 0; Reanclar(); log($"  … {creadas} órdenes"); }
        }
        await db.SaveChangesAsync(ct);
        r.Anotar("c_ordentrabajo", cab.Count, creadas);
        r.Tablas["d_ordentrabajo"] = (det.Values.Sum(x => x.Count), 0, 0);
        if (sinAuto > 0) r.Avisos.Add($"{sinAuto} órdenes con una placa que no se importó: no se importaron.");
    }

    /// <summary>Tras limpiar el rastreo, las entidades en memoria vuelven a apuntar a filas existentes sin reinsertarlas.</summary>
    private void Reanclar()
    {
        foreach (var v in vehiculos.Values) { db.Attach(v); }
        foreach (var s in servicios.Values) db.Attach(s);
        foreach (var a in ajustes.Values) db.Attach(a);
    }
}
