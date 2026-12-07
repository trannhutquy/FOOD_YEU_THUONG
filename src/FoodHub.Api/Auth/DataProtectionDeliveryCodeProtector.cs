using FoodHub.Application.Abstractions;
using Microsoft.AspNetCore.DataProtection;

namespace FoodHub.Api.Auth;

public sealed class DataProtectionDeliveryCodeProtector(IDataProtectionProvider provider) : IDeliveryCodeProtector
{
    private readonly IDataProtector _protector = provider.CreateProtector("FoodHub.DeliveryCode.v1");

    public string Protect(string plainCode) => _protector.Protect(plainCode);

    public string Unprotect(string protectedCode) => _protector.Unprotect(protectedCode);
}
