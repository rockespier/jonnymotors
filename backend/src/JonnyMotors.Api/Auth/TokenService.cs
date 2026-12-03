using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using JonnyMotors.Infrastructure.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;

namespace JonnyMotors.Api.Auth;

public interface ITokenService
{
    (string Token, DateTimeOffset Expira) Crear(Usuario u, IEnumerable<string> roles);
    /// <summary>Token del portal de clientes (ingreso con código por correo).</summary>
    (string Token, DateTimeOffset Expira) CrearCliente(JonnyMotors.Domain.Clientes.Cliente c);
}

public class JwtTokenService(IConfiguration cfg, TimeProvider clock) : ITokenService
{
    public (string Token, DateTimeOffset Expira) Crear(Usuario u, IEnumerable<string> roles)
    {
        var expira = clock.GetUtcNow().AddHours(cfg.GetValue("Jwt:Horas", 10));
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, u.Id),
            new(JwtRegisteredClaimNames.Email, u.Email ?? ""),
            new("name", u.NombreCompleto),
        };
        claims.AddRange(roles.Select(r => new Claim(ClaimTypes.Role, r)));
        return (Firmar(claims, expira), expira);
    }

    public (string Token, DateTimeOffset Expira) CrearCliente(JonnyMotors.Domain.Clientes.Cliente c)
    {
        var expira = clock.GetUtcNow().AddDays(cfg.GetValue("Jwt:DiasCliente", 30));
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, $"cliente:{c.Id}"),
            new(JwtRegisteredClaimNames.Email, c.Email ?? ""),
            new("name", c.NombreCompleto),
            new("cid", c.Id.ToString()),
            new(ClaimTypes.Role, "Cliente"),
        };
        return (Firmar(claims, expira), expira);
    }

    private string Firmar(IEnumerable<Claim> claims, DateTimeOffset expira)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(cfg["Jwt:Key"]!));
        var jwt = new JwtSecurityToken(cfg["Jwt:Issuer"], cfg["Jwt:Audience"], claims,
            expires: expira.UtcDateTime, signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(jwt);
    }
}
