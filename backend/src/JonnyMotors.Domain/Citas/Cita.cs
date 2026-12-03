using JonnyMotors.Domain.Common;

namespace JonnyMotors.Domain.Citas;

public enum EstadoCita { Solicitada = 1, Confirmada = 2, Atendida = 3, Cancelada = 4, NoAsistio = 5 }

public class Cita : Entity
{
    public DateTimeOffset FechaHora { get; set; }
    public EstadoCita Estado { get; set; } = EstadoCita.Solicitada;
    public int? ClienteId { get; set; }
    public int? VehiculoId { get; set; }
    public int? ServicioId { get; set; }
    // Datos capturados desde el sitio público (cliente aún no registrado)
    public required string Nombre { get; set; }
    public required string Telefono { get; set; }
    public string? Email { get; set; }
    public string? Placa { get; set; }
    public string? MarcaModelo { get; set; }
    public string? Comentario { get; set; }
    public string Idioma { get; set; } = "es";
    public bool EsInspeccion { get; set; }
}
