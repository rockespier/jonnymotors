using JonnyMotors.Domain.Contenido;
using Microsoft.EntityFrameworkCore;

namespace JonnyMotors.Infrastructure.Persistence;

public interface ICorrelativoService
{
    /// <summary>Devuelve el siguiente número, p. ej. "OT-2026-00001". Seguro ante concurrencia.</summary>
    Task<string> SiguienteAsync(string serie, CancellationToken ct = default);
}

public class CorrelativoService(AppDbContext db, TimeProvider clock) : ICorrelativoService
{
    public async Task<string> SiguienteAsync(string serie, CancellationToken ct = default)
    {
        var anio = clock.GetUtcNow().Year;
        // UPSERT atómico en PostgreSQL: evita números duplicados con peticiones simultáneas.
        var ultimo = await db.Database.SqlQuery<int>($"""
            INSERT INTO correlativos (serie, anio, ultimo) VALUES ({serie}, {anio}, 1)
            ON CONFLICT (serie, anio) DO UPDATE SET ultimo = correlativos.ultimo + 1
            RETURNING ultimo AS "Value"
            """).ToListAsync(ct);
        return $"{serie}-{anio}-{ultimo[0]:D5}";
    }
}
