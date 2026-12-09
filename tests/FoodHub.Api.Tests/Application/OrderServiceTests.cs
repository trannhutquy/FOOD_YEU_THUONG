using FoodHub.Application.Orders;
using FoodHub.Domain;

namespace FoodHub.Api.Tests.Application;

public class OrderServiceTests
{
    private static readonly AddressDto DefaultAddress = new("12 Le Loi", "P1", "Cao Lanh", "Dong Thap");

    [Fact]
    public async Task CreateOrder_WithValidItems_ComputesTotalsAndSaves()
    {
        var harness = new InMemoryFoodHubHarness();
        var ownerId = Guid.NewGuid();
        var customerId = Guid.NewGuid();
        var restaurant = new Restaurant("Com Tam", ownerId);
        var item = new MenuItem(restaurant.Id, "Suon bi", new Money(45000));

        harness.Store.AddRestaurant(restaurant);
        harness.Store.AddMenuItem(item);

        var result = await harness.OrderService.CreateOrderAsync(
            customerId,
            new CreateOrderRequest(
                restaurant.Id,
                DefaultAddress,
                new[] { new OrderItemRequest(item.Id, 2) },
                ShippingFee: 15000));

        Assert.Equal(OrderStatus.Pending, result.Status);
        Assert.Equal(90000m, result.Subtotal);
        Assert.Equal(15000m, result.ShippingFee);
        Assert.Equal(105000m, result.Total);
        Assert.Equal(1, harness.Store.SaveCount);
    }

    [Fact]
    public async Task CreateOrder_ItemsFromAnotherRestaurant_ThrowsDomainException()
    {
        var harness = new InMemoryFoodHubHarness();
        var restaurant = new Restaurant("Com Tam", Guid.NewGuid());
        var otherItem = new MenuItem(Guid.NewGuid(), "Pho", new Money(50000));

        harness.Store.AddRestaurant(restaurant);
        harness.Store.AddMenuItem(otherItem);

        await Assert.ThrowsAsync<DomainException>(() =>
            harness.OrderService.CreateOrderAsync(
                Guid.NewGuid(),
                new CreateOrderRequest(
                    restaurant.Id,
                    DefaultAddress,
                    new[] { new OrderItemRequest(otherItem.Id, 1) })));
    }

    [Fact]
    public async Task CancelOrder_AfterShipperAccepted_ReleasesShipperSlot()
    {
        var harness = new InMemoryFoodHubHarness();
        var ownerId = Guid.NewGuid();
        var customerId = Guid.NewGuid();
        var shipperUserId = Guid.NewGuid();
        var restaurant = new Restaurant("Com Tam", ownerId);
        var item = new MenuItem(restaurant.Id, "Suon bi", new Money(45000));
        var shipper = new Shipper(shipperUserId);

        harness.Store.AddRestaurant(restaurant);
        harness.Store.AddMenuItem(item);
        await harness.Store.AddAsync(shipper);

        var created = await harness.OrderService.CreateOrderAsync(
            customerId,
            new CreateOrderRequest(restaurant.Id, DefaultAddress, new[] { new OrderItemRequest(item.Id, 1) }));

        await harness.OrderService.AcceptOrderAsync(ownerId, created.Id);
        await harness.DeliveryService.AcceptDeliveryAsync(shipperUserId, created.Id);
        Assert.Equal(1, shipper.ActiveOrderCount);

        var cancelled = await harness.OrderService.CancelOrderAsync(
            customerId,
            created.Id,
            new CancelOrderRequest("Changed my mind"));

        Assert.Equal(OrderStatus.Cancelled, cancelled.Status);
        Assert.Equal(0, shipper.ActiveOrderCount);
    }

    [Fact]
    public async Task AcceptOrder_ByDifferentRestaurantOwner_ThrowsForbidden()
    {
        var harness = new InMemoryFoodHubHarness();
        var restaurant = new Restaurant("Com Tam", Guid.NewGuid());
        var item = new MenuItem(restaurant.Id, "Suon bi", new Money(45000));
        harness.Store.AddRestaurant(restaurant);
        harness.Store.AddMenuItem(item);

        var created = await harness.OrderService.CreateOrderAsync(
            Guid.NewGuid(),
            new CreateOrderRequest(restaurant.Id, DefaultAddress, new[] { new OrderItemRequest(item.Id, 1) }));

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            harness.OrderService.AcceptOrderAsync(Guid.NewGuid(), created.Id));
    }

    [Fact]
    public async Task GetOrderById_ShowsSixDigitCodeOnlyToCustomerDuringDelivery()
    {
        var harness = new InMemoryFoodHubHarness();
        var ownerId = Guid.NewGuid();
        var customerId = Guid.NewGuid();
        var shipperUserId = Guid.NewGuid();
        var restaurant = new Restaurant("Com Tam", ownerId);
        var item = new MenuItem(restaurant.Id, "Suon bi", new Money(45000));
        var shipper = new Shipper(shipperUserId);

        harness.Store.AddRestaurant(restaurant);
        harness.Store.AddMenuItem(item);
        await harness.Store.AddAsync(shipper);

        var created = await harness.OrderService.CreateOrderAsync(
            customerId,
            new CreateOrderRequest(restaurant.Id, DefaultAddress, new[] { new OrderItemRequest(item.Id, 1) }));

        await harness.OrderService.AcceptOrderAsync(ownerId, created.Id);
        await harness.OrderService.StartPreparingAsync(ownerId, created.Id);
        await harness.OrderService.MarkReadyAsync(ownerId, created.Id);
        await harness.DeliveryService.PickUpOrderAsync(shipperUserId, created.Id);

        var customerView = await harness.OrderService.GetOrderByIdAsync(customerId, UserRoles.Customer, created.Id);
        var shipperView = await harness.OrderService.GetOrderByIdAsync(shipperUserId, UserRoles.Shipper, created.Id);
        var ownerView = await harness.OrderService.GetOrderByIdAsync(ownerId, UserRoles.RestaurantOwner, created.Id);

        Assert.NotNull(customerView.DeliveryConfirmationCode);
        Assert.Equal(6, customerView.DeliveryConfirmationCode!.Length);
        Assert.Null(shipperView.DeliveryConfirmationCode);
        Assert.Null(ownerView.DeliveryConfirmationCode);

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            harness.OrderService.GetOrderByIdAsync(Guid.NewGuid(), UserRoles.Customer, created.Id));

        var adminView = await harness.OrderService.GetOrderByIdAsync(Guid.NewGuid(), UserRoles.Admin, created.Id);
        Assert.Equal(created.Id, adminView.Id);
        Assert.Null(adminView.DeliveryConfirmationCode);
    }

    [Fact]
    public async Task RejectOrder_ByOwner_SetsRejectedAndReason_AndByOtherOwnerThrowsForbidden()
    {
        var harness = new InMemoryFoodHubHarness();
        var ownerId = Guid.NewGuid();
        var restaurant = new Restaurant("Com Tam", ownerId);
        var item = new MenuItem(restaurant.Id, "Suon bi", new Money(45000));
        harness.Store.AddRestaurant(restaurant);
        harness.Store.AddMenuItem(item);

        var created = await harness.OrderService.CreateOrderAsync(
            Guid.NewGuid(),
            new CreateOrderRequest(restaurant.Id, DefaultAddress, new[] { new OrderItemRequest(item.Id, 1) }));

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            harness.OrderService.RejectOrderAsync(Guid.NewGuid(), created.Id, new RejectOrderRequest("Out of stock")));

        var rejected = await harness.OrderService.RejectOrderAsync(
            ownerId,
            created.Id,
            new RejectOrderRequest("  Out of stock  "));

        Assert.Equal(OrderStatus.Rejected, rejected.Status);
        Assert.Equal("Out of stock", rejected.RejectionReason);
    }

    [Fact]
    public async Task CreateOrder_WithEmptyItemsOrMissingMenuItem_ThrowsExpectedException()
    {
        var harness = new InMemoryFoodHubHarness();
        var restaurant = new Restaurant("Com Tam", Guid.NewGuid());
        harness.Store.AddRestaurant(restaurant);

        await Assert.ThrowsAsync<DomainException>(() =>
            harness.OrderService.CreateOrderAsync(
                Guid.NewGuid(),
                new CreateOrderRequest(restaurant.Id, DefaultAddress, Array.Empty<OrderItemRequest>())));

        await Assert.ThrowsAsync<NotFoundException>(() =>
            harness.OrderService.CreateOrderAsync(
                Guid.NewGuid(),
                new CreateOrderRequest(restaurant.Id, DefaultAddress, new[] { new OrderItemRequest(Guid.NewGuid(), 1) })));
    }

    [Fact]
    public async Task CreateOrder_WithValidVoucher_AppliesDiscountAndRedeems()
    {
        var harness = new InMemoryFoodHubHarness();
        var restaurant = new Restaurant("Com Tam", Guid.NewGuid());
        var item = new MenuItem(restaurant.Id, "Suon bi", new Money(45000));
        var voucher = new Voucher("GIAM10K", VoucherType.FixedAmount, 10000, null, 50000, harness.Clock.UtcNow.AddDays(3), 5);

        harness.Store.AddRestaurant(restaurant);
        harness.Store.AddMenuItem(item);
        harness.Store.AddVoucher(voucher);

        var customerId = Guid.NewGuid();
        var result = await harness.OrderService.CreateOrderAsync(
            customerId,
            new CreateOrderRequest(
                restaurant.Id,
                DefaultAddress,
                new[] { new OrderItemRequest(item.Id, 2) },
                VoucherCode: "giam10k",
                ShippingFee: 15000));

        Assert.Equal(90000m, result.Subtotal);
        Assert.Equal(15000m, result.ShippingFee);
        Assert.Equal(10000m, result.DiscountAmount);
        Assert.Equal(95000m, result.Total);
        Assert.Equal("GIAM10K", result.AppliedVoucherCode);
        Assert.Equal(1, voucher.UsedCount);
    }

    [Fact]
    public async Task CancelOrRejectOrder_WithAppliedVoucher_RefundsVoucherForReuse()
    {
        var harness = new InMemoryFoodHubHarness();
        var ownerId = Guid.NewGuid();
        var customerId = Guid.NewGuid();
        var restaurant = new Restaurant("Com Tam", ownerId);
        var item = new MenuItem(restaurant.Id, "Suon bi", new Money(50000));
        var voucher = new Voucher("ONCE15K", VoucherType.FixedAmount, 15000, null, 0, harness.Clock.UtcNow.AddDays(3), 1);

        harness.Store.AddRestaurant(restaurant);
        harness.Store.AddMenuItem(item);
        harness.Store.AddVoucher(voucher);

        var firstOrder = await harness.OrderService.CreateOrderAsync(
            customerId,
            new CreateOrderRequest(restaurant.Id, DefaultAddress, new[] { new OrderItemRequest(item.Id, 1) }, VoucherCode: "ONCE15K"));
        Assert.Equal(1, voucher.UsedCount);

        await harness.OrderService.CancelOrderAsync(customerId, firstOrder.Id, new CancelOrderRequest("Doi y"));
        Assert.Equal(0, voucher.UsedCount);

        var secondOrder = await harness.OrderService.CreateOrderAsync(
            customerId,
            new CreateOrderRequest(restaurant.Id, DefaultAddress, new[] { new OrderItemRequest(item.Id, 1) }, VoucherCode: "ONCE15K"));
        Assert.Equal(1, voucher.UsedCount);

        await harness.OrderService.RejectOrderAsync(ownerId, secondOrder.Id, new RejectOrderRequest("Het mon"));
        Assert.Equal(0, voucher.UsedCount);
    }
}
