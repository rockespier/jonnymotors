using System.Text;
using System.Threading.RateLimiting;
using JonnyMotors.Api.Endpoints;
using JonnyMotors.Infrastructure;
using JonnyMotors.Api;
using JonnyMotors.Api.Auth;
using JonnyMotors.Api.TiempoReal;
using JonnyMotors.Infrastructure.Servicios;
using Microsoft.Extensions.FileProviders;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Serilog;

if (args.Contains("--vapid"))
{
    // Genera el par de claves VAPID para Web Push (configurar en Push:PublicKey / Push:PrivateKey)
    var k = WebPush.VapidHelper.GenerateVapidKeys();
    Console.WriteLine($"Push:PublicKey  = {k.PublicKey}");
    Console.WriteLine($"Push:PrivateKey = {k.PrivateKey}");
    return;
}

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog((ctx, cfg) => cfg.ReadFrom.Configuration(ctx.Configuration).WriteTo.Console());

builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
// Enums como texto en JSON ("DNI", "EnReparacion"), en entrada y salida
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter()));

var jwtKey = builder.Configuration["Jwt:Key"];
if (string.IsNullOrWhiteSpace(jwtKey) || jwtKey.Length < 32)
    throw new InvalidOperationException("Jwt:Key debe tener al menos 32 caracteres (user-secrets o variable de entorno Jwt__Key).");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew = TimeSpan.FromMinutes(1),
        };
        // SignalR (WebSockets) envía el token en la query string
        o.Events = new JwtBearerEvents
        {
            OnMessageReceived = ctx =>
            {
                if (ctx.HttpContext.Request.Path.StartsWithSegments("/hubs") && ctx.Request.Query["access_token"] is { Count: > 0 } t)
                    ctx.Token = t;
                return Task.CompletedTask;
            },
        };
    });
builder.Services.AddAuthorization(o =>
{
    o.AddPolicy(AdminEndpoints.PoliticaStaff, p => p.RequireRole("Admin", "Recepcion"));
    o.AddPolicy(ClienteEndpoints.PoliticaCliente, p => p.RequireRole("Cliente"));
});
builder.Services.AddSignalR();
builder.Services.AddSingleton<ITiempoReal, TiempoRealSignalR>();
builder.Services.AddSingleton<ITokenService, JwtTokenService>();

builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [])
    .AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    // Formularios públicos (citas, tracking): 10 solicitudes por minuto por IP
    o.AddPolicy("publico", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "anon",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
    o.AddPolicy("login", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "anon",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 5, Window = TimeSpan.FromMinutes(1) }));
});

builder.Services.AddHealthChecks();

var app = builder.Build();

app.UseSerilogRequestLogging();
// JSON mal formado → 400 (no 500)
app.UseExceptionHandler(new ExceptionHandlerOptions
{
    StatusCodeSelector = ex => ex is BadHttpRequestException b ? b.StatusCode : StatusCodes.Status500InternalServerError,
});
if (app.Environment.IsDevelopment()) app.MapOpenApi();

app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

var storage = app.Services.GetRequiredService<IArchivoStorage>();
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(storage.RutaFisica),
    RequestPath = "/media",
    OnPrepareResponse = c => c.Context.Response.Headers.CacheControl = "public,max-age=604800",
});

app.MapHealthChecks("/health");
app.MapPublicEndpoints();
app.MapAuthEndpoints();
app.MapAdminEndpoints();
app.MapTallerEndpoints();
app.MapClienteEndpoints();
app.MapHub<TrackingHub>(TrackingHub.Ruta);

if (args.Contains("--seed"))
{
    await SeedData.EjecutarAsync(app.Services);
    return;
}

app.Run();

public partial class Program;
