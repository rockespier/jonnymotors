namespace JonnyMotors.Domain.Common;

public abstract class Entity
{
    public int Id { get; protected set; }
    public DateTimeOffset CreadoEn { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? ModificadoEn { get; set; }
}

public sealed class DomainException(string message) : Exception(message);

public enum Moneda { PEN = 1, USD = 2 }
