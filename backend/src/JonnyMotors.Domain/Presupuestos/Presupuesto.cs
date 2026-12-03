using JonnyMotors.Domain.Catalogo;
using JonnyMotors.Domain.Common;

namespace JonnyMotors.Domain.Presupuestos;

public enum EstadoPresupuesto { Borrador = 1, Enviado = 2, Aprobado = 3, AprobadoParcial = 4, Rechazado = 5, Reemplazado = 6 }
public enum TipoAjuste { Descuento = 1, Impuesto = 2 }
public enum AplicacionAjuste { Porcentaje = 1, Monto = 2 }

/// <summary>Catálogo de descuentos e impuestos (IGV, descuento cliente frecuente, etc.).</summary>
public class DescuentoImpuesto : Entity
{
    public required string Nombre { get; set; }
    public required string Abreviatura { get; set; }
    public TipoAjuste Tipo { get; set; }
    public AplicacionAjuste Aplicacion { get; set; }
    public decimal Valor { get; set; }
    public bool Activo { get; set; } = true;
}

public class Presupuesto : Entity
{
    public required string Numero { get; init; }
    public int OrdenTrabajoId { get; set; }
    public int Version { get; set; } = 1;
    public EstadoPresupuesto Estado { get; private set; } = EstadoPresupuesto.Borrador;
    public Moneda Moneda { get; set; } = Moneda.PEN;
    /// <summary>Tipo de cambio PEN por 1 USD usado al convertir ítems.</summary>
    public decimal TipoCambio { get; set; } = 1m;
    public string? Observaciones { get; set; }
    public DateTimeOffset? EnviadoEn { get; private set; }
    public DateTimeOffset? RespondidoEn { get; private set; }
    public string? RespuestaIp { get; private set; }
    public string? FirmaNombre { get; private set; }

    public List<PresupuestoItem> Items { get; } = [];
    public List<PresupuestoAjuste> Ajustes { get; } = [];

    public PresupuestoItem AgregarItem(string descripcion, TipoServicio tipo, decimal cantidad, decimal precioUnitario, Moneda monedaPrecio, int? servicioId = null)
    {
        AsegurarEditable();
        if (cantidad <= 0) throw new DomainException("La cantidad debe ser mayor a cero.");
        var precio = Convertir(precioUnitario, monedaPrecio);
        var item = new PresupuestoItem
        {
            Descripcion = descripcion, Tipo = tipo, Cantidad = cantidad,
            PrecioUnitario = precio, ServicioId = servicioId, Item = Items.Count + 1,
        };
        Items.Add(item);
        return item;
    }

    public void RemoverItem(int item)
    {
        AsegurarEditable();
        var it = Items.FirstOrDefault(i => i.Item == item) ?? throw new DomainException("Ítem no encontrado.");
        Items.Remove(it);
        var n = 1;
        foreach (var i in Items.OrderBy(i => i.Item)) i.Item = n++;
    }

    public void RemoverAjuste(int ajusteId)
    {
        AsegurarEditable();
        var a = Ajustes.FirstOrDefault(x => x.Id == ajusteId) ?? throw new DomainException("Ajuste no encontrado.");
        Ajustes.Remove(a);
    }

    public bool EsEditable => Estado == EstadoPresupuesto.Borrador;

    /// <summary>Copia ítems y ajustes en un nuevo borrador (versión + 1) y marca este como reemplazado.</summary>
    public Presupuesto CrearNuevaVersion(string numero)
    {
        if (Estado is EstadoPresupuesto.Borrador or EstadoPresupuesto.Reemplazado)
            throw new DomainException("Solo se puede versionar un presupuesto ya enviado o respondido.");
        var nuevo = new Presupuesto
        {
            Numero = numero, OrdenTrabajoId = OrdenTrabajoId, Version = Version + 1,
            Moneda = Moneda, TipoCambio = TipoCambio, Observaciones = Observaciones,
        };
        foreach (var i in Items.OrderBy(i => i.Item))
            nuevo.Items.Add(new PresupuestoItem { Item = i.Item, ServicioId = i.ServicioId, Descripcion = i.Descripcion, Tipo = i.Tipo, Cantidad = i.Cantidad, PrecioUnitario = i.PrecioUnitario });
        foreach (var a in Ajustes)
            nuevo.Ajustes.Add(new PresupuestoAjuste { DescuentoImpuestoId = a.DescuentoImpuestoId, Nombre = a.Nombre, Tipo = a.Tipo, Aplicacion = a.Aplicacion, Valor = a.Valor });
        MarcarReemplazado();
        return nuevo;
    }

    /// <summary>Solo para migrar históricos del sistema anterior: queda aprobado con todos sus ítems.</summary>
    public void ImportarComoAprobado(DateTimeOffset fecha)
    {
        foreach (var i in Items) i.Aprobado = true;
        Estado = EstadoPresupuesto.Aprobado;
        EnviadoEn = RespondidoEn = fecha;
        FirmaNombre = "Sistema anterior";
    }

    public void AgregarAjuste(DescuentoImpuesto ajuste)
    {
        AsegurarEditable();
        Ajustes.Add(new PresupuestoAjuste
        {
            DescuentoImpuestoId = ajuste.Id, Nombre = ajuste.Abreviatura,
            Tipo = ajuste.Tipo, Aplicacion = ajuste.Aplicacion, Valor = ajuste.Valor,
        });
    }

    private decimal Convertir(decimal monto, Moneda origen)
    {
        if (origen == Moneda) return monto;
        if (TipoCambio <= 0) throw new DomainException("Tipo de cambio inválido.");
        return Math.Round(origen == Moneda.USD ? monto * TipoCambio : monto / TipoCambio, 2, MidpointRounding.AwayFromZero);
    }

    // ---- Totales: los descuentos se aplican al subtotal y los impuestos a la base ya descontada ----
    private IEnumerable<PresupuestoItem> ItemsVigentes => Items.Where(i => i.Aprobado != false);

    public decimal Subtotal => Redondear(ItemsVigentes.Sum(i => i.Total));

    public decimal TotalDescuentos => Redondear(Ajustes.Where(a => a.Tipo == TipoAjuste.Descuento).Sum(a => a.Calcular(Subtotal)));

    public decimal BaseImponible => Math.Max(0, Subtotal - TotalDescuentos);

    public decimal TotalImpuestos => Redondear(Ajustes.Where(a => a.Tipo == TipoAjuste.Impuesto).Sum(a => a.Calcular(BaseImponible)));

    public decimal Total => BaseImponible + TotalImpuestos;

    private static decimal Redondear(decimal v) => Math.Round(v, 2, MidpointRounding.AwayFromZero);

    // ---- Flujo de aprobación digital ----
    public void Enviar()
    {
        if (Estado != EstadoPresupuesto.Borrador) throw new DomainException("Solo se puede enviar un borrador.");
        if (Items.Count == 0) throw new DomainException("El presupuesto no tiene ítems.");
        Estado = EstadoPresupuesto.Enviado;
        EnviadoEn = DateTimeOffset.UtcNow;
    }

    /// <summary>El cliente responde ítem por ítem. Los ítems no listados se consideran aprobados.</summary>
    public void Responder(IReadOnlyDictionary<int, bool> decisionesPorItem, string firmaNombre, string? ip)
    {
        if (Estado != EstadoPresupuesto.Enviado) throw new DomainException("El presupuesto no está pendiente de aprobación.");
        if (string.IsNullOrWhiteSpace(firmaNombre)) throw new DomainException("Se requiere el nombre de quien aprueba.");

        foreach (var item in Items)
            item.Aprobado = !decisionesPorItem.TryGetValue(item.Item, out var ok) || ok;

        var aprobados = Items.Count(i => i.Aprobado == true);
        Estado = aprobados == 0 ? EstadoPresupuesto.Rechazado
               : aprobados == Items.Count ? EstadoPresupuesto.Aprobado
               : EstadoPresupuesto.AprobadoParcial;
        FirmaNombre = firmaNombre.Trim();
        RespuestaIp = ip;
        RespondidoEn = DateTimeOffset.UtcNow;
    }

    public bool EstaAprobado => Estado is EstadoPresupuesto.Aprobado or EstadoPresupuesto.AprobadoParcial;

    public void MarcarReemplazado() => Estado = EstadoPresupuesto.Reemplazado;

    private void AsegurarEditable()
    {
        if (Estado != EstadoPresupuesto.Borrador) throw new DomainException("Solo se puede modificar un presupuesto en borrador.");
    }
}

public class PresupuestoItem : Entity
{
    public int PresupuestoId { get; set; }
    public int Item { get; set; }
    public int? ServicioId { get; set; }
    public required string Descripcion { get; set; }
    public TipoServicio Tipo { get; set; }
    public decimal Cantidad { get; set; }
    public decimal PrecioUnitario { get; set; }
    /// <summary>null = sin respuesta; true/false = decisión del cliente.</summary>
    public bool? Aprobado { get; set; }
    public decimal Total => Math.Round(Cantidad * PrecioUnitario, 2, MidpointRounding.AwayFromZero);
}

public class PresupuestoAjuste : Entity
{
    public int PresupuestoId { get; set; }
    public int? DescuentoImpuestoId { get; set; }
    public required string Nombre { get; set; }
    public TipoAjuste Tipo { get; set; }
    public AplicacionAjuste Aplicacion { get; set; }
    public decimal Valor { get; set; }

    public decimal Calcular(decimal baseCalculo) =>
        Aplicacion == AplicacionAjuste.Porcentaje ? baseCalculo * Valor / 100m : Valor;
}
