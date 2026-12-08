using FoodHub.Application.Abstractions;
using FoodHub.Application.Reviews;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FoodHub.Api.Controllers;

[ApiController]
[Route("api/reviews")]
public class ReviewController(IReviewService reviews, ICurrentUser current) : ControllerBase
{
    /// <summary>Khách hàng gửi đánh giá quán ăn và tài xế cho đơn hàng đã giao (Delivered), mỗi đơn một lần.</summary>
    [Authorize(Policy = "CustomerOnly")]
    [HttpPost("orders/{orderId:guid}")]
    [ProducesResponseType(typeof(ReviewDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create(Guid orderId, CreateReviewRequest request, CancellationToken ct)
    {
        var created = await reviews.CreateReviewAsync(current.Id, orderId, request, ct);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    /// <summary>Khách hàng cập nhật nội dung nhận xét đánh giá của mình.</summary>
    [Authorize(Policy = "CustomerOnly")]
    [HttpPut("{id:guid}/comments")]
    [ProducesResponseType(typeof(ReviewDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateComments(Guid id, UpdateReviewCommentsRequest request, CancellationToken ct) =>
        Ok(await reviews.UpdateReviewCommentsAsync(current.Id, id, request, ct));

    /// <summary>Khách hàng xem danh sách các đánh giá do chính mình đã gửi.</summary>
    [Authorize(Policy = "CustomerOnly")]
    [HttpGet("me")]
    [ProducesResponseType(typeof(IReadOnlyList<ReviewDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetMyReviews(CancellationToken ct) =>
        Ok(await reviews.GetMyReviewsAsync(current.Id, ct));

    /// <summary>Xem chi tiết một đánh giá theo mã đánh giá.</summary>
    [AllowAnonymous]
    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(ReviewDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(Guid id, CancellationToken ct) =>
        Ok(await reviews.GetByIdAsync(id, ct));

    /// <summary>Xem đánh giá của một đơn hàng cụ thể.</summary>
    [AllowAnonymous]
    [HttpGet("orders/{orderId:guid}")]
    [ProducesResponseType(typeof(ReviewDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetByOrderId(Guid orderId, CancellationToken ct) =>
        Ok(await reviews.GetByOrderIdAsync(orderId, ct));

    /// <summary>Xem điểm đánh giá trung bình và danh sách đánh giá của một quán ăn.</summary>
    [AllowAnonymous]
    [HttpGet("restaurants/{restaurantId:guid}")]
    [ProducesResponseType(typeof(RestaurantReviewsDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetByRestaurant(Guid restaurantId, CancellationToken ct) =>
        Ok(await reviews.GetByRestaurantIdAsync(restaurantId, ct));

    /// <summary>Xem điểm đánh giá trung bình và danh sách đánh giá của một tài xế (shipper).</summary>
    [AllowAnonymous]
    [HttpGet("shippers/{shipperId:guid}")]
    [ProducesResponseType(typeof(ShipperReviewsDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetByShipper(Guid shipperId, CancellationToken ct) =>
        Ok(await reviews.GetByShipperIdAsync(shipperId, ct));
}
