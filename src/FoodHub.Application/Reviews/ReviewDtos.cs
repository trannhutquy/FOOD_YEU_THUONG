using FoodHub.Domain;

namespace FoodHub.Application.Reviews;

public record CreateReviewRequest(
    int RestaurantRating,
    string? RestaurantComment = null,
    int? ShipperRating = null,
    string? ShipperComment = null);

public record UpdateReviewCommentsRequest(
    string? RestaurantComment = null,
    string? ShipperComment = null);

public record ReviewDto(
    Guid Id,
    Guid OrderId,
    Guid CustomerId,
    Guid RestaurantId,
    Guid? ShipperId,
    int RestaurantRating,
    string? RestaurantComment,
    int? ShipperRating,
    string? ShipperComment,
    DateTime CreatedAtUtc)
{
    public static ReviewDto From(Review review) => new(
        review.Id,
        review.OrderId,
        review.CustomerId,
        review.RestaurantId,
        review.ShipperId,
        review.RestaurantRating,
        review.RestaurantComment,
        review.ShipperRating,
        review.ShipperComment,
        review.CreatedAtUtc);
}

public record RestaurantReviewsDto(
    Guid RestaurantId,
    double AverageRating,
    int TotalReviews,
    IReadOnlyList<ReviewDto> Reviews);

public record ShipperReviewsDto(
    Guid ShipperId,
    double AverageRating,
    int TotalReviews,
    IReadOnlyList<ReviewDto> Reviews);
