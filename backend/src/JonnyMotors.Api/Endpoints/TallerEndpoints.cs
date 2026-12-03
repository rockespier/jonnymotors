using System.Security.Claims;
using JonnyMotors.Api.TiempoReal;
using JonnyMotors.Domain.Catalogo;
using JonnyMotors.Domain.Clientes;
using JonnyMotors.Domain.Common;
using JonnyMotors.Domain.Ordenes;
using JonnyMotors.Domain.Presupuestos;
using JonnyMotors.Domain.Vehiculos;
using JonnyMotors.Infrastructure.Persistence;
using JonnyMotors.Infrastructure.Servicios;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace JonnyMotors.Api.Endpoints;

/// <summary>Operación del taller (F2): clientes, vehículos, órdenes de trabajo y presupuestos.</summary>
public static class TallerEndpoints
{
    public sealed record ClienteDto(TipoDocumento TipoDocumento, string NroDocumento, string Nombres, string? Apellidos, string? Direccion,
        string? Distrito, string? Email, string? Telefono1, string? Telefono2, DateOnly? FechaNacimiento, string? IdiomaPreferido);
    public sealed record VehiculoDto(string Placa, int MarcaId, int? ModeloId, string? ModeloNuevo, string? Color, int? Anio, string? Vin, string? NroMotor, int? Kilometraje);
    public sealed record NombreDto(string Nombre);
    public sealed record NuevaOrdenDto(int VehiculoId, int? Kilometraje, string? NotasRecepcion, DateTimeOffset? FechaEstimadaEntrega, string? Aseguradora, int? CitaId);
    public sealed record OrdenDto(int? Kilometraje, string? NotasRecepcion, string? InformeTecnico, DateTimeOffset? FechaEstimadaEntrega, string? Aseguradora);
    public sealed record CambioEstadoDto(EstadoOT Estado, string? Nota, bool VisibleCliente = true);
    public sealed record NuevoPresupuestoDto(Moneda Moneda, string? Observaciones);
    public sealed record ItemDto(int? ServicioId, string? Descripcion, TipoServicio Tipo, decimal Cantidad, decimal? PrecioUnitario, Moneda? Moneda);
    public sealed record AjusteDto(int DescuentoImpuestoId);
    public sealed record ObservacionesDto(string? Observaciones);
    public sealed record DescuentoImpuestoDto(string Nombre, string Abreviatura, TipoAjuste Tipo, AplicacionAjuste Aplicacion, decimal Valor, bool Activo);
    public sealed record TipoCambioDto(DateOnly Fecha, decimal Valor);

    public static void MapTallerEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/admin").WithTags("Taller").RequireAuthorization(AdminEndpoints.PoliticaStaff)
            .AddEndpointFilter(ClienteEndpoints.FiltroDominio);

        MapClientes(g);
        MapVehiculos(g);
        MapOrdenes(g);
        MapPresupuestos(g);
        MapConfiguracion(g);
    }

    // ---------------- Clientes ----------------
    private static void MapClientes(RouteGroupBuilder g)
    {
        g.MapGet("/clientes", async (AppDbContext db, string? q) =>
        {
            var query = db.Clientes.AsNoTracking();
            if (!string.IsNullOrWhiteSpace(q))
            {
                var t = q.Trim().ToLower();
                var placa = Vehiculo.NormalizarPlaca(q);
                query = query.Where(c => c.Nombres.ToLower().Contains(t) || (c.Apellidos != null && c.Apellidos.ToLower().Contains(t))
                    || c.NroDocumento.Contains(t) || (c.Email != null && c.Email.ToLower().Contains(t))
                    || (c.Telefono1 != null && c.Telefono1.Contains(t))
                    || (placa.Length > 0 && c.Vehiculos.Any(v => v.Placa.Contains(placa))));
            }
            return await query.OrderBy(c => c.Nombres).ThenBy(c => c.Apellidos).Take(50)
                .Select(c => new
                {
                    c.Id, TipoDocumento = c.TipoDocumento.ToString(), c.NroDocumento, c.Nombres, c.Apellidos, c.Email, c.Telefono1,
                    Placas = c.Vehiculos.Select(v => v.Placa).ToList(),
                }).ToListAsync();
        });

        g.MapGet("/clientes/{id:int}", async (int id, AppDbContext db) =>
        {
            var c = await db.Clientes.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
            if (c is null) return Results.NotFound();
            var vehiculos = await db.Vehiculos.AsNoTracking().Where(v => v.ClienteId == id).OrderBy(v => v.Placa)
                .Select(v => new
                {
                    v.Id, v.Placa, v.MarcaId, Marca = v.Marca!.Nombre, v.ModeloId, Modelo = v.Modelo == null ? null : v.Modelo.Nombre,
                    v.Color, v.Anio, v.Vin, v.NroMotor, v.Kilometraje,
                    Ordenes = db.OrdenesTrabajo.Where(o => o.VehiculoId == v.Id).OrderByDescending(o => o.FechaIngreso)
                        .Select(o => new { o.Id, o.Numero, Estado = o.Estado.ToString(), o.FechaIngreso }).ToList(),
                }).ToListAsync();
            return Results.Ok(new
            {
                c.Id, TipoDocumento = c.TipoDocumento.ToString(), c.NroDocumento, c.Nombres, c.Apellidos, c.Direccion, c.Distrito,
                c.Email, c.Telefono1, c.Telefono2, c.FechaNacimiento, c.IdiomaPreferido, c.PuntosFidelizacion, Vehiculos = vehiculos,
            });
        });

        g.MapPost("/clientes", async (ClienteDto d, AppDbContext db) =>
        {
            if (await ValidarCliente(d, db, null) is { } err) return err;
            var c = new Cliente { TipoDocumento = d.TipoDocumento, NroDocumento = d.NroDocumento.Trim(), Nombres = d.Nombres.Trim() };
            Aplicar(c, d);
            db.Clientes.Add(c);
            await db.SaveChangesAsync();
            return Results.Created($"/api/admin/clientes/{c.Id}", new { c.Id });
        });

        g.MapPut("/clientes/{id:int}", async (int id, ClienteDto d, AppDbContext db) =>
        {
            var c = await db.Clientes.FindAsync(id);
            if (c is null) return Results.NotFound();
            if (await ValidarCliente(d, db, id) is { } err) return err;
            Aplicar(c, d);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }

    private static async Task<IResult?> ValidarCliente(ClienteDto d, AppDbContext db, int? id)
    {
        var e = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(d.NroDocumento)) e["nroDocumento"] = ["Documento requerido."];
        else if (d.TipoDocumento == TipoDocumento.DNI && !System.Text.RegularExpressions.Regex.IsMatch(d.NroDocumento.Trim(), "^[0-9]{8}$")) e["nroDocumento"] = ["El DNI tiene 8 dígitos."];
        else if (d.TipoDocumento == TipoDocumento.RUC && !System.Text.RegularExpressions.Regex.IsMatch(d.NroDocumento.Trim(), "^[0-9]{11}$")) e["nroDocumento"] = ["El RUC tiene 11 dígitos."];
        else if (await db.Clientes.AnyAsync(c => c.TipoDocumento == d.TipoDocumento && c.NroDocumento == d.NroDocumento.Trim() && c.Id != id))
            e["nroDocumento"] = ["Ya existe un cliente con ese documento."];
        if (string.IsNullOrWhiteSpace(d.Nombres)) e["nombres"] = ["Nombre requerido."];
        if (!string.IsNullOrWhiteSpace(d.Email) && !d.Email.Contains('@')) e["email"] = ["Correo no válido."];
        return e.Count > 0 ? Results.ValidationProblem(e) : null;
    }

    private static void Aplicar(Cliente c, ClienteDto d)
    {
        static string? N(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
        c.TipoDocumento = d.TipoDocumento; c.NroDocumento = d.NroDocumento.Trim(); c.Nombres = d.Nombres.Trim(); c.Apellidos = N(d.Apellidos);
        c.Direccion = N(d.Direccion); c.Distrito = N(d.Distrito); c.Email = N(d.Email)?.ToLowerInvariant();
        c.Telefono1 = N(d.Telefono1); c.Telefono2 = N(d.Telefono2); c.FechaNacimiento = d.FechaNacimiento;
        c.IdiomaPreferido = d.IdiomaPreferido == "en" ? "en" : "es";
    }

    // ---------------- Vehículos, marcas y modelos ----------------
    private static void MapVehiculos(RouteGroupBuilder g)
    {
        g.MapGet("/marcas", (AppDbContext db) => db.Marcas.AsNoTracking().OrderBy(m => m.Nombre)
            .Select(m => new { m.Id, m.Nombre, Modelos = m.Modelos.OrderBy(x => x.Nombre).Select(x => new { x.Id, x.Nombre }).ToList() }).ToListAsync());

        g.MapPost("/marcas", async (NombreDto d, AppDbContext db) =>
        {
            var nombre = d.Nombre?.Trim() ?? "";
            if (nombre.Length == 0) return Results.ValidationProblem(new Dictionary<string, string[]> { ["nombre"] = ["Nombre requerido."] });
            var slug = Slug(nombre);
            if (await db.Marcas.AnyAsync(m => m.Slug == slug)) return Results.ValidationProblem(new Dictionary<string, string[]> { ["nombre"] = ["La marca ya existe."] });
            var m = new Marca { Nombre = nombre, Slug = slug };
            db.Marcas.Add(m);
            await db.SaveChangesAsync();
            return Results.Ok(new { m.Id, m.Nombre });
        });

        g.MapGet("/vehiculos", async (AppDbContext db, string placa) =>
        {
            var p = Vehiculo.NormalizarPlaca(placa ?? "");
            if (p.Length < 3) return Results.Ok(Array.Empty<object>());
            return Results.Ok(await db.Vehiculos.AsNoTracking().Where(v => v.Placa.Contains(p)).OrderBy(v => v.Placa).Take(10)
                .Select(v => new
                {
                    v.Id, v.Placa, Marca = v.Marca!.Nombre, Modelo = v.Modelo == null ? null : v.Modelo.Nombre, v.Kilometraje,
                    v.ClienteId, Cliente = v.Cliente!.Nombres + " " + (v.Cliente.Apellidos ?? ""),
                    OrdenActiva = db.OrdenesTrabajo.Where(o => o.VehiculoId == v.Id && o.Estado != EstadoOT.Entregado && o.Estado != EstadoOT.Cancelado)
                        .Select(o => o.Numero).FirstOrDefault(),
                }).ToListAsync());
        });

        g.MapPost("/clientes/{clienteId:int}/vehiculos", async (int clienteId, VehiculoDto d, AppDbContext db) =>
        {
            if (!await db.Clientes.AnyAsync(c => c.Id == clienteId)) return Results.NotFound();
            var v = new Vehiculo { Placa = "", ClienteId = clienteId };
            if (await AplicarVehiculo(v, d, db) is { } err) return err;
            db.Vehiculos.Add(v);
            await db.SaveChangesAsync();
            return Results.Created($"/api/admin/vehiculos/{v.Id}", new { v.Id });
        });

        g.MapPut("/vehiculos/{id:int}", async (int id, VehiculoDto d, AppDbContext db) =>
        {
            var v = await db.Vehiculos.FindAsync(id);
            if (v is null) return Results.NotFound();
            if (await AplicarVehiculo(v, d, db) is { } err) return err;
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }

    private static async Task<IResult?> AplicarVehiculo(Vehiculo v, VehiculoDto d, AppDbContext db)
    {
        var e = new Dictionary<string, string[]>();
        var placa = Vehiculo.NormalizarPlaca(d.Placa ?? "");
        if (placa.Length is < 5 or > 8) e["placa"] = ["Placa no válida (p. ej. ABC123)."];
        else if (await db.Vehiculos.AnyAsync(x => x.Placa == placa && x.Id != v.Id)) e["placa"] = ["Esa placa ya está registrada."];
        if (!await db.Marcas.AnyAsync(m => m.Id == d.MarcaId)) e["marcaId"] = ["Elige la marca."];
        if (d.Anio is not null && (d.Anio < 1950 || d.Anio > DateTime.UtcNow.Year + 1)) e["anio"] = ["Año no válido."];
        if (e.Count > 0) return Results.ValidationProblem(e);

        int? modeloId = d.ModeloId;
        if (modeloId is null && !string.IsNullOrWhiteSpace(d.ModeloNuevo))
        {
            var nombre = d.ModeloNuevo.Trim();
            var existente = await db.Modelos.FirstOrDefaultAsync(m => m.MarcaId == d.MarcaId && m.Nombre.ToLower() == nombre.ToLower());
            if (existente is null) { existente = new Modelo { MarcaId = d.MarcaId, Nombre = nombre }; db.Modelos.Add(existente); await db.SaveChangesAsync(); }
            modeloId = existente.Id;
        }
        v.Placa = placa; v.MarcaId = d.MarcaId; v.ModeloId = modeloId; v.Color = d.Color?.Trim(); v.Anio = d.Anio;
        v.Vin = d.Vin?.Trim().ToUpperInvariant(); v.NroMotor = d.NroMotor?.Trim(); v.Kilometraje = d.Kilometraje;
        return null;
    }

    // ---------------- Órdenes de trabajo ----------------
    private static void MapOrdenes(RouteGroupBuilder g)
    {
        g.MapGet("/ordenes", async (AppDbContext db, bool? historial, string? q) =>
        {
            var query = db.OrdenesTrabajo.AsNoTracking();
            query = historial == true
                ? query.Where(o => o.Estado == EstadoOT.Entregado || o.Estado == EstadoOT.Cancelado)
                : query.Where(o => o.Estado != EstadoOT.Entregado && o.Estado != EstadoOT.Cancelado);
            if (!string.IsNullOrWhiteSpace(q))
            {
                var t = q.Trim().ToUpper();
                query = query.Where(o => o.Numero.Contains(t) || o.Vehiculo!.Placa.Contains(Vehiculo.NormalizarPlaca(t))
                    || o.Vehiculo.Cliente!.Nombres.ToUpper().Contains(t) || (o.Vehiculo.Cliente.Apellidos != null && o.Vehiculo.Cliente.Apellidos.ToUpper().Contains(t)));
            }
            return await query.OrderByDescending(o => o.FechaIngreso).Take(historial == true ? 100 : 300)
                .Select(o => new
                {
                    o.Id, o.Numero, Estado = o.Estado.ToString(), o.FechaIngreso, o.FechaEstimadaEntrega, o.FechaEntrega,
                    o.Vehiculo!.Placa, Marca = o.Vehiculo.Marca!.Nombre, Modelo = o.Vehiculo.Modelo == null ? null : o.Vehiculo.Modelo.Nombre,
                    Cliente = o.Vehiculo.Cliente!.Nombres + " " + (o.Vehiculo.Cliente.Apellidos ?? ""),
                    Presupuesto = o.Presupuestos.Where(p => p.Estado != EstadoPresupuesto.Reemplazado).OrderByDescending(p => p.Version)
                        .Select(p => p.Estado.ToString()).FirstOrDefault(),
                }).ToListAsync();
        });

        g.MapPost("/ordenes", async (NuevaOrdenDto d, AppDbContext db, ICorrelativoService corr, ColaNotificaciones cola, ITiempoReal rt, ClaimsPrincipal u) =>
        {
            var v = await db.Vehiculos.FindAsync(d.VehiculoId);
            if (v is null) return Results.ValidationProblem(new Dictionary<string, string[]> { ["vehiculoId"] = ["Vehículo no encontrado."] });
            if (await db.OrdenesTrabajo.AnyAsync(o => o.VehiculoId == v.Id && o.Estado != EstadoOT.Entregado && o.Estado != EstadoOT.Cancelado))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["vehiculoId"] = ["Este vehículo ya tiene una orden activa."] });

            var ot = new OrdenTrabajo
            {
                Numero = await corr.SiguienteAsync("OT"), VehiculoId = v.Id, KilometrajeIngreso = d.Kilometraje,
                NotasRecepcion = d.NotasRecepcion, FechaEstimadaEntrega = d.FechaEstimadaEntrega, Aseguradora = d.Aseguradora, CitaId = d.CitaId,
            };
            var ev = ot.RegistrarAvance(UsuarioId(u), "Recibimos tu auto en el taller.", null);
            if (d.Kilometraje is not null && d.Kilometraje > (v.Kilometraje ?? 0)) v.Kilometraje = d.Kilometraje;
            if (d.CitaId is not null && await db.Citas.FindAsync(d.CitaId) is { } cita) cita.Estado = Domain.Citas.EstadoCita.Atendida;
            db.OrdenesTrabajo.Add(ot);
            await db.SaveChangesAsync();
            await cola.EncolarAsync(new OrdenActualizada(ot.Id, ev.Id));
            await rt.OrdenActualizadaAsync(ot.Id, ot.Numero, ot.Estado.ToString());
            return Results.Created($"/api/admin/ordenes/{ot.Id}", new { ot.Id, ot.Numero });
        });

        g.MapGet("/ordenes/{id:int}", async (int id, AppDbContext db, IOptions<TallerOptions> taller) =>
        {
            var ot = await db.OrdenesTrabajo.AsNoTracking().AsSplitQuery()
                .Include(o => o.Vehiculo!).ThenInclude(v => v.Marca)
                .Include(o => o.Vehiculo!).ThenInclude(v => v.Modelo)
                .Include(o => o.Vehiculo!).ThenInclude(v => v.Cliente)
                .Include(o => o.Eventos)
                .Include(o => o.Presupuestos).ThenInclude(p => p.Items)
                .Include(o => o.Presupuestos).ThenInclude(p => p.Ajustes)
                .FirstOrDefaultAsync(o => o.Id == id);
            if (ot is null) return Results.NotFound();
            var c = ot.Vehiculo!.Cliente!;
            return Results.Ok(new
            {
                ot.Id, ot.Numero, Estado = ot.Estado.ToString(), ot.FechaIngreso, ot.FechaEstimadaEntrega, ot.FechaEntrega,
                ot.KilometrajeIngreso, ot.NotasRecepcion, ot.InformeTecnico, ot.Aseguradora, ot.CitaId,
                SiguientesEstados = OrdenTrabajo.SiguientesEstados(ot.Estado).Select(e => e.ToString()),
                TrackingUrl = $"{taller.Value.UrlPortal}/track/{ot.Numero}?t={ot.TokenTracking}",
                Vehiculo = new { ot.Vehiculo.Id, ot.Vehiculo.Placa, Marca = ot.Vehiculo.Marca!.Nombre, Modelo = ot.Vehiculo.Modelo?.Nombre, ot.Vehiculo.Color, ot.Vehiculo.Anio },
                Cliente = new { c.Id, Nombre = c.NombreCompleto, c.Email, c.Telefono1 },
                Eventos = ot.Eventos.OrderByDescending(e => e.CreadoEn).Select(Vistas.Evento),
                Presupuestos = ot.Presupuestos.OrderByDescending(p => p.Version).Select(Vistas.Presupuesto),
            });
        });

        g.MapPut("/ordenes/{id:int}", async (int id, OrdenDto d, AppDbContext db) =>
        {
            var ot = await db.OrdenesTrabajo.FindAsync(id);
            if (ot is null) return Results.NotFound();
            ot.KilometrajeIngreso = d.Kilometraje; ot.NotasRecepcion = d.NotasRecepcion; ot.InformeTecnico = d.InformeTecnico;
            ot.FechaEstimadaEntrega = d.FechaEstimadaEntrega; ot.Aseguradora = d.Aseguradora;
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        g.MapPost("/ordenes/{id:int}/estado", async (int id, CambioEstadoDto d, AppDbContext db, ColaNotificaciones cola, ITiempoReal rt, ClaimsPrincipal u) =>
        {
            var ot = await db.OrdenesTrabajo.Include(o => o.Presupuestos).FirstOrDefaultAsync(o => o.Id == id);
            if (ot is null) return Results.NotFound();
            var ev = ot.CambiarEstado(d.Estado, UsuarioId(u), string.IsNullOrWhiteSpace(d.Nota) ? null : d.Nota.Trim(), null, d.VisibleCliente);
            await db.SaveChangesAsync();
            if (ev.VisibleCliente) await cola.EncolarAsync(new OrdenActualizada(ot.Id, ev.Id));
            await rt.OrdenActualizadaAsync(ot.Id, ot.Numero, ot.Estado.ToString());
            return Results.Ok(new { Estado = ot.Estado.ToString(), SiguientesEstados = OrdenTrabajo.SiguientesEstados(ot.Estado).Select(e => e.ToString()) });
        });

        // Nota y/o foto de avance (multipart: nota, visibleCliente, foto)
        g.MapPost("/ordenes/{id:int}/eventos", async (int id, HttpRequest http, AppDbContext db, IArchivoStorage storage, ColaNotificaciones cola, ITiempoReal rt, ClaimsPrincipal u) =>
        {
            var ot = await db.OrdenesTrabajo.FindAsync(id);
            if (ot is null) return Results.NotFound();
            var form = await http.ReadFormAsync();
            var nota = form["nota"].ToString().Trim();
            var archivo = form.Files["foto"];
            if (nota.Length == 0 && archivo is null) return Results.ValidationProblem(new Dictionary<string, string[]> { ["nota"] = ["Escribe una nota o adjunta una foto."] });
            string? foto = null;
            if (archivo is not null)
            {
                try { foto = await storage.GuardarImagenAsync(archivo.OpenReadStream(), archivo.FileName); }
                catch (InvalidDataException ex) { return Results.ValidationProblem(new Dictionary<string, string[]> { ["foto"] = [ex.Message] }); }
            }
            var visible = form["visibleCliente"] != "false";
            var ev = ot.RegistrarAvance(UsuarioId(u), nota.Length == 0 ? null : nota, foto, visible);
            await db.SaveChangesAsync();
            if (visible) await cola.EncolarAsync(new OrdenActualizada(ot.Id, ev.Id));
            await rt.OrdenActualizadaAsync(ot.Id, ot.Numero, ot.Estado.ToString());
            return Results.Ok(Vistas.Evento(ev));
        }).DisableAntiforgery();
    }

    // ---------------- Presupuestos ----------------
    private static void MapPresupuestos(RouteGroupBuilder g)
    {
        g.MapPost("/ordenes/{id:int}/presupuestos", async (int id, NuevoPresupuestoDto d, AppDbContext db, ICorrelativoService corr) =>
        {
            var ot = await db.OrdenesTrabajo.Include(o => o.Presupuestos).FirstOrDefaultAsync(o => o.Id == id);
            if (ot is null) return Results.NotFound();
            if (!ot.EstaActiva) throw new DomainException("La orden está cerrada.");
            if (ot.Presupuestos.Any(p => p.EsEditable)) throw new DomainException("La orden ya tiene un presupuesto en borrador.");

            var tc = await db.TiposCambio.OrderByDescending(t => t.Fecha).Select(t => (decimal?)t.Valor).FirstOrDefaultAsync() ?? 1m;
            var p = new Presupuesto { Numero = await corr.SiguienteAsync("PR"), OrdenTrabajoId = ot.Id, Moneda = d.Moneda, TipoCambio = tc, Observaciones = d.Observaciones };
            foreach (var imp in await db.DescuentosImpuestos.Where(x => x.Activo && x.Tipo == TipoAjuste.Impuesto).ToListAsync())
                p.AgregarAjuste(imp);
            db.Presupuestos.Add(p);
            await db.SaveChangesAsync();
            return Results.Ok(Vistas.Presupuesto(p));
        });

        g.MapPost("/presupuestos/{id:int}/items", async (int id, ItemDto d, AppDbContext db) =>
        {
            var p = await Cargar(db, id);
            if (p is null) return Results.NotFound();
            if (d.Cantidad <= 0) return Results.ValidationProblem(new Dictionary<string, string[]> { ["cantidad"] = ["Cantidad mayor a cero."] });
            if (d.ServicioId is { } sid)
            {
                var s = await db.Servicios.Include(x => x.Componentes).FirstOrDefaultAsync(x => x.Id == sid);
                if (s is null) return Results.ValidationProblem(new Dictionary<string, string[]> { ["servicioId"] = ["Servicio no encontrado."] });
                // Un paquete agrega sus componentes; un servicio simple se agrega con su precio (o el indicado).
                if (s.Componentes.Count > 0)
                    foreach (var c in s.Componentes.Where(c => c.Activo).OrderBy(c => c.Orden))
                        p.AgregarItem(c.NombreEs, c.Tipo, d.Cantidad, c.Precio, c.Moneda, c.Id);
                else
                    p.AgregarItem(string.IsNullOrWhiteSpace(d.Descripcion) ? s.NombreEs : d.Descripcion.Trim(), s.Tipo, d.Cantidad,
                        d.PrecioUnitario ?? s.Precio, d.PrecioUnitario is null ? s.Moneda : d.Moneda ?? p.Moneda, s.Id);
            }
            else
            {
                if (string.IsNullOrWhiteSpace(d.Descripcion) || d.PrecioUnitario is null or < 0)
                    return Results.ValidationProblem(new Dictionary<string, string[]> { ["descripcion"] = ["Indica descripción y precio."] });
                p.AgregarItem(d.Descripcion.Trim(), d.Tipo, d.Cantidad, d.PrecioUnitario.Value, d.Moneda ?? p.Moneda);
            }
            await db.SaveChangesAsync();
            return Results.Ok(Vistas.Presupuesto(p));
        });

        g.MapDelete("/presupuestos/{id:int}/items/{item:int}", async (int id, int item, AppDbContext db) =>
        {
            var p = await Cargar(db, id);
            if (p is null) return Results.NotFound();
            p.RemoverItem(item);
            await db.SaveChangesAsync();
            return Results.Ok(Vistas.Presupuesto(p));
        });

        g.MapPost("/presupuestos/{id:int}/ajustes", async (int id, AjusteDto d, AppDbContext db) =>
        {
            var p = await Cargar(db, id);
            if (p is null) return Results.NotFound();
            var a = await db.DescuentosImpuestos.FindAsync(d.DescuentoImpuestoId);
            if (a is null) return Results.ValidationProblem(new Dictionary<string, string[]> { ["descuentoImpuestoId"] = ["No encontrado."] });
            if (p.Ajustes.Any(x => x.DescuentoImpuestoId == a.Id)) throw new DomainException("Ese ajuste ya está aplicado.");
            p.AgregarAjuste(a);
            await db.SaveChangesAsync();
            return Results.Ok(Vistas.Presupuesto(p));
        });

        g.MapDelete("/presupuestos/{id:int}/ajustes/{ajusteId:int}", async (int id, int ajusteId, AppDbContext db) =>
        {
            var p = await Cargar(db, id);
            if (p is null) return Results.NotFound();
            p.RemoverAjuste(ajusteId);
            await db.SaveChangesAsync();
            return Results.Ok(Vistas.Presupuesto(p));
        });

        g.MapPut("/presupuestos/{id:int}", async (int id, ObservacionesDto d, AppDbContext db) =>
        {
            var p = await Cargar(db, id);
            if (p is null) return Results.NotFound();
            if (!p.EsEditable) throw new DomainException("Solo se puede modificar un presupuesto en borrador.");
            p.Observaciones = string.IsNullOrWhiteSpace(d.Observaciones) ? null : d.Observaciones.Trim();
            await db.SaveChangesAsync();
            return Results.Ok(Vistas.Presupuesto(p));
        });

        g.MapPost("/presupuestos/{id:int}/enviar", async (int id, AppDbContext db, ColaNotificaciones cola, ITiempoReal rt, ClaimsPrincipal u) =>
        {
            var p = await Cargar(db, id);
            if (p is null) return Results.NotFound();
            var ot = await db.OrdenesTrabajo.Include(o => o.Presupuestos).FirstAsync(o => o.Id == p.OrdenTrabajoId);
            p.Enviar();
            // La orden pasa a "Presupuesto enviado" si todavía está en recepción o diagnóstico.
            OTEvento? ev = null;
            if (ot.Estado == EstadoOT.Recibido) ot.CambiarEstado(EstadoOT.Diagnostico, UsuarioId(u), null, null, false);
            if (ot.Estado == EstadoOT.Diagnostico)
                ev = ot.CambiarEstado(EstadoOT.PresupuestoEnviado, UsuarioId(u), "Te enviamos el presupuesto para tu aprobación.");
            await db.SaveChangesAsync();
            await cola.EncolarAsync(new PresupuestoEnviado(p.Id));
            if (ev is not null) await rt.OrdenActualizadaAsync(ot.Id, ot.Numero, ot.Estado.ToString());
            return Results.Ok(Vistas.Presupuesto(p));
        });

        g.MapPost("/presupuestos/{id:int}/version", async (int id, AppDbContext db, ICorrelativoService corr) =>
        {
            var p = await Cargar(db, id);
            if (p is null) return Results.NotFound();
            var nuevo = p.CrearNuevaVersion(await corr.SiguienteAsync("PR"));
            db.Presupuestos.Add(nuevo);
            await db.SaveChangesAsync();
            return Results.Ok(Vistas.Presupuesto(nuevo));
        });
    }

    private static Task<Presupuesto?> Cargar(AppDbContext db, int id) =>
        db.Presupuestos.Include(p => p.Items).Include(p => p.Ajustes).FirstOrDefaultAsync(p => p.Id == id);

    // ---------------- Descuentos/impuestos y tipo de cambio ----------------
    private static void MapConfiguracion(RouteGroupBuilder g)
    {
        g.MapGet("/ajustes", (AppDbContext db) => db.DescuentosImpuestos.AsNoTracking().OrderBy(a => a.Tipo).ThenBy(a => a.Nombre)
            .Select(a => new { a.Id, a.Nombre, a.Abreviatura, Tipo = a.Tipo.ToString(), Aplicacion = a.Aplicacion.ToString(), a.Valor, a.Activo }).ToListAsync());

        g.MapPost("/ajustes", async (DescuentoImpuestoDto d, AppDbContext db) =>
        {
            if (ValidarAjuste(d) is { } err) return err;
            var a = new DescuentoImpuesto { Nombre = d.Nombre.Trim(), Abreviatura = d.Abreviatura.Trim().ToUpperInvariant() };
            AplicarAjuste(a, d);
            db.DescuentosImpuestos.Add(a);
            await db.SaveChangesAsync();
            return Results.Ok(new { a.Id });
        });

        g.MapPut("/ajustes/{id:int}", async (int id, DescuentoImpuestoDto d, AppDbContext db) =>
        {
            if (ValidarAjuste(d) is { } err) return err;
            var a = await db.DescuentosImpuestos.FindAsync(id);
            if (a is null) return Results.NotFound();
            AplicarAjuste(a, d);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        g.MapGet("/tipo-cambio", async (AppDbContext db) =>
            await db.TiposCambio.AsNoTracking().OrderByDescending(t => t.Fecha).Take(30).Select(t => new { t.Fecha, t.Valor }).ToListAsync());

        g.MapPost("/tipo-cambio", async (TipoCambioDto d, AppDbContext db) =>
        {
            if (d.Valor is <= 0 or > 100) return Results.ValidationProblem(new Dictionary<string, string[]> { ["valor"] = ["Tipo de cambio no válido."] });
            var t = await db.TiposCambio.FirstOrDefaultAsync(x => x.Fecha == d.Fecha);
            if (t is null) db.TiposCambio.Add(new TipoCambio { Fecha = d.Fecha, Valor = d.Valor });
            else t.Valor = d.Valor;
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }

    private static IResult? ValidarAjuste(DescuentoImpuestoDto d)
    {
        var e = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(d.Nombre)) e["nombre"] = ["Nombre requerido."];
        if (string.IsNullOrWhiteSpace(d.Abreviatura)) e["abreviatura"] = ["Abreviatura requerida."];
        if (d.Valor < 0 || (d.Aplicacion == AplicacionAjuste.Porcentaje && d.Valor > 100)) e["valor"] = ["Valor no válido."];
        return e.Count > 0 ? Results.ValidationProblem(e) : null;
    }

    private static void AplicarAjuste(DescuentoImpuesto a, DescuentoImpuestoDto d)
    {
        a.Nombre = d.Nombre.Trim(); a.Abreviatura = d.Abreviatura.Trim().ToUpperInvariant(); a.Tipo = d.Tipo;
        a.Aplicacion = d.Aplicacion; a.Valor = d.Valor; a.Activo = d.Activo;
    }

    private static string? UsuarioId(ClaimsPrincipal u) => u.FindFirstValue(ClaimTypes.NameIdentifier) ?? u.FindFirstValue("sub");

    private static string Slug(string s)
    {
        var normal = s.Normalize(System.Text.NormalizationForm.FormD);
        var chars = normal.Where(c => System.Globalization.CharUnicodeInfo.GetUnicodeCategory(c) != System.Globalization.UnicodeCategory.NonSpacingMark);
        return System.Text.RegularExpressions.Regex.Replace(new string(chars.ToArray()).ToLowerInvariant(), "[^a-z0-9]+", "-").Trim('-');
    }
}
