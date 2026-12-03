using JonnyMotors.Domain.Catalogo;
using JonnyMotors.Domain.Citas;
using JonnyMotors.Domain.Clientes;
using JonnyMotors.Domain.Common;
using JonnyMotors.Domain.Contenido;
using JonnyMotors.Domain.Ordenes;
using JonnyMotors.Domain.Presupuestos;
using JonnyMotors.Domain.Vehiculos;
using JonnyMotors.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace JonnyMotors.Infrastructure.Persistence;

public class AppDbContext(DbContextOptions<AppDbContext> options) : IdentityDbContext<Usuario>(options)
{
    public DbSet<Cliente> Clientes => Set<Cliente>();
    public DbSet<Marca> Marcas => Set<Marca>();
    public DbSet<Modelo> Modelos => Set<Modelo>();
    public DbSet<Vehiculo> Vehiculos => Set<Vehiculo>();
    public DbSet<VehiculoFoto> VehiculoFotos => Set<VehiculoFoto>();
    public DbSet<CategoriaServicio> CategoriasServicio => Set<CategoriaServicio>();
    public DbSet<Servicio> Servicios => Set<Servicio>();
    public DbSet<Cita> Citas => Set<Cita>();
    public DbSet<OrdenTrabajo> OrdenesTrabajo => Set<OrdenTrabajo>();
    public DbSet<OTEvento> OTEventos => Set<OTEvento>();
    public DbSet<Presupuesto> Presupuestos => Set<Presupuesto>();
    public DbSet<PresupuestoItem> PresupuestoItems => Set<PresupuestoItem>();
    public DbSet<PresupuestoAjuste> PresupuestoAjustes => Set<PresupuestoAjuste>();
    public DbSet<DescuentoImpuesto> DescuentosImpuestos => Set<DescuentoImpuesto>();
    public DbSet<TipoCambio> TiposCambio => Set<TipoCambio>();
    public DbSet<Testimonio> Testimonios => Set<Testimonio>();
    public DbSet<Garantia> Garantias => Set<Garantia>();
    public DbSet<CasoAntesDespues> CasosAntesDespues => Set<CasoAntesDespues>();
    public DbSet<Correlativo> Correlativos => Set<Correlativo>();
    public DbSet<SuscripcionPush> SuscripcionesPush => Set<SuscripcionPush>();
    public DbSet<CodigoAcceso> CodigosAcceso => Set<CodigoAcceso>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);
        b.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }

    protected override void ConfigureConventions(ModelConfigurationBuilder c)
    {
        c.Properties<decimal>().HavePrecision(14, 2);
        c.Properties<string>().HaveMaxLength(500);
        c.Properties<Enum>().HaveConversion<string>().HaveMaxLength(30);
        // PostgreSQL (timestamptz) solo acepta offset 0: se normaliza todo a UTC al guardar.
        c.Properties<DateTimeOffset>().HaveConversion<UtcConverter>();
        c.Properties<DateTimeOffset?>().HaveConversion<UtcConverter>();
    }

    public override Task<int> SaveChangesAsync(CancellationToken ct = default)
    {
        foreach (var e in ChangeTracker.Entries<Entity>().Where(e => e.State == EntityState.Modified))
            e.Entity.ModificadoEn = DateTimeOffset.UtcNow;
        return base.SaveChangesAsync(ct);
    }
}

internal sealed class UtcConverter() : Microsoft.EntityFrameworkCore.Storage.ValueConversion.ValueConverter<DateTimeOffset, DateTimeOffset>(
    v => v.ToUniversalTime(), v => v);
