using FoodHub.Application.Abstractions;
using FoodHub.Application.Reviews;
using FoodHub.Domain;
using Xunit;

namespace FoodHub.Application.Tests;

public class ReviewServiceTests
{
    private static readonly DateTime Now = new(2026, 12, 7, 10, 0, 0, DateTimeKind.Utc);

    [Fact]
    public async Task CreateReviewAsync_DeliveredOrder_SavesAndReturnsDto()
    {
        var f = new Fixture();
        var (order, customerId, restaurant, shipper) = f.SeedDeliveredOrder();

        var dto = await f.Service.CreateReviewAsync(
            customerId,
            order.Id,
            new CreateReviewRequest(5, "Com tam rat ngon", 4, "Shipper giao dung gio"));

        Assert.Equal(order.Id, dto.OrderId);
        Assert.Equal(customerId, dto.CustomerId);
        Assert.Equal(restaurant.Id, dto.RestaurantId);
        Assert.Equal(shipper.Id, dto.ShipperId);
        Assert.Equal(5, dto.RestaurantRating);
        Assert.Equal("Com tam rat ngon", dto.RestaurantComment);
        Assert.Equal(4, dto.ShipperRating);
        Assert.Equal("Shipper giao dung gio", dto.ShipperComment);
        Assert.Equal(Now, dto.CreatedAtUtc);
        Assert.True(order.IsReviewed);
        Assert.Equal(1, f.Uow.SaveCount);
    }

    [Fact]
    public async Task CreateReviewAsync_OrderNotFound_ThrowsNotFoundException()
    {
        var f = new Fixture();

        await Assert.ThrowsAsync<NotFoundException>(() =>
            f.Service.CreateReviewAsync(Guid.NewGuid(), Guid.NewGuid(), new CreateReviewRequest(5)));
    }

    [Fact]
    public async Task CreateReviewAsync_OtherCustomer_ThrowsForbiddenException()
    {
        var f = new Fixture();
        var (order, _, _, _) = f.SeedDeliveredOrder();

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            f.Service.CreateReviewAsync(Guid.NewGuid(), order.Id, new CreateReviewRequest(5)));
    }

    [Fact]
    public async Task CreateReviewAsync_NonDeliveredOrder_ThrowsDomainException()
    {
        var f = new Fixture();
        var customerId = Guid.NewGuid();
        var restaurant = new Restaurant("Pho 24", Guid.NewGuid());
        var item = new MenuItem(restaurant.Id, "Pho Bo", new Money(50000));
        var order = Order.Create(customerId, restaurant);
        order.AddItem(item, 1);

        f.Restaurants.Items.Add(restaurant);
        f.Orders.Items.Add(order);

        await Assert.ThrowsAsync<DomainException>(() =>
            f.Service.CreateReviewAsync(customerId, order.Id, new CreateReviewRequest(5)));
    }

    [Fact]
    public async Task CreateReviewAsync_AlreadyReviewed_ThrowsConflictException()
    {
        var f = new Fixture();
        var (order, customerId, _, _) = f.SeedDeliveredOrder();

        await f.Service.CreateReviewAsync(customerId, order.Id, new CreateReviewRequest(5));

        await Assert.ThrowsAsync<ConflictException>(() =>
            f.Service.CreateReviewAsync(customerId, order.Id, new CreateReviewRequest(4)));
    }

    [Fact]
    public async Task UpdateReviewCommentsAsync_OwnerUpdates_AndOtherCustomerForbidden()
    {
        var f = new Fixture();
        var (order, customerId, _, _) = f.SeedDeliveredOrder();
        var created = await f.Service.CreateReviewAsync(
            customerId,
            order.Id,
            new CreateReviewRequest(5, "Tam on", 5, "Tot"));

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            f.Service.UpdateReviewCommentsAsync(Guid.NewGuid(), created.Id, new UpdateReviewCommentsRequest("Hack")));

        var updated = await f.Service.UpdateReviewCommentsAsync(
            customerId,
            created.Id,
            new UpdateReviewRequestAlias("Ngon hon mong doi", "Shipper than thien").ToRequest());

        Assert.Equal("Ngon hon mong doi", updated.RestaurantComment);
        Assert.Equal("Shipper than thien", updated.ShipperComment);
    }

    [Fact]
    public async Task GetByRestaurantAndShipperAsync_ComputesAverageAndCountsCorrectly()
    {
        var f = new Fixture();
        var (order1, customer1, restaurant, shipper) = f.SeedDeliveredOrder();
        var (order2, customer2, _, _) = f.SeedDeliveredOrder(restaurant, shipper);

        await f.Service.CreateReviewAsync(customer1, order1.Id, new CreateReviewRequest(5, "Xuat sac", 4, "Nhanh"));
        f.Clock.UtcNow = Now.AddMinutes(10);
        await f.Service.CreateReviewAsync(customer2, order2.Id, new CreateReviewRequest(4, "Ngon", null, null));

        var restReviews = await f.Service.GetByRestaurantIdAsync(restaurant.Id);
        Assert.Equal(2, restReviews.TotalReviews);
        Assert.Equal(4.5, restReviews.AverageRating);
        Assert.Equal(order2.Id, restReviews.Reviews[0].OrderId); // Newest first

        var shipperReviews = await f.Service.GetByShipperIdAsync(shipper.Id);
        Assert.Equal(1, shipperReviews.TotalReviews);
        Assert.Equal(4.0, shipperReviews.AverageRating);
        Assert.Single(shipperReviews.Reviews);
    }

    [Fact]
    public async Task GetByRestaurantOrShipper_MissingTarget_ThrowsNotFoundException()
    {
        var f = new Fixture();

        await Assert.ThrowsAsync<NotFoundException>(() => f.Service.GetByIdAsync(Guid.NewGuid()));
        await Assert.ThrowsAsync<NotFoundException>(() => f.Service.GetByRestaurantIdAsync(Guid.NewGuid()));
        await Assert.ThrowsAsync<NotFoundException>(() => f.Service.GetByShipperIdAsync(Guid.NewGuid()));
        await Assert.ThrowsAsync<NotFoundException>(() => f.Service.GetByOrderIdAsync(Guid.NewGuid()));
        await Assert.ThrowsAsync<NotFoundException>(() =>
            f.Service.UpdateReviewCommentsAsync(Guid.NewGuid(), Guid.NewGuid(), new UpdateReviewCommentsRequest("abc")));
    }

    [Fact]
    public async Task GetById_GetMyReviews_AndEmptyAggregates_ReturnExpectedResults()
    {
        var f = new Fixture();
        var (order, customerId, restaurant, shipper) = f.SeedDeliveredOrder();

        // Initially restaurant and shipper have 0 reviews -> AverageRating = 0
        var emptyRest = await f.Service.GetByRestaurantIdAsync(restaurant.Id);
        Assert.Equal(0d, emptyRest.AverageRating);
        Assert.Equal(0, emptyRest.TotalReviews);

        var emptyShipper = await f.Service.GetByShipperIdAsync(shipper.Id);
        Assert.Equal(0d, emptyShipper.AverageRating);
        Assert.Equal(0, emptyShipper.TotalReviews);

        var created = await f.Service.CreateReviewAsync(customerId, order.Id, new CreateReviewRequest(5, "Ngon"));
        var byId = await f.Service.GetByIdAsync(created.Id);
        Assert.Equal(created.Id, byId.Id);

        var myReviews = await f.Service.GetMyReviewsAsync(customerId);
        var single = Assert.Single(myReviews);
        Assert.Equal(created.Id, single.Id);
    }

    [Fact]
    public async Task NullRequests_ThrowArgumentNullException()
    {
        var f = new Fixture();
        await Assert.ThrowsAsync<ArgumentNullException>(() =>
            f.Service.CreateReviewAsync(Guid.NewGuid(), Guid.NewGuid(), null!));
        await Assert.ThrowsAsync<ArgumentNullException>(() =>
            f.Service.UpdateReviewCommentsAsync(Guid.NewGuid(), Guid.NewGuid(), null!));
    }

    private sealed record UpdateReviewRequestAlias(string? R, string? S)
    {
        public UpdateReviewCommentsRequest ToRequest() => new(R, S);
    }

    private sealed class Fixture
    {
        public FakeClock Clock { get; } = new(Now);
        public FakeUnitOfWork Uow { get; } = new();
        public FakeReviewRepository Reviews { get; } = new();
        public FakeOrderRepository Orders { get; } = new();
        public FakeRestaurantRepository Restaurants { get; } = new();
        public FakeShipperRepository Shippers { get; } = new();
        public ReviewService Service { get; }

        public Fixture()
        {
            Service = new ReviewService(Reviews, Orders, Restaurants, Shippers, Clock, Uow);
        }

        public (Order Order, Guid CustomerId, Restaurant Restaurant, Shipper Shipper) SeedDeliveredOrder(
            Restaurant? existingRestaurant = null,
            Shipper? existingShipper = null)
        {
            var customerId = Guid.NewGuid();
            var restaurant = existingRestaurant ?? new Restaurant("Com Tam Sen Hong", Guid.NewGuid());
            if (!Restaurants.Items.Contains(restaurant))
                Restaurants.Items.Add(restaurant);

            var shipper = existingShipper ?? new Shipper(Guid.NewGuid());
            if (!Shippers.Items.Contains(shipper))
                Shippers.Items.Add(shipper);

            var item = new MenuItem(restaurant.Id, "Com suon", new Money(45000));
            var order = Order.Create(customerId, restaurant, new Address("10 Nguyen Hue", "P1", "Cao Lanh", "Dong Thap"));
            order.AddItem(item, 1);
            order.Accept();
            order.StartPreparing();
            order.MarkReady();

            var delivery = Delivery.Assign(order, shipper, Now.AddMinutes(-30));
            var code = delivery.StartDelivery(order, Now.AddMinutes(-20));
            delivery.ConfirmDelivery(order, shipper, code, Now.AddMinutes(-5));

            Orders.Items.Add(order);
            return (order, customerId, restaurant, shipper);
        }
    }

    private sealed class FakeClock(DateTime utcNow) : IClock
    {
        public DateTime UtcNow { get; set; } = utcNow;
    }

    private sealed class FakeUnitOfWork : IUnitOfWork
    {
        public int SaveCount { get; private set; }
        public Task<int> SaveChangesAsync(CancellationToken ct = default)
        {
            SaveCount++;
            return Task.FromResult(1);
        }
        Task IUnitOfWork.SaveChangesAsync(CancellationToken cancellationToken, bool _)
        {
            SaveCount++;
            return Task.CompletedTask;
        }
    }

    private sealed class FakeReviewRepository : IReviewRepository
    {
        public List<Review> Items { get; } = new();
        public Task<Review?> GetByIdAsync(Guid reviewId, CancellationToken ct = default) =>
            Task.FromResult(Items.FirstOrDefault(x => x.Id == reviewId));
        public Task<Review?> GetByOrderIdAsync(Guid orderId, CancellationToken ct = default) =>
            Task.FromResult(Items.FirstOrDefault(x => x.OrderId == orderId));
        public Task<IReadOnlyList<Review>> GetByRestaurantIdAsync(Guid restaurantId, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<Review>>(Items.Where(x => x.RestaurantId == restaurantId).ToList());
        public Task<IReadOnlyList<Review>> GetByShipperIdAsync(Guid shipperId, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<Review>>(Items.Where(x => x.ShipperId == shipperId && x.ShipperRating.HasValue).ToList());
        public Task<IReadOnlyList<Review>> GetByCustomerIdAsync(Guid customerId, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<Review>>(Items.Where(x => x.CustomerId == customerId).ToList());
        public Task AddAsync(Review review, CancellationToken ct = default)
        {
            Items.Add(review);
            return Task.CompletedTask;
        }
    }

    private sealed class FakeOrderRepository : IOrderRepository
    {
        public List<Order> Items { get; } = new();
        public Task<Order?> GetByIdAsync(Guid orderId, CancellationToken ct = default) =>
            Task.FromResult(Items.FirstOrDefault(x => x.Id == orderId));
        public Task<IReadOnlyList<Order>> GetByIdsAsync(IEnumerable<Guid> orderIds, CancellationToken ct = default)
        {
            var ids = orderIds.ToHashSet();
            return Task.FromResult<IReadOnlyList<Order>>(Items.Where(x => ids.Contains(x.Id)).ToList());
        }
        public Task<IReadOnlyList<Order>> GetAvailableForDeliveryAsync(CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<Order>>(Array.Empty<Order>());
        public Task AddAsync(Order order, CancellationToken ct = default) { Items.Add(order); return Task.CompletedTask; }
    }

    private sealed class FakeRestaurantRepository : IRestaurantRepository
    {
        public List<Restaurant> Items { get; } = new();
        public Task<Restaurant?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
            Task.FromResult(Items.FirstOrDefault(x => x.Id == id));
        public Task<IReadOnlyList<Restaurant>> GetAllAsync(CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<Restaurant>>(Items.ToList());
        public Task<Restaurant?> GetByOwnerUserIdAsync(Guid ownerUserId, CancellationToken ct = default) =>
            Task.FromResult(Items.FirstOrDefault(x => x.OwnerUserId == ownerUserId));
        public Task AddAsync(Restaurant restaurant, CancellationToken ct = default) { Items.Add(restaurant); return Task.CompletedTask; }
    }

    private sealed class FakeShipperRepository : IShipperRepository
    {
        public List<Shipper> Items { get; } = new();
        public Task<Shipper?> GetByIdAsync(Guid shipperId, CancellationToken ct = default) =>
            Task.FromResult(Items.FirstOrDefault(x => x.Id == shipperId));
        public Task<IReadOnlyList<Shipper>> GetAvailableShippersAsync(CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<Shipper>>(Items.Where(x => x.CanAcceptOrder()).ToList());
        public Task SaveWithConcurrencyAsync(Shipper shipper, int expectedVersion, CancellationToken ct = default) =>
            Task.CompletedTask;
        public Task<Shipper?> GetByUserIdAsync(Guid userId, CancellationToken ct = default) =>
            Task.FromResult(Items.FirstOrDefault(x => x.UserId == userId));
        public Task AddAsync(Shipper shipper, CancellationToken ct = default) { Items.Add(shipper); return Task.CompletedTask; }
    }
}
