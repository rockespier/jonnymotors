using System.Text.Json;
using JonnyMotors.Domain.Catalogo;
using JonnyMotors.Domain.Clientes;
using JonnyMotors.Domain.Common;
using JonnyMotors.Domain.Presupuestos;
using JonnyMotors.Migracion;

namespace JonnyMotors.Tests;

public class MigracionTests
{
    [Theory]
    [InlineData("D", "40000001", TipoDocumento.DNI)]
    [InlineData("R", "20123456789", TipoDocumento.RUC)]
    [InlineData(null, "20123456789", TipoDocumento.RUC)]
    [InlineData("?", "12345678", TipoDocumento.DNI)]
    public void Documento(string? tipo, string nro, TipoDocumento esperado) => Assert.Equal(esperado, Mapeo.Documento(tipo, nro));

    [Fact]
    public void Codigos()
    {
        Assert.Equal(Moneda.USD, Mapeo.Moneda("2"));
        Assert.Equal(Moneda.PEN, Mapeo.Moneda("1"));
        Assert.Equal(TipoServicio.Repuesto, Mapeo.TipoServicio("R"));
        Assert.Equal(TipoAjuste.Impuesto, Mapeo.TipoAjuste("I"));
        Assert.Equal(AplicacionAjuste.Monto, Mapeo.Aplicacion("M"));
        Assert.False(Mapeo.Activo("0"));
        Assert.True(Mapeo.Activo(null));
    }

    [Fact]
    public void Textos()
    {
        Assert.Equal("Juan Carlos Pérez", Mapeo.Titulo("JUAN CARLOS PÉREZ"));
        Assert.Equal("Transportes Lima SAC", Mapeo.Titulo("TRANSPORTES LIMA SAC"));
        Assert.Equal("ya Mixto", Mapeo.Titulo("ya Mixto"));
        Assert.Equal("mercedes-benz", Mapeo.Slug("Mercedes Benz"));
        Assert.Equal("citroen", Mapeo.Slug("Citroën"));
    }

    [Fact]
    public void FilaToleraFormatosYColumnasFaltantes()
    {
        var f = new Fila(JsonSerializer.Deserialize<Dictionary<string, JsonElement>>("""{"FCH_INGRESO":"02/05/2019","imp":"80,50","km":"","n":12}""")!
            .ToDictionary(k => k.Key, k => (object?)k.Value));
        Assert.Equal(new DateTime(2019, 5, 2), f.Fecha("fch_ingreso"));
        Assert.Equal(80.50m, f.Num("imp"));
        Assert.Null(f.Entero("km"));
        Assert.Equal(12, f.Entero("n"));
        Assert.Null(f.Texto("no_existe"));
    }
}
