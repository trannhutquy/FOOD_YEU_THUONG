using FoodHub.Application.Abstractions;
using FoodHub.Application.Deliveries;
using FoodHub.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FoodHub.Api.Controllers;

[ApiController]
[Route("api/deliveries")]
[Authorize]
public class DeliveriesController(DeliveryService deliveries, ICurrentUser current) : ControllerBase
{
    /// <summary>Tài xế xem danh sách đơn hàng sẵn sàng để nhận giao.</summary>
    [Authorize(Policy = "ShipperOnly")]
    [HttpGet("available")]
    [ProducesResponseType(typeof(IReadOnlyList<AvailableOrderDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetAvailable(CancellationToken ct) =>
        Ok(await deliveries.GetAvailableOrdersAsync(current.Id, ct));

    /// <summary>Tài xế xem lịch sử và các chuyến đang giao của chính mình.</summary>
    [Authorize(Policy = "ShipperOnly")]
    [HttpGet("history")]
    [ProducesResponseType(typeof(IReadOnlyList<DeliveryHistoryItemDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetHistory(CancellationToken ct) =>
        Ok(await deliveries.GetMyDeliveryHistoryAsync(current.Id, ct));

    /// <summary>Tài xế nhận giao một đơn hàng (tối đa 2 đơn đang giữ cùng lúc).</summary>
    [Authorize(Policy = "ShipperOnly")]
    [HttpPost("{orderId:guid}/accept")]
    [ProducesResponseType(typeof(DeliveryStatusDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Accept(Guid orderId, CancellationToken ct) =>
        Ok(await deliveries.AcceptDeliveryAsync(current.Id, orderId, ct));

    /// <summary>Tài xế lấy hàng tại quán và sinh mã xác nhận 6 số cho khách.</summary>
    [Authorize(Policy = "ShipperOnly")]
    [HttpPost("{orderId:guid}/pickup")]
    [ProducesResponseType(typeof(DeliveryStatusDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> PickUp(Guid orderId, CancellationToken ct) =>
        Ok(await deliveries.PickUpOrderAsync(current.Id, orderId, ct));

    /// <summary>Tài xế nhập mã 6 số do khách đọc để xác nhận đã giao hàng.</summary>
    [Authorize(Policy = "ShipperOnly")]
    [HttpPost("{orderId:guid}/confirm")]
    [ProducesResponseType(typeof(DeliveryStatusDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Confirm(Guid orderId, ConfirmDeliveryRequest request, CancellationToken ct) =>
        Ok(await deliveries.ConfirmDeliveryAsync(current.Id, orderId, request, ct));

    /// <summary>Chủ quán hoặc Admin cấp lại mã 6 số mới khi mã bị khoá hoặc hết hạn.</summary>
    [Authorize(Roles = "Restaurant,RestaurantOwner,Admin")]
    [HttpPost("{orderId:guid}/regenerate-code")]
    [ProducesResponseType(typeof(DeliveryStatusDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> RegenerateCode(Guid orderId, CancellationToken ct) =>
        Ok(await deliveries.RegenerateCodeAsync(current.Id, UserRoles.ToName(current.Role), orderId, ct));
}
