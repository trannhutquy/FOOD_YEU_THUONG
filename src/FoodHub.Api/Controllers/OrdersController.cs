using FoodHub.Application.Abstractions;
using FoodHub.Application.Orders;
using FoodHub.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace FoodHub.Api.Controllers;

[ApiController]
[Route("api/orders")]
[Authorize]
public class OrdersController(OrderService orders, ICurrentUser current) : ControllerBase
{
    /// <summary>Khách hàng tạo đơn hàng mới (mỗi đơn chỉ gồm món của một quán).</summary>
    [Authorize(Policy = "CustomerOnly")]
    [HttpPost]
    [ProducesResponseType(typeof(OrderDetailsDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Create(CreateOrderRequest request, CancellationToken ct)
    {
        var created = await orders.CreateOrderAsync(current.Id, request, ct);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    /// <summary>Xem chi tiết đơn hàng (chỉ khách đặt đơn thấy mã 6 số khi đơn đang Delivering).</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(OrderDetailsDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(Guid id, CancellationToken ct) =>
        Ok(await orders.GetOrderByIdAsync(current.Id, UserRoles.ToName(current.Role), id, ct));

    /// <summary>Khách hàng huỷ đơn khi đơn chưa chuyển sang Preparing.</summary>
    [Authorize(Policy = "CustomerOnly")]
    [HttpPost("{id:guid}/cancel")]
    [ProducesResponseType(typeof(OrderDetailsDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Cancel(
        Guid id,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] CancelOrderRequest? request,
        CancellationToken ct) =>
        Ok(await orders.CancelOrderAsync(current.Id, id, request, ct));

    /// <summary>Chủ quán xác nhận nhận đơn hàng.</summary>
    [Authorize(Policy = "RestaurantOnly")]
    [HttpPost("{id:guid}/accept")]
    [ProducesResponseType(typeof(OrderDetailsDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Accept(Guid id, CancellationToken ct) =>
        Ok(await orders.AcceptOrderAsync(current.Id, id, ct));

    /// <summary>Chủ quán từ chối đơn hàng kèm lý do.</summary>
    [Authorize(Policy = "RestaurantOnly")]
    [HttpPost("{id:guid}/reject")]
    [ProducesResponseType(typeof(OrderDetailsDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Reject(Guid id, RejectOrderRequest request, CancellationToken ct) =>
        Ok(await orders.RejectOrderAsync(current.Id, id, request, ct));

    /// <summary>Chủ quán chuyển đơn sang trạng thái đang chuẩn bị món.</summary>
    [Authorize(Policy = "RestaurantOnly")]
    [HttpPost("{id:guid}/preparing")]
    [ProducesResponseType(typeof(OrderDetailsDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> StartPreparing(Guid id, CancellationToken ct) =>
        Ok(await orders.StartPreparingAsync(current.Id, id, ct));

    /// <summary>Chủ quán báo đơn đã sẵn sàng lấy hàng và tự động gán shipper khả dụng ít đơn nhất.</summary>
    [Authorize(Policy = "RestaurantOnly")]
    [HttpPost("{id:guid}/ready")]
    [ProducesResponseType(typeof(OrderDetailsDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> MarkReady(Guid id, CancellationToken ct) =>
        Ok(await orders.MarkReadyAsync(current.Id, id, ct));
}
