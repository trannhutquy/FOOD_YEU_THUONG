using FoodHub.Application.Abstractions;

namespace FoodHub.Infrastructure.Services;

public sealed class SystemClock : IClock
{
    public DateTime UtcNow => DateTime.UtcNow;
}
