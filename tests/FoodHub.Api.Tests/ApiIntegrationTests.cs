using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using FoodHub.Application.Abstractions;
using FoodHub.Application.Auth;
using FoodHub.Application.Deliveries;
using FoodHub.Application.Orders;
using FoodHub.Application.Restaurants;
using FoodHub.Application.Vouchers;
using FoodHub.Domain;
using FoodHub.Infrastructure.Auth;
using FoodHub.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.IdentityModel.Tokens;
using Xunit;

namespace FoodHub.Api.Tests;

public class ApiIntegrationTests
{
    private const string TestJwtKey = "test-super-secret-jwt-key-at-least-32-chars!";
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    private static HttpClient CreateClient(out FoodHubWebApplicationFactory factory)
    {
        factory = new FoodHubWebApplicationFactory();
        return factory.CreateClient();
    }

    private static string CreateJwt(Guid userId, UserRole role, DateTime expiresUtc)
    {
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, userId.ToString()),
            new Claim(JwtRegisteredClaimNames.Email, $"{role.ToString().ToLowerInvariant()}@mail.com"),
            new Claim("role", role.ToString())
        };
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestJwtKey));
        var token = new JwtSecurityToken(
            issuer: "foodhub",
            audience: "foodhub-clients",
            claims: claims,
            expires: expiresUtc,
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    [Fact]
    public async Task Auth_RegisterDuplicateEmail_Returns409_AndRegisterAdmin_Returns403()
    {
        using var client = CreateClient(out var factory);
        using var _ = factory;

        var first = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("vy@mail.com", "matkhau123", "Thuy Vy", UserRole.Customer, null));
        var body=await first.Content.ReadAsStringAsync(); Assert.True(first.StatusCode==HttpStatusCode.Created, body);

        var duplicate = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("VY@MAIL.COM", "matkhau123", "Thuy Vy", UserRole.Customer, null));
        Assert.Equal(HttpStatusCode.Conflict, duplicate.StatusCode);

        var admin = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("admin@mail.com", "matkhau123", "Admin", UserRole.Admin, null));
        Assert.Equal(HttpStatusCode.Forbidden, admin.StatusCode);
    }

    [Fact]
    public async Task Auth_LoginFailureMessagesMatch_AndExpiredTokenIsRejected()
    {
        using var client = CreateClient(out var factory);
        using var _ = factory;

        await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("khach@mail.com", "matkhau123", "Khach", UserRole.Customer, null));

        var wrongPw = await client.PostAsJsonAsync("/api/auth/login",
            new LoginRequest("khach@mail.com", "sai-mat-khau"));
        var unknownEmail = await client.PostAsJsonAsync("/api/auth/login",
            new LoginRequest("khongtontai@mail.com", "matkhau123"));

        Assert.Equal(HttpStatusCode.Unauthorized, wrongPw.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, unknownEmail.StatusCode);
        Assert.Equal(await wrongPw.Content.ReadAsStringAsync(), await unknownEmail.Content.ReadAsStringAsync());

        // No token -> 401
        var noToken = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, noToken.StatusCode);

        // Expired token -> 401
        var expiredToken = CreateJwt(Guid.NewGuid(), UserRole.Customer, DateTime.UtcNow.AddMinutes(-10));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", expiredToken);
        var expiredRes = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, expiredRes.StatusCode);
    }

    [Fact]
    public async Task Auth_RefreshTokenReuse_RevokesEntireSession()
    {
        using var client = CreateClient(out var factory);
        using var _ = factory;

        var reg = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("rotate@mail.com", "matkhau123", "User", UserRole.Customer, null));
        var tokens1 = await reg.Content.ReadFromJsonAsync<AuthResult>();

        var refresh1 = await client.PostAsJsonAsync("/api/auth/refresh", new RefreshRequest(tokens1!.RefreshToken));
        Assert.Equal(HttpStatusCode.OK, refresh1.StatusCode);
        var tokens2 = await refresh1.Content.ReadFromJsonAsync<AuthResult>();

        // Reuse old token -> 401 and revokes tokens2
        var reuseOld = await client.PostAsJsonAsync("/api/auth/refresh", new RefreshRequest(tokens1.RefreshToken));
        Assert.Equal(HttpStatusCode.Unauthorized, reuseOld.StatusCode);

        var useNewAfterReuse = await client.PostAsJsonAsync("/api/auth/refresh", new RefreshRequest(tokens2!.RefreshToken));
        Assert.Equal(HttpStatusCode.Unauthorized, useNewAfterReuse.StatusCode);
    }

    [Fact]
    public async Task RestaurantAndMenu_RoleAndOwnershipAuthorization_AreEnforced()
    {
        using var client = CreateClient(out var factory);
        using var _ = factory;

        // Register Owner A, Owner B, and Customer
        var regA = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("ownera@mail.com", "matkhau123", "Owner A", UserRole.Restaurant, "Quan A"));
        var tokenA = (await regA.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var regB = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("ownerb@mail.com", "matkhau123", "Owner B", UserRole.Restaurant, "Quan B"));
        var tokenB = (await regB.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var regC = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("cust@mail.com", "matkhau123", "Customer", UserRole.Customer, null));
        var tokenCustomer = (await regC.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var restaurants = await client.GetFromJsonAsync<List<RestaurantDto>>("/api/restaurants");
        Assert.NotNull(restaurants);
        Assert.Equal(2, restaurants.Count);
        var restaurantA = restaurants.Single(r => r.Name == "Quan A");

        // Customer cannot add menu item -> 403
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCustomer);
        var custAdd = await client.PostAsJsonAsync($"/api/restaurants/{restaurantA.Id}/menu",
            new CreateMenuItemRequest("Pho Bo", 45000));
        Assert.Equal(HttpStatusCode.Forbidden, custAdd.StatusCode);

        // Owner B cannot add menu item to Owner A's restaurant -> 403
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenB);
        var ownerBAdd = await client.PostAsJsonAsync($"/api/restaurants/{restaurantA.Id}/menu",
            new CreateMenuItemRequest("Pho Bo", 45000));
        Assert.Equal(HttpStatusCode.Forbidden, ownerBAdd.StatusCode);

        // Owner A adds 2 items (1 available, 1 unavailable) -> 201
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenA);
        var add1 = await client.PostAsJsonAsync($"/api/restaurants/{restaurantA.Id}/menu",
            new CreateMenuItemRequest("Pho Tai", 50000, IsAvailable: true));
        Assert.Equal(HttpStatusCode.Created, add1.StatusCode);
        var item1 = await add1.Content.ReadFromJsonAsync<MenuItemDto>();

        var add2 = await client.PostAsJsonAsync($"/api/restaurants/{restaurantA.Id}/menu",
            new CreateMenuItemRequest("Pho Dac Biet", 65000, IsAvailable: false));
        Assert.Equal(HttpStatusCode.Created, add2.StatusCode);

        // Public menu returns ONLY available items
        client.DefaultRequestHeaders.Authorization = null;
        var publicMenu = await client.GetFromJsonAsync<List<MenuItemDto>>($"/api/restaurants/{restaurantA.Id}/menu");
        Assert.Single(publicMenu!);
        Assert.Equal("Pho Tai", publicMenu![0].Name);

        // Owner A updates item1 and closes restaurant
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenA);
        var putRes = await client.PutAsJsonAsync($"/api/restaurants/{restaurantA.Id}/menu/{item1!.Id}",
            new UpdateMenuItemRequest("Pho Tai Nam", 55000, IsAvailable: true));
        Assert.Equal(HttpStatusCode.OK, putRes.StatusCode);

        var closeRes = await client.PatchAsJsonAsync($"/api/restaurants/{restaurantA.Id}/open",
            new SetRestaurantOpenRequest(false));
        Assert.Equal(HttpStatusCode.OK, closeRes.StatusCode);
        var updatedRest = await closeRes.Content.ReadFromJsonAsync<RestaurantDto>();
        Assert.False(updatedRest!.IsOpen);

        // Owner A gets single restaurant, updates name, toggles item availability, views owner menu, and deletes item
        var singleRest = await client.GetFromJsonAsync<RestaurantDto>($"/api/restaurants/{restaurantA.Id}");
        Assert.Equal("Quan A", singleRest!.Name);

        var renameRes = await client.PutAsJsonAsync($"/api/restaurants/{restaurantA.Id}",
            new UpdateRestaurantRequest("Quan A Moi", true));
        Assert.Equal(HttpStatusCode.OK, renameRes.StatusCode);

        var ownerCreateRest = await client.PostAsJsonAsync("/api/restaurants",
            new CreateRestaurantRequest("Chi nhanh 2", true));
        Assert.Equal(HttpStatusCode.Created, ownerCreateRest.StatusCode);

        var ownerMenu = await client.GetFromJsonAsync<List<MenuItemDto>>($"/api/restaurants/{restaurantA.Id}/menu/all");
        Assert.Equal(2, ownerMenu!.Count);

        var toggleRes = await client.PatchAsJsonAsync($"/api/restaurants/{restaurantA.Id}/menu/{item1.Id}/availability",
            new SetMenuItemAvailabilityRequest(false));
        Assert.Equal(HttpStatusCode.OK, toggleRes.StatusCode);

        var deleteRes = await client.DeleteAsync($"/api/restaurants/{restaurantA.Id}/menu/{item1.Id}");
        Assert.Equal(HttpStatusCode.NoContent, deleteRes.StatusCode);

        var missingRest = await client.GetAsync($"/api/restaurants/{Guid.NewGuid()}");
        Assert.Equal(HttpStatusCode.NotFound, missingRest.StatusCode);
    }


    [Fact]
    public async Task Auth_LogoutAndRegisterValidation_WorkAsExpected()
    {
        using var client = CreateClient(out var factory);
        using var _ = factory;

        // Restaurant without restaurantName -> 400
        var missingName = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("no-name@mail.com", "matkhau123", "Owner", UserRole.Restaurant, " "));
        Assert.Equal(HttpStatusCode.BadRequest, missingName.StatusCode);

        // Register shipper -> 201 and /me returns Shipper role
        var shipperReg = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("shipper@mail.com", "matkhau123", "Shipper A", UserRole.Shipper, null));
        Assert.Equal(HttpStatusCode.Created, shipperReg.StatusCode);
        var tokens = await shipperReg.Content.ReadFromJsonAsync<AuthResult>();

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens!.AccessToken);
        var meRes = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.OK, meRes.StatusCode);
        var me = await meRes.Content.ReadFromJsonAsync<MeDto>(JsonOpts);
        Assert.Equal(UserRole.Shipper, me!.Role);

        // Logout revokes refresh token
        var logoutRes = await client.PostAsJsonAsync("/api/auth/logout", new RefreshRequest(tokens.RefreshToken));
        Assert.Equal(HttpStatusCode.NoContent, logoutRes.StatusCode);

        var refreshAfterLogout = await client.PostAsJsonAsync("/api/auth/refresh", new RefreshRequest(tokens.RefreshToken));
        Assert.Equal(HttpStatusCode.Unauthorized, refreshAfterLogout.StatusCode);
    }

    [Fact]
    public async Task Voucher_AdminCreatesAndCustomerValidates_RoleChecksAndSwaggerWork()
    {
        using var client = CreateClient(out var factory);
        using var _ = factory;

        var regCust = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("voucher-cust@mail.com", "matkhau123", "Khach", UserRole.Customer, null));
        var tokenCustomer = (await regCust.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var adminToken = CreateJwt(Guid.NewGuid(), UserRole.Admin, DateTime.UtcNow.AddMinutes(15));

        var createReq = new CreateVoucherRequest(
            "FOOD20", VoucherType.Percentage, 20, 30000, 50000, DateTime.UtcNow.AddDays(7), 10);

        // Customer cannot create voucher -> 403
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCustomer);
        var custCreate = await client.PostAsJsonAsync("/api/vouchers", createReq);
        Assert.Equal(HttpStatusCode.Forbidden, custCreate.StatusCode);

        // Admin creates voucher -> 201, duplicate -> 409, and Admin lists vouchers -> 200
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var adminCreate = await client.PostAsJsonAsync("/api/vouchers", createReq);
        Assert.Equal(HttpStatusCode.Created, adminCreate.StatusCode);

        var duplicateCreate = await client.PostAsJsonAsync("/api/vouchers", createReq);
        Assert.Equal(HttpStatusCode.Conflict, duplicateCreate.StatusCode);

        var listRes = await client.GetFromJsonAsync<List<VoucherDto>>("/api/vouchers", JsonOpts);
        Assert.Single(listRes!);

        // Customer validates voucher -> 200 (20% of 200,000 = 40,000, capped at 30,000)
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCustomer);
        var validateRes = await client.GetAsync("/api/vouchers/validate?code=food20&subtotal=200000&shippingFee=15000");
        Assert.Equal(HttpStatusCode.OK, validateRes.StatusCode);
        var validation = await validateRes.Content.ReadFromJsonAsync<VoucherValidationDto>(JsonOpts);
        Assert.Equal(30000m, validation!.DiscountAmount);
        Assert.Equal(185000m, validation.FinalTotal);

        // Swagger document is generated cleanly
        client.DefaultRequestHeaders.Authorization = null;
        var swaggerRes = await client.GetAsync("/swagger/v1/swagger.json");
        Assert.Equal(HttpStatusCode.OK, swaggerRes.StatusCode);
    }

    [Fact]
    public async Task OrderWithVoucher_CreateCancelAndReapply_WorksEndToEndOverHttp()
    {
        using var client = CreateClient(out var factory);
        using var _ = factory;

        var regOwner = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("v-owner@mail.com", "matkhau123", "Owner", UserRole.Restaurant, "Quan Voucher"));
        var tokenOwner = (await regOwner.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var regCustomer = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("v-cust@mail.com", "matkhau123", "Customer", UserRole.Customer, null));
        var tokenCustomer = (await regCustomer.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var restaurants = await client.GetFromJsonAsync<List<RestaurantDto>>("/api/restaurants");
        var rest = restaurants!.Single(r => r.Name == "Quan Voucher");

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenOwner);
        var addItem = await client.PostAsJsonAsync($"/api/restaurants/{rest.Id}/menu",
            new CreateMenuItemRequest("Bun Cha", 60000));
        var item = await addItem.Content.ReadFromJsonAsync<MenuItemDto>();

        var adminToken = CreateJwt(Guid.NewGuid(), UserRole.Admin, DateTime.UtcNow.AddMinutes(15));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var createVoucher = await client.PostAsJsonAsync("/api/vouchers",
            new CreateVoucherRequest("WELCOME15K", VoucherType.FixedAmount, 15000, null, 50000, DateTime.UtcNow.AddDays(5), 1));
        Assert.Equal(HttpStatusCode.Created, createVoucher.StatusCode);

        var address = new AddressDto("99 Nguyen Trai", "P1", "Cao Lanh", "Dong Thap");

        // Customer creates order with voucher -> 201, discount applied
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCustomer);
        var orderRes1 = await client.PostAsJsonAsync("/api/orders",
            new CreateOrderRequest(rest.Id, address, new[] { new OrderItemRequest(item!.Id, 2) }, VoucherCode: "welcome15k", ShippingFee: 15000));
        Assert.Equal(HttpStatusCode.Created, orderRes1.StatusCode);
        var order1 = await orderRes1.Content.ReadFromJsonAsync<OrderDetailsDto>(JsonOpts);
        Assert.Equal("WELCOME15K", order1!.AppliedVoucherCode);
        Assert.Equal(15000m, order1.DiscountAmount);
        Assert.Equal(120000m, order1.Total);

        // Using same voucher again before cancel fails -> 400
        var orderResFail = await client.PostAsJsonAsync("/api/orders",
            new CreateOrderRequest(rest.Id, address, new[] { new OrderItemRequest(item.Id, 1) }, VoucherCode: "WELCOME15K", ShippingFee: 15000));
        Assert.Equal(HttpStatusCode.BadRequest, orderResFail.StatusCode);

        // Cancel first order -> refunds voucher
        var cancelRes = await client.PostAsJsonAsync($"/api/orders/{order1.Id}/cancel", new CancelOrderRequest("Cancel to reorder"));
        Assert.Equal(HttpStatusCode.OK, cancelRes.StatusCode);

        // Re-apply voucher on new order -> 201
        var orderRes2 = await client.PostAsJsonAsync("/api/orders",
            new CreateOrderRequest(rest.Id, address, new[] { new OrderItemRequest(item.Id, 1) }, VoucherCode: "WELCOME15K", ShippingFee: 15000));
        Assert.Equal(HttpStatusCode.Created, orderRes2.StatusCode);
        var order2 = await orderRes2.Content.ReadFromJsonAsync<OrderDetailsDto>(JsonOpts);
        Assert.Equal(15000m, order2!.DiscountAmount);
        Assert.Equal(60000m, order2.Total);
    }

    [Fact]
    public async Task OrderAndDelivery_EndToEndWorkflow_WithAutoAssignAndSixDigitCode_Works()
    {
        using var client = CreateClient(out var factory);
        using var _ = factory;

        var regOwner1 = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("owner1@mail.com", "matkhau123", "Owner 1", UserRole.Restaurant, "Quan 1"));
        var tokenOwner1 = (await regOwner1.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var regOwner2 = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("owner2@mail.com", "matkhau123", "Owner 2", UserRole.Restaurant, "Quan 2"));
        var tokenOwner2 = (await regOwner2.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var regCustomer = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("buyer@mail.com", "matkhau123", "Buyer", UserRole.Customer, null));
        var tokenCustomer = (await regCustomer.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var regShipper = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("driver@mail.com", "matkhau123", "Driver", UserRole.Shipper, null));
        var tokenShipper = (await regShipper.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var restaurants = await client.GetFromJsonAsync<List<RestaurantDto>>("/api/restaurants");
        var rest1 = restaurants!.Single(r => r.Name == "Quan 1");
        var rest2 = restaurants!.Single(r => r.Name == "Quan 2");

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenOwner1);
        var addItem1 = await client.PostAsJsonAsync($"/api/restaurants/{rest1.Id}/menu",
            new CreateMenuItemRequest("Com Tam Suon", 45000));
        var item1 = await addItem1.Content.ReadFromJsonAsync<MenuItemDto>();

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenOwner2);
        var addItem2 = await client.PostAsJsonAsync($"/api/restaurants/{rest2.Id}/menu",
            new CreateMenuItemRequest("Bun Bo Hue", 50000));
        var item2 = await addItem2.Content.ReadFromJsonAsync<MenuItemDto>();

        // Customer cannot mix items from another restaurant -> 400
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCustomer);
        var address = new AddressDto("12 Le Loi", "P1", "Cao Lanh", "Dong Thap");
        var invalidOrder = await client.PostAsJsonAsync("/api/orders",
            new CreateOrderRequest(rest1.Id, address, new[]
            {
                new OrderItemRequest(item1!.Id, 1),
                new OrderItemRequest(item2!.Id, 1)
            }, ShippingFee: 15000));
        Assert.Equal(HttpStatusCode.BadRequest, invalidOrder.StatusCode);

        // Customer creates valid order -> 201
        var createOrder = await client.PostAsJsonAsync("/api/orders",
            new CreateOrderRequest(rest1.Id, address, new[] { new OrderItemRequest(item1.Id, 2) }, ShippingFee: 15000));
        Assert.Equal(HttpStatusCode.Created, createOrder.StatusCode);
        var order = await createOrder.Content.ReadFromJsonAsync<OrderDetailsDto>(JsonOpts);
        Assert.Equal(105000m, order!.Total);

        // Customer cannot accept order -> 403
        var custAccept = await client.PostAsync($"/api/orders/{order.Id}/accept", null);
        Assert.Equal(HttpStatusCode.Forbidden, custAccept.StatusCode);

        // Owner1 accepts, prepares, marks ready (auto-assigns shipper)
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenOwner1);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/orders/{order.Id}/accept", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/orders/{order.Id}/preparing", null)).StatusCode);
        var readyRes = await client.PostAsync($"/api/orders/{order.Id}/ready", null);
        Assert.Equal(HttpStatusCode.OK, readyRes.StatusCode);
        var readyOrder = await readyRes.Content.ReadFromJsonAsync<OrderDetailsDto>(JsonOpts);
        Assert.Equal(OrderStatus.ReadyForPickup, readyOrder!.Status);
        Assert.NotNull(readyOrder.ShipperId);

        // Shipper picks up order -> Delivering
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenShipper);
        var pickupRes = await client.PostAsync($"/api/deliveries/{order.Id}/pickup", null);
        Assert.Equal(HttpStatusCode.OK, pickupRes.StatusCode);

        // Shipper cannot see confirmation code
        var shipperOrderView = await client.GetFromJsonAsync<OrderDetailsDto>($"/api/orders/{order.Id}", JsonOpts);
        Assert.Null(shipperOrderView!.DeliveryConfirmationCode);

        // Customer sees 6-digit code
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCustomer);
        var customerOrderView = await client.GetFromJsonAsync<OrderDetailsDto>($"/api/orders/{order.Id}", JsonOpts);
        var code = customerOrderView!.DeliveryConfirmationCode;
        Assert.NotNull(code);
        Assert.Equal(6, code!.Length);

        // Wrong code -> 400
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenShipper);
        var wrongCode = code == "000000" ? "999999" : "000000";
        var wrongConfirm = await client.PostAsJsonAsync($"/api/deliveries/{order.Id}/confirm",
            new ConfirmDeliveryRequest(wrongCode));
        Assert.Equal(HttpStatusCode.BadRequest, wrongConfirm.StatusCode);

        // Valid code -> 200 Delivered
        var validConfirm = await client.PostAsJsonAsync($"/api/deliveries/{order.Id}/confirm",
            new ConfirmDeliveryRequest(code));
        Assert.Equal(HttpStatusCode.OK, validConfirm.StatusCode);
        var delivered = await validConfirm.Content.ReadFromJsonAsync<DeliveryStatusDto>(JsonOpts);
        Assert.Equal(OrderStatus.Delivered, delivered!.OrderStatus);
        Assert.NotNull(delivered.DeliveredAtUtc);
    }

    [Fact]
    public async Task Shipper_MaxTwoActiveOrders_AndCancelReleasesSlot_WorkOverHttp()
    {
        using var client = CreateClient(out var factory);
        using var _ = factory;

        var regOwner = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("shop@mail.com", "matkhau123", "Shop", UserRole.Restaurant, "Quan Com"));
        var tokenOwner = (await regOwner.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var regCustomer = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("cust2@mail.com", "matkhau123", "Customer 2", UserRole.Customer, null));
        var tokenCustomer = (await regCustomer.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var regShipper = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("driver2@mail.com", "matkhau123", "Driver 2", UserRole.Shipper, null));
        var tokenShipper = (await regShipper.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var restaurants = await client.GetFromJsonAsync<List<RestaurantDto>>("/api/restaurants");
        var rest = restaurants!.Single(r => r.Name == "Quan Com");

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenOwner);
        var addItem = await client.PostAsJsonAsync($"/api/restaurants/{rest.Id}/menu",
            new CreateMenuItemRequest("Com Ga", 40000));
        var item = await addItem.Content.ReadFromJsonAsync<MenuItemDto>();

        var address = new AddressDto("10 Hung Vuong", "P2", "Cao Lanh", "Dong Thap");
        var orderIds = new List<Guid>();
        for (var i = 0; i < 3; i++)
        {
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCustomer);
            var res = await client.PostAsJsonAsync("/api/orders",
                new CreateOrderRequest(rest.Id, address, new[] { new OrderItemRequest(item!.Id, 1) }));
            var created = await res.Content.ReadFromJsonAsync<OrderDetailsDto>(JsonOpts);
            orderIds.Add(created!.Id);

            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenOwner);
            Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/orders/{created.Id}/accept", null)).StatusCode);
        }

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenShipper);
        var available = await client.GetFromJsonAsync<List<AvailableOrderDto>>("/api/deliveries/available", JsonOpts);
        Assert.Equal(3, available!.Count);

        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/deliveries/{orderIds[0]}/accept", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/deliveries/{orderIds[1]}/accept", null)).StatusCode);

        // Third active order exceeds MaxActiveOrders=2 -> 400
        var thirdAccept = await client.PostAsync($"/api/deliveries/{orderIds[2]}/accept", null);
        Assert.Equal(HttpStatusCode.BadRequest, thirdAccept.StatusCode);

        // Customer cancels first order -> frees slot
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCustomer);
        var cancelRes = await client.PostAsJsonAsync($"/api/orders/{orderIds[0]}/cancel", new CancelOrderRequest("Changed mind"));
        Assert.Equal(HttpStatusCode.OK, cancelRes.StatusCode);

        // Shipper can now accept third order
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenShipper);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/deliveries/{orderIds[2]}/accept", null)).StatusCode);

        // Shipper toggles availability -> 200
        var availRes = await client.PutAsJsonAsync("/api/shippers/me/availability", new UpdateAvailabilityRequest(false));
        Assert.Equal(HttpStatusCode.OK, availRes.StatusCode);
    }

    [Fact]
    public async Task OrderReject_AndCodeLockRegenerate_WorkOverHttp()
    {
        using var client = CreateClient(out var factory);
        using var _ = factory;

        var regOwner = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("owner-reject@mail.com", "matkhau123", "Owner", UserRole.Restaurant, "Quan Reject"));
        var tokenOwner = (await regOwner.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var regCustomer = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("cust-reject@mail.com", "matkhau123", "Customer", UserRole.Customer, null));
        var tokenCustomer = (await regCustomer.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var regShipper = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("driver-regen@mail.com", "matkhau123", "Driver", UserRole.Shipper, null));
        var tokenShipper = (await regShipper.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var restaurants = await client.GetFromJsonAsync<List<RestaurantDto>>("/api/restaurants");
        var rest = restaurants!.Single(r => r.Name == "Quan Reject");

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenOwner);
        var addItem = await client.PostAsJsonAsync($"/api/restaurants/{rest.Id}/menu",
            new CreateMenuItemRequest("Bun Thit Nuong", 40000));
        var item = await addItem.Content.ReadFromJsonAsync<MenuItemDto>();

        var address = new AddressDto("22 Nguyen Hue", "P2", "Cao Lanh", "Dong Thap");

        // Order 1: Owner rejects -> 200 Rejected
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCustomer);
        var res1 = await client.PostAsJsonAsync("/api/orders",
            new CreateOrderRequest(rest.Id, address, new[] { new OrderItemRequest(item!.Id, 1) }));
        var order1 = await res1.Content.ReadFromJsonAsync<OrderDetailsDto>(JsonOpts);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenOwner);
        var rejectRes = await client.PostAsJsonAsync($"/api/orders/{order1!.Id}/reject",
            new RejectOrderRequest("Out of stock"));
        Assert.Equal(HttpStatusCode.OK, rejectRes.StatusCode);
        var rejectedOrder = await rejectRes.Content.ReadFromJsonAsync<OrderDetailsDto>(JsonOpts);
        Assert.Equal(OrderStatus.Rejected, rejectedOrder!.Status);
        Assert.Equal("Out of stock", rejectedOrder.RejectionReason);

        // Order 2: 5 wrong confirmation attempts lock code -> Owner regenerates -> Shipper confirms
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCustomer);
        var res2 = await client.PostAsJsonAsync("/api/orders",
            new CreateOrderRequest(rest.Id, address, new[] { new OrderItemRequest(item.Id, 1) }));
        var order2 = await res2.Content.ReadFromJsonAsync<OrderDetailsDto>(JsonOpts);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenOwner);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/orders/{order2!.Id}/accept", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/orders/{order2.Id}/preparing", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/orders/{order2.Id}/ready", null)).StatusCode);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenShipper);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/deliveries/{order2.Id}/pickup", null)).StatusCode);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCustomer);
        var customerOrder = await client.GetFromJsonAsync<OrderDetailsDto>($"/api/orders/{order2.Id}", JsonOpts);
        var wrongCode = customerOrder!.DeliveryConfirmationCode == "000000" ? "999999" : "000000";

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenShipper);
        for (var i = 0; i < DeliveryCode.MaxFailedAttempts; i++)
        {
            var wrongAttempt = await client.PostAsJsonAsync($"/api/deliveries/{order2.Id}/confirm",
                new ConfirmDeliveryRequest(wrongCode));
            Assert.Equal(HttpStatusCode.BadRequest, wrongAttempt.StatusCode);
        }

        // Regenerate code by restaurant owner -> 200
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenOwner);
        var regenRes = await client.PostAsync($"/api/deliveries/{order2.Id}/regenerate-code", null);
        Assert.Equal(HttpStatusCode.OK, regenRes.StatusCode);
        var regenDto = await regenRes.Content.ReadFromJsonAsync<DeliveryStatusDto>(JsonOpts);
        Assert.False(regenDto!.IsCodeLocked);
        Assert.Equal(0, regenDto.CodeFailedAttempts);

        // Confirm with new code -> 200 Delivered
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCustomer);
        var refreshedOrder = await client.GetFromJsonAsync<OrderDetailsDto>($"/api/orders/{order2.Id}", JsonOpts);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenShipper);
        var confirmRes = await client.PostAsJsonAsync($"/api/deliveries/{order2.Id}/confirm",
            new ConfirmDeliveryRequest(refreshedOrder!.DeliveryConfirmationCode!));
        Assert.Equal(HttpStatusCode.OK, confirmRes.StatusCode);
    }

    [Fact]
    public void DeliveryCodeProtector_WithCorruptedPayload_ReturnsEmptyInsteadOfThrowing()
    {
        using var _ = CreateClient(out var factory);
        using (factory)
        {
            var protector = factory.Services.GetRequiredService<IDeliveryCodeProtector>();
            var cipher = protector.Protect("123456");
            Assert.Equal("123456", protector.Unprotect(cipher));
            Assert.Equal(string.Empty, protector.Unprotect("corrupted-orphaned-key-payload"));
        }
    }

    private sealed class FoodHubWebApplicationFactory : WebApplicationFactory<Program>
    {
        private readonly string _dbName = "FoodHubTestDb_" + Guid.NewGuid();

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Development");
            builder.UseSetting("Jwt:Key", TestJwtKey);
            builder.UseSetting("Jwt:Issuer", "foodhub");
            builder.UseSetting("Jwt:Audience", "foodhub-clients");
            builder.UseSetting("ConnectionStrings:Default", "Host=localhost;Database=unused");
            builder.ConfigureAppConfiguration((_, config) =>
            {
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["Jwt:Key"] = TestJwtKey,
                    ["Jwt:Issuer"] = "foodhub",
                    ["Jwt:Audience"] = "foodhub-clients",
                    ["ConnectionStrings:Default"] = "Host=localhost;Database=unused"
                });
            });

            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<AppDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<AppDbContext>>();
                services.RemoveAll<AppDbContext>();
                services.RemoveAll<IUnitOfWork>();

                services.AddDbContext<AppDbContext>(o => o.UseInMemoryDatabase(_dbName));
                services.AddScoped<IUnitOfWork>(sp => sp.GetRequiredService<AppDbContext>());
            });
        }
    }
}
