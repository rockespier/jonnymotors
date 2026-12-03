using JonnyMotors.Infrastructure.Identity;
using JonnyMotors.Infrastructure.Persistence;
using JonnyMotors.Infrastructure.Servicios;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace JonnyMotors.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration config)
    {
        var cs = config.GetConnectionString("Default")
                 ?? throw new InvalidOperationException("Falta ConnectionStrings:Default (usar user-secrets o variable de entorno).");

        services.AddDbContext<AppDbContext>(o => o.UseNpgsql(cs).UseSnakeCaseNamingConvention());
        services.AddIdentityCore<Usuario>(o =>
            {
                o.Password.RequiredLength = 10;
                o.User.RequireUniqueEmail = true;
                o.Lockout.MaxFailedAccessAttempts = 5;
            })
            .AddRoles<IdentityRole>()
            .AddEntityFrameworkStores<AppDbContext>()
            .AddDefaultTokenProviders();

        services.AddSingleton(TimeProvider.System);
        services.AddScoped<ICorrelativoService, CorrelativoService>();

        services.Configure<TallerOptions>(config.GetSection("Taller"));
        services.Configure<EmailOptions>(config.GetSection("Email"));
        services.Configure<PushOptions>(config.GetSection("Push"));
        services.Configure<StorageOptions>(config.GetSection("Storage"));
        services.AddScoped<IAgendaService, AgendaService>();
        services.AddScoped<IEmailSender, SmtpEmailSender>();
        services.AddScoped<IPushSender, WebPushSender>();
        services.AddSingleton<IArchivoStorage, DiscoArchivoStorage>();
        services.AddSingleton<ColaNotificaciones>();
        services.AddHostedService<NotificacionesWorker>();
        return services;
    }
}
