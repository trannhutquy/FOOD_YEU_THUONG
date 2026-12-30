using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using FoodHub.Application.Abstractions;
using FoodHub.Application.Auth;
using FoodHub.Application.Deliveries;
using FoodHub.Application.Orders;
using FoodHub.Application.Restaurants;
using FoodHub.Domain;
using FoodHub.Infrastructure.Persistence;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Xunit;

namespace FoodHub.Api.Tests;

public class DeliveryFlowIntegrationTests
{
    private const string TestJwtKey = "test-super-secret-jwt-key-at-least-32-chars!";
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    private static readonly AddressDto SampleAddress =
        new("10 Hung Vuong", "P2", "Cao Lanh", "Dong Thap");

    private static async Task AssertStatusAsync(HttpResponseMessage response, HttpStatusCode expected)
    {
        if (response.StatusCode != expected)
        {
            var body = await response.Content.ReadAsStringAsync();
            Assert.Fail($"Expected HTTP {(int)expected} ({expected}), got {(int)response.StatusCode} ({response.StatusCode}). Body: {body}");
        }
    }

    private static async Task<HttpClient> CreateRoleClientAsync(
        DeliveryTestWebApplicationFactory factory,
        string email,
        string fullName,
        UserRole role,
        string? restaurantName = null)
    {
        var client = factory.CreateClient();
        var res = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest(email, "matkhau123", fullName, role, restaurantName));
        await AssertStatusAsync(res, HttpStatusCode.Created);

        var auth = await res.Content.ReadFromJsonAsync<AuthResult>(JsonOpts);
        Assert.NotNull(auth);
        Assert.False(string.IsNullOrWhiteSpace(auth.AccessToken));

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return client;
    }

    private static async Task<(RestaurantDto Restaurant, MenuItemDto Item)> SetupRestaurantAndMenuAsync(
        HttpClient ownerClient,
        string restaurantName)
    {
        var restaurants = await ownerClient.GetFromJsonAsync<List<RestaurantDto>>("/api/restaurants", JsonOpts);
        Assert.NotNull(restaurants);
        var restaurant = Assert.Single(restaurants, r => r.Name == restaurantName);

        var addItemRes = await ownerClient.PostAsJsonAsync($"/api/restaurants/{restaurant.Id}/menu",
            new CreateMenuItemRequest("Com Tam Suon", 45000, true));
        await AssertStatusAsync(addItemRes, HttpStatusCode.Created);

        var item = await addItemRes.Content.ReadFromJsonAsync<MenuItemDto>(JsonOpts);
        Assert.NotNull(item);
        return (restaurant, item);
    }

    private static async Task<OrderDetailsDto> CreateAcceptedOrderAsync(
        HttpClient customerClient,
        HttpClient ownerClient,
        Guid restaurantId,
        Guid menuItemId)
    {
        var createRes = await customerClient.PostAsJsonAsync("/api/orders",
            new CreateOrderRequest(restaurantId, SampleAddress, new[] { new OrderItemRequest(menuItemId, 1) }));
        await AssertStatusAsync(createRes, HttpStatusCode.Created);

        var created = await createRes.Content.ReadFromJsonAsync<OrderDetailsDto>(JsonOpts);
        Assert.NotNull(created);
        Assert.Equal(OrderStatus.Pending, created.Status);

        var acceptRes = await ownerClient.PostAsync($"/api/orders/{created.Id}/accept", null);
        await AssertStatusAsync(acceptRes, HttpStatusCode.OK);
        return created;
    }

    [Fact]
    public async Task DeliveryFlow_PlaceAcceptPickupConfirmWithSixDigitCode_MarksDeliveredAndPreventsCodeReuse()
    {
        using var factory = new DeliveryTestWebApplicationFactory();
        using var ownerClient = await CreateRoleClientAsync(factory, "owner1@mail.com", "Chu Quan", UserRole.Restaurant, "Quan Com Tam");
        using var shipperClient = await CreateRoleClientAsync(factory, "shipper1@mail.com", "Shipper 1", UserRole.Shipper);
        using var customerClient = await CreateRoleClientAsync(factory, "cust1@mail.com", "Khach 1", UserRole.Customer);

        var (restaurant, item) = await SetupRestaurantAndMenuAsync(ownerClient, "Quan Com Tam");

        // 1. Đặt đơn & quán duyệt Accepted
        var order = await CreateAcceptedOrderAsync(customerClient, ownerClient, restaurant.Id, item.Id);

        // 2. Shipper xem đơn sẵn sàng và chủ động nhận đơn
        var available = await shipperClient.GetFromJsonAsync<List<AvailableOrderDto>>("/api/deliveries/available", JsonOpts);
        Assert.NotNull(available);
        Assert.Contains(available, o => o.OrderId == order.Id);

        var acceptRes = await shipperClient.PostAsync($"/api/deliveries/{order.Id}/accept", null);
        await AssertStatusAsync(acceptRes, HttpStatusCode.OK);
        var acceptedDelivery = await acceptRes.Content.ReadFromJsonAsync<DeliveryStatusDto>(JsonOpts);
        Assert.NotNull(acceptedDelivery);
        Assert.Equal(order.Id, acceptedDelivery.OrderId);
        Assert.NotEqual(Guid.Empty, acceptedDelivery.ShipperId);

        // Quán nấu và báo ReadyForPickup (đơn đã có shipper nên giữ nguyên shipper đó)
        await AssertStatusAsync(await ownerClient.PostAsync($"/api/orders/{order.Id}/preparing", null), HttpStatusCode.OK);
        await AssertStatusAsync(await ownerClient.PostAsync($"/api/orders/{order.Id}/ready", null), HttpStatusCode.OK);

        // 3. Shipper lấy hàng -> chuyển Delivering và sinh mã xác nhận 6 số
        var pickupRes = await shipperClient.PostAsync($"/api/deliveries/{order.Id}/pickup", null);
        await AssertStatusAsync(pickupRes, HttpStatusCode.OK);
        var pickedUp = await pickupRes.Content.ReadFromJsonAsync<DeliveryStatusDto>(JsonOpts);
        Assert.NotNull(pickedUp);
        Assert.Equal(OrderStatus.Delivering, pickedUp.OrderStatus);
        Assert.NotNull(pickedUp.PickedUpAtUtc);

        // Bảo mật mã 6 số: cả Shipper lẫn Chủ quán xem đơn đều thấy mã = null, chỉ Khách đặt đơn thấy mã
        var shipperOrderView = await shipperClient.GetFromJsonAsync<OrderDetailsDto>($"/api/orders/{order.Id}", JsonOpts);
        Assert.NotNull(shipperOrderView);
        Assert.Null(shipperOrderView.DeliveryConfirmationCode);

        var ownerOrderView = await ownerClient.GetFromJsonAsync<OrderDetailsDto>($"/api/orders/{order.Id}", JsonOpts);
        Assert.NotNull(ownerOrderView);
        Assert.Null(ownerOrderView.DeliveryConfirmationCode);

        var customerOrderView = await customerClient.GetFromJsonAsync<OrderDetailsDto>($"/api/orders/{order.Id}", JsonOpts);
        Assert.NotNull(customerOrderView);
        Assert.NotNull(customerOrderView.DeliveryConfirmationCode);
        var plainCode = customerOrderView.DeliveryConfirmationCode;
        Assert.Equal(DeliveryCode.CodeLength, plainCode.Length);
        Assert.True(plainCode.All(char.IsAsciiDigit));

        // 4. Shipper nhập mã 6 số xác nhận đã giao -> Delivered
        var confirmRes = await shipperClient.PostAsJsonAsync($"/api/deliveries/{order.Id}/confirm",
            new ConfirmDeliveryRequest(plainCode));
        await AssertStatusAsync(confirmRes, HttpStatusCode.OK);
        var delivered = await confirmRes.Content.ReadFromJsonAsync<DeliveryStatusDto>(JsonOpts);
        Assert.NotNull(delivered);
        Assert.Equal(OrderStatus.Delivered, delivered.OrderStatus);
        Assert.NotNull(delivered.DeliveredAtUtc);

        // Mã 6 số chỉ dùng 1 lần: gọi confirm lần 2 -> 400 BadRequest
        var reuseRes = await shipperClient.PostAsJsonAsync($"/api/deliveries/{order.Id}/confirm",
            new ConfirmDeliveryRequest(plainCode));
        await AssertStatusAsync(reuseRes, HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task DeliveryFlow_CompletingDelivery_FreesShipperSlotForThirdOrder()
    {
        using var factory = new DeliveryTestWebApplicationFactory();
        using var ownerClient = await CreateRoleClientAsync(factory, "owner2@mail.com", "Chu Quan", UserRole.Restaurant, "Quan Pho");
        using var shipperClient = await CreateRoleClientAsync(factory, "shipper2@mail.com", "Shipper 2", UserRole.Shipper);
        using var customerClient = await CreateRoleClientAsync(factory, "cust2@mail.com", "Khach 2", UserRole.Customer);

        var (restaurant, item) = await SetupRestaurantAndMenuAsync(ownerClient, "Quan Pho");

        var order1 = await CreateAcceptedOrderAsync(customerClient, ownerClient, restaurant.Id, item.Id);
        var order2 = await CreateAcceptedOrderAsync(customerClient, ownerClient, restaurant.Id, item.Id);
        var order3 = await CreateAcceptedOrderAsync(customerClient, ownerClient, restaurant.Id, item.Id);

        // Shipper nhận đủ tối đa 2 đơn -> đơn thứ 3 -> chặn 400 BadRequest
        await AssertStatusAsync(await shipperClient.PostAsync($"/api/deliveries/{order1.Id}/accept", null), HttpStatusCode.OK);
        await AssertStatusAsync(await shipperClient.PostAsync($"/api/deliveries/{order2.Id}/accept", null), HttpStatusCode.OK);
        await AssertStatusAsync(await shipperClient.PostAsync($"/api/deliveries/{order3.Id}/accept", null), HttpStatusCode.BadRequest);

        // Hoàn tất giao đơn 1 (Delivered) -> phải giải phóng 1 suất cho shipper
        await AssertStatusAsync(await ownerClient.PostAsync($"/api/orders/{order1.Id}/preparing", null), HttpStatusCode.OK);
        await AssertStatusAsync(await ownerClient.PostAsync($"/api/orders/{order1.Id}/ready", null), HttpStatusCode.OK);
        await AssertStatusAsync(await shipperClient.PostAsync($"/api/deliveries/{order1.Id}/pickup", null), HttpStatusCode.OK);

        var customerView = await customerClient.GetFromJsonAsync<OrderDetailsDto>($"/api/orders/{order1.Id}", JsonOpts);
        Assert.NotNull(customerView?.DeliveryConfirmationCode);
        await AssertStatusAsync(
            await shipperClient.PostAsJsonAsync($"/api/deliveries/{order1.Id}/confirm",
                new ConfirmDeliveryRequest(customerView.DeliveryConfirmationCode)),
            HttpStatusCode.OK);

        // Sau khi giao xong đơn 1, shipper nhận được đơn 3 thành công
        await AssertStatusAsync(await shipperClient.PostAsync($"/api/deliveries/{order3.Id}/accept", null), HttpStatusCode.OK);
    }

    [Fact]
    public async Task DeliveryFlow_InvalidStateNotFoundAndLockedCode_Return400And404()
    {
        using var factory = new DeliveryTestWebApplicationFactory();
        using var ownerClient = await CreateRoleClientAsync(factory, "owner3@mail.com", "Chu Quan", UserRole.Restaurant, "Quan Bun Bo");
        using var shipperClient = await CreateRoleClientAsync(factory, "shipper3@mail.com", "Shipper 3", UserRole.Shipper);
        using var customerClient = await CreateRoleClientAsync(factory, "cust3@mail.com", "Khach 3", UserRole.Customer);

        var (restaurant, item) = await SetupRestaurantAndMenuAsync(ownerClient, "Quan Bun Bo");
        var order = await CreateAcceptedOrderAsync(customerClient, ownerClient, restaurant.Id, item.Id);

        // OrderId không tồn tại -> 404 NotFound
        var missingOrderId = Guid.NewGuid();
        await AssertStatusAsync(await shipperClient.PostAsync($"/api/deliveries/{missingOrderId}/accept", null), HttpStatusCode.NotFound);
        await AssertStatusAsync(await shipperClient.PostAsync($"/api/deliveries/{missingOrderId}/pickup", null), HttpStatusCode.NotFound);

        // Nhận đơn rồi cố pickup trước khi quán ReadyForPickup -> 400 BadRequest
        await AssertStatusAsync(await shipperClient.PostAsync($"/api/deliveries/{order.Id}/accept", null), HttpStatusCode.OK);
        await AssertStatusAsync(await shipperClient.PostAsync($"/api/deliveries/{order.Id}/pickup", null), HttpStatusCode.BadRequest);

        // Quán báo ReadyForPickup nhưng shipper chưa pickup mà gọi confirm -> 400 BadRequest
        await AssertStatusAsync(await ownerClient.PostAsync($"/api/orders/{order.Id}/preparing", null), HttpStatusCode.OK);
        await AssertStatusAsync(await ownerClient.PostAsync($"/api/orders/{order.Id}/ready", null), HttpStatusCode.OK);
        await AssertStatusAsync(
            await shipperClient.PostAsJsonAsync($"/api/deliveries/{order.Id}/confirm", new ConfirmDeliveryRequest("123456")),
            HttpStatusCode.BadRequest);

        // Lấy hàng rồi nhập sai mã 5 lần -> khoá mã; nhập lại đúng mã cũ vẫn phải bị chặn 400
        await AssertStatusAsync(await shipperClient.PostAsync($"/api/deliveries/{order.Id}/pickup", null), HttpStatusCode.OK);
        var customerView = await customerClient.GetFromJsonAsync<OrderDetailsDto>($"/api/orders/{order.Id}", JsonOpts);
        Assert.NotNull(customerView?.DeliveryConfirmationCode);
        var validCode = customerView.DeliveryConfirmationCode;
        var wrongCode = validCode == "000000" ? "999999" : "000000";

        for (var i = 0; i < DeliveryCode.MaxFailedAttempts; i++)
        {
            await AssertStatusAsync(
                await shipperClient.PostAsJsonAsync($"/api/deliveries/{order.Id}/confirm", new ConfirmDeliveryRequest(wrongCode)),
                HttpStatusCode.BadRequest);
        }

        await AssertStatusAsync(
            await shipperClient.PostAsJsonAsync($"/api/deliveries/{order.Id}/confirm", new ConfirmDeliveryRequest(validCode)),
            HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task DeliveryFlow_AuthenticationAndAuthorization_Enforces401And403()
    {
        using var factory = new DeliveryTestWebApplicationFactory();
        using var anonClient = factory.CreateClient();
        using var ownerClient = await CreateRoleClientAsync(factory, "owner4@mail.com", "Chu Quan A", UserRole.Restaurant, "Quan A");
        using var otherOwnerClient = await CreateRoleClientAsync(factory, "owner4b@mail.com", "Chu Quan B", UserRole.Restaurant, "Quan B");
        using var shipper1Client = await CreateRoleClientAsync(factory, "shipper4a@mail.com", "Shipper A", UserRole.Shipper);
        using var shipper2Client = await CreateRoleClientAsync(factory, "shipper4b@mail.com", "Shipper B", UserRole.Shipper);
        using var customerClient = await CreateRoleClientAsync(factory, "cust4@mail.com", "Khach 4", UserRole.Customer);

        var (restaurant, item) = await SetupRestaurantAndMenuAsync(ownerClient, "Quan A");
        var order = await CreateAcceptedOrderAsync(customerClient, ownerClient, restaurant.Id, item.Id);

        // Chưa đăng nhập -> 401 Unauthorized
        await AssertStatusAsync(await anonClient.GetAsync("/api/deliveries/available"), HttpStatusCode.Unauthorized);
        await AssertStatusAsync(await anonClient.PostAsync($"/api/deliveries/{order.Id}/accept", null), HttpStatusCode.Unauthorized);
        await AssertStatusAsync(await anonClient.PostAsync($"/api/deliveries/{order.Id}/pickup", null), HttpStatusCode.Unauthorized);
        await AssertStatusAsync(
            await anonClient.PostAsJsonAsync($"/api/deliveries/{order.Id}/confirm", new ConfirmDeliveryRequest("123456")),
            HttpStatusCode.Unauthorized);
        await AssertStatusAsync(await anonClient.PostAsync($"/api/deliveries/{order.Id}/regenerate-code", null), HttpStatusCode.Unauthorized);

        // Khách hàng không có quyền gọi endpoint của Shipper -> 403 Forbidden
        await AssertStatusAsync(await customerClient.GetAsync("/api/deliveries/available"), HttpStatusCode.Forbidden);
        await AssertStatusAsync(await customerClient.PostAsync($"/api/deliveries/{order.Id}/accept", null), HttpStatusCode.Forbidden);

        // Shipper 1 nhận đơn & quán chuẩn bị xong
        await AssertStatusAsync(await shipper1Client.PostAsync($"/api/deliveries/{order.Id}/accept", null), HttpStatusCode.OK);
        await AssertStatusAsync(await ownerClient.PostAsync($"/api/orders/{order.Id}/preparing", null), HttpStatusCode.OK);
        await AssertStatusAsync(await ownerClient.PostAsync($"/api/orders/{order.Id}/ready", null), HttpStatusCode.OK);

        // Shipper 2 (không được gán đơn) cố lấy hàng hoặc xác nhận giao -> 403 Forbidden
        await AssertStatusAsync(await shipper2Client.PostAsync($"/api/deliveries/{order.Id}/pickup", null), HttpStatusCode.Forbidden);

        await AssertStatusAsync(await shipper1Client.PostAsync($"/api/deliveries/{order.Id}/pickup", null), HttpStatusCode.OK);
        await AssertStatusAsync(
            await shipper2Client.PostAsJsonAsync($"/api/deliveries/{order.Id}/confirm", new ConfirmDeliveryRequest("123456")),
            HttpStatusCode.Forbidden);

        // Khách hàng và Chủ quán khác không được cấp lại mã 6 số -> 403 Forbidden
        await AssertStatusAsync(await customerClient.PostAsync($"/api/deliveries/{order.Id}/regenerate-code", null), HttpStatusCode.Forbidden);
        await AssertStatusAsync(await otherOwnerClient.PostAsync($"/api/deliveries/{order.Id}/regenerate-code", null), HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task DeliveryFlow_AvailabilityToggleAndRegenerateCodeAfterLock_CompletesDelivery()
    {
        using var factory = new DeliveryTestWebApplicationFactory();
        using var ownerClient = await CreateRoleClientAsync(factory, "owner5@mail.com", "Chu Quan 5", UserRole.Restaurant, "Quan Banh Mi");
        using var shipperClient = await CreateRoleClientAsync(factory, "shipper5@mail.com", "Shipper 5", UserRole.Shipper);
        using var customerClient = await CreateRoleClientAsync(factory, "cust5@mail.com", "Khach 5", UserRole.Customer);

        var (restaurant, item) = await SetupRestaurantAndMenuAsync(ownerClient, "Quan Banh Mi");
        var order = await CreateAcceptedOrderAsync(customerClient, ownerClient, restaurant.Id, item.Id);

        // Shipper tắt trạng thái sẵn sàng -> 200 OK và không thể nhận đơn / không được auto-assign
        var offRes = await shipperClient.PutAsJsonAsync("/api/shippers/me/availability", new UpdateAvailabilityRequest(false));
        await AssertStatusAsync(offRes, HttpStatusCode.OK);
        var offPayload = await offRes.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.False(offPayload.GetProperty("isAvailable").GetBoolean());

        await AssertStatusAsync(await shipperClient.PostAsync($"/api/deliveries/{order.Id}/accept", null), HttpStatusCode.BadRequest);
        await AssertStatusAsync(await ownerClient.PostAsync($"/api/orders/{order.Id}/preparing", null), HttpStatusCode.OK);
        await AssertStatusAsync(await ownerClient.PostAsync($"/api/orders/{order.Id}/ready", null), HttpStatusCode.BadRequest);

        // Shipper bật lại trạng thái sẵn sàng -> quán báo ReadyForPickup sẽ tự động gán shipper
        var onRes = await shipperClient.PutAsJsonAsync("/api/shippers/me/availability", new UpdateAvailabilityRequest(true));
        await AssertStatusAsync(onRes, HttpStatusCode.OK);
        var onPayload = await onRes.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.True(onPayload.GetProperty("isAvailable").GetBoolean());

        var readyRes = await ownerClient.PostAsync($"/api/orders/{order.Id}/ready", null);
        await AssertStatusAsync(readyRes, HttpStatusCode.OK);
        var readyOrder = await readyRes.Content.ReadFromJsonAsync<OrderDetailsDto>(JsonOpts);
        Assert.NotNull(readyOrder?.ShipperId);

        // Shipper lấy hàng -> nhập sai mã 5 lần dẫn đến khoá mã
        await AssertStatusAsync(await shipperClient.PostAsync($"/api/deliveries/{order.Id}/pickup", null), HttpStatusCode.OK);
        var initialCustomerView = await customerClient.GetFromJsonAsync<OrderDetailsDto>($"/api/orders/{order.Id}", JsonOpts);
        Assert.NotNull(initialCustomerView?.DeliveryConfirmationCode);
        var wrongCode = initialCustomerView.DeliveryConfirmationCode == "000000" ? "999999" : "000000";

        for (var i = 0; i < DeliveryCode.MaxFailedAttempts; i++)
        {
            await AssertStatusAsync(
                await shipperClient.PostAsJsonAsync($"/api/deliveries/{order.Id}/confirm", new ConfirmDeliveryRequest(wrongCode)),
                HttpStatusCode.BadRequest);
        }

        // Chủ quán cấp lại mã 6 số mới -> mở khoá và reset số lần sai về 0
        var regenRes = await ownerClient.PostAsync($"/api/deliveries/{order.Id}/regenerate-code", null);
        await AssertStatusAsync(regenRes, HttpStatusCode.OK);
        var regenStatus = await regenRes.Content.ReadFromJsonAsync<DeliveryStatusDto>(JsonOpts);
        Assert.NotNull(regenStatus);
        Assert.False(regenStatus.IsCodeLocked);
        Assert.Equal(0, regenStatus.CodeFailedAttempts);

        // Khách xem mã mới và Shipper xác nhận giao thành công -> Delivered
        var refreshedCustomerView = await customerClient.GetFromJsonAsync<OrderDetailsDto>($"/api/orders/{order.Id}", JsonOpts);
        Assert.NotNull(refreshedCustomerView?.DeliveryConfirmationCode);
        var newCode = refreshedCustomerView.DeliveryConfirmationCode;
        Assert.Equal(DeliveryCode.CodeLength, newCode.Length);
        Assert.True(newCode.All(char.IsAsciiDigit));

        var confirmRes = await shipperClient.PostAsJsonAsync(
            $"/api/deliveries/{order.Id}/confirm",
            new ConfirmDeliveryRequest(newCode));
        await AssertStatusAsync(confirmRes, HttpStatusCode.OK);
        var delivered = await confirmRes.Content.ReadFromJsonAsync<DeliveryStatusDto>(JsonOpts);
        Assert.NotNull(delivered);
        Assert.Equal(OrderStatus.Delivered, delivered.OrderStatus);
        Assert.NotNull(delivered.DeliveredAtUtc);
    }

    private sealed class DeliveryTestWebApplicationFactory : WebApplicationFactory<Program>
    {
        private readonly string _dbName = "FoodHubDeliveryFlowTestDb_" + Guid.NewGuid();

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Development");
            builder.UseSetting("Jwt:Key", TestJwtKey);
            builder.UseSetting("Jwt:Issuer", "foodhub");
            builder.UseSetting("Jwt:Audience", "foodhub-clients");
            builder.UseSetting("ConnectionStrings:Default", "Host=localhost;Database=unused");
            builder.UseSetting("SeedData:Enabled", "false");

            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<AppDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<AppDbContext>>();
                services.RemoveAll<AppDbContext>();
                services.RemoveAll<IUnitOfWork>();

                services.AddDbContext<AppDbContext>(o => o.UseInMemoryDatabase(_dbName));
                services.AddScoped<IUnitOfWork>(sp => sp.GetRequiredService<AppDbContext>());
                services.AddDataProtection().UseEphemeralDataProtectionProvider();
            });
        }
    }
}
