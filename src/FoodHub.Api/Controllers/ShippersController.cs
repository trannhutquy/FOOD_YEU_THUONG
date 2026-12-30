using FoodHub.Application.Abstractions;
using FoodHub.Application.Deliveries;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FoodHub.Api.Controllers;

[ApiController]
[Route("api/shippers")]
[Authorize(Policy = "ShipperOnly")]
public class ShippersController(DeliveryService deliveries, ICurrentUser current) : ControllerBase
{
    /// <summary>Tài xế xem hồ sơ, số đơn đang giữ và trạng thái sẵn sàng nhận đơn hiện tại.</summary>
    [HttpGet("me")]
    [ProducesResponseType(typeof(ShipperProfileDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetMe(CancellationToken ct) =>
        Ok(await deliveries.GetMyProfileAsync(current.Id, ct));

    /// <summary>Tài xế bật hoặc tắt trạng thái sẵn sàng nhận đơn.</summary>
    [HttpPut("me/availability")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> UpdateAvailability(UpdateAvailabilityRequest request, CancellationToken ct)
    {
        var isAvailable = await deliveries.UpdateAvailabilityAsync(current.Id, request, ct);
        return Ok(new { isAvailable });
    }
}
