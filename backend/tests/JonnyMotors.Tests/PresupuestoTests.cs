using JonnyMotors.Domain.Catalogo;
using JonnyMotors.Domain.Common;
using JonnyMotors.Domain.Presupuestos;

namespace JonnyMotors.Tests;

public class PresupuestoTests
{
    private static readonly DescuentoImpuesto Igv = new() { Nombre = "IGV", Abreviatura = "IGV", Tipo = TipoAjuste.Impuesto, Aplicacion = AplicacionAjuste.Porcentaje, Valor = 18 };
    private static readonly DescuentoImpuesto Dscto10 = new() { Nombre = "Descuento 10%", Abreviatura = "DSC10", Tipo = TipoAjuste.Descuento, Aplicacion = AplicacionAjuste.Porcentaje, Valor = 10 };

    [Fact]
    public void Calcula_descuento_sobre_subtotal_e_IGV_sobre_base()
    {
        var p = new Presupuesto { Numero = "P-1" };
        p.AgregarItem("Mano de obra", TipoServicio.Servicio, 2, 150, Moneda.PEN);
        p.AgregarItem("Aceite", TipoServicio.Repuesto, 4, 25, Moneda.PEN);
        p.AgregarAjuste(Dscto10);
        p.AgregarAjuste(Igv);

        Assert.Equal(400m, p.Subtotal);
        Assert.Equal(40m, p.TotalDescuentos);
        Assert.Equal(360m, p.BaseImponible);
        Assert.Equal(64.8m, p.TotalImpuestos);
        Assert.Equal(424.8m, p.Total);
    }

    [Fact]
    public void Convierte_items_en_USD_a_PEN_con_tipo_de_cambio()
    {
        var p = new Presupuesto { Numero = "P-1", Moneda = Moneda.PEN, TipoCambio = 3.75m };
        var item = p.AgregarItem("Repuesto importado", TipoServicio.Repuesto, 1, 100, Moneda.USD);
        Assert.Equal(375m, item.PrecioUnitario);
    }

    [Fact]
    public void Aprobacion_parcial_excluye_items_rechazados_del_total()
    {
        var p = new Presupuesto { Numero = "P-1" };
        p.AgregarItem("Planchado", TipoServicio.Servicio, 1, 300, Moneda.PEN);
        p.AgregarItem("Pulido", TipoServicio.Servicio, 1, 100, Moneda.PEN);
        p.Enviar();
        p.Responder(new Dictionary<int, bool> { [2] = false }, "Ana", "10.0.0.1");

        Assert.Equal(EstadoPresupuesto.AprobadoParcial, p.Estado);
        Assert.True(p.EstaAprobado);
        Assert.Equal(300m, p.Subtotal);
        Assert.Equal("Ana", p.FirmaNombre);
    }

    [Fact]
    public void Rechazo_total_y_bloqueo_de_edicion()
    {
        var p = new Presupuesto { Numero = "P-1" };
        p.AgregarItem("Planchado", TipoServicio.Servicio, 1, 300, Moneda.PEN);
        p.Enviar();
        Assert.Throws<DomainException>(() => p.AgregarItem("Otro", TipoServicio.Otro, 1, 1, Moneda.PEN));
        p.Responder(new Dictionary<int, bool> { [1] = false }, "Ana", null);
        Assert.Equal(EstadoPresupuesto.Rechazado, p.Estado);
        Assert.Throws<DomainException>(() => p.Responder(new Dictionary<int, bool>(), "Ana", null));
    }

    [Fact]
    public void No_envia_presupuesto_vacio_ni_responde_sin_firma()
    {
        var p = new Presupuesto { Numero = "P-1" };
        Assert.Throws<DomainException>(p.Enviar);
        p.AgregarItem("X", TipoServicio.Servicio, 1, 1, Moneda.PEN);
        p.Enviar();
        Assert.Throws<DomainException>(() => p.Responder(new Dictionary<int, bool>(), " ", null));
    }
}
