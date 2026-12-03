using System.Globalization;
using System.Text.Json;
using Microsoft.Data.SqlClient;

namespace JonnyMotors.Migracion;

/// <summary>Una fila del sistema anterior. Las columnas se leen por nombre y sin distinguir mayúsculas; si falta, vale null.</summary>
public sealed class Fila(IDictionary<string, object?> valores)
{
    private readonly Dictionary<string, object?> v = new(valores, StringComparer.OrdinalIgnoreCase);
    private static readonly CultureInfo Pe = CultureInfo.GetCultureInfo("es-PE");

    public object? this[string col] => v.TryGetValue(col, out var x) && x is not DBNull ? x : null;
    public object? Pos(int i) => i < v.Count ? v.Values.ElementAt(i) is DBNull ? null : v.Values.ElementAt(i) : null;

    public string? Texto(string col)
    {
        var s = this[col] switch { null => null, JsonElement j => j.ValueKind == JsonValueKind.Null ? null : j.ToString(), var x => Convert.ToString(x, CultureInfo.InvariantCulture) };
        return string.IsNullOrWhiteSpace(s) ? null : s.Trim();
    }

    public static decimal? Decimal(object? x) => x switch
    {
        null => null,
        decimal d => d,
        double or float or int or long or short or byte => Convert.ToDecimal(x, CultureInfo.InvariantCulture),
        _ => decimal.TryParse(Convert.ToString(x, CultureInfo.InvariantCulture)?.Trim().Replace(',', '.'), NumberStyles.Number, CultureInfo.InvariantCulture, out var d) ? d : null,
    };

    public decimal? Num(string col) => Decimal(this[col] is JsonElement j ? j.ToString() : this[col]);
    public int? Entero(string col) => Num(col) is { } d ? (int)Math.Round(d) : null;

    public DateTime? Fecha(string col)
    {
        var x = this[col];
        if (x is DateTime dt) return dt;
        var s = Texto(col);
        if (s is null) return null;
        string[] formatos = ["dd/MM/yyyy", "d/M/yyyy", "dd/MM/yyyy HH:mm:ss", "d/M/yyyy H:mm:ss", "yyyy-MM-dd", "yyyy-MM-ddTHH:mm:ss", "yyyy-MM-dd HH:mm:ss", "yyyyMMdd"];
        if (DateTime.TryParseExact(s, formatos, Pe, DateTimeStyles.None, out var f)) return f;
        return DateTime.TryParse(s, Pe, DateTimeStyles.None, out f) ? f : null;
    }
}

public interface IOrigen
{
    /// <summary>Filas de la tabla; vacío si la tabla no existe.</summary>
    List<Fila> Leer(string tabla);
}

public sealed class OrigenSqlServer(string conexion) : IOrigen
{
    public List<Fila> Leer(string tabla)
    {
        using var cn = new SqlConnection(conexion);
        cn.Open();
        using var existe = new SqlCommand("SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = @t", cn);
        existe.Parameters.AddWithValue("@t", tabla);
        if ((int)existe.ExecuteScalar()! == 0) return [];
        // El nombre de tabla viene de la lista fija del migrador, nunca del usuario.
        using var cmd = new SqlCommand($"SELECT * FROM [{tabla}]", cn) { CommandTimeout = 300 };
        using var r = cmd.ExecuteReader();
        var filas = new List<Fila>();
        while (r.Read())
        {
            var d = new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase);
            for (var i = 0; i < r.FieldCount; i++) d[r.GetName(i)] = r.IsDBNull(i) ? null : r.GetValue(i);
            filas.Add(new Fila(d));
        }
        return filas;
    }
}

/// <summary>Una carpeta con un &lt;tabla&gt;.json por tabla (arreglo de objetos). Sirve para pruebas y para exportaciones manuales.</summary>
public sealed class OrigenJson(string carpeta) : IOrigen
{
    public List<Fila> Leer(string tabla)
    {
        var ruta = Path.Combine(carpeta, tabla + ".json");
        if (!File.Exists(ruta)) return [];
        var arr = JsonSerializer.Deserialize<List<Dictionary<string, JsonElement>>>(File.ReadAllText(ruta)) ?? [];
        return arr.Select(o => new Fila(o.ToDictionary(k => k.Key, k => k.Value.ValueKind == JsonValueKind.Null ? null : (object?)k.Value))).ToList();
    }
}
