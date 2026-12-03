using System.Security.Claims;
using JonnyMotors.Api.Auth;
using JonnyMotors.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;

namespace JonnyMotors.Api.Endpoints;

public static class AuthEndpoints
{
    public sealed record LoginRequest(string Email, string Password);

    public static void MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/auth").WithTags("Auth");

        g.MapPost("/login", async (LoginRequest req, UserManager<Usuario> users, ITokenService tokens) =>
        {
            var u = await users.FindByEmailAsync(req.Email?.Trim() ?? "");
            if (u is null || !u.Activo) return Results.Problem("Credenciales inválidas.", statusCode: 401);
            if (await users.IsLockedOutAsync(u)) return Results.Problem("Cuenta bloqueada temporalmente. Intenta más tarde.", statusCode: 423);
            if (!await users.CheckPasswordAsync(u, req.Password ?? ""))
            {
                await users.AccessFailedAsync(u);
                return Results.Problem("Credenciales inválidas.", statusCode: 401);
            }
            await users.ResetAccessFailedCountAsync(u);
            var roles = await users.GetRolesAsync(u);
            var (token, expira) = tokens.Crear(u, roles);
            return Results.Ok(new { token, expira, nombre = u.NombreCompleto, email = u.Email, roles });
        }).RequireRateLimiting("login");

        g.MapGet("/yo", (ClaimsPrincipal user) => Results.Ok(new
        {
            nombre = user.FindFirstValue("name"),
            roles = user.FindAll(ClaimTypes.Role).Select(c => c.Value),
        })).RequireAuthorization();
    }
}
