using JonnyMotors.Domain.Clientes;
using JonnyMotors.Domain.Common;

namespace JonnyMotors.Domain.Vehiculos;

public class Marca : Entity
{
    public required string Nombre { get; set; }
    public required string Slug { get; set; }
    public string? LogoUrl { get; set; }
    /// <summary>Se muestra en el sitio público como página de marca.</summary>
    public bool Destacada { get; set; }
    public string? DescripcionEs { get; set; }
    public string? DescripcionEn { get; set; }
    public List<Modelo> Modelos { get; } = [];
}

public class Modelo : Entity
{
    public int MarcaId { get; set; }
    public Marca? Marca { get; set; }
    public required string Nombre { get; set; }
}

public class Vehiculo : Entity
{
    public required string Placa { get; set; }
    public int ClienteId { get; set; }
    public Cliente? Cliente { get; set; }
    public int MarcaId { get; set; }
    public Marca? Marca { get; set; }
    public int? ModeloId { get; set; }
    public Modelo? Modelo { get; set; }
    public string? Color { get; set; }
    public int? Anio { get; set; }
    public string? Vin { get; set; }
    public string? NroMotor { get; set; }
    public int? Kilometraje { get; set; }
    public List<VehiculoFoto> Fotos { get; } = [];

    public static string NormalizarPlaca(string placa) =>
        new string(placa.Where(char.IsLetterOrDigit).ToArray()).ToUpperInvariant();
}

public class VehiculoFoto : Entity
{
    public int VehiculoId { get; set; }
    public required string Archivo { get; set; }
}
