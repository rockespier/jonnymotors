using System.Diagnostics;
using JonnyMotors.Infrastructure.Persistence;
using JonnyMotors.Migracion;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

// Uso:
//   dotnet run --project tools/JonnyMotors.Migracion -- --origen "Server=...;Database=...;User Id=...;Password=...;TrustServerCertificate=true"
//   dotnet run --project tools/JonnyMotors.Migracion -- --origen-json C:\export   (una carpeta con <tabla>.json)
//   --muestra imprime algunas órdenes importadas tal como quedarían.
//   Agrega --aplicar para guardar. Sin él corre todo dentro de una transacción y la revierte (simulacro).
// Destino: ConnectionStrings:Default (user-secrets de la API o variable ConnectionStrings__Default).
// La cadena de origen también puede ir en la variable JM_ORIGEN para no dejarla en el historial de la consola.

var aplicar = args.Contains("--aplicar");
var muestra = args.Contains("--muestra");
var config = new ConfigurationBuilder()
    .AddUserSecrets<Migrador>(optional: true)
    .AddEnvironmentVariables()
    .AddCommandLine(args.Where(a => a is not ("--aplicar" or "--muestra")).ToArray())
    .Build();

var destino = config.GetConnectionString("Default");
IOrigen? origen = config["origen-json"] is { } carpeta ? new OrigenJson(carpeta)
    : (config["origen"] ?? config["JM_ORIGEN"]) is { } cs ? new OrigenSqlServer(cs) : null;

if (destino is null || origen is null)
{
    Console.Error.WriteLine("Falta el origen (--origen, --origen-json o JM_ORIGEN) o el destino (ConnectionStrings:Default).");
    return 2;
}

var opciones = new DbContextOptionsBuilder<AppDbContext>().UseNpgsql(destino).UseSnakeCaseNamingConvention().Options;
await using var db = new AppDbContext(opciones);
await using var tx = await db.Database.BeginTransactionAsync();
var reloj = Stopwatch.StartNew();
Console.WriteLine(aplicar ? "Migrando (se guardará)…" : "Simulacro (no se guarda nada; agrega --aplicar para guardar)…");

try
{
    var r = await new Migrador(origen, db, Console.WriteLine).EjecutarAsync();
    Console.WriteLine();
    Console.WriteLine($"{"Tabla",-16} {"Leídos",8} {"Nuevos",8} {"Omitidos",9}");
    foreach (var (t, (l, c, o)) in r.Tablas) Console.WriteLine($"{t,-16} {l,8} {c,8} {o,9}");
    foreach (var a in r.Avisos) Console.WriteLine($"Aviso: {a}");
    if (muestra) await Muestra.ImprimirAsync(db);
    Console.WriteLine("Omitidos = ya existían o les falta un dato obligatorio. Los descuentos/impuestos importados quedan inactivos: revísalos en Configuración.");
    if (aplicar) { await tx.CommitAsync(); Console.WriteLine($"Listo en {reloj.Elapsed.TotalSeconds:0.0} s."); }
    else { await tx.RollbackAsync(); Console.WriteLine($"Simulacro terminado en {reloj.Elapsed.TotalSeconds:0.0} s. No se guardó nada."); }
    return 0;
}
catch (Exception e)
{
    await tx.RollbackAsync();
    Console.Error.WriteLine($"Error, no se guardó nada: {e.GetBaseException().Message}");
    return 1;
}
