using JonnyMotors.Domain.Citas;
using JonnyMotors.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace JonnyMotors.Infrastructure.Servicios;

public interface IAgendaService
{
    Agenda Agenda { get; }
    TimeZoneInfo Zona { get; }
    Task<IReadOnlyList<Slot>> SlotsAsync(DateOnly fecha, CancellationToken ct = default);
    Task<bool> HayCupoAsync(DateTimeOffset inicio, CancellationToken ct = default);
}

public class AgendaService : IAgendaService
{
    private readonly AppDbContext _db;
    private readonly TimeProvider _clock;
    private readonly TallerOptions _opt;

    public AgendaService(AppDbContext db, TimeProvider clock, IOptions<TallerOptions> opt)
    {
        _db = db; _clock = clock; _opt = opt.Value;
        Zona = TimeZoneInfo.FindSystemTimeZoneById(_opt.ZonaHoraria);
        var horario = _opt.Horario.ToDictionary(
            kv => Enum.Parse<DayOfWeek>(kv.Key, ignoreCase: true),
            kv => { var p = kv.Value.Split('-'); return new HorarioDia(TimeOnly.Parse(p[0]), TimeOnly.Parse(p[1])); });
        Agenda = new Agenda(horario, _opt.MinutosSlot, _opt.CapacidadPorSlot, Zona);
    }

    public Agenda Agenda { get; }
    public TimeZoneInfo Zona { get; }

    public async Task<IReadOnlyList<Slot>> SlotsAsync(DateOnly fecha, CancellationToken ct = default)
    {
        var ahora = _clock.GetUtcNow();
        var hoyLocal = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(ahora, Zona).DateTime);
        if (fecha < hoyLocal || fecha > hoyLocal.AddDays(_opt.DiasReservables)) return [];

        var desde = new DateTimeOffset(fecha.ToDateTime(TimeOnly.MinValue), Zona.GetUtcOffset(fecha.ToDateTime(TimeOnly.MinValue))).ToUniversalTime();
        var hasta = desde.AddDays(1);
        var ocupadas = await _db.Citas.AsNoTracking()
            .Where(c => c.FechaHora >= desde && c.FechaHora < hasta && (c.Estado == EstadoCita.Solicitada || c.Estado == EstadoCita.Confirmada))
            .Select(c => c.FechaHora).ToListAsync(ct);
        return Agenda.Slots(fecha, ahora, ocupadas, TimeSpan.FromHours(_opt.AnticipacionMinimaHoras));
    }

    public async Task<bool> HayCupoAsync(DateTimeOffset inicio, CancellationToken ct = default)
    {
        if (!Agenda.EsSlotValido(inicio)) return false;
        var fecha = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(inicio, Zona).DateTime);
        var slots = await SlotsAsync(fecha, ct);
        return slots.Any(s => s.Inicio.UtcDateTime == inicio.UtcDateTime);
    }
}
