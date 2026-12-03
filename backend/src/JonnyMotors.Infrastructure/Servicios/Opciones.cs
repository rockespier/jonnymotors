namespace JonnyMotors.Infrastructure.Servicios;

public class TallerOptions
{
    public string Nombre { get; set; } = "Jonny Motors";
    public string ZonaHoraria { get; set; } = "America/Lima";
    public int MinutosSlot { get; set; } = 60;
    public int CapacidadPorSlot { get; set; } = 2;
    public int AnticipacionMinimaHoras { get; set; } = 2;
    public int DiasReservables { get; set; } = 30;
    /// <summary>Clave: día en inglés (Monday...). Valor: "08:00-18:00".</summary>
    public Dictionary<string, string> Horario { get; set; } = new()
    {
        ["Monday"] = "08:00-18:00", ["Tuesday"] = "08:00-18:00", ["Wednesday"] = "08:00-18:00",
        ["Thursday"] = "08:00-18:00", ["Friday"] = "08:00-18:00", ["Saturday"] = "08:00-13:00",
    };
    /// <summary>Multiplicador del cotizador según el tipo de vehículo.</summary>
    public Dictionary<string, decimal> FactoresSegmento { get; set; } = new()
    {
        ["compacto"] = 1.0m, ["sedan-suv"] = 1.25m, ["premium-4x4"] = 1.6m,
    };
    public string UrlSitio { get; set; } = "http://localhost:4200";
    public string UrlAdmin { get; set; } = "http://localhost:4201";
    /// <summary>Portal de clientes (PWA): tracking, presupuestos.</summary>
    public string UrlPortal { get; set; } = "http://localhost:4202";
}

public class EmailOptions
{
    /// <summary>Vacío = no se envían correos (solo se registran en el log).</summary>
    public string? Host { get; set; }
    public int Port { get; set; } = 587;
    public string? Usuario { get; set; }
    public string? Password { get; set; }
    public string Remitente { get; set; } = "Jonny Motors <no-reply@jonnymotors.pe>";
    /// <summary>Correo(s) del taller que reciben avisos de nuevas citas, separados por coma.</summary>
    public string? NotificarA { get; set; }
}

public class PushOptions
{
    public string Subject { get; set; } = "mailto:admin@jonnymotors.pe";
    public string? PublicKey { get; set; }
    public string? PrivateKey { get; set; }
}

public class StorageOptions
{
    /// <summary>Carpeta en disco para fotos subidas. En el VPS: D:\jm-files</summary>
    public string Ruta { get; set; } = "media";
    public long MaxBytes { get; set; } = 8 * 1024 * 1024;
}
