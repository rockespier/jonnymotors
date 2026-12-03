using JonnyMotors.Domain.Common;
using JonnyMotors.Domain.Ordenes;
using JonnyMotors.Domain.Presupuestos;

namespace JonnyMotors.Api.Endpoints;

/// <summary>Formas JSON compartidas por el panel y el portal.</summary>
public static class Vistas
{
    public static object Presupuesto(Presupuesto p) => new
    {
        p.Id, p.Numero, p.Version, Estado = p.Estado.ToString(), Moneda = p.Moneda.ToString(), p.TipoCambio, p.Observaciones,
        p.EnviadoEn, p.RespondidoEn, p.FirmaNombre, p.EsEditable,
        Items = p.Items.OrderBy(i => i.Item).Select(i => new
        {
            i.Item, i.ServicioId, i.Descripcion, Tipo = i.Tipo.ToString(), i.Cantidad, i.PrecioUnitario, i.Total, i.Aprobado,
        }),
        Ajustes = p.Ajustes.OrderBy(a => a.Tipo).Select(a => new
        {
            a.Id, a.Nombre, Tipo = a.Tipo.ToString(), Aplicacion = a.Aplicacion.ToString(), a.Valor,
            Monto = Math.Round(a.Calcular(a.Tipo == TipoAjuste.Descuento ? p.Subtotal : p.BaseImponible), 2, MidpointRounding.AwayFromZero),
        }),
        p.Subtotal, p.TotalDescuentos, p.BaseImponible, p.TotalImpuestos, p.Total,
    };

    public static object Evento(OTEvento e) => new { e.Id, Estado = e.Estado.ToString(), e.Nota, e.Foto, e.VisibleCliente, Fecha = e.CreadoEn };

    /// <summary>Pasos de la línea de tiempo que ve el cliente (sin "Cancelado").</summary>
    public static IEnumerable<string> Pasos => Enum.GetValues<EstadoOT>().Where(e => e != EstadoOT.Cancelado).Select(e => e.ToString());

    public static string Simbolo(Moneda m) => m == Moneda.USD ? "US$" : "S/";
}
