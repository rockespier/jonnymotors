using JonnyMotors.Domain.Catalogo;
using JonnyMotors.Domain.Citas;
using JonnyMotors.Domain.Clientes;
using JonnyMotors.Domain.Contenido;
using JonnyMotors.Domain.Ordenes;
using JonnyMotors.Domain.Presupuestos;
using JonnyMotors.Domain.Vehiculos;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace JonnyMotors.Infrastructure.Persistence;

internal class ClienteConfig : IEntityTypeConfiguration<Cliente>
{
    public void Configure(EntityTypeBuilder<Cliente> e)
    {
        e.HasIndex(x => new { x.TipoDocumento, x.NroDocumento }).IsUnique();
        e.HasIndex(x => x.Email);
        e.HasIndex(x => x.UsuarioId);
        e.Property(x => x.NroDocumento).HasMaxLength(20);
        e.Property(x => x.IdiomaPreferido).HasMaxLength(5);
        e.Ignore(x => x.NombreCompleto);
    }
}

internal class MarcaConfig : IEntityTypeConfiguration<Marca>
{
    public void Configure(EntityTypeBuilder<Marca> e)
    {
        e.HasIndex(x => x.Slug).IsUnique();
        e.Property(x => x.DescripcionEs).HasMaxLength(4000);
        e.Property(x => x.DescripcionEn).HasMaxLength(4000);
        e.HasMany(x => x.Modelos).WithOne(x => x.Marca).HasForeignKey(x => x.MarcaId);
    }
}

internal class VehiculoConfig : IEntityTypeConfiguration<Vehiculo>
{
    public void Configure(EntityTypeBuilder<Vehiculo> e)
    {
        e.HasIndex(x => x.Placa).IsUnique();
        e.Property(x => x.Placa).HasMaxLength(12);
        e.HasOne(x => x.Cliente).WithMany(x => x.Vehiculos).HasForeignKey(x => x.ClienteId).OnDelete(DeleteBehavior.Restrict);
        e.HasOne(x => x.Marca).WithMany().HasForeignKey(x => x.MarcaId).OnDelete(DeleteBehavior.Restrict);
        e.HasOne(x => x.Modelo).WithMany().HasForeignKey(x => x.ModeloId).OnDelete(DeleteBehavior.Restrict);
        e.HasMany(x => x.Fotos).WithOne().HasForeignKey(x => x.VehiculoId);
    }
}

internal class ServicioConfig : IEntityTypeConfiguration<Servicio>
{
    public void Configure(EntityTypeBuilder<Servicio> e)
    {
        e.HasIndex(x => x.Codigo).IsUnique();
        e.HasOne(x => x.Paquete).WithMany(x => x.Componentes).HasForeignKey(x => x.PaqueteId).OnDelete(DeleteBehavior.Restrict);
        e.Property(x => x.Moneda).HasConversion<string>().HasMaxLength(3);
        e.Property(x => x.DescripcionEs).HasMaxLength(2000);
        e.Property(x => x.DescripcionEn).HasMaxLength(2000);
    }
}

internal class CategoriaServicioConfig : IEntityTypeConfiguration<CategoriaServicio>
{
    public void Configure(EntityTypeBuilder<CategoriaServicio> e)
    {
        e.HasIndex(x => x.Slug).IsUnique();
        e.Property(x => x.DescripcionEs).HasMaxLength(4000);
        e.Property(x => x.DescripcionEn).HasMaxLength(4000);
    }
}

internal class OrdenTrabajoConfig : IEntityTypeConfiguration<OrdenTrabajo>
{
    public void Configure(EntityTypeBuilder<OrdenTrabajo> e)
    {
        e.HasIndex(x => x.Numero).IsUnique();
        e.HasIndex(x => x.TokenTracking).IsUnique();
        e.HasIndex(x => x.Estado);
        e.Property(x => x.Numero).HasMaxLength(20);
        e.Property(x => x.InformeTecnico).HasMaxLength(8000);
        e.Property(x => x.NotasRecepcion).HasMaxLength(4000);
        e.HasOne(x => x.Vehiculo).WithMany().HasForeignKey(x => x.VehiculoId).OnDelete(DeleteBehavior.Restrict);
        e.HasMany(x => x.Presupuestos).WithOne().HasForeignKey(x => x.OrdenTrabajoId);
        e.HasMany(x => x.Eventos).WithOne().HasForeignKey(x => x.OrdenTrabajoId);
    }
}

internal class OTEventoConfig : IEntityTypeConfiguration<OTEvento>
{
    public void Configure(EntityTypeBuilder<OTEvento> e) => e.Property(x => x.Nota).HasMaxLength(4000);
}

internal class PresupuestoConfig : IEntityTypeConfiguration<Presupuesto>
{
    public void Configure(EntityTypeBuilder<Presupuesto> e)
    {
        e.HasIndex(x => x.Numero).IsUnique();
        e.Property(x => x.Moneda).HasConversion<string>().HasMaxLength(3);
        e.Property(x => x.TipoCambio).HasPrecision(10, 4);
        e.Property(x => x.Observaciones).HasMaxLength(4000);
        e.HasMany(x => x.Items).WithOne().HasForeignKey(x => x.PresupuestoId);
        e.HasMany(x => x.Ajustes).WithOne().HasForeignKey(x => x.PresupuestoId);
        foreach (var calc in new[] { nameof(Presupuesto.Subtotal), nameof(Presupuesto.TotalDescuentos), nameof(Presupuesto.BaseImponible), nameof(Presupuesto.TotalImpuestos), nameof(Presupuesto.Total), nameof(Presupuesto.EstaAprobado) })
            e.Ignore(calc);
    }
}

internal class PresupuestoItemConfig : IEntityTypeConfiguration<PresupuestoItem>
{
    public void Configure(EntityTypeBuilder<PresupuestoItem> e)
    {
        e.Property(x => x.Cantidad).HasPrecision(10, 2);
        e.Ignore(x => x.Total);
    }
}

internal class TipoCambioConfig : IEntityTypeConfiguration<TipoCambio>
{
    public void Configure(EntityTypeBuilder<TipoCambio> e)
    {
        e.HasIndex(x => x.Fecha).IsUnique();
        e.Property(x => x.Valor).HasPrecision(10, 4);
    }
}

internal class CorrelativoConfig : IEntityTypeConfiguration<Correlativo>
{
    public void Configure(EntityTypeBuilder<Correlativo> e)
    {
        e.HasKey(x => new { x.Serie, x.Anio });
        e.Property(x => x.Serie).HasMaxLength(10);
    }
}

internal class CitaConfig : IEntityTypeConfiguration<Cita>
{
    public void Configure(EntityTypeBuilder<Cita> e)
    {
        e.HasIndex(x => x.FechaHora);
        e.HasIndex(x => x.Estado);
        e.Property(x => x.Comentario).HasMaxLength(2000);
        e.Property(x => x.Idioma).HasMaxLength(5);
    }
}

internal class SuscripcionPushConfig : IEntityTypeConfiguration<SuscripcionPush>
{
    public void Configure(EntityTypeBuilder<SuscripcionPush> e)
    {
        e.HasIndex(x => x.Endpoint).IsUnique();
        e.Property(x => x.Endpoint).HasMaxLength(1000);
    }
}

internal class TestimonioConfig : IEntityTypeConfiguration<Testimonio>
{
    public void Configure(EntityTypeBuilder<Testimonio> e)
    {
        e.Property(x => x.TextoEs).HasMaxLength(2000);
        e.Property(x => x.TextoEn).HasMaxLength(2000);
    }
}

internal class CodigoAccesoConfig : IEntityTypeConfiguration<CodigoAcceso>
{
    public void Configure(EntityTypeBuilder<CodigoAcceso> e)
    {
        e.HasIndex(x => new { x.Email, x.CreadoEn });
        e.Property(x => x.Email).HasMaxLength(254);
        e.Property(x => x.CodigoHash).HasMaxLength(64);
    }
}
