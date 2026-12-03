using JonnyMotors.Domain.Citas;
using JonnyMotors.Domain.Common;
using JonnyMotors.Domain.Ordenes;
using JonnyMotors.Infrastructure.Persistence;
using JonnyMotors.Infrastructure.Servicios;
using Microsoft.Extensions.Options;
using Microsoft.EntityFrameworkCore;

namespace JonnyMotors.Api.Endpoints;

public static class PublicEndpoints
{
    public static void MapPublicEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/public").WithTags("Público");

        g.MapGet("/categorias", async (AppDbContext db, string? lang) =>
        {
            var en = EsIngles(lang);
            return await db.CategoriasServicio.AsNoTracking().Where(c => c.Publicada).OrderBy(c => c.Orden)
                .Select(c => new { c.Slug, Nombre = en ? c.NombreEn : c.NombreEs, Descripcion = en ? c.DescripcionEn : c.DescripcionEs, c.ImagenUrl })
                .ToListAsync();
        });

        g.MapGet("/servicios", async (AppDbContext db, string? lang, string? categoria) =>
        {
            var en = EsIngles(lang);
            var q = db.Servicios.AsNoTracking().Where(s => s.Activo && s.ReservableOnline && s.PaqueteId == null);
            if (!string.IsNullOrWhiteSpace(categoria)) q = q.Where(s => s.Categoria!.Slug == categoria);
            return await q.OrderBy(s => s.Orden)
                .Select(s => new
                {
                    s.Id, Nombre = en ? s.NombreEn : s.NombreEs, Descripcion = en ? s.DescripcionEn : s.DescripcionEs,
                    Categoria = s.Categoria == null ? null : s.Categoria.Slug, s.Precio, s.PrecioHasta, Moneda = s.Moneda.ToString(), s.DuracionMinutos,
                })
                .ToListAsync();
        });

        g.MapGet("/marcas", async (AppDbContext db, string? lang) =>
        {
            var en = EsIngles(lang);
            return await db.Marcas.AsNoTracking().Where(m => m.Destacada).OrderBy(m => m.Nombre)
                .Select(m => new { m.Slug, m.Nombre, m.LogoUrl, Descripcion = en ? m.DescripcionEn : m.DescripcionEs })
                .ToListAsync();
        });

        g.MapGet("/testimonios", async (AppDbContext db, string? lang) =>
        {
            var en = EsIngles(lang);
            return await db.Testimonios.AsNoTracking().Where(t => t.Publicado).OrderBy(t => t.Orden)
                .Select(t => new { t.Autor, t.Vehiculo, Texto = en && t.TextoEn != null ? t.TextoEn : t.TextoEs, t.Calificacion, t.FotoUrl })
                .ToListAsync();
        });

        g.MapGet("/casos", async (AppDbContext db, string? lang) =>
        {
            var en = EsIngles(lang);
            return await db.CasosAntesDespues.AsNoTracking().Where(c => c.Publicado).OrderBy(c => c.Orden)
                .Select(c => new { c.Id, Titulo = en ? c.TituloEn : c.TituloEs, c.MarcaModelo, c.ImagenAntes, c.ImagenDespues })
                .ToListAsync();
        });

        g.MapGet("/disponibilidad", async (DateOnly fecha, IAgendaService agenda) =>
            (await agenda.SlotsAsync(fecha)).Select(s => new { inicio = s.Inicio, s.Libres }));

        g.MapGet("/cotizacion", async (int servicioId, string segmento, AppDbContext db, IOptions<TallerOptions> taller) =>
        {
            if (!taller.Value.FactoresSegmento.TryGetValue(segmento, out var factor))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["segmento"] = ["Segmento inválido."] });
            var s = await db.Servicios.AsNoTracking().FirstOrDefaultAsync(x => x.Id == servicioId && x.Activo && x.ReservableOnline);
            if (s is null) return Results.NotFound();
            static decimal R(decimal v) => Math.Round(v / 10m, MidpointRounding.AwayFromZero) * 10m; // múltiplos de 10
            return Results.Ok(new { desde = R(s.Precio * factor), hasta = R((s.PrecioHasta ?? s.Precio) * factor), moneda = s.Moneda.ToString() });
        });

        g.MapPost("/citas", async (SolicitudCita req, AppDbContext db, TimeProvider clock, IAgendaService agenda, ColaNotificaciones cola) =>
        {
            var errores = req.Validar(clock.GetUtcNow());
            if (errores.Count > 0) return Results.ValidationProblem(errores);
            if (!await agenda.HayCupoAsync(req.FechaHora))
                return Results.ValidationProblem(new Dictionary<string, string[]> { [nameof(req.FechaHora)] = ["Ese horario ya no está disponible. Elige otro."] });
            if (req.ServicioId is not null && !await db.Servicios.AnyAsync(s => s.Id == req.ServicioId && s.Activo && s.ReservableOnline))
                return Results.ValidationProblem(new Dictionary<string, string[]> { [nameof(req.ServicioId)] = ["Servicio no válido."] });

            var cita = new Cita
            {
                FechaHora = req.FechaHora, Nombre = req.Nombre.Trim(), Telefono = req.Telefono.Trim(),
                Email = req.Email?.Trim(), Placa = req.Placa?.Trim().ToUpperInvariant(), MarcaModelo = req.MarcaModelo,
                ServicioId = req.ServicioId, Comentario = req.Comentario, Idioma = EsIngles(req.Idioma) ? "en" : "es",
                EsInspeccion = req.EsInspeccion,
            };
            db.Citas.Add(cita);
            await db.SaveChangesAsync();
            await cola.EncolarCitaCreadaAsync(cita.Id);
            return Results.Created($"/api/citas/{cita.Id}", new { cita.Id, Estado = cita.Estado.ToString() });
        }).RequireRateLimiting("publico");

        // Tracking público: requiere número de OT + token (evita enumerar órdenes).
        g.MapGet("/track/{numero}", async (string numero, string t, AppDbContext db, string? lang) =>
        {
            var ot = await db.OrdenesTrabajo.AsNoTracking()
                .Include(o => o.Vehiculo!).ThenInclude(v => v.Marca)
                .Include(o => o.Vehiculo!).ThenInclude(v => v.Modelo)
                .Include(o => o.Eventos.Where(e => e.VisibleCliente).OrderBy(e => e.CreadoEn))
                .FirstOrDefaultAsync(o => o.Numero == numero.ToUpper() && o.TokenTracking == t);
            if (ot is null) return Results.NotFound();

            return Results.Ok(new
            {
                ot.Numero,
                Estado = ot.Estado.ToString(),
                Vehiculo = new { ot.Vehiculo!.Placa, Marca = ot.Vehiculo.Marca!.Nombre, Modelo = ot.Vehiculo.Modelo?.Nombre, ot.Vehiculo.Color },
                ot.FechaIngreso,
                ot.FechaEstimadaEntrega,
                ot.FechaEntrega,
                Pasos = Enum.GetValues<EstadoOT>().Where(e => e != EstadoOT.Cancelado).Select(e => e.ToString()),
                Eventos = ot.Eventos.Select(e => new { Estado = e.Estado.ToString(), e.Nota, e.Foto, Fecha = e.CreadoEn }),
                PresupuestoPendiente = await db.Presupuestos.AnyAsync(p => p.OrdenTrabajoId == ot.Id && p.Estado == Domain.Presupuestos.EstadoPresupuesto.Enviado),
            });
        }).RequireRateLimiting("publico");
    }

    private static bool EsIngles(string? lang) => lang?.StartsWith("en", StringComparison.OrdinalIgnoreCase) == true;
}

public sealed record SolicitudCita(
    DateTimeOffset FechaHora, string Nombre, string Telefono, string? Email, string? Placa,
    string? MarcaModelo, int? ServicioId, string? Comentario, string? Idioma, bool EsInspeccion)
{
    public Dictionary<string, string[]> Validar(DateTimeOffset ahora)
    {
        var e = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(Nombre) || Nombre.Length > 120) e[nameof(Nombre)] = ["Nombre requerido (máx. 120)."];
        if (string.IsNullOrWhiteSpace(Telefono) || Telefono.Count(char.IsDigit) < 7) e[nameof(Telefono)] = ["Teléfono inválido."];
        if (Email is { Length: > 0 } && (!Email.Contains('@') || Email.Length > 200)) e[nameof(Email)] = ["Email inválido."];
        if (Placa?.Length > 12) e[nameof(Placa)] = ["Placa inválida."];
        if (MarcaModelo?.Length > 120) e[nameof(MarcaModelo)] = ["Demasiado largo."];
        if (!EsInspeccion && ServicioId is null) e[nameof(ServicioId)] = ["Elige un servicio."];
        if (FechaHora < ahora) e[nameof(FechaHora)] = ["La fecha debe ser futura."];
        if (Comentario?.Length > 2000) e[nameof(Comentario)] = ["Comentario demasiado largo."];
        return e;
    }
}
