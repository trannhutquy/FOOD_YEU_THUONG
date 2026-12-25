using System.Security.Cryptography;
using FoodHub.Application.Abstractions;
using Microsoft.AspNetCore.DataProtection;

namespace FoodHub.Api.Auth;

public sealed class DataProtectionDeliveryCodeProtector(
    IDataProtectionProvider provider,
    ILogger<DataProtectionDeliveryCodeProtector> logger) : IDeliveryCodeProtector
{
    private readonly IDataProtector _protector = provider.CreateProtector("FoodHub.DeliveryCode.v1");

    public string Protect(string plainCode) => _protector.Protect(plainCode);

    public string Unprotect(string protectedCode)
    {
        try
        {
            return _protector.Unprotect(protectedCode);
        }
        catch (CryptographicException ex)
        {
            logger.LogWarning(ex, "Unable to unprotect delivery confirmation code with current DataProtection key ring.");
            return string.Empty;
        }
    }
}
