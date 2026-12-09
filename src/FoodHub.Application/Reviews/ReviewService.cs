using FoodHub.Application.Abstractions;
using FoodHub.Domain;

namespace FoodHub.Application.Reviews;

public class ReviewService(
    IReviewRepository reviews,
    IOrderRepository orders,
    IRestaurantRepository restaurants,
    IShipperRepository shippers,
    IClock clock,
    IUnitOfWork unitOfWork) : IReviewService
{
    public async Task<ReviewDto> CreateReviewAsync(
        Guid customerId,
        Guid orderId,
        CreateReviewRequest request,
        CancellationToken ct = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var order = await orders.GetByIdAsync(orderId, ct)
            ?? throw new NotFoundException("Order not found.");

        if (order.CustomerId != customerId)
            throw new ForbiddenException("Only the customer who placed this order can review it.");

        if (order.Status != OrderStatus.Delivered)
            throw new DomainException("Only delivered orders can be reviewed.");

        if (order.IsReviewed || await reviews.GetByOrderIdAsync(orderId, ct) is not null)
            throw new ConflictException("Order has already been reviewed.");

        var review = Review.Create(
            order,
            customerId,
            request.RestaurantRating,
            request.RestaurantComment,
            request.ShipperRating,
            request.ShipperComment,
            clock.UtcNow);

        await reviews.AddAsync(review, ct);
        await unitOfWork.SaveChangesAsync(ct);

        return ReviewDto.From(review);
    }

    public async Task<ReviewDto> UpdateReviewCommentsAsync(
        Guid customerId,
        Guid reviewId,
        UpdateReviewCommentsRequest request,
        CancellationToken ct = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var review = await reviews.GetByIdAsync(reviewId, ct)
            ?? throw new NotFoundException("Review not found.");

        if (review.CustomerId != customerId)
            throw new ForbiddenException("Only the customer who wrote this review can update it.");

        review.UpdateComments(request.RestaurantComment, request.ShipperComment);
        await unitOfWork.SaveChangesAsync(ct);

        return ReviewDto.From(review);
    }

    public async Task<ReviewDto> GetByIdAsync(Guid reviewId, CancellationToken ct = default)
    {
        var review = await reviews.GetByIdAsync(reviewId, ct)
            ?? throw new NotFoundException("Review not found.");

        return ReviewDto.From(review);
    }

    public async Task<ReviewDto> GetByOrderIdAsync(Guid orderId, CancellationToken ct = default)
    {
        var review = await reviews.GetByOrderIdAsync(orderId, ct)
            ?? throw new NotFoundException("Review not found for this order.");

        return ReviewDto.From(review);
    }

    public async Task<RestaurantReviewsDto> GetByRestaurantIdAsync(Guid restaurantId, CancellationToken ct = default)
    {
        _ = await restaurants.GetByIdAsync(restaurantId, ct)
            ?? throw new NotFoundException("Restaurant not found.");

        var items = (await reviews.GetByRestaurantIdAsync(restaurantId, ct))
            .OrderByDescending(r => r.CreatedAtUtc)
            .ToList();

        var avg = items.Count == 0
            ? 0d
            : Math.Round(items.Average(r => r.RestaurantRating), 2);

        return new RestaurantReviewsDto(
            restaurantId,
            avg,
            items.Count,
            items.Select(ReviewDto.From).ToList());
    }

    public async Task<ShipperReviewsDto> GetByShipperIdAsync(Guid shipperId, CancellationToken ct = default)
    {
        _ = await shippers.GetByIdAsync(shipperId, ct)
            ?? throw new NotFoundException("Shipper not found.");

        var items = (await reviews.GetByShipperIdAsync(shipperId, ct))
            .Where(r => r.ShipperRating.HasValue)
            .OrderByDescending(r => r.CreatedAtUtc)
            .ToList();

        var avg = items.Count == 0
            ? 0d
            : Math.Round(items.Average(r => r.ShipperRating!.Value), 2);

        return new ShipperReviewsDto(
            shipperId,
            avg,
            items.Count,
            items.Select(ReviewDto.From).ToList());
    }

    public async Task<IReadOnlyList<ReviewDto>> GetMyReviewsAsync(Guid customerId, CancellationToken ct = default)
    {
        var items = (await reviews.GetByCustomerIdAsync(customerId, ct))
            .OrderByDescending(r => r.CreatedAtUtc)
            .ToList();

        return items.Select(ReviewDto.From).ToList();
    }
}
