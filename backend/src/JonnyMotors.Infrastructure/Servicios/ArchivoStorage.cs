using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;

namespace JonnyMotors.Infrastructure.Servicios;

public interface IArchivoStorage
{
    string RutaFisica { get; }
    /// <summary>Guarda una imagen validada y devuelve su URL pública relativa (/media/...).</summary>
    Task<string> GuardarImagenAsync(Stream contenido, string nombreOriginal, CancellationToken ct = default);
    void Eliminar(string? urlRelativa);
}

public class DiscoArchivoStorage : IArchivoStorage
{
    private static readonly Dictionary<string, byte[][]> Firmas = new()
    {
        [".jpg"] = [[0xFF, 0xD8, 0xFF]],
        [".png"] = [[0x89, 0x50, 0x4E, 0x47]],
        [".webp"] = [[0x52, 0x49, 0x46, 0x46]],
    };

    private readonly StorageOptions _opt;

    public DiscoArchivoStorage(IOptions<StorageOptions> opt, IHostEnvironment env)
    {
        _opt = opt.Value;
        RutaFisica = Path.IsPathRooted(_opt.Ruta) ? _opt.Ruta : Path.Combine(env.ContentRootPath, _opt.Ruta);
        Directory.CreateDirectory(RutaFisica);
    }

    public string RutaFisica { get; }

    public async Task<string> GuardarImagenAsync(Stream contenido, string nombreOriginal, CancellationToken ct = default)
    {
        var ext = Path.GetExtension(nombreOriginal).ToLowerInvariant();
        if (ext == ".jpeg") ext = ".jpg";
        if (!Firmas.TryGetValue(ext, out var firmas)) throw new InvalidDataException("Formato no permitido (jpg, png, webp).");

        using var ms = new MemoryStream();
        await contenido.CopyToAsync(ms, ct);
        if (ms.Length == 0 || ms.Length > _opt.MaxBytes) throw new InvalidDataException("Archivo vacío o demasiado grande.");
        var bytes = ms.GetBuffer();
        if (!firmas.Any(f => bytes.AsSpan(0, f.Length).SequenceEqual(f))) throw new InvalidDataException("El contenido no corresponde a una imagen válida.");

        var sub = DateTime.UtcNow.ToString("yyyy/MM");
        var dir = Path.Combine(RutaFisica, sub);
        Directory.CreateDirectory(dir);
        var nombre = $"{Guid.NewGuid():N}{ext}";
        await File.WriteAllBytesAsync(Path.Combine(dir, nombre), ms.ToArray(), ct);
        return $"/media/{sub}/{nombre}";
    }

    public void Eliminar(string? urlRelativa)
    {
        if (string.IsNullOrWhiteSpace(urlRelativa) || !urlRelativa.StartsWith("/media/")) return;
        var full = Path.GetFullPath(Path.Combine(RutaFisica, urlRelativa["/media/".Length..]));
        if (full.StartsWith(Path.GetFullPath(RutaFisica)) && File.Exists(full)) File.Delete(full);
    }
}
