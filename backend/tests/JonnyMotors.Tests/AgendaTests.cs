using JonnyMotors.Domain.Citas;

namespace JonnyMotors.Tests;

public class AgendaTests
{
    private static readonly TimeZoneInfo Lima = TimeZoneInfo.FindSystemTimeZoneById("America/Lima");
    private static readonly Agenda Agenda = new(
        new Dictionary<DayOfWeek, HorarioDia>
        {
            [DayOfWeek.Monday] = new(new TimeOnly(8, 0), new TimeOnly(12, 0)),
            [DayOfWeek.Saturday] = new(new TimeOnly(8, 0), new TimeOnly(10, 0)),
        },
        minutosSlot: 60, capacidadPorSlot: 2, Lima);

    private static readonly DateOnly Lunes = new(2027, 1, 4);
    private static readonly DateTimeOffset AntesDeTodo = new(2027, 1, 1, 0, 0, 0, TimeSpan.Zero);

    private static DateTimeOffset L(int h) => new(2027, 1, 4, h, 0, 0, TimeSpan.FromHours(-5));

    [Fact]
    public void Genera_slots_del_horario_en_hora_de_Lima()
    {
        var slots = Agenda.Slots(Lunes, AntesDeTodo, [], TimeSpan.Zero);
        Assert.Equal([L(8), L(9), L(10), L(11)], slots.Select(s => s.Inicio));
        Assert.All(slots, s => Assert.Equal(2, s.Libres));
    }

    [Fact]
    public void Descuenta_citas_y_oculta_slots_llenos()
    {
        var slots = Agenda.Slots(Lunes, AntesDeTodo, [L(9), L(9), L(10)], TimeSpan.Zero);
        Assert.DoesNotContain(slots, s => s.Inicio == L(9));
        Assert.Equal(1, slots.Single(s => s.Inicio == L(10)).Libres);
    }

    [Fact]
    public void Respeta_anticipacion_minima_y_dias_cerrados()
    {
        var ahora = L(8).AddMinutes(30);
        var slots = Agenda.Slots(Lunes, ahora, [], TimeSpan.FromHours(2));
        Assert.Equal([L(11)], slots.Select(s => s.Inicio));
        Assert.Empty(Agenda.Slots(new DateOnly(2027, 1, 3), AntesDeTodo, [], TimeSpan.Zero)); // domingo
    }

    [Fact]
    public void Valida_inicio_de_slot()
    {
        Assert.True(Agenda.EsSlotValido(L(9)));
        Assert.True(Agenda.EsSlotValido(L(9).ToUniversalTime()));
        Assert.False(Agenda.EsSlotValido(L(9).AddMinutes(30)));
        Assert.False(Agenda.EsSlotValido(L(12)));   // cierre
        Assert.False(Agenda.EsSlotValido(L(7)));
    }
}
