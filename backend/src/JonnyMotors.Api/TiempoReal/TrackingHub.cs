using System.Security.Claims;
using JonnyMotors.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace JonnyMotors.Api.TiempoReal;

/// <summary>Avisos en tiempo real de cambios en órdenes de trabajo. El cliente vuelve a pedir el detalle al recibirlos.</summary>
public class TrackingHub(AppDbContext db) : Hub
{
    public const string Ruta = "/hubs/tracking";

    /// <summary>Seguimiento público con número + token (sin login).</summary>
    public async Task<bool> SeguirPublico(string numero, string token)
    {
        var id = await db.OrdenesTrabajo.AsNoTracking()
            .Where(o => o.Numero == (numero ?? "").ToUpper() && o.TokenTracking == token)
            .Select(o => (int?)o.Id).FirstOrDefaultAsync();
        if (id is null) return false;
        await Groups.AddToGroupAsync(Context.ConnectionId, Grupo(id.Value));
        return true;
    }

    [Authorize(Roles = "Cliente")]
    public async Task<bool> SeguirOrden(int ordenId)
    {
        var cid = ClienteId(Context.User);
        var propia = await db.OrdenesTrabajo.AsNoTracking().AnyAsync(o => o.Id == ordenId && o.Vehiculo!.ClienteId == cid);
        if (!propia) return false;
        await Groups.AddToGroupAsync(Context.ConnectionId, Grupo(ordenId));
        return true;
    }

    [Authorize(Roles = "Admin,Recepcion")]
    public Task UnirseStaff() => Groups.AddToGroupAsync(Context.ConnectionId, "staff");

    public static string Grupo(int ordenId) => $"ot-{ordenId}";

    public static int ClienteId(ClaimsPrincipal? u) => int.TryParse(u?.FindFirstValue("cid"), out var id) ? id : 0;
}

public interface ITiempoReal
{
    Task OrdenActualizadaAsync(int ordenId, string numero, string estado);
}

public class TiempoRealSignalR(IHubContext<TrackingHub> hub) : ITiempoReal
{
    public Task OrdenActualizadaAsync(int ordenId, string numero, string estado)
    {
        var msg = new { id = ordenId, numero, estado };
        return Task.WhenAll(
            hub.Clients.Group(TrackingHub.Grupo(ordenId)).SendAsync("ordenActualizada", msg),
            hub.Clients.Group("staff").SendAsync("ordenActualizada", msg));
    }
}
