using JonnyMotors.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace JonnyMotors.Migracion;

/// <summary>Imprime algunas órdenes importadas, para revisar el resultado del simulacro antes de aplicarlo.</summary>
public static class Muestra
{
    public static async Task ImprimirAsync(AppDbContext db, int cuantas = 5)
    {
        db.ChangeTracker.Clear();
        var ots = await db.OrdenesTrabajo.AsNoTracking()
            .Where(o => o.Numero.StartsWith(Migrador.Prefijo)).OrderByDescending(o => o.FechaIngreso).Take(cuantas)
            .Include(o => o.Vehiculo!).ThenInclude(v => v.Cliente).Include(o => o.Vehiculo!).ThenInclude(v => v.Marca).Include(o => o.Vehiculo!).ThenInclude(v => v.Modelo)
            .Include(o => o.Presupuestos).ThenInclude(p => p.Items).Include(o => o.Presupuestos).ThenInclude(p => p.Ajustes)
            .ToListAsync();
        Console.WriteLine();
        foreach (var o in ots)
        {
            var v = o.Vehiculo!;
            Console.WriteLine($"{o.Numero} · {o.Estado} · ingreso {o.FechaIngreso:dd/MM/yyyy} · entrega {o.FechaEntrega:dd/MM/yyyy} · km {o.KilometrajeIngreso}");
            Console.WriteLine($"  {v.Placa} {v.Marca?.Nombre} {v.Modelo?.Nombre} {v.Color} {v.Anio} · {v.Cliente?.NombreCompleto} ({v.Cliente?.TipoDocumento} {v.Cliente?.NroDocumento})");
            foreach (var p in o.Presupuestos)
            {
                foreach (var i in p.Items) Console.WriteLine($"    {i.Item}. {i.Descripcion} · {i.Tipo} · {i.Cantidad} x {i.PrecioUnitario} {p.Moneda}{(i.ServicioId is null ? "" : " · catálogo")}");
                Console.WriteLine($"    Subtotal {p.Subtotal} · {string.Join(", ", p.Ajustes.Select(a => $"{a.Nombre} {a.Valor}"))} · Total {p.Total} {p.Moneda} · {p.Estado}");
            }
        }
    }
}
