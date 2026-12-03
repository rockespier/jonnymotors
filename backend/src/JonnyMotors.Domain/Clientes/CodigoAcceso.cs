using System.Security.Cryptography;
using System.Text;
using JonnyMotors.Domain.Common;

namespace JonnyMotors.Domain.Clientes;

/// <summary>Código de un solo uso enviado por correo para ingresar al portal (sin contraseña).</summary>
public class CodigoAcceso : Entity
{
    public const int MaxIntentos = 5;
    public static readonly TimeSpan Vigencia = TimeSpan.FromMinutes(10);

    public required string Email { get; init; }
    public required string CodigoHash { get; init; }
    public DateTimeOffset ExpiraEn { get; init; }
    public int Intentos { get; private set; }
    public bool Usado { get; private set; }

    public static (CodigoAcceso Registro, string Codigo) Generar(string email, DateTimeOffset ahora)
    {
        var codigo = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
        return (new CodigoAcceso { Email = Normalizar(email), CodigoHash = Hash(email, codigo), ExpiraEn = ahora + Vigencia, CreadoEn = ahora }, codigo);
    }

    /// <summary>Valida el código. Cuenta el intento aunque falle; se invalida tras el uso o al agotar intentos.</summary>
    public bool Verificar(string codigo, DateTimeOffset ahora)
    {
        if (Usado || ahora > ExpiraEn || Intentos >= MaxIntentos) return false;
        Intentos++;
        var esperado = Convert.FromHexString(CodigoHash);
        var recibido = Convert.FromHexString(Hash(Email, (codigo ?? "").Trim()));
        if (!CryptographicOperations.FixedTimeEquals(esperado, recibido)) return false;
        Usado = true;
        return true;
    }

    public static string Normalizar(string email) => (email ?? "").Trim().ToLowerInvariant();

    private static string Hash(string email, string codigo) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes($"{Normalizar(email)}:{codigo}")));
}
