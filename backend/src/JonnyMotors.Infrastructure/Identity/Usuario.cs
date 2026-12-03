using Microsoft.AspNetCore.Identity;

namespace JonnyMotors.Infrastructure.Identity;

public class Usuario : IdentityUser
{
    public required string NombreCompleto { get; set; }
    public bool Activo { get; set; } = true;
}

public static class Roles
{
    public const string Admin = "Admin";
    public const string Recepcion = "Recepcion";
    public const string Tecnico = "Tecnico";
    public const string Cliente = "Cliente";
    public static readonly string[] Todos = [Admin, Recepcion, Tecnico, Cliente];
}
