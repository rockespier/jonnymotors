using System.Globalization;
using System.Text;
using JonnyMotors.Domain.Catalogo;
using JonnyMotors.Domain.Clientes;
using JonnyMotors.Domain.Common;
using JonnyMotors.Domain.Presupuestos;

namespace JonnyMotors.Migracion;

/// <summary>Traducción de códigos del sistema anterior. Tolerante: ante un valor desconocido elige lo más probable.</summary>
public static class Mapeo
{
    public static TipoDocumento Documento(string? tipo, string nro) => tipo?.Trim().ToUpperInvariant() switch
    {
        "R" or "RUC" or "2" => TipoDocumento.RUC,
        "D" or "DNI" or "1" => TipoDocumento.DNI,
        "C" or "CE" or "3" => TipoDocumento.CE,
        "P" or "4" => TipoDocumento.Pasaporte,
        _ => nro.Length == 11 ? TipoDocumento.RUC : TipoDocumento.DNI,
    };

    /// <summary>En el sistema anterior la moneda base es 1 (soles) y la extra 2 (dólares).</summary>
    public static Moneda Moneda(string? m) => m?.Trim().ToUpperInvariant() switch
    {
        null or "" => Domain.Common.Moneda.PEN,
        "2" or "D" or "USD" or "US$" or "$" or "DOLARES" or "DÓLARES" => Domain.Common.Moneda.USD,
        _ => Domain.Common.Moneda.PEN,
    };

    public static TipoServicio TipoServicio(string? t) => t?.Trim().ToUpperInvariant() switch
    {
        null or "" => Domain.Catalogo.TipoServicio.Servicio,
        var x when x.StartsWith('R') => Domain.Catalogo.TipoServicio.Repuesto,
        var x when x.StartsWith('S') => Domain.Catalogo.TipoServicio.Servicio,
        _ => Domain.Catalogo.TipoServicio.Otro,
    };

    public static TipoAjuste TipoAjuste(string? t) => t?.Trim().ToUpperInvariant().StartsWith('I') == true ? Domain.Presupuestos.TipoAjuste.Impuesto : Domain.Presupuestos.TipoAjuste.Descuento;

    public static AplicacionAjuste Aplicacion(string? a) => a?.Trim().ToUpperInvariant() switch
    {
        "M" or "F" or "I" or "MONTO" or "2" => AplicacionAjuste.Monto,
        _ => AplicacionAjuste.Porcentaje,
    };

    /// <summary>Activo salvo que el estado diga lo contrario (0, I, N, X, B).</summary>
    public static bool Activo(string? estado) => estado?.Trim().ToUpperInvariant() is not ("0" or "I" or "N" or "X" or "B" or "INACTIVO");

    public static string Slug(string texto)
    {
        var sb = new StringBuilder();
        foreach (var c in texto.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark) continue;
            sb.Append(char.IsLetterOrDigit(c) ? char.ToLowerInvariant(c) : '-');
        }
        var s = string.Join('-', sb.ToString().Split('-', StringSplitOptions.RemoveEmptyEntries));
        return s.Length == 0 ? "marca" : s;
    }

    public static string? Recortar(string? s, int max) => s is null ? null : s.Length <= max ? s : s[..max];

    /// <summary>Nombres en MAYÚSCULAS del sistema anterior → "Juan Pérez".</summary>
    public static string? Titulo(string? s)
    {
        if (s is null || s.Any(char.IsLower)) return s;
        var t = CultureInfo.GetCultureInfo("es-PE").TextInfo.ToTitleCase(s.ToLowerInvariant());
        return string.Join(' ', t.Split(' ').Select(p => Siglas.Contains(p.Replace(".", "")) ? p.ToUpperInvariant() : p));
    }

    private static readonly HashSet<string> Siglas = new(StringComparer.OrdinalIgnoreCase) { "SAC", "SA", "SRL", "EIRL", "SAA", "BMW", "VW", "GMC", "MG", "JAC", "BYD", "DFSK" };

    public static DateTimeOffset Lima(DateTime fecha) => new(DateTime.SpecifyKind(fecha, DateTimeKind.Unspecified), TimeSpan.FromHours(-5));
}
