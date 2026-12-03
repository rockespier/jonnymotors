using JonnyMotors.Domain.Common;
using JonnyMotors.Domain.Vehiculos;

namespace JonnyMotors.Domain.Clientes;

public enum TipoDocumento { DNI = 1, RUC = 2, CE = 3, Pasaporte = 4 }

public class Cliente : Entity
{
    public TipoDocumento TipoDocumento { get; set; }
    public required string NroDocumento { get; set; }
    public required string Nombres { get; set; }
    public string? Apellidos { get; set; }
    public string? Direccion { get; set; }
    public string? Distrito { get; set; }
    public string? Email { get; set; }
    public string? Telefono1 { get; set; }
    public string? Telefono2 { get; set; }
    public DateOnly? FechaNacimiento { get; set; }
    public string IdiomaPreferido { get; set; } = "es";
    /// <summary>Usuario de Identity vinculado (portal cliente), si existe.</summary>
    public string? UsuarioId { get; set; }
    public int PuntosFidelizacion { get; set; }

    public List<Vehiculo> Vehiculos { get; } = [];

    public string NombreCompleto => string.IsNullOrWhiteSpace(Apellidos) ? Nombres : $"{Nombres} {Apellidos}";
}
