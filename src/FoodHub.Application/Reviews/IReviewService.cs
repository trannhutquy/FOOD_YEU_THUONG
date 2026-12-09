namespace FoodHub.Application.Reviews;

public interface IReviewService
{
    Task<ReviewDto> CreateReviewAsync(
        Guid customerId,
        Guid orderId,
        CreateReviewRequest request,
        CancellationToken ct = default);

    Task<ReviewDto> UpdateReviewCommentsAsync(
        Guid customerId,
        Guid reviewId,
        UpdateReviewCommentsRequest request,
        CancellationToken ct = default);

    Task<ReviewDto> GetByIdAsync(Guid reviewId, CancellationToken ct = default);

    Task<ReviewDto> GetByOrderIdAsync(Guid orderId, CancellationToken ct = default);

    Task<RestaurantReviewsDto> GetByRestaurantIdAsync(Guid restaurantId, CancellationToken ct = default);

    Task<ShipperReviewsDto> GetByShipperIdAsync(Guid shipperId, CancellationToken ct = default);

    Task<IReadOnlyList<ReviewDto>> GetMyReviewsAsync(Guid customerId, CancellationToken ct = default);
}
