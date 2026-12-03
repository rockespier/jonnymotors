using System.Security.Cryptography;
using JonnyMotors.Domain.Common;
using JonnyMotors.Domain.Presupuestos;
using JonnyMotors.Domain.Vehiculos;

namespace JonnyMotors.Domain.Ordenes;

public enum EstadoOT
{
    Recibido = 1,
    Diagnostico = 2,
    PresupuestoEnviado = 3,
    Aprobado = 4,
    EnReparacion = 5,
    PinturaHorno = 6,
    ControlCalidad = 7,
    Listo = 8,
    Entregado = 9,
    Cancelado = 10,
}

public class OrdenTrabajo : Entity
{
    private static readonly Dictionary<EstadoOT, EstadoOT[]> Transiciones = new()
    {
        [EstadoOT.Recibido] = [EstadoOT.Diagnostico],
        [EstadoOT.Diagnostico] = [EstadoOT.PresupuestoEnviado],
        [EstadoOT.PresupuestoEnviado] = [EstadoOT.Aprobado, EstadoOT.Diagnostico],
        [EstadoOT.Aprobado] = [EstadoOT.EnReparacion],
        [EstadoOT.EnReparacion] = [EstadoOT.PinturaHorno, EstadoOT.ControlCalidad],
        [EstadoOT.PinturaHorno] = [EstadoOT.ControlCalidad],
        [EstadoOT.ControlCalidad] = [EstadoOT.Listo, EstadoOT.EnReparacion, EstadoOT.PinturaHorno],
        [EstadoOT.Listo] = [EstadoOT.Entregado],
        [EstadoOT.Entregado] = [],
        [EstadoOT.Cancelado] = [],
    };

    /// <summary>Número correlativo visible, p. ej. OT-2026-00123.</summary>
    public required string Numero { get; init; }
    /// <summary>Token aleatorio para el tracking público sin login.</summary>
    public string TokenTracking { get; private set; } = NuevoToken();
    public int VehiculoId { get; set; }
    public Vehiculo? Vehiculo { get; set; }
    public int? CitaId { get; set; }
    public EstadoOT Estado { get; private set; } = EstadoOT.Recibido;
    public int? KilometrajeIngreso { get; set; }
    public DateTimeOffset FechaIngreso { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? FechaEstimadaEntrega { get; set; }
    public DateTimeOffset? FechaEntrega { get; private set; }
    public string? NotasRecepcion { get; set; }
    public string? InformeTecnico { get; set; }
    public string? Aseguradora { get; set; }
    public string? TecnicoId { get; set; }

    public List<Presupuesto> Presupuestos { get; } = [];
    public List<OTEvento> Eventos { get; } = [];

    public static IReadOnlyList<EstadoOT> SiguientesEstados(EstadoOT desde) =>
        desde is EstadoOT.Entregado or EstadoOT.Cancelado
            ? []
            : [.. Transiciones[desde], EstadoOT.Cancelado];

    public bool PuedeCambiarA(EstadoOT nuevo) => SiguientesEstados(Estado).Contains(nuevo);

    public OTEvento CambiarEstado(EstadoOT nuevo, string? usuarioId, string? nota = null, string? foto = null, bool visibleCliente = true)
    {
        if (!PuedeCambiarA(nuevo))
            throw new DomainException($"Transición no permitida: {Estado} → {nuevo}");

        if (nuevo == EstadoOT.EnReparacion && !Presupuestos.Any(p => p.EstaAprobado))
            throw new DomainException("No se puede iniciar la reparación sin un presupuesto aprobado.");

        Estado = nuevo;
        if (nuevo == EstadoOT.Entregado) FechaEntrega = DateTimeOffset.UtcNow;
        ModificadoEn = DateTimeOffset.UtcNow;
        return RegistrarEvento(nuevo, usuarioId, nota, foto, visibleCliente);
    }

    /// <summary>Nota o foto de avance sin cambio de estado.</summary>
    public OTEvento RegistrarAvance(string? usuarioId, string? nota, string? foto, bool visibleCliente = true) =>
        RegistrarEvento(Estado, usuarioId, nota, foto, visibleCliente);

    private OTEvento RegistrarEvento(EstadoOT estado, string? usuarioId, string? nota, string? foto, bool visible)
    {
        var ev = new OTEvento { Estado = estado, UsuarioId = usuarioId, Nota = nota, Foto = foto, VisibleCliente = visible };
        Eventos.Add(ev);
        return ev;
    }

    /// <summary>Solo para migrar históricos del sistema anterior.</summary>
    public void ImportarHistorica(DateTimeOffset? fechaEntrega)
    {
        Estado = fechaEntrega is null ? EstadoOT.Listo : EstadoOT.Entregado;
        FechaEntrega = fechaEntrega;
        RegistrarEvento(Estado, null, "Importado del sistema anterior", null, true);
    }

    public bool EstaActiva => Estado is not (EstadoOT.Entregado or EstadoOT.Cancelado);

    public void RegenerarTokenTracking() => TokenTracking = NuevoToken();

    private static string NuevoToken() => Convert.ToHexString(RandomNumberGenerator.GetBytes(8)).ToLowerInvariant();
}

public class OTEvento : Entity
{
    public int OrdenTrabajoId { get; set; }
    public EstadoOT Estado { get; set; }
    public string? UsuarioId { get; set; }
    public string? Nota { get; set; }
    public string? Foto { get; set; }
    public bool VisibleCliente { get; set; } = true;
}
