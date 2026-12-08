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
using FoodHub.Application.Reviews;
using FoodHub.Domain;
using FoodHub.Infrastructure;
using FoodHub.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Xunit;

namespace FoodHub.Api.Tests;

public class ReviewIntegrationTests
{
    private const string TestJwtKey = "test-super-secret-jwt-key-at-least-32-chars!";
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    [Fact]
    public async Task ReviewLifecycle_DeliveredOrderOnlyOnce_EnforcesAuthorizationAndRules()
    {
        using var factory = new TestWebApplicationFactory(seedEnabled: false);
        using var client = factory.CreateClient();

        // Register Owner, Shipper, Customer1, Customer2
        var regOwner = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("owner-rev@mail.com", "matkhau123", "Chu Quan", UserRole.Restaurant, "Quan Review"));
        var tokenOwner = (await regOwner.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var regShipper = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("shipper-rev@mail.com", "matkhau123", "Shipper", UserRole.Shipper, null));
        var tokenShipper = (await regShipper.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var regCust1 = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("cust1-rev@mail.com", "matkhau123", "Khach 1", UserRole.Customer, null));
        var tokenCust1 = (await regCust1.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var regCust2 = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("cust2-rev@mail.com", "matkhau123", "Khach 2", UserRole.Customer, null));
        var tokenCust2 = (await regCust2.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        // Owner gets restaurant & adds menu item
        var restaurants = await client.GetFromJsonAsync<List<RestaurantDto>>("/api/restaurants");
        var rest = restaurants!.Single();

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenOwner);
        var addItem = await client.PostAsJsonAsync($"/api/restaurants/{rest.Id}/menu",
            new CreateMenuItemRequest("Bun dau mam tom", 55000, true));
        var item = await addItem.Content.ReadFromJsonAsync<MenuItemDto>();

        // Customer 1 places an order
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCust1);
        var createOrder = await client.PostAsJsonAsync("/api/orders",
            new CreateOrderRequest(
                rest.Id,
                new AddressDto("10 Hung Vuong", "P2", "Cao Lanh", "Dong Thap"),
                new[] { new OrderItemRequest(item!.Id, 2) }));
        var order = await createOrder.Content.ReadFromJsonAsync<OrderDetailsDto>(JsonOpts);

        // Cannot review while Pending -> 400 BadRequest
        var reviewWhilePending = await client.PostAsJsonAsync($"/api/reviews/orders/{order!.Id}",
            new CreateReviewRequest(5, "Chua giao da danh gia"));
        Assert.Equal(HttpStatusCode.BadRequest, reviewWhilePending.StatusCode);

        // Progress order to ReadyForPickup -> Pickup -> Confirm with 6-digit code
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenOwner);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/orders/{order.Id}/accept", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/orders/{order.Id}/preparing", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/orders/{order.Id}/ready", null)).StatusCode);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenShipper);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/deliveries/{order.Id}/pickup", null)).StatusCode);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCust1);
        var orderDetails = await client.GetFromJsonAsync<OrderDetailsDto>($"/api/orders/{order.Id}", JsonOpts);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenShipper);
        var confirmRes = await client.PostAsJsonAsync($"/api/deliveries/{order.Id}/confirm",
            new ConfirmDeliveryRequest(orderDetails!.DeliveryConfirmationCode!));
        Assert.Equal(HttpStatusCode.OK, confirmRes.StatusCode);

        // Shipper tries to post review -> 403 Forbidden (CustomerOnly)
        var shipperReviewRes = await client.PostAsJsonAsync($"/api/reviews/orders/{order.Id}",
            new CreateReviewRequest(5));
        Assert.Equal(HttpStatusCode.Forbidden, shipperReviewRes.StatusCode);

        // Customer 2 tries to review Customer 1's order -> 403 Forbidden
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCust2);
        var cust2ReviewRes = await client.PostAsJsonAsync($"/api/reviews/orders/{order.Id}",
            new CreateReviewRequest(5));
        Assert.Equal(HttpStatusCode.Forbidden, cust2ReviewRes.StatusCode);

        // Customer 1 posts valid review -> 201 Created
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCust1);
        var createReviewRes = await client.PostAsJsonAsync($"/api/reviews/orders/{order.Id}",
            new CreateReviewRequest(5, "Mon an rat ngon!", 4, "Shipper giao nhanh"));
        Assert.Equal(HttpStatusCode.Created, createReviewRes.StatusCode);
        var createdReview = await createReviewRes.Content.ReadFromJsonAsync<ReviewDto>();
        Assert.NotNull(createdReview);
        Assert.Equal(5, createdReview!.RestaurantRating);
        Assert.Equal(4, createdReview.ShipperRating);

        // Duplicate review on same order -> 409 Conflict
        var duplicateRes = await client.PostAsJsonAsync($"/api/reviews/orders/{order.Id}",
            new CreateReviewRequest(1, "Spam review"));
        Assert.Equal(HttpStatusCode.Conflict, duplicateRes.StatusCode);

        // Customer 1 updates review comments -> 200 OK
        var updateRes = await client.PutAsJsonAsync($"/api/reviews/{createdReview.Id}/comments",
            new UpdateReviewCommentsRequest("Mon an cuc ngon!", "Shipper rat lich su"));
        Assert.Equal(HttpStatusCode.OK, updateRes.StatusCode);
        var updatedReview = await updateRes.Content.ReadFromJsonAsync<ReviewDto>();
        Assert.Equal("Mon an cuc ngon!", updatedReview!.RestaurantComment);

        // Public GET endpoints return review & averages
        client.DefaultRequestHeaders.Authorization = null;
        var byId = await client.GetFromJsonAsync<ReviewDto>($"/api/reviews/{createdReview.Id}");
        Assert.Equal(createdReview.Id, byId!.Id);

        var byOrder = await client.GetFromJsonAsync<ReviewDto>($"/api/reviews/orders/{order.Id}");
        Assert.Equal(createdReview.Id, byOrder!.Id);

        var byRest = await client.GetFromJsonAsync<RestaurantReviewsDto>($"/api/reviews/restaurants/{rest.Id}");
        Assert.Equal(1, byRest!.TotalReviews);
        Assert.Equal(5.0, byRest.AverageRating);

        var byShipper = await client.GetFromJsonAsync<ShipperReviewsDto>($"/api/reviews/shippers/{createdReview.ShipperId}");
        Assert.Equal(1, byShipper!.TotalReviews);
        Assert.Equal(4.0, byShipper.AverageRating);

        // Customer 1 views their own reviews -> 200 OK; Customer 2 -> empty; anonymous -> 401; shipper -> 403
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/reviews/me")).StatusCode);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenShipper);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/reviews/me")).StatusCode);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCust1);
        var myReviews = await client.GetFromJsonAsync<List<ReviewDto>>("/api/reviews/me");
        Assert.Single(myReviews!);
        Assert.Equal(createdReview.Id, myReviews![0].Id);

        // Customer 2 cannot update Customer 1's review -> 403 Forbidden
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCust2);
        var otherUpdateRes = await client.PutAsJsonAsync($"/api/reviews/{createdReview.Id}/comments",
            new UpdateReviewCommentsRequest("Sua trom"));
        Assert.Equal(HttpStatusCode.Forbidden, otherUpdateRes.StatusCode);

        // 404 cases
        client.DefaultRequestHeaders.Authorization = null;
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/reviews/{Guid.NewGuid()}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/reviews/orders/{Guid.NewGuid()}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/reviews/restaurants/{Guid.NewGuid()}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/reviews/shippers/{Guid.NewGuid()}")).StatusCode);

        // 400 invalid rating on Delivered order check via Customer 1 on missing order -> 404
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCust1);
        var missingOrderReview = await client.PostAsJsonAsync($"/api/reviews/orders/{Guid.NewGuid()}",
            new CreateReviewRequest(5));
        Assert.Equal(HttpStatusCode.NotFound, missingOrderReview.StatusCode);
    }

    [Fact]
    public async Task SeededDatabase_AllowsSampleAccountLogin_AndReviewingDeliveredPendingOrder()
    {
        using var factory = new TestWebApplicationFactory(seedEnabled: true);
        using var client = factory.CreateClient();

        // 1. Sample customer logs in with real BCrypt password
        var loginRes = await client.PostAsJsonAsync("/api/auth/login",
            new LoginRequest(SampleAccounts.CustomerThang.Email, SampleAccounts.CustomerThang.RawPassword));
        Assert.Equal(HttpStatusCode.OK, loginRes.StatusCode);
        var auth = await loginRes.Content.ReadFromJsonAsync<AuthResult>();
        Assert.False(string.IsNullOrWhiteSpace(auth!.AccessToken));

        // 2. Pre-seeded review is queryable
        var preSeededReview = await client.GetFromJsonAsync<ReviewDto>(
            $"/api/reviews/orders/{DataSeeder.OrderDeliveredReviewedId}");
        Assert.NotNull(preSeededReview);
        Assert.Equal(DataSeeder.SampleReviewId, preSeededReview!.Id);

        // 3. Pre-seeded OrderDeliveredPendingReview can be reviewed by CustomerThang
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        var reviewRes = await client.PostAsJsonAsync(
            $"/api/reviews/orders/{DataSeeder.OrderDeliveredPendingReviewId}",
            new CreateReviewRequest(5, "Bun bo Hue rat dam da!", 5, "Shipper Nam giao dung gio"));
        Assert.Equal(HttpStatusCode.Created, reviewRes.StatusCode);

        // 4. Pre-seeded ShipperNhanh can log in and confirm pre-seeded OrderDelivering
        var shipperLogin = await client.PostAsJsonAsync("/api/auth/login",
            new LoginRequest(SampleAccounts.ShipperNhanh.Email, SampleAccounts.ShipperNhanh.RawPassword));
        Assert.Equal(HttpStatusCode.OK, shipperLogin.StatusCode);
        var shipperToken = (await shipperLogin.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        var vyLogin = await client.PostAsJsonAsync("/api/auth/login",
            new LoginRequest(SampleAccounts.CustomerVy.Email, SampleAccounts.CustomerVy.RawPassword));
        Assert.Equal(HttpStatusCode.OK, vyLogin.StatusCode);
        var vyToken = (await vyLogin.Content.ReadFromJsonAsync<AuthResult>())!.AccessToken;

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", vyToken);
        var deliveringOrder = await client.GetFromJsonAsync<OrderDetailsDto>(
            $"/api/orders/{DataSeeder.OrderDeliveringId}", JsonOpts);
        Assert.NotNull(deliveringOrder!.DeliveryConfirmationCode);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", shipperToken);
        var confirmDelivering = await client.PostAsJsonAsync(
            $"/api/deliveries/{DataSeeder.OrderDeliveringId}/confirm",
            new ConfirmDeliveryRequest(deliveringOrder.DeliveryConfirmationCode!));
        Assert.Equal(HttpStatusCode.OK, confirmDelivering.StatusCode);

        // 5. Swagger OpenAPI document is generated and exposes Review & Sample endpoints
        var swaggerRes = await client.GetAsync("/swagger/v1/swagger.json");
        Assert.Equal(HttpStatusCode.OK, swaggerRes.StatusCode);
        var swaggerJson = await swaggerRes.Content.ReadAsStringAsync();
        Assert.Contains("/api/reviews/orders/{orderId}", swaggerJson);
        Assert.Contains("/api/reviews/me", swaggerJson);
        Assert.Contains("/api/reviews/restaurants/{restaurantId}", swaggerJson);
        Assert.Contains("/api/reviews/shippers/{shipperId}", swaggerJson);
    }

    private sealed class TestWebApplicationFactory(bool seedEnabled) : WebApplicationFactory<Program>
    {
        private readonly string _dbName = "FoodHubReviewTestDb_" + Guid.NewGuid();

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Development");
            builder.UseSetting("Jwt:Key", TestJwtKey);
            builder.UseSetting("Jwt:Issuer", "foodhub");
            builder.UseSetting("Jwt:Audience", "foodhub-clients");
            builder.UseSetting("ConnectionStrings:Default", "Host=localhost;Database=unused");
            builder.UseSetting("SeedData:Enabled", seedEnabled.ToString());
            builder.ConfigureAppConfiguration((_, config) =>
            {
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["Jwt:Key"] = TestJwtKey,
                    ["Jwt:Issuer"] = "foodhub",
                    ["Jwt:Audience"] = "foodhub-clients",
                    ["ConnectionStrings:Default"] = "Host=localhost;Database=unused",
                    ["SeedData:Enabled"] = seedEnabled.ToString()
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
