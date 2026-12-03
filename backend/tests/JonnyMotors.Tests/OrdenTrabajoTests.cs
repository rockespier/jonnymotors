using JonnyMotors.Domain.Catalogo;
using JonnyMotors.Domain.Common;
using JonnyMotors.Domain.Ordenes;
using JonnyMotors.Domain.Presupuestos;

namespace JonnyMotors.Tests;

public class OrdenTrabajoTests
{
    private static OrdenTrabajo NuevaOT() => new() { Numero = "OT-2026-00001" };

    private static Presupuesto PresupuestoAprobado()
    {
        var p = new Presupuesto { Numero = "P-1" };
        p.AgregarItem("Planchado", TipoServicio.Servicio, 1, 100, Moneda.PEN);
        p.Enviar();
        p.Responder(new Dictionary<int, bool>(), "Juan Perez", "127.0.0.1");
        return p;
    }

    [Fact]
    public void Flujo_completo_registra_eventos_y_fecha_de_entrega()
    {
        var ot = NuevaOT();
        ot.CambiarEstado(EstadoOT.Diagnostico, "u1");
        ot.CambiarEstado(EstadoOT.PresupuestoEnviado, "u1");
        ot.Presupuestos.Add(PresupuestoAprobado());
        ot.CambiarEstado(EstadoOT.Aprobado, "u1");
        ot.CambiarEstado(EstadoOT.EnReparacion, "u1");
        ot.CambiarEstado(EstadoOT.PinturaHorno, "u1");
        ot.CambiarEstado(EstadoOT.ControlCalidad, "u1");
        ot.CambiarEstado(EstadoOT.Listo, "u1");
        ot.CambiarEstado(EstadoOT.Entregado, "u1");

        Assert.Equal(EstadoOT.Entregado, ot.Estado);
        Assert.Equal(8, ot.Eventos.Count);
        Assert.NotNull(ot.FechaEntrega);
        Assert.Empty(OrdenTrabajo.SiguientesEstados(ot.Estado));
    }

    [Fact]
    public void No_permite_saltar_estados()
    {
        var ot = NuevaOT();
        Assert.Throws<DomainException>(() => ot.CambiarEstado(EstadoOT.Listo, "u1"));
        Assert.Equal(EstadoOT.Recibido, ot.Estado);
    }

    [Fact]
    public void No_inicia_reparacion_sin_presupuesto_aprobado()
    {
        var ot = NuevaOT();
        ot.CambiarEstado(EstadoOT.Diagnostico, "u1");
        ot.CambiarEstado(EstadoOT.PresupuestoEnviado, "u1");
        ot.CambiarEstado(EstadoOT.Aprobado, "u1");
        Assert.Throws<DomainException>(() => ot.CambiarEstado(EstadoOT.EnReparacion, "u1"));
    }

    [Fact]
    public void Se_puede_cancelar_desde_cualquier_estado_activo()
    {
        var ot = NuevaOT();
        ot.CambiarEstado(EstadoOT.Cancelado, "u1", "Cliente desistió");
        Assert.Equal(EstadoOT.Cancelado, ot.Estado);
        Assert.False(ot.PuedeCambiarA(EstadoOT.Diagnostico));
    }

    [Fact]
    public void Token_de_tracking_es_aleatorio()
    {
        Assert.NotEqual(NuevaOT().TokenTracking, NuevaOT().TokenTracking);
        Assert.Equal(16, NuevaOT().TokenTracking.Length);
    }
}
