using System.Security.Claims;
using JonnyMotors.Domain.Catalogo;
using JonnyMotors.Domain.Citas;
using JonnyMotors.Domain.Common;
using JonnyMotors.Domain.Contenido;
using JonnyMotors.Infrastructure.Persistence;
using JonnyMotors.Infrastructure.Servicios;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace JonnyMotors.Api.Endpoints;

public static class AdminEndpoints
{
    public const string PoliticaStaff = "Staff";

    public sealed record CambioEstadoCita(EstadoCita Estado);
    public sealed record TestimonioDto(string Autor, string? Vehiculo, string TextoEs, string? TextoEn, int Calificacion, string? FotoUrl, bool Publicado, int Orden);
    public sealed record CasoDto(string TituloEs, string TituloEn, string? MarcaModelo, bool Publicado, int Orden);
    public sealed record ServicioDto(string? Codigo, string NombreEs, string NombreEn, string? DescripcionEs, string? DescripcionEn,
        TipoServicio Tipo, int? CategoriaId, decimal Precio, decimal? PrecioHasta, Moneda Moneda, bool ReservableOnline, int? DuracionMinutos, int Orden, bool Activo, int? PaqueteId = null);
    public sealed record SuscripcionDto(string Endpoint, ClavesDto Keys);
    public sealed record ClavesDto(string P256dh, string Auth);

    public static void MapAdminEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/admin").WithTags("Admin").RequireAuthorization(PoliticaStaff);

        // ---------- Citas ----------
        g.MapGet("/citas", async (AppDbContext db, DateTimeOffset? desde, DateTimeOffset? hasta, EstadoCita? estado) =>
        {
            var q = db.Citas.AsNoTracking().AsQueryable();
            if (desde is not null) q = q.Where(c => c.FechaHora >= desde);
            if (hasta is not null) q = q.Where(c => c.FechaHora < hasta);
            if (estado is not null) q = q.Where(c => c.Estado == estado);
            return await q.OrderBy(c => c.FechaHora).Take(500)
                .Select(c => new
                {
                    c.Id, c.FechaHora, Estado = c.Estado.ToString(), c.Nombre, c.Telefono, c.Email, c.Placa, c.MarcaModelo,
                    c.Comentario, c.EsInspeccion, c.Idioma, c.CreadoEn,
                    Servicio = db.Servicios.Where(s => s.Id == c.ServicioId).Select(s => s.NombreEs).FirstOrDefault(),
                }).ToListAsync();
        });

        g.MapPatch("/citas/{id:int}", async (int id, CambioEstadoCita req, AppDbContext db) =>
        {
            var c = await db.Citas.FindAsync(id);
            if (c is null) return Results.NotFound();
            c.Estado = req.Estado;
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        // ---------- Testimonios (solo reales, aprobados por el taller) ----------
        g.MapGet("/testimonios", (AppDbContext db) => db.Testimonios.AsNoTracking().OrderBy(t => t.Orden).ToListAsync());
        g.MapPost("/testimonios", async (TestimonioDto d, AppDbContext db) =>
        {
            if (Validar(d) is { } err) return err;
            var t = new Testimonio { Autor = d.Autor, TextoEs = d.TextoEs };
            Aplicar(t, d);
            db.Testimonios.Add(t);
            await db.SaveChangesAsync();
            return Results.Created($"/api/admin/testimonios/{t.Id}", t);
        });
        g.MapPut("/testimonios/{id:int}", async (int id, TestimonioDto d, AppDbContext db) =>
        {
            if (Validar(d) is { } err) return err;
            var t = await db.Testimonios.FindAsync(id);
            if (t is null) return Results.NotFound();
            Aplicar(t, d);
            await db.SaveChangesAsync();
            return Results.Ok(t);
        });
        g.MapDelete("/testimonios/{id:int}", async (int id, AppDbContext db) =>
            await db.Testimonios.Where(t => t.Id == id).ExecuteDeleteAsync() > 0 ? Results.NoContent() : Results.NotFound());

        // ---------- Casos antes/después ----------
        g.MapGet("/casos", (AppDbContext db) => db.CasosAntesDespues.AsNoTracking().OrderBy(c => c.Orden).ToListAsync());
        g.MapPost("/casos", async (HttpRequest http, AppDbContext db, IArchivoStorage storage) =>
        {
            var form = await http.ReadFormAsync();
            var antes = form.Files["antes"];
            var despues = form.Files["despues"];
            if (antes is null || despues is null) return Results.ValidationProblem(new Dictionary<string, string[]> { ["imagenes"] = ["Se requieren las fotos de antes y después."] });
            if (string.IsNullOrWhiteSpace(form["tituloEs"])) return Results.ValidationProblem(new Dictionary<string, string[]> { ["tituloEs"] = ["Título requerido."] });
            try
            {
                var caso = new CasoAntesDespues
                {
                    TituloEs = form["tituloEs"].ToString(), TituloEn = string.IsNullOrWhiteSpace(form["tituloEn"]) ? form["tituloEs"].ToString() : form["tituloEn"].ToString(),
                    MarcaModelo = string.IsNullOrWhiteSpace(form["marcaModelo"]) ? null : form["marcaModelo"].ToString(), Publicado = form["publicado"] == "true", Orden = int.TryParse(form["orden"], out var o) ? o : 0,
                    ImagenAntes = await storage.GuardarImagenAsync(antes.OpenReadStream(), antes.FileName),
                    ImagenDespues = await storage.GuardarImagenAsync(despues.OpenReadStream(), despues.FileName),
                };
                db.CasosAntesDespues.Add(caso);
                await db.SaveChangesAsync();
                return Results.Created($"/api/admin/casos/{caso.Id}", caso);
            }
            catch (InvalidDataException ex)
            {
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["imagenes"] = [ex.Message] });
            }
        }).DisableAntiforgery();
        g.MapPut("/casos/{id:int}", async (int id, CasoDto d, AppDbContext db) =>
        {
            var c = await db.CasosAntesDespues.FindAsync(id);
            if (c is null) return Results.NotFound();
            c.TituloEs = d.TituloEs; c.TituloEn = d.TituloEn; c.MarcaModelo = d.MarcaModelo; c.Publicado = d.Publicado; c.Orden = d.Orden;
            await db.SaveChangesAsync();
            return Results.Ok(c);
        });
        g.MapDelete("/casos/{id:int}", async (int id, AppDbContext db, IArchivoStorage storage) =>
        {
            var c = await db.CasosAntesDespues.FindAsync(id);
            if (c is null) return Results.NotFound();
            db.Remove(c);
            await db.SaveChangesAsync();
            storage.Eliminar(c.ImagenAntes);
            storage.Eliminar(c.ImagenDespues);
            return Results.NoContent();
        });

        // ---------- Imagen suelta (foto de testimonio, etc.) ----------
        g.MapPost("/media", async (IFormFile archivo, IArchivoStorage storage) =>
        {
            try { return Results.Ok(new { url = await storage.GuardarImagenAsync(archivo.OpenReadStream(), archivo.FileName) }); }
            catch (InvalidDataException ex) { return Results.ValidationProblem(new Dictionary<string, string[]> { ["archivo"] = [ex.Message] }); }
        }).DisableAntiforgery();

        // ---------- Catálogo de servicios ----------
        g.MapGet("/categorias", (AppDbContext db) => db.CategoriasServicio.AsNoTracking().OrderBy(c => c.Orden).ToListAsync());
        g.MapGet("/servicios", (AppDbContext db) => db.Servicios.AsNoTracking().OrderBy(s => s.Orden).ThenBy(s => s.NombreEs).ToListAsync());
        g.MapPost("/servicios", async (ServicioDto d, AppDbContext db) =>
        {
            if (ValidarServicio(d) is { } err) return err;
            var s = new Servicio { NombreEs = d.NombreEs, NombreEn = d.NombreEn };
            Aplicar(s, d);
            db.Servicios.Add(s);
            await db.SaveChangesAsync();
            return Results.Created($"/api/admin/servicios/{s.Id}", s);
        });
        g.MapPut("/servicios/{id:int}", async (int id, ServicioDto d, AppDbContext db) =>
        {
            if (ValidarServicio(d) is { } err) return err;
            var s = await db.Servicios.FindAsync(id);
            if (s is null) return Results.NotFound();
            Aplicar(s, d);
            await db.SaveChangesAsync();
            return Results.Ok(s);
        });

        // ---------- Web Push del staff ----------
        g.MapGet("/push/clave", (IOptions<PushOptions> o) => Results.Ok(new { publicKey = o.Value.PublicKey }));
        g.MapPost("/push/suscripciones", async (SuscripcionDto d, AppDbContext db, ClaimsPrincipal user) =>
        {
            var rol = user.IsInRole("Admin") ? "Admin" : "Recepcion";
            var s = await db.SuscripcionesPush.FirstOrDefaultAsync(x => x.Endpoint == d.Endpoint);
            if (s is null) db.SuscripcionesPush.Add(s = new SuscripcionPush { Endpoint = d.Endpoint, P256dh = d.Keys.P256dh, Auth = d.Keys.Auth });
            s.P256dh = d.Keys.P256dh; s.Auth = d.Keys.Auth; s.Rol = rol;
            s.UsuarioId = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub");
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }

    private static IResult? Validar(TestimonioDto d)
    {
        var e = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(d.Autor)) e["autor"] = ["Autor requerido."];
        if (string.IsNullOrWhiteSpace(d.TextoEs)) e["textoEs"] = ["Texto requerido."];
        if (d.Calificacion is < 1 or > 5) e["calificacion"] = ["Entre 1 y 5."];
        return e.Count > 0 ? Results.ValidationProblem(e) : null;
    }

    private static void Aplicar(Testimonio t, TestimonioDto d)
    {
        t.Autor = d.Autor.Trim(); t.Vehiculo = d.Vehiculo; t.TextoEs = d.TextoEs.Trim(); t.TextoEn = d.TextoEn;
        t.Calificacion = d.Calificacion; t.FotoUrl = d.FotoUrl; t.Publicado = d.Publicado; t.Orden = d.Orden;
    }

    private static IResult? ValidarServicio(ServicioDto d)
    {
        var e = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(d.NombreEs)) e["nombreEs"] = ["Nombre requerido."];
        if (string.IsNullOrWhiteSpace(d.NombreEn)) e["nombreEn"] = ["Nombre en inglés requerido."];
        if (d.Precio < 0) e["precio"] = ["No puede ser negativo."];
        if (d.PrecioHasta is not null && d.PrecioHasta < d.Precio) e["precioHasta"] = ["Debe ser mayor o igual al precio."];
        return e.Count > 0 ? Results.ValidationProblem(e) : null;
    }

    private static void Aplicar(Servicio s, ServicioDto d)
    {
        s.Codigo = string.IsNullOrWhiteSpace(d.Codigo) ? null : d.Codigo.Trim();
        s.NombreEs = d.NombreEs.Trim(); s.NombreEn = d.NombreEn.Trim(); s.DescripcionEs = d.DescripcionEs; s.DescripcionEn = d.DescripcionEn;
        s.Tipo = d.Tipo; s.CategoriaId = d.CategoriaId; s.Precio = d.Precio; s.PrecioHasta = d.PrecioHasta; s.Moneda = d.Moneda;
        s.ReservableOnline = d.ReservableOnline; s.DuracionMinutos = d.DuracionMinutos; s.Orden = d.Orden; s.Activo = d.Activo;
        s.PaqueteId = d.PaqueteId == s.Id ? null : d.PaqueteId;
    }
}
