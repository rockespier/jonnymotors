using System.Text.Json;
using System.Threading.Channels;
using JonnyMotors.Domain.Citas;
using JonnyMotors.Infrastructure.Persistence;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using MimeKit;
using WebPush;

namespace JonnyMotors.Infrastructure.Servicios;

public interface IEmailSender
{
    Task EnviarAsync(string para, string asunto, string html, CancellationToken ct = default);
}

public class SmtpEmailSender(IOptions<EmailOptions> opt, ILogger<SmtpEmailSender> log) : IEmailSender
{
    public async Task EnviarAsync(string para, string asunto, string html, CancellationToken ct = default)
    {
        var o = opt.Value;
        if (string.IsNullOrWhiteSpace(o.Host))
        {
            log.LogInformation("Email (SMTP no configurado) para {Para}: {Asunto}", para, asunto);
            return;
        }
        var msg = new MimeMessage();
        msg.From.Add(MailboxAddress.Parse(o.Remitente));
        foreach (var p in para.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            msg.To.Add(MailboxAddress.Parse(p));
        msg.Subject = asunto;
        msg.Body = new BodyBuilder { HtmlBody = html }.ToMessageBody();

        using var smtp = new SmtpClient();
        await smtp.ConnectAsync(o.Host, o.Port, SecureSocketOptions.StartTlsWhenAvailable, ct);
        if (!string.IsNullOrWhiteSpace(o.Usuario)) await smtp.AuthenticateAsync(o.Usuario, o.Password, ct);
        await smtp.SendAsync(new MailKit.SendRequest(msg), ct);
        await smtp.DisconnectAsync(true, ct);
    }
}

public interface IPushSender
{
    Task EnviarARolAsync(string rol, string titulo, string cuerpo, string url, CancellationToken ct = default);
    /// <summary>Envía a las suscripciones de un usuario (clientes: "cliente:{id}").</summary>
    Task EnviarAUsuarioAsync(string usuarioId, string titulo, string cuerpo, string url, CancellationToken ct = default);
}

public class WebPushSender(AppDbContext db, IOptions<PushOptions> opt, ILogger<WebPushSender> log) : IPushSender
{
    public Task EnviarARolAsync(string rol, string titulo, string cuerpo, string url, CancellationToken ct = default) =>
        EnviarAsync(db.Set<Domain.Contenido.SuscripcionPush>().Where(s => s.Rol == rol), rol, titulo, cuerpo, url, ct);

    public Task EnviarAUsuarioAsync(string usuarioId, string titulo, string cuerpo, string url, CancellationToken ct = default) =>
        EnviarAsync(db.Set<Domain.Contenido.SuscripcionPush>().Where(s => s.UsuarioId == usuarioId), usuarioId, titulo, cuerpo, url, ct);

    private async Task EnviarAsync(IQueryable<Domain.Contenido.SuscripcionPush> destino, string a, string titulo, string cuerpo, string url, CancellationToken ct)
    {
        var o = opt.Value;
        if (string.IsNullOrWhiteSpace(o.PublicKey) || string.IsNullOrWhiteSpace(o.PrivateKey))
        {
            log.LogInformation("Push (VAPID no configurado) a {Destino}: {Titulo}", a, titulo);
            return;
        }
        var client = new WebPushClient();
        var vapid = new VapidDetails(o.Subject, o.PublicKey, o.PrivateKey);
        // Formato que entiende @angular/service-worker (SwPush)
        var payload = JsonSerializer.Serialize(new
        {
            notification = new
            {
                title = titulo, body = cuerpo, icon = "assets/brand/icon-192.png",
                data = new { onActionClick = new { @default = new { operation = "navigateLastFocusedOrOpen", url } } },
            },
        });

        foreach (var s in await destino.ToListAsync(ct))
        {
            try
            {
                await client.SendNotificationAsync(new PushSubscription(s.Endpoint, s.P256dh, s.Auth), payload, vapid, ct);
            }
            catch (WebPushException ex) when (ex.StatusCode is System.Net.HttpStatusCode.Gone or System.Net.HttpStatusCode.NotFound)
            {
                db.Remove(s); // suscripción vencida
            }
            catch (Exception ex)
            {
                log.LogWarning(ex, "No se pudo enviar push a {Endpoint}", s.Endpoint);
            }
        }
        await db.SaveChangesAsync(ct);
    }
}

/// <summary>Eventos que generan correo o push. Se procesan en segundo plano.</summary>
public abstract record EventoNotificacion;
public sealed record CitaCreada(int CitaId) : EventoNotificacion;
public sealed record CodigoAccesoSolicitado(string Email, string Codigo, string Idioma) : EventoNotificacion;
/// <summary>Cambio de estado o avance visible para el cliente.</summary>
public sealed record OrdenActualizada(int OrdenId, int EventoId) : EventoNotificacion;
public sealed record PresupuestoEnviado(int PresupuestoId) : EventoNotificacion;
public sealed record PresupuestoRespondido(int PresupuestoId) : EventoNotificacion;

/// <summary>Cola en memoria: las notificaciones no retrasan la respuesta HTTP.</summary>
public sealed class ColaNotificaciones
{
    private readonly Channel<EventoNotificacion> _canal = Channel.CreateBounded<EventoNotificacion>(new BoundedChannelOptions(1000) { FullMode = BoundedChannelFullMode.DropOldest });
    public ValueTask EncolarAsync(EventoNotificacion e) => _canal.Writer.WriteAsync(e);
    public ValueTask EncolarCitaCreadaAsync(int citaId) => EncolarAsync(new CitaCreada(citaId));
    internal ChannelReader<EventoNotificacion> Eventos => _canal.Reader;
}

public class NotificacionesWorker(ColaNotificaciones cola, IServiceScopeFactory scopes, ILogger<NotificacionesWorker> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var ev in cola.Eventos.ReadAllAsync(stoppingToken))
        {
            try
            {
                using var scope = scopes.CreateScope();
                var sp = scope.ServiceProvider;
                await (ev switch
                {
                    CitaCreada c => NotificarCitaAsync(sp, c.CitaId, stoppingToken),
                    CodigoAccesoSolicitado c => EnviarCodigoAsync(sp, c, stoppingToken),
                    OrdenActualizada o => NotificarOrdenAsync(sp, o, stoppingToken),
                    PresupuestoEnviado p => NotificarPresupuestoEnviadoAsync(sp, p.PresupuestoId, stoppingToken),
                    PresupuestoRespondido p => NotificarPresupuestoRespondidoAsync(sp, p.PresupuestoId, stoppingToken),
                    _ => Task.CompletedTask,
                });
            }
            catch (Exception ex)
            {
                log.LogError(ex, "Error procesando la notificación {Evento}", ev);
            }
        }
    }

    private static async Task NotificarCitaAsync(IServiceProvider sp, int citaId, CancellationToken ct)
    {
        var db = sp.GetRequiredService<AppDbContext>();
        var email = sp.GetRequiredService<IEmailSender>();
        var push = sp.GetRequiredService<IPushSender>();
        var agenda = sp.GetRequiredService<IAgendaService>();
        var taller = sp.GetRequiredService<IOptions<TallerOptions>>().Value;
        var emailOpt = sp.GetRequiredService<IOptions<EmailOptions>>().Value;

        var cita = await db.Citas.AsNoTracking().FirstOrDefaultAsync(c => c.Id == citaId, ct);
        if (cita is null) return;
        var servicio = cita.ServicioId is null ? null
            : await db.Servicios.AsNoTracking().Where(s => s.Id == cita.ServicioId).Select(s => cita.Idioma == "en" ? s.NombreEn : s.NombreEs).FirstOrDefaultAsync(ct);

        var local = TimeZoneInfo.ConvertTime(cita.FechaHora, agenda.Zona);
        var en = cita.Idioma == "en";
        var cuando = local.ToString(en ? "dddd, MMMM d 'at' HH:mm" : "dddd d 'de' MMMM, HH:mm", new System.Globalization.CultureInfo(en ? "en-US" : "es-PE"));
        var tipo = cita.EsInspeccion ? (en ? "Inspection" : "Inspección") : servicio ?? (en ? "Service" : "Servicio");

        if (!string.IsNullOrWhiteSpace(cita.Email))
        {
            var asunto = en ? $"We received your booking — {cuando}" : $"Recibimos tu solicitud de cita — {cuando}";
            var html = Plantillas.ConfirmacionCliente(en, cita.Nombre, tipo, cuando, cita.Placa);
            await email.EnviarAsync(cita.Email, asunto, html, ct);
        }
        if (!string.IsNullOrWhiteSpace(emailOpt.NotificarA))
            await email.EnviarAsync(emailOpt.NotificarA, $"Nueva cita: {cita.Nombre} — {cuando}", Plantillas.AvisoTaller(cita, tipo, cuando), ct);

        await push.EnviarARolAsync("Recepcion", "Nueva cita", $"{cita.Nombre} · {tipo} · {cuando}", $"{taller.UrlAdmin}/citas", ct);
        await push.EnviarARolAsync("Admin", "Nueva cita", $"{cita.Nombre} · {tipo} · {cuando}", $"{taller.UrlAdmin}/citas", ct);
    }

    private static Task EnviarCodigoAsync(IServiceProvider sp, CodigoAccesoSolicitado c, CancellationToken ct)
    {
        var en = c.Idioma == "en";
        return sp.GetRequiredService<IEmailSender>().EnviarAsync(c.Email,
            en ? $"Your Jonny Motors access code: {c.Codigo}" : $"Tu código de acceso a Jonny Motors: {c.Codigo}",
            Plantillas.Codigo(en, c.Codigo), ct);
    }

    private sealed record DatosOrden(int Id, string Numero, string Token, string Placa, int ClienteId, string? Email, string Idioma, string Nombre);

    private static Task<DatosOrden?> DatosOrdenAsync(AppDbContext db, int ordenId, CancellationToken ct) =>
        db.OrdenesTrabajo.AsNoTracking().Where(o => o.Id == ordenId)
            .Select(o => new DatosOrden(o.Id, o.Numero, o.TokenTracking, o.Vehiculo!.Placa, o.Vehiculo.ClienteId,
                o.Vehiculo.Cliente!.Email, o.Vehiculo.Cliente.IdiomaPreferido, o.Vehiculo.Cliente.Nombres))
            .FirstOrDefaultAsync(ct);

    private static async Task NotificarOrdenAsync(IServiceProvider sp, OrdenActualizada o, CancellationToken ct)
    {
        var db = sp.GetRequiredService<AppDbContext>();
        var taller = sp.GetRequiredService<IOptions<TallerOptions>>().Value;
        var ev = await db.OTEventos.AsNoTracking().FirstOrDefaultAsync(e => e.Id == o.EventoId && e.VisibleCliente, ct);
        var d = await DatosOrdenAsync(db, o.OrdenId, ct);
        if (ev is null || d is null) return;
        var en = d.Idioma == "en";
        var estado = Plantillas.Estado(ev.Estado, en);
        var url = $"{taller.UrlPortal}/track/{d.Numero}?t={d.Token}";
        var titulo = en ? $"{d.Placa}: {estado}" : $"{d.Placa}: {estado}";
        var cuerpo = ev.Nota ?? (en ? "Your car's status was updated." : "Actualizamos el estado de tu auto.");

        await sp.GetRequiredService<IPushSender>().EnviarAUsuarioAsync($"cliente:{d.ClienteId}", titulo, cuerpo, $"{taller.UrlPortal}/ordenes/{d.Id}", ct);
        if (!string.IsNullOrWhiteSpace(d.Email))
            await sp.GetRequiredService<IEmailSender>().EnviarAsync(d.Email, $"{titulo} — {d.Numero}", Plantillas.EstadoOrden(en, d.Nombre, d.Placa, estado, ev.Nota, url), ct);
    }

    private static async Task NotificarPresupuestoEnviadoAsync(IServiceProvider sp, int presupuestoId, CancellationToken ct)
    {
        var db = sp.GetRequiredService<AppDbContext>();
        var taller = sp.GetRequiredService<IOptions<TallerOptions>>().Value;
        var p = await db.Presupuestos.AsNoTracking().Include(x => x.Items).Include(x => x.Ajustes).FirstOrDefaultAsync(x => x.Id == presupuestoId, ct);
        if (p is null) return;
        var d = await DatosOrdenAsync(db, p.OrdenTrabajoId, ct);
        if (d is null) return;
        var en = d.Idioma == "en";
        var url = $"{taller.UrlPortal}/ordenes/{d.Id}";
        var total = $"{(p.Moneda == Domain.Common.Moneda.USD ? "US$" : "S/")} {p.Total:N2}";
        var titulo = en ? $"Estimate ready for {d.Placa}" : $"Presupuesto listo para {d.Placa}";

        await sp.GetRequiredService<IPushSender>().EnviarAUsuarioAsync($"cliente:{d.ClienteId}", titulo, total, url, ct);
        if (!string.IsNullOrWhiteSpace(d.Email))
            await sp.GetRequiredService<IEmailSender>().EnviarAsync(d.Email, $"{titulo} — {p.Numero}", Plantillas.PresupuestoListo(en, d.Nombre, d.Placa, total, url), ct);
    }

    private static async Task NotificarPresupuestoRespondidoAsync(IServiceProvider sp, int presupuestoId, CancellationToken ct)
    {
        var db = sp.GetRequiredService<AppDbContext>();
        var taller = sp.GetRequiredService<IOptions<TallerOptions>>().Value;
        var emailOpt = sp.GetRequiredService<IOptions<EmailOptions>>().Value;
        var p = await db.Presupuestos.AsNoTracking().FirstOrDefaultAsync(x => x.Id == presupuestoId, ct);
        if (p is null) return;
        var d = await DatosOrdenAsync(db, p.OrdenTrabajoId, ct);
        if (d is null) return;
        var titulo = $"Presupuesto {p.Estado}: {d.Placa}";
        var cuerpo = $"{p.Numero} · {d.Numero} · firmó {p.FirmaNombre}";
        var url = $"{taller.UrlAdmin}/ordenes/{d.Id}";
        var push = sp.GetRequiredService<IPushSender>();
        await push.EnviarARolAsync("Recepcion", titulo, cuerpo, url, ct);
        await push.EnviarARolAsync("Admin", titulo, cuerpo, url, ct);
        if (!string.IsNullOrWhiteSpace(emailOpt.NotificarA))
            await sp.GetRequiredService<IEmailSender>().EnviarAsync(emailOpt.NotificarA, titulo, $"<p>{cuerpo}</p><p><a href=\"{url}\">Ver orden</a></p>", ct);
    }
}

internal static class Plantillas
{
    private static string E(string? s) => System.Net.WebUtility.HtmlEncode(s ?? "");

    private static string Marco(string contenido) => $"""
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;background:#0a0a0b;color:#f4f3ef;padding:32px;border-radius:12px">
          <div style="font-size:20px;font-weight:700;letter-spacing:2px;color:#ffd600">JONNY MOTORS</div>
          {contenido}
        </div>
        """;

    public static string ConfirmacionCliente(bool en, string nombre, string tipo, string cuando, string? placa) => Marco(en
        ? $"<p>Hi {E(nombre)},</p><p>We received your request for <b>{E(tipo)}</b> on <b>{E(cuando)}</b>{(placa is null ? "" : $" for plate <b>{E(placa)}</b>")}.</p><p>Our team will confirm your appointment shortly.</p>"
        : $"<p>Hola {E(nombre)},</p><p>Recibimos tu solicitud de <b>{E(tipo)}</b> para el <b>{E(cuando)}</b>{(placa is null ? "" : $" del vehículo de placa <b>{E(placa)}</b>")}.</p><p>Nuestro equipo te confirmará la cita en breve.</p>");

    public static string Estado(Domain.Ordenes.EstadoOT e, bool en) => e switch
    {
        Domain.Ordenes.EstadoOT.Recibido => en ? "Received" : "Recibido",
        Domain.Ordenes.EstadoOT.Diagnostico => en ? "Diagnosis" : "En diagnóstico",
        Domain.Ordenes.EstadoOT.PresupuestoEnviado => en ? "Estimate sent" : "Presupuesto enviado",
        Domain.Ordenes.EstadoOT.Aprobado => en ? "Approved" : "Aprobado",
        Domain.Ordenes.EstadoOT.EnReparacion => en ? "In repair" : "En reparación",
        Domain.Ordenes.EstadoOT.PinturaHorno => en ? "Paint booth" : "Pintura en horno",
        Domain.Ordenes.EstadoOT.ControlCalidad => en ? "Quality check" : "Control de calidad",
        Domain.Ordenes.EstadoOT.Listo => en ? "Ready for pickup" : "Listo para recoger",
        Domain.Ordenes.EstadoOT.Entregado => en ? "Delivered" : "Entregado",
        _ => en ? "Cancelled" : "Cancelado",
    };

    private static string Boton(string url, string texto) =>
        $"<p style=\"margin-top:24px\"><a href=\"{E(url)}\" style=\"background:#ffd600;color:#000;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:700\">{E(texto)}</a></p>";

    public static string Codigo(bool en, string codigo) => Marco(en
        ? $"<p>Your access code is:</p><p style=\"font-size:32px;font-weight:700;letter-spacing:8px\">{E(codigo)}</p><p>It expires in 10 minutes. If you didn't request it, ignore this email.</p>"
        : $"<p>Tu código de acceso es:</p><p style=\"font-size:32px;font-weight:700;letter-spacing:8px\">{E(codigo)}</p><p>Vence en 10 minutos. Si no lo pediste, ignora este correo.</p>");

    public static string EstadoOrden(bool en, string nombre, string placa, string estado, string? nota, string url) => Marco(
        (en ? $"<p>Hi {E(nombre)},</p><p>Your car <b>{E(placa)}</b> is now: <b>{E(estado)}</b>.</p>"
            : $"<p>Hola {E(nombre)},</p><p>Tu auto <b>{E(placa)}</b> está ahora: <b>{E(estado)}</b>.</p>")
        + (nota is null ? "" : $"<p>{E(nota)}</p>") + Boton(url, en ? "Track your car" : "Ver seguimiento"));

    public static string PresupuestoListo(bool en, string nombre, string placa, string total, string url) => Marco(
        (en ? $"<p>Hi {E(nombre)},</p><p>The estimate for <b>{E(placa)}</b> is ready: <b>{E(total)}</b>. You can approve or reject each item.</p>"
            : $"<p>Hola {E(nombre)},</p><p>El presupuesto de <b>{E(placa)}</b> está listo: <b>{E(total)}</b>. Puedes aprobar o rechazar cada ítem.</p>")
        + Boton(url, en ? "Review estimate" : "Revisar presupuesto"));

    public static string AvisoTaller(Cita c, string tipo, string cuando) => Marco($"""
        <p><b>{E(tipo)}</b> — {E(cuando)}</p>
        <p>{E(c.Nombre)} · {E(c.Telefono)} · {E(c.Email)}</p>
        <p>Vehículo: {E(c.MarcaModelo)} {E(c.Placa)}</p>
        <p>{E(c.Comentario)}</p>
        """);
}
