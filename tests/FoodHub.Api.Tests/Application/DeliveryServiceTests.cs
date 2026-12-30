using FoodHub.Application.Deliveries;
using FoodHub.Application.Orders;
using FoodHub.Domain;

namespace FoodHub.Api.Tests.Application;

public class DeliveryServiceTests
{
    private static readonly AddressDto DefaultAddress = new("10 Hung Vuong", "P2", "Cao Lanh", "Dong Thap");

    private static async Task<(InMemoryFoodHubHarness Harness, Guid OwnerId, Guid CustomerId, Guid ShipperUserId, Guid OrderId)>
        SetupReadyOrderAsync()
    {
        var harness = new InMemoryFoodHubHarness();
        var ownerId = Guid.NewGuid();
        var customerId = Guid.NewGuid();
        var shipperUserId = Guid.NewGuid();
        var restaurant = new Restaurant("Pho 24", ownerId);
        var item = new MenuItem(restaurant.Id, "Pho bo", new Money(50000));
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

        return (harness, ownerId, customerId, shipperUserId, created.Id);
    }

    [Fact]
    public async Task FullDeliveryWorkflow_PickUpAndConfirmWithCustomerCode_MarksDelivered()
    {
        var (harness, _, customerId, shipperUserId, orderId) = await SetupReadyOrderAsync();

        var pickupStatus = await harness.DeliveryService.PickUpOrderAsync(shipperUserId, orderId);
        Assert.Equal(OrderStatus.Delivering, pickupStatus.OrderStatus);

        var customerOrder = await harness.OrderService.GetOrderByIdAsync(customerId, UserRoles.Customer, orderId);
        var code = customerOrder.DeliveryConfirmationCode!;

        var delivered = await harness.DeliveryService.ConfirmDeliveryAsync(
            shipperUserId,
            orderId,
            new ConfirmDeliveryRequest(code));

        Assert.Equal(OrderStatus.Delivered, delivered.OrderStatus);
        Assert.NotNull(delivered.DeliveredAtUtc);

        var shipper = await harness.Store.GetByUserIdAsync(shipperUserId);
        Assert.Equal(0, shipper!.ActiveOrderCount);
    }

    [Fact]
    public async Task ConfirmDelivery_WrongCodePersistsFailedAttempts_AndRestaurantCanRegenerateAfterLock()
    {
        var (harness, ownerId, customerId, shipperUserId, orderId) = await SetupReadyOrderAsync();
        await harness.DeliveryService.PickUpOrderAsync(shipperUserId, orderId);

        var customerOrder = await harness.OrderService.GetOrderByIdAsync(customerId, UserRoles.Customer, orderId);
        var wrongCode = customerOrder.DeliveryConfirmationCode == "000000" ? "999999" : "000000";

        var savesBefore = harness.Store.SaveCount;
        for (var i = 0; i < DeliveryCode.MaxFailedAttempts; i++)
        {
            await Assert.ThrowsAsync<DomainException>(() =>
                harness.DeliveryService.ConfirmDeliveryAsync(shipperUserId, orderId, new ConfirmDeliveryRequest(wrongCode)));
        }

        Assert.Equal(savesBefore + DeliveryCode.MaxFailedAttempts, harness.Store.SaveCount);

        var regenerated = await harness.DeliveryService.RegenerateCodeAsync(ownerId, UserRoles.RestaurantOwner, orderId);
        Assert.False(regenerated.IsCodeLocked);
        Assert.Equal(0, regenerated.CodeFailedAttempts);

        var refreshedCustomerOrder = await harness.OrderService.GetOrderByIdAsync(customerId, UserRoles.Customer, orderId);
        var delivered = await harness.DeliveryService.ConfirmDeliveryAsync(
            shipperUserId,
            orderId,
            new ConfirmDeliveryRequest(refreshedCustomerOrder.DeliveryConfirmationCode!));

        Assert.Equal(OrderStatus.Delivered, delivered.OrderStatus);
    }

    [Fact]
    public async Task ConfirmDelivery_ByAnotherShipper_ThrowsForbidden()
    {
        var (harness, _, _, _, orderId) = await SetupReadyOrderAsync();
        var otherShipperUserId = Guid.NewGuid();
        await harness.Store.AddAsync(new Shipper(otherShipperUserId));

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            harness.DeliveryService.ConfirmDeliveryAsync(otherShipperUserId, orderId, new ConfirmDeliveryRequest("123456")));
    }

    [Fact]
    public async Task UpdateAvailabilityAndGetAvailableOrders_WorkAsExpected()
    {
        var harness = new InMemoryFoodHubHarness();
        var ownerId = Guid.NewGuid();
        var shipperUserId = Guid.NewGuid();
        var restaurant = new Restaurant("Pho 24", ownerId);
        var item = new MenuItem(restaurant.Id, "Pho bo", new Money(50000));
        await harness.Store.AddAsync(new Shipper(shipperUserId));
        harness.Store.AddRestaurant(restaurant);
        harness.Store.AddMenuItem(item);

        var order = await harness.OrderService.CreateOrderAsync(
            Guid.NewGuid(),
            new CreateOrderRequest(restaurant.Id, DefaultAddress, new[] { new OrderItemRequest(item.Id, 1) }));
        await harness.OrderService.AcceptOrderAsync(ownerId, order.Id);

        var available = await harness.DeliveryService.GetAvailableOrdersAsync(shipperUserId);
        Assert.Single(available);
        Assert.Equal(order.Id, available[0].OrderId);

        var isAvailable = await harness.DeliveryService.UpdateAvailabilityAsync(
            shipperUserId,
            new UpdateAvailabilityRequest(false));
        Assert.False(isAvailable);
    }

    [Fact]
    public async Task PickUpAndRegenerateCode_PermissionChecks_EnforceOwnershipAndRoles()
    {
        var (harness, _, customerId, shipperUserId, orderId) = await SetupReadyOrderAsync();
        var otherShipperUserId = Guid.NewGuid();
        await harness.Store.AddAsync(new Shipper(otherShipperUserId));

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            harness.DeliveryService.PickUpOrderAsync(otherShipperUserId, orderId));

        await harness.DeliveryService.PickUpOrderAsync(shipperUserId, orderId);

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            harness.DeliveryService.RegenerateCodeAsync(customerId, UserRoles.Customer, orderId));

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            harness.DeliveryService.RegenerateCodeAsync(Guid.NewGuid(), UserRoles.RestaurantOwner, orderId));

        var adminRegenerated = await harness.DeliveryService.RegenerateCodeAsync(
            Guid.NewGuid(),
            UserRoles.Admin,
            orderId);

        Assert.False(adminRegenerated.IsCodeLocked);
        Assert.Equal(0, adminRegenerated.CodeFailedAttempts);
    }

    [Fact]
    public async Task GetMyProfileAndHistory_ReflectRealShipperStateAndOrders()
    {
        var (harness, _, customerId, shipperUserId, firstOrderId) = await SetupReadyOrderAsync();
        var otherShipperUserId = Guid.NewGuid();
        await harness.Store.AddAsync(new Shipper(otherShipperUserId));

        var initialProfile = await harness.DeliveryService.GetMyProfileAsync(shipperUserId);
        Assert.True(initialProfile.IsAvailable);
        Assert.Equal(1, initialProfile.ActiveOrderCount);
        Assert.Equal(Shipper.MaxActiveOrders, initialProfile.MaxActiveOrders);

        // Other shipper has no history
        var otherHistory = await harness.DeliveryService.GetMyDeliveryHistoryAsync(otherShipperUserId);
        Assert.Empty(otherHistory);

        // Complete first order
        await harness.DeliveryService.PickUpOrderAsync(shipperUserId, firstOrderId);
        var customerOrder = await harness.OrderService.GetOrderByIdAsync(customerId, UserRoles.Customer, firstOrderId);
        await harness.DeliveryService.ConfirmDeliveryAsync(
            shipperUserId,
            firstOrderId,
            new ConfirmDeliveryRequest(customerOrder.DeliveryConfirmationCode!));

        // Toggle offline and verify profile reflects it
        await harness.DeliveryService.UpdateAvailabilityAsync(shipperUserId, new UpdateAvailabilityRequest(false));
        var updatedProfile = await harness.DeliveryService.GetMyProfileAsync(shipperUserId);
        Assert.False(updatedProfile.IsAvailable);
        Assert.Equal(0, updatedProfile.ActiveOrderCount);

        // History returns completed order with accurate total and timestamps
        var history = await harness.DeliveryService.GetMyDeliveryHistoryAsync(shipperUserId);
        Assert.Single(history);
        Assert.Equal(firstOrderId, history[0].OrderId);
        Assert.Equal(OrderStatus.Delivered, history[0].OrderStatus);
        Assert.Equal(50000m, history[0].Total);
        Assert.NotNull(history[0].DeliveryAddress);
        Assert.NotNull(history[0].PickedUpAtUtc);
        Assert.NotNull(history[0].DeliveredAtUtc);
    }
}
