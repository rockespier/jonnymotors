using JonnyMotors.Domain.Catalogo;
using JonnyMotors.Domain.Common;
using JonnyMotors.Domain.Presupuestos;
using JonnyMotors.Infrastructure.Identity;
using JonnyMotors.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace JonnyMotors.Api;

/// <summary>Ejecutar con: dotnet run -- --seed  (aplica migraciones, roles, admin e IGV).</summary>
public static class SeedData
{
    public static async Task EjecutarAsync(IServiceProvider sp)
    {
        using var scope = sp.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var cfg = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        await db.Database.MigrateAsync();

        var roles = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
        foreach (var r in Roles.Todos)
            if (!await roles.RoleExistsAsync(r)) await roles.CreateAsync(new IdentityRole(r));

        var email = cfg["Seed:AdminEmail"];
        var pass = cfg["Seed:AdminPassword"];
        if (!string.IsNullOrWhiteSpace(email) && !string.IsNullOrWhiteSpace(pass))
        {
            var users = scope.ServiceProvider.GetRequiredService<UserManager<Usuario>>();
            if (await users.FindByEmailAsync(email) is null)
            {
                var admin = new Usuario { UserName = email, Email = email, EmailConfirmed = true, NombreCompleto = "Administrador" };
                var res = await users.CreateAsync(admin, pass);
                if (!res.Succeeded) throw new InvalidOperationException(string.Join("; ", res.Errors.Select(e => e.Description)));
                await users.AddToRoleAsync(admin, Roles.Admin);
            }
        }

        if (!await db.DescuentosImpuestos.AnyAsync())
        {
            db.DescuentosImpuestos.Add(new DescuentoImpuesto
            {
                Nombre = "IGV", Abreviatura = "IGV", Tipo = TipoAjuste.Impuesto, Aplicacion = AplicacionAjuste.Porcentaje, Valor = 18,
            });
            await db.SaveChangesAsync();
        }

        if (!await db.CategoriasServicio.AnyAsync())
        {
            CategoriaServicio Cat(string slug, string es, string en, int orden) => new() { Slug = slug, NombreEs = es, NombreEn = en, Orden = orden };
            var pintura = Cat("planchado-pintura", "Planchado y pintura", "Bodywork & paint", 1);
            var mecanica = Cat("mecanica", "Mecánica", "Mechanical", 2);
            var mantenimiento = Cat("mantenimiento", "Mantenimiento", "Maintenance", 3);
            var diagnostico = Cat("diagnostico", "Diagnóstico", "Diagnostics", 4);
            var estetica = Cat("estetica", "Estética", "Detailing", 5);
            db.CategoriasServicio.AddRange(pintura, mecanica, mantenimiento, diagnostico, estetica);

            // PRECIOS REFERENCIALES DE EJEMPLO: el taller debe ajustarlos desde el panel de administración.
            Servicio S(string cod, string es, string en, CategoriaServicio c, decimal desde, decimal hasta, int min, int orden) => new()
            {
                Codigo = cod, NombreEs = es, NombreEn = en, Categoria = c, Precio = desde, PrecioHasta = hasta,
                Moneda = Moneda.PEN, ReservableOnline = true, DuracionMinutos = min, Orden = orden,
            };
            db.Servicios.AddRange(
                S("DIAG", "Diagnóstico computarizado", "Computer diagnostics", diagnostico, 120, 180, 60, 1),
                S("MANT", "Mantenimiento preventivo", "Scheduled maintenance", mantenimiento, 250, 450, 120, 2),
                S("PINT-PZA", "Planchado y pintura por pieza", "Panel repair & paint", pintura, 450, 900, 60, 3),
                S("PINT-INT", "Pintura integral en horno", "Full respray in our paint booth", pintura, 4500, 9000, 60, 4),
                S("FREN", "Frenos: pastillas y discos", "Brakes: pads and rotors", mecanica, 300, 700, 120, 5),
                S("SUSP", "Suspensión y dirección", "Suspension & steering", mecanica, 400, 1200, 120, 6),
                S("PULI", "Pulido y encerado", "Polish & wax", estetica, 250, 450, 180, 7));
            await db.SaveChangesAsync();
        }
    }
}
