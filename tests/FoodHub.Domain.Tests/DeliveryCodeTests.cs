using FoodHub.Domain;
using Xunit;

namespace FoodHub.Domain.Tests;

public class DeliveryCodeTests
{
    private static readonly DateTime Now = new(2026, 11, 26, 10, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void Create_GeneratesSixDigitHashedCode()
    {
        var (code, plain) = DeliveryCode.Create(Now);

        Assert.Equal(6, plain.Length);
        Assert.True(plain.All(char.IsAsciiDigit));
        Assert.NotEqual(plain, code.CodeHash);
        Assert.False(code.IsUsed);
        Assert.False(code.IsLocked);
    }

    [Fact]
    public void VerifyOrThrow_ValidCode_MarksUsedAndCannotReuse()
    {
        var (code, plain) = DeliveryCode.Create(Now);

        code.VerifyOrThrow(plain, Now.AddMinutes(10));

        Assert.True(code.IsUsed);
        Assert.Throws<DomainException>(() => code.VerifyOrThrow(plain, Now.AddMinutes(11)));
    }

    [Fact]
    public void VerifyOrThrow_ExpiredCode_Throws()
    {
        var (code, plain) = DeliveryCode.Create(Now, TimeSpan.FromHours(2));

        Assert.Throws<DomainException>(() => code.VerifyOrThrow(plain, Now.AddHours(2).AddSeconds(1)));
    }

    [Fact]
    public void VerifyOrThrow_FiveWrongAttempts_LocksCodeEvenForValidAttemptAfterward()
    {
        var (code, plain) = DeliveryCode.Create(Now);
        var wrong = plain == "000000" ? "999999" : "000000";

        for (var i = 0; i < DeliveryCode.MaxFailedAttempts; i++)
        {
            Assert.Throws<DomainException>(() => code.VerifyOrThrow(wrong, Now.AddMinutes(i + 1)));
        }

        Assert.True(code.IsLocked);
        Assert.Equal(DeliveryCode.MaxFailedAttempts, code.FailedAttempts);
        Assert.Throws<DomainException>(() => code.VerifyOrThrow(plain, Now.AddMinutes(10)));
    }

    [Fact]
    public void Reset_AfterLock_GeneratesNewWorkingCode()
    {
        var (code, plain) = DeliveryCode.Create(Now);
        var wrong = plain == "000000" ? "999999" : "000000";

        for (var i = 0; i < DeliveryCode.MaxFailedAttempts; i++)
        {
            Assert.Throws<DomainException>(() => code.VerifyOrThrow(wrong, Now.AddMinutes(1)));
        }

        var newPlain = code.Reset(Now.AddMinutes(5));

        Assert.False(code.IsLocked);
        Assert.Equal(0, code.FailedAttempts);
        code.VerifyOrThrow(newPlain, Now.AddMinutes(6));
        Assert.True(code.IsUsed);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-5)]
    public void Create_NonPositiveTtl_ThrowDomainException(int seconds)
    {
        var ex = Assert.Throws<DomainException>(()=>
            DeliveryCode.Create(Now, TimeSpan.FromSeconds(seconds)));
        Assert.Equal("Delivery code TTL must be positive.", ex.Message);
    }

    [Theory]
    [InlineData("")]
    [InlineData("  ")]
    public void SetProtectedCode_EmptyOrWhitespace_ThrowsDomainException(string value)
    {
        var (code, _) = DeliveryCode.Create(Now);
        var ex = Assert.Throws<DomainException>(() =>
        code.SetProtectedCode(value));
        Assert.Equal("Protected code cannot be empty.", ex.Message);
    }

    [Fact]
    public void SetProtectedCode_ValidValue_StoresProtectedCode()
    {
        var (code, _) = DeliveryCode.Create(Now);
        code.SetProtectedCode("encrypted-sample-token");
        Assert.Equal("encrypted-sample-token", code.ProtectedCode);
    }

    [Fact]
    public void VerifyOrThrow_AtExactExpiryWithSurroundingSpaces_Succeeds()
    {
        var (code, plain) = DeliveryCode.Create(Now, TimeSpan.FromHours(2));

        code.VerifyOrThrow($"  {plain}  ", Now.AddHours(2));

        Assert.True(code.IsUsed);
    }

    [Fact]
    public void VerifyOrThrow_FourWrongAttemptsThenValid_Succeeds()
    {
        var (code, plain) = DeliveryCode.Create(Now);
        var wrong = plain == "000000" ? "999999" : "000000";

        for (var i = 0; i < DeliveryCode.MaxFailedAttempts - 1; i++)
        {
            Assert.Throws<DomainException>(() => code.VerifyOrThrow(wrong,
            Now.AddMinutes(i + 1)));
        }

        Assert.False(code.IsLocked);
        Assert.Equal(DeliveryCode.MaxFailedAttempts - 1, code.FailedAttempts);

        code.VerifyOrThrow(plain, Now.AddMinutes(10));
        Assert.True(code.IsUsed);
    }

    [Fact]
    public void Reset_WhenAlreadyUsed_ThrowsDomainException()
    {
        var (code, plain) = DeliveryCode.Create(Now);
        code.VerifyOrThrow(plain, Now.AddMinutes(1));

        var ex = Assert.Throws<DomainException>(() =>
        code.Reset(Now.AddMinutes(2)));
        Assert.Equal("Cannot reset a delivery code that has already been used.",
        ex.Message);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void Reset_NonPositiveTtl_ThrowsDomainException(int minutes)
    {
        var (code, _) = DeliveryCode.Create(Now);

        var ex = Assert.Throws<DomainException>(() =>
            code.Reset(Now.AddMinutes(1), TimeSpan.FromMinutes(minutes)));
        Assert.Equal("Delivery code TTL must be positive.", ex.Message);
    }

}