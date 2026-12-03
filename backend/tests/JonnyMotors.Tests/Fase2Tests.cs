using JonnyMotors.Domain.Catalogo;
using JonnyMotors.Domain.Clientes;
using JonnyMotors.Domain.Common;
using JonnyMotors.Domain.Presupuestos;

namespace JonnyMotors.Tests;

public class Fase2Tests
{
    private static Presupuesto ConItems()
    {
        var p = new Presupuesto { Numero = "P-1" };
        p.AgregarItem("A", TipoServicio.Servicio, 1, 100, Moneda.PEN);
        p.AgregarItem("B", TipoServicio.Servicio, 1, 50, Moneda.PEN);
        p.AgregarItem("C", TipoServicio.Repuesto, 2, 10, Moneda.PEN);
        return p;
    }

    [Fact]
    public void Remover_item_renumera()
    {
        var p = ConItems();
        p.RemoverItem(2);
        Assert.Equal([1, 2], p.Items.Select(i => i.Item));
        Assert.Equal("C", p.Items.Single(i => i.Item == 2).Descripcion);
        Assert.Equal(120m, p.Subtotal);
    }

    [Fact]
    public void Nueva_version_copia_items_y_reemplaza_la_anterior()
    {
        var p = ConItems();
        p.Enviar();
        p.Responder(new Dictionary<int, bool> { [2] = false }, "Ana", null);
        var v2 = p.CrearNuevaVersion("P-2");

        Assert.Equal(EstadoPresupuesto.Reemplazado, p.Estado);
        Assert.Equal(2, v2.Version);
        Assert.True(v2.EsEditable);
        Assert.Equal(3, v2.Items.Count);
        Assert.All(v2.Items, i => Assert.Null(i.Aprobado));
    }

    [Fact]
    public void No_se_versiona_un_borrador()
    {
        Assert.Throws<DomainException>(() => ConItems().CrearNuevaVersion("P-2"));
    }

    [Fact]
    public void Codigo_de_acceso_valido_una_sola_vez()
    {
        var ahora = DateTimeOffset.UtcNow;
        var (reg, codigo) = CodigoAcceso.Generar(" Cliente@Correo.com ", ahora);
        Assert.Equal("cliente@correo.com", reg.Email);
        Assert.Matches("^[0-9]{6}$", codigo);
        Assert.True(reg.Verificar(codigo, ahora.AddMinutes(1)));
        Assert.False(reg.Verificar(codigo, ahora.AddMinutes(1)));
    }

    [Fact]
    public void Codigo_de_acceso_expira_y_se_bloquea_por_intentos()
    {
        var ahora = DateTimeOffset.UtcNow;
        var (vencido, c1) = CodigoAcceso.Generar("a@b.com", ahora);
        Assert.False(vencido.Verificar(c1, ahora.AddMinutes(11)));

        var (reg, c2) = CodigoAcceso.Generar("a@b.com", ahora);
        for (var i = 0; i < CodigoAcceso.MaxIntentos; i++) Assert.False(reg.Verificar("000000x", ahora));
        Assert.False(reg.Verificar(c2, ahora));
    }
}
