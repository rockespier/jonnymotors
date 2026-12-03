using JonnyMotors.Domain.Common;

namespace JonnyMotors.Domain.Catalogo;

/// <summary>Tipo de cambio PEN por 1 USD vigente en una fecha.</summary>
public class TipoCambio : Entity
{
    public DateOnly Fecha { get; set; }
    public decimal Valor { get; set; }
}
