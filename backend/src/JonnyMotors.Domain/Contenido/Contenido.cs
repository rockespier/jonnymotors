using JonnyMotors.Domain.Common;

namespace JonnyMotors.Domain.Contenido;

public class Testimonio : Entity
{
    public required string Autor { get; set; }
    public string? Vehiculo { get; set; }
    public required string TextoEs { get; set; }
    public string? TextoEn { get; set; }
    public int Calificacion { get; set; } = 5;
    public string? FotoUrl { get; set; }
    public bool Publicado { get; set; }
    public int Orden { get; set; }
}

public class Garantia : Entity
{
    public required string TituloEs { get; set; }
    public required string TituloEn { get; set; }
    public required string DescripcionEs { get; set; }
    public required string DescripcionEn { get; set; }
    public string? Icono { get; set; }
    public int Orden { get; set; }
}

/// <summary>Casos "Restoration" con antes/después para el sitio público.</summary>
public class CasoAntesDespues : Entity
{
    public required string TituloEs { get; set; }
    public required string TituloEn { get; set; }
    public required string ImagenAntes { get; set; }
    public required string ImagenDespues { get; set; }
    public string? MarcaModelo { get; set; }
    public bool Publicado { get; set; }
    public int Orden { get; set; }
}

/// <summary>Numeración correlativa (OT, presupuestos) por serie y año.</summary>
public class Correlativo
{
    public required string Serie { get; set; }
    public int Anio { get; set; }
    public int Ultimo { get; set; }
}

/// <summary>Suscripción Web Push de un navegador (staff en F1, clientes en F2).</summary>
public class SuscripcionPush : JonnyMotors.Domain.Common.Entity
{
    public required string Endpoint { get; set; }
    public required string P256dh { get; set; }
    public required string Auth { get; set; }
    public string? UsuarioId { get; set; }
    public string? Rol { get; set; }
}
