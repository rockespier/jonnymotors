using System.Security.Claims;
using JonnyMotors.Api.Auth;
using JonnyMotors.Api.TiempoReal;
using JonnyMotors.Domain.Clientes;
using JonnyMotors.Domain.Common;
using JonnyMotors.Domain.Contenido;
using JonnyMotors.Domain.Ordenes;
using JonnyMotors.Domain.Presupuestos;
using JonnyMotors.Infrastructure.Persistence;
using JonnyMotors.Infrastructure.Servicios;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace JonnyMotors.Api.Endpoints;

/// <summary>Portal de clientes: ingreso con código por correo, mis vehículos, órdenes y aprobación de presupuestos.</summary>
public static class ClienteEndpoints
{
    public const string PoliticaCliente = "Cliente";

    public sealed record SolicitudCodigo(string Email, string? Idioma);
    public sealed record VerificacionCodigo(string Email, string Codigo);
    public sealed record RespuestaPresupuesto(Dictionary<int, bool>? Decisiones, string Firma);

    public static void MapClienteEndpoints(this IEndpointRouteBuilder app)
    {
        var auth = app.MapGroup("/api/cliente/auth").WithTags("Portal cliente");

        // Siempre responde 202: no revela si el correo está registrado.
        auth.MapPost("/codigo", async (SolicitudCodigo req, AppDbContext db, ColaNotificaciones cola, TimeProvider clock) =>
        {
            var email = CodigoAcceso.Normalizar(req.Email);
            if (email.Length is < 5 or > 254 || !email.Contains('@'))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["email"] = ["Correo no válido."] });

            var existe = await db.Clientes.AnyAsync(c => c.Email != null && c.Email.ToLower() == email);
            if (existe)
            {
                var (registro, codigo) = CodigoAcceso.Generar(email, clock.GetUtcNow());
                db.CodigosAcceso.Add(registro);
                await db.SaveChangesAsync();
                await cola.EncolarAsync(new CodigoAccesoSolicitado(email, codigo, req.Idioma == "en" ? "en" : "es"));
            }
            return Results.Accepted();
        }).RequireRateLimiting("login");

        auth.MapPost("/verificar", async (VerificacionCodigo req, AppDbContext db, ITokenService tokens, TimeProvider clock) =>
        {
            var email = CodigoAcceso.Normalizar(req.Email);
            var registro = await db.CodigosAcceso.Where(c => c.Email == email && !c.Usado)
                .OrderByDescending(c => c.CreadoEn).FirstOrDefaultAsync();
            var ok = registro?.Verificar(req.Codigo, clock.GetUtcNow()) == true;
            await db.SaveChangesAsync();
            if (!ok) return Results.Problem("Código incorrecto o vencido.", statusCode: 401);

            var cliente = await db.Clientes.Where(c => c.Email != null && c.Email.ToLower() == email).OrderBy(c => c.Id).FirstAsync();
            var (token, expira) = tokens.CrearCliente(cliente);
            return Results.Ok(new { token, expira, nombre = cliente.NombreCompleto, email = cliente.Email, roles = new[] { "Cliente" } });
        }).RequireRateLimiting("login");

        var g = app.MapGroup("/api/cliente").WithTags("Portal cliente").RequireAuthorization(PoliticaCliente)
            .AddEndpointFilter(FiltroDominio);

        g.MapGet("/yo", async (ClaimsPrincipal u, AppDbContext db) =>
        {
            var cid = TrackingHub.ClienteId(u);
            var c = await db.Clientes.AsNoTracking().Where(x => x.Id == cid)
                .Select(x => new { x.Id, x.Nombres, x.Apellidos, x.Email, x.Telefono1, x.IdiomaPreferido, x.PuntosFidelizacion }).FirstOrDefaultAsync();
            return c is null ? Results.Unauthorized() : Results.Ok(c);
        });

        g.MapPut("/idioma", async (ClaimsPrincipal u, AppDbContext db, string idioma) =>
        {
            var c = await db.Clientes.FindAsync(TrackingHub.ClienteId(u));
            if (c is null) return Results.Unauthorized();
            c.IdiomaPreferido = idioma == "en" ? "en" : "es";
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        g.MapGet("/vehiculos", async (ClaimsPrincipal u, AppDbContext db) =>
        {
            var cid = TrackingHub.ClienteId(u);
            return await db.Vehiculos.AsNoTracking().Where(v => v.ClienteId == cid).OrderBy(v => v.Placa)
                .Select(v => new
                {
                    v.Id, v.Placa, Marca = v.Marca!.Nombre, Modelo = v.Modelo == null ? null : v.Modelo.Nombre, v.Anio, v.Color, v.Kilometraje,
                    Ordenes = db.OrdenesTrabajo.Where(o => o.VehiculoId == v.Id).OrderByDescending(o => o.FechaIngreso)
                        .Select(o => new { o.Id, o.Numero, Estado = o.Estado.ToString(), o.FechaIngreso, o.FechaEntrega }).ToList(),
                }).ToListAsync();
        });

        g.MapGet("/ordenes/{id:int}", async (int id, ClaimsPrincipal u, AppDbContext db) =>
        {
            var cid = TrackingHub.ClienteId(u);
            var ot = await db.OrdenesTrabajo.AsNoTracking().AsSplitQuery()
                .Include(o => o.Vehiculo!).ThenInclude(v => v.Marca)
                .Include(o => o.Vehiculo!).ThenInclude(v => v.Modelo)
                .Include(o => o.Eventos.Where(e => e.VisibleCliente))
                .Include(o => o.Presupuestos.Where(p => p.Estado != EstadoPresupuesto.Borrador)).ThenInclude(p => p.Items)
                .Include(o => o.Presupuestos.Where(p => p.Estado != EstadoPresupuesto.Borrador)).ThenInclude(p => p.Ajustes)
                .FirstOrDefaultAsync(o => o.Id == id && o.Vehiculo!.ClienteId == cid);
            if (ot is null) return Results.NotFound();
            return Results.Ok(new
            {
                ot.Id, ot.Numero, Estado = ot.Estado.ToString(), ot.TokenTracking, ot.FechaIngreso, ot.FechaEstimadaEntrega, ot.FechaEntrega,
                ot.KilometrajeIngreso, ot.InformeTecnico,
                Vehiculo = new { ot.Vehiculo!.Placa, Marca = ot.Vehiculo.Marca!.Nombre, Modelo = ot.Vehiculo.Modelo?.Nombre, ot.Vehiculo.Color },
                Pasos = Vistas.Pasos,
                Eventos = ot.Eventos.OrderBy(e => e.CreadoEn).Select(Vistas.Evento),
                Presupuestos = ot.Presupuestos.OrderByDescending(p => p.Version).Select(Vistas.Presupuesto),
            });
        });

        g.MapPost("/presupuestos/{id:int}/responder", async (int id, RespuestaPresupuesto req, ClaimsPrincipal u, HttpContext http,
            AppDbContext db, ColaNotificaciones cola, ITiempoReal rt) =>
        {
            var cid = TrackingHub.ClienteId(u);
            var p = await db.Presupuestos.Include(x => x.Items).Include(x => x.Ajustes).FirstOrDefaultAsync(x => x.Id == id);
            if (p is null) return Results.NotFound();
            var ot = await db.OrdenesTrabajo.Include(o => o.Presupuestos).Include(o => o.Vehiculo)
                .FirstOrDefaultAsync(o => o.Id == p.OrdenTrabajoId && o.Vehiculo!.ClienteId == cid);
            if (ot is null) return Results.NotFound();

            p.Responder(req.Decisiones ?? [], req.Firma, http.Connection.RemoteIpAddress?.ToString());
            OTEvento? ev = null;
            if (p.EstaAprobado && ot.Estado == EstadoOT.PresupuestoEnviado)
                ev = ot.CambiarEstado(EstadoOT.Aprobado, u.FindFirstValue(ClaimTypes.NameIdentifier),
                    $"Presupuesto {p.Numero} aprobado por {p.FirmaNombre}.");
            await db.SaveChangesAsync();

            await cola.EncolarAsync(new PresupuestoRespondido(p.Id));
            if (ev is not null) await cola.EncolarAsync(new OrdenActualizada(ot.Id, ev.Id));
            await rt.OrdenActualizadaAsync(ot.Id, ot.Numero, ot.Estado.ToString());
            return Results.Ok(Vistas.Presupuesto(p));
        });

        g.MapGet("/push/clave", (IOptions<PushOptions> o) => Results.Ok(new { publicKey = o.Value.PublicKey }));
        g.MapPost("/push/suscripciones", async (AdminEndpoints.SuscripcionDto d, ClaimsPrincipal u, AppDbContext db) =>
        {
            var s = await db.SuscripcionesPush.FirstOrDefaultAsync(x => x.Endpoint == d.Endpoint);
            if (s is null) db.SuscripcionesPush.Add(s = new SuscripcionPush { Endpoint = d.Endpoint, P256dh = d.Keys.P256dh, Auth = d.Keys.Auth });
            s.P256dh = d.Keys.P256dh; s.Auth = d.Keys.Auth; s.Rol = "Cliente";
            s.UsuarioId = $"cliente:{TrackingHub.ClienteId(u)}";
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }

    /// <summary>Reglas del dominio violadas → 400 con el mensaje (no 500).</summary>
    public static async ValueTask<object?> FiltroDominio(EndpointFilterInvocationContext ctx, EndpointFilterDelegate next)
    {
        try { return await next(ctx); }
        catch (DomainException ex) { return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest); }
    }
}
