namespace JonnyMotors.Domain.Citas;

/// <summary>Horario de atención de un día: apertura y cierre en hora local del taller.</summary>
public sealed record HorarioDia(TimeOnly Abre, TimeOnly Cierra);

public sealed record Slot(DateTimeOffset Inicio, int Libres);

/// <summary>Calcula los horarios reservables de un día. Lógica pura: sin BD ni reloj.</summary>
public sealed class Agenda(IReadOnlyDictionary<DayOfWeek, HorarioDia> horario, int minutosSlot, int capacidadPorSlot, TimeZoneInfo zona)
{
    public IReadOnlyList<Slot> Slots(DateOnly fecha, DateTimeOffset ahora, IEnumerable<DateTimeOffset> citasOcupadas, TimeSpan anticipacionMinima)
    {
        if (!horario.TryGetValue(fecha.DayOfWeek, out var h)) return [];

        var ocupadas = citasOcupadas.GroupBy(c => c.UtcDateTime).ToDictionary(g => g.Key, g => g.Count());
        var resultado = new List<Slot>();
        for (var t = h.Abre; t.AddMinutes(minutosSlot) <= h.Cierra && t >= h.Abre; t = t.AddMinutes(minutosSlot))
        {
            var inicio = ALocal(fecha, t);
            if (inicio < ahora + anticipacionMinima) continue;
            var libres = capacidadPorSlot - ocupadas.GetValueOrDefault(inicio.UtcDateTime);
            if (libres > 0) resultado.Add(new Slot(inicio, libres));
            if (t.AddMinutes(minutosSlot) < t) break; // vuelta de medianoche
        }
        return resultado;
    }

    public bool EsSlotValido(DateTimeOffset inicio)
    {
        var local = TimeZoneInfo.ConvertTime(inicio, zona);
        if (!horario.TryGetValue(local.DayOfWeek, out var h)) return false;
        var t = TimeOnly.FromDateTime(local.DateTime);
        if (t < h.Abre || t.AddMinutes(minutosSlot) > h.Cierra) return false;
        return (t - h.Abre).TotalMinutes % minutosSlot == 0 && local.Second == 0;
    }

    public int Capacidad => capacidadPorSlot;

    private DateTimeOffset ALocal(DateOnly fecha, TimeOnly hora)
    {
        var dt = fecha.ToDateTime(hora);
        return new DateTimeOffset(dt, zona.GetUtcOffset(dt));
    }
}
