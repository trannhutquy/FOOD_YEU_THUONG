using FoodHub.Application.Abstractions;
using FoodHub.Domain;
using Microsoft.EntityFrameworkCore;

namespace FoodHub.Infrastructure.Persistence;

/// <summary>
/// Idempotent database seeder that persists SampleAccounts and DataSeeder entities into AppDbContext
/// with real hashed passwords and complete order/delivery/review relationships for Swagger and integration testing.
/// </summary>
public static class DatabaseSeeder
{
    public static async Task SeedAsync(
        AppDbContext db,
        IPasswordHasher passwordHasher,
        IDeliveryCodeProtector? codeProtector = null,
        CancellationToken ct = default)
    {
        ArgumentNullException.ThrowIfNull(db);
        ArgumentNullException.ThrowIfNull(passwordHasher);

        if (await db.Users.AnyAsync(ct))
            return;

        var now = DateTime.UtcNow;

        var users = SampleAccounts.All
            .Select(account => account.ToUser(passwordHasher.Hash(account.RawPassword)))
            .ToList();

        var restaurants = DataSeeder.Restaurants
            .Select(r => new Restaurant(r.Name, r.OwnerUserId, r.IsOpen, r.Address, r.Id))
            .ToList();

        var menuItems = DataSeeder.MenuItems
            .Select(m => new MenuItem(m.RestaurantId, m.Name, new Money(m.Price.Amount), m.IsAvailable, m.Id))
            .ToList();

        var shipper1 = Shipper.Restore(
            DataSeeder.Shipper1Id,
            SampleAccounts.ShipperNhanh.Id,
            isAvailable: true,
            version: 1,
            activeOrderIds: Array.Empty<Guid>());

        var shipper2 = Shipper.Restore(
            DataSeeder.Shipper2Id,
            SampleAccounts.ShipperNam.Id,
            isAvailable: true,
            version: 1,
            activeOrderIds: Array.Empty<Guid>());

        var shipper3 = Shipper.Restore(
            DataSeeder.Shipper3Id,
            SampleAccounts.ShipperBinh.Id,
            isAvailable: false,
            version: 1,
            activeOrderIds: Array.Empty<Guid>());

        var orderDeliveredReviewed = BuildReadyOrder(DataSeeder.OrderDeliveredReviewed, now.AddMinutes(-120));
        var deliveryReviewed = CompleteSampleDelivery(
            orderDeliveredReviewed,
            shipper1,
            codeProtector,
            now.AddMinutes(-110),
            now.AddMinutes(-95),
            isReviewed: true);

        var orderDeliveredPendingReview = BuildReadyOrder(DataSeeder.OrderDeliveredPendingReview, now.AddMinutes(-60));
        var deliveryPendingReview = CompleteSampleDelivery(
            orderDeliveredPendingReview,
            shipper2,
            codeProtector,
            now.AddMinutes(-50),
            now.AddMinutes(-35),
            isReviewed: false);

        var orderDelivering = BuildReadyOrder(DataSeeder.OrderDelivering, now.AddMinutes(-30));
        var deliveryDelivering = Delivery.Assign(orderDelivering, shipper1, now.AddMinutes(-25));
        var plainCode = deliveryDelivering.StartDelivery(orderDelivering, now.AddMinutes(-20), TimeSpan.FromDays(7));
        if (codeProtector is not null && deliveryDelivering.Code is not null)
            deliveryDelivering.Code.SetProtectedCode(codeProtector.Protect(plainCode));

        var orderPreparing = CloneOrder(DataSeeder.OrderPreparing, now.AddMinutes(-15));
        var orderPending = CloneOrder(DataSeeder.OrderPending, now.AddMinutes(-5));

        var sampleReview = Review.Restore(
            DataSeeder.SampleReview.Id,
            orderDeliveredReviewed.Id,
            orderDeliveredReviewed.CustomerId,
            orderDeliveredReviewed.RestaurantId,
            orderDeliveredReviewed.ShipperId,
            DataSeeder.SampleReview.RestaurantRating,
            DataSeeder.SampleReview.RestaurantComment,
            DataSeeder.SampleReview.ShipperRating,
            DataSeeder.SampleReview.ShipperComment,
            now.AddMinutes(-90));

        await db.Users.AddRangeAsync(users, ct);
        await db.Restaurants.AddRangeAsync(restaurants, ct);
        await db.MenuItems.AddRangeAsync(menuItems, ct);
        await db.Shippers.AddRangeAsync(new[] { shipper1, shipper2, shipper3 }, ct);
        await db.Orders.AddRangeAsync(new[]
        {
            orderDeliveredReviewed,
            orderDeliveredPendingReview,
            orderDelivering,
            orderPreparing,
            orderPending
        }, ct);
        await db.Deliveries.AddRangeAsync(new[]
        {
            deliveryReviewed,
            deliveryPendingReview,
            deliveryDelivering
        }, ct);
        await db.Reviews.AddAsync(sampleReview, ct);

        await db.SaveChangesAsync(ct);
    }

    private static Order BuildReadyOrder(Order source, DateTime createdAtUtc) =>
        Order.Restore(
            source.Id,
            source.CustomerId,
            source.RestaurantId,
            OrderStatus.ReadyForPickup,
            shipperId: null,
            CloneAddress(source.DeliveryAddress),
            new Money(source.ShippingFee.Amount),
            new Money(source.DiscountAmount.Amount),
            source.AppliedVoucherCode,
            isReviewed: false,
            createdAtUtc,
            source.Items.Select(i => new OrderItem(i.MenuItemId, i.Name, new Money(i.UnitPrice.Amount), i.Quantity)));

    private static Order CloneOrder(Order source, DateTime createdAtUtc) =>
        Order.Restore(
            source.Id,
            source.CustomerId,
            source.RestaurantId,
            source.Status,
            source.ShipperId,
            CloneAddress(source.DeliveryAddress),
            new Money(source.ShippingFee.Amount),
            new Money(source.DiscountAmount.Amount),
            source.AppliedVoucherCode,
            source.IsReviewed,
            createdAtUtc,
            source.Items.Select(i => new OrderItem(i.MenuItemId, i.Name, new Money(i.UnitPrice.Amount), i.Quantity)));

    private static Address? CloneAddress(Address? address) =>
        address is null
            ? null
            : new Address(address.Street, address.Ward, address.District, address.City, address.Note);

    private static Delivery CompleteSampleDelivery(
        Order order,
        Shipper shipper,
        IDeliveryCodeProtector? codeProtector,
        DateTime assignedAtUtc,
        DateTime deliveredAtUtc,
        bool isReviewed)
    {
        var delivery = Delivery.Assign(order, shipper, assignedAtUtc);
        var plainCode = delivery.StartDelivery(order, assignedAtUtc.AddMinutes(5));
        if (codeProtector is not null && delivery.Code is not null)
            delivery.Code.SetProtectedCode(codeProtector.Protect(plainCode));
        delivery.ConfirmDelivery(order, shipper, plainCode, deliveredAtUtc);

        if (isReviewed)
            order.MarkReviewed();

        return delivery;
    }
}
