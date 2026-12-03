using JonnyMotors.Domain.Common;

namespace JonnyMotors.Domain.Catalogo;

/// <summary>S = servicio, R = repuesto/aceite, O = otros (agrupación del sistema anterior).</summary>
public enum TipoServicio { Servicio = 1, Repuesto = 2, Otro = 3 }

public class CategoriaServicio : Entity
{
    public required string Slug { get; set; }
    public required string NombreEs { get; set; }
    public required string NombreEn { get; set; }
    public string? DescripcionEs { get; set; }
    public string? DescripcionEn { get; set; }
    public string? ImagenUrl { get; set; }
    public int Orden { get; set; }
    public bool Publicada { get; set; } = true;
}

public class Servicio : Entity
{
    public string? Codigo { get; set; }
    public required string NombreEs { get; set; }
    public required string NombreEn { get; set; }
    public TipoServicio Tipo { get; set; } = TipoServicio.Servicio;
    public int? CategoriaId { get; set; }
    public CategoriaServicio? Categoria { get; set; }
    public decimal Precio { get; set; }
    /// <summary>Tope del rango referencial que muestra el cotizador (null = precio fijo).</summary>
    public decimal? PrecioHasta { get; set; }
    public Moneda Moneda { get; set; } = Moneda.PEN;
    public string? DescripcionEs { get; set; }
    public string? DescripcionEn { get; set; }
    /// <summary>Si tiene padre, es parte de un paquete.</summary>
    public int? PaqueteId { get; set; }
    public Servicio? Paquete { get; set; }
    public List<Servicio> Componentes { get; } = [];
    public int Orden { get; set; }
    public bool Activo { get; set; } = true;
    /// <summary>Se puede reservar online desde el sitio público.</summary>
    public bool ReservableOnline { get; set; }
    public int? DuracionMinutos { get; set; }
}
