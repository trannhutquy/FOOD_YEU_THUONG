# Sơ đồ lớp tầng Domain (`FoodHub.Domain`)

Tài liệu mô tả cấu trúc các thực thể (Entities), đối tượng giá trị (Value Objects), cổng lưu trữ (Ports), chiến lược (Strategies) và ngoại lệ (Exceptions) trong tầng `FoodHub.Domain`.

## 1. Sơ đồ lớp tổng quan

```mermaid
classDiagram
    direction TB

    class Order {
        <<Aggregate Root>>
        +Guid Id
        +Guid CustomerId
        +Guid RestaurantId
        +OrderStatus Status
        +Guid? ShipperId
        +Address? DeliveryAddress
        +string? RejectionReason
        +string? CancellationReason
        +string? AppliedVoucherCode
        +Money ShippingFee
        +Money DiscountAmount
        +DateTime CreatedAtUtc
        +bool IsReviewed
        +IReadOnlyList~OrderItem~ Items
        +Money Subtotal
        +Money Total
        +Create(customerId, restaurant, deliveryAddress, shippingFee)$ Order
        +Restore(...)$ Order
        +AddItem(item, quantity) void
        +UpdateItemQuantity(menuItemId, quantity) void
        +RemoveItem(menuItemId) void
        +ApplyDiscount(voucherCode, discountAmount) void
        +Accept() void
        +Reject(reason) void
        +Cancel(reason) void
        +StartPreparing() void
        +MarkReady() void
        +MarkDelivered() void
        +MarkReviewed() void
        +AddReview(...) Review
        +AssignShipper(shipperId) void
        +PickUp(shipperId) void
    }

    class OrderItem {
        +Guid MenuItemId
        +string Name
        +Money UnitPrice
        +int Quantity
        +Money LineTotal
        +IncreaseQuantity(quantity) void
        +SetQuantity(quantity) void
    }

    class OrderStatus {
        <<enumeration>>
        Pending
        Accepted
        Preparing
        ReadyForPickup
        Delivering
        Delivered
        Rejected
        Cancelled
    }

    class Money {
        <<readonly record struct>>
        +decimal Amount
        +Zero$ Money
        +Min(a, b)$ Money
    }

    class Address {
        <<record>>
        +string Street
        +string Ward
        +string District
        +string City
        +string? Note
    }

    class Restaurant {
        +Guid Id
        +string Name
        +Guid OwnerUserId
        +bool IsOpen
        +string? Address
        +Rename(name) void
        +SetOpen(isOpen) void
    }

    class MenuItem {
        +Guid Id
        +Guid RestaurantId
        +string Name
        +Money Price
        +bool IsAvailable
        +Rename(name) void
        +ChangePrice(price) void
        +SetAvailability(isAvailable) void
    }

    class Shipper {
        +int MaxActiveOrders$ = 2
        +Guid Id
        +Guid UserId
        +bool IsAvailable
        +int Version
        +IReadOnlyList~Guid~ ActiveOrderIds
        +int ActiveOrderCount
        +Restore(...)$ Shipper
        +SetAvailability(isAvailable) void
        +CanAcceptOrder() bool
        +AcceptOrder(order) void
        +ReleaseOrder(order) void
    }

    class Delivery {
        +Guid Id
        +Guid OrderId
        +Guid ShipperId
        +DateTime AssignedAtUtc
        +DateTime? PickedUpAtUtc
        +DateTime? DeliveredAtUtc
        +DeliveryCode? Code
        +Assign(order, shipper, utcNow)$ Delivery
        +StartDelivery(order, utcNow, codeTtl) string
        +ConfirmDelivery(order, shipper, candidateCode, utcNow) void
        +RegenerateCode(utcNow, codeTtl) string
        +CancelDelivery(order, shipper, reason) void
    }

    class DeliveryCode {
        +int CodeLength$ = 6
        +int MaxFailedAttempts$ = 5
        +TimeSpan DefaultTtl$ = 2h
        +Guid Id
        +string CodeHash
        +string Salt
        +string? ProtectedCode
        +DateTime CreatedAtUtc
        +DateTime ExpiresAtUtc
        +DateTime? UsedAtUtc
        +int FailedAttempts
        +bool IsLocked
        +bool IsUsed
        +Create(utcNow, ttl)$ tuple
        +SetProtectedCode(protectedCode) void
        +VerifyOrThrow(candidateCode, utcNow) void
        +Reset(utcNow, ttl) string
    }

    class AutoAssignService {
        <<Domain Service>>
        -int MaxConcurrencyRetries$ = 3
        +AcceptOrderAsync(order, shipperId, utcNow, ct) Task~Delivery~
        +MarkReadyWithAutoAssignAsync(order, utcNow, ct) Task~Delivery?~
    }

    class Review {
        +int MinRating$ = 1
        +int MaxRating$ = 5
        +int MaxCommentLength$ = 1000
        +Guid Id
        +Guid OrderId
        +Guid CustomerId
        +Guid RestaurantId
        +Guid? ShipperId
        +int RestaurantRating
        +string? RestaurantComment
        +int? ShipperRating
        +string? ShipperComment
        +DateTime CreatedAtUtc
        +Create(order, customerId, restaurantRating, ...)$ Review
        +Restore(...)$ Review
        +UpdateComments(newRestaurantComment, newShipperComment) void
    }

    class User {
        +Guid Id
        +string Email
        +string PasswordHash
        +string FullName
        +string Role
        +string? PhoneNumber
        +DateTime CreatedAtUtc
        +UserRole RoleEnum
    }

    class RefreshToken {
        +Guid Id
        +Guid UserId
        +string TokenHash
        +DateTime ExpiresAtUtc
        +DateTime? RevokedAtUtc
        +string? ReplacedByTokenHash
        +bool IsRevoked
        +IsExpired(nowUtc) bool
        +Revoke(nowUtc, replacedByHash) void
    }

    class UserRole {
        <<enumeration>>
        Customer
        Restaurant
        Shipper
        Admin
    }

    class UserRoles {
        <<static class>>
        +string Admin$
        +string Customer$
        +string Restaurant$
        +string RestaurantOwner$
        +string Shipper$
        +ToName(role)$ string
        +Parse(role)$ UserRole
    }

    class IShipperSelectionStrategy {
        <<interface>>
        +SelectShipper(candidates) Shipper?
    }

    class LeastActiveOrdersShipperStrategy {
        +SelectShipper(candidates) Shipper?
    }

    class IShipperStore {
        <<interface>>
        +GetByIdAsync(shipperId, ct) Task~Shipper?~
        +GetAvailableShippersAsync(ct) Task~IReadOnlyList~Shipper~~
        +SaveWithConcurrencyAsync(shipper, expectedVersion, ct) Task
    }

    class IReviewStore {
        <<interface>>
        +GetByIdAsync(reviewId, ct) Task~Review?~
        +GetByOrderIdAsync(orderId, ct) Task~Review?~
        +GetByRestaurantIdAsync(restaurantId, ct) Task~IReadOnlyList~Review~~
        +GetByShipperIdAsync(shipperId, ct) Task~IReadOnlyList~Review~~
        +AddAsync(review, ct) Task
    }

    class DomainException {
        <<Exception>>
    }

    class ConcurrencyException {
        <<Exception>>
    }

    class UnauthorizedException {
        <<Exception>>
    }

    class ForbiddenException {
        <<Exception>>
    }

    class NotFoundException {
        <<Exception>>
    }

    class ConflictException {
        <<Exception>>
    }

    Order "1" *-- "0..*" OrderItem : contains
    Order --> OrderStatus : status
    Order --> Address : deliveryAddress
    Order --> Money : subtotal/fee/discount/total
    Order ..> Restaurant : created from
    Order ..> MenuItem : adds snapshot
    Order "1" ..> "0..1" Review : AddReview()

    OrderItem --> Money : UnitPrice/LineTotal
    MenuItem --> Money : Price
    Restaurant "1" o-- "0..*" MenuItem : owns

    Delivery "1" *-- "0..1" DeliveryCode : protects
    Delivery --> Order : tracks
    Delivery --> Shipper : assigned to

    AutoAssignService --> IShipperStore : uses
    AutoAssignService --> IShipperSelectionStrategy : uses
    AutoAssignService ..> Delivery : creates
    LeastActiveOrdersShipperStrategy ..|> IShipperSelectionStrategy

    User "1" o-- "0..*" RefreshToken : sessions
    User ..> UserRole : RoleEnum
    User ..> UserRoles : normalizes role
    ConcurrencyException --|> DomainException
```

## 2. Các quy tắc nghiệp vụ & Mẫu thiết kế áp dụng

| Thành phần | Quy tắc / Vai trò chính | Mẫu thiết kế |
|---|---|---|
| `Order` | Một đơn chỉ chứa món của một quán (`AddItem`); chỉ sửa món & áp giảm giá khi `Pending`; chuyển trạng thái theo bảng `Allowed`. | **Aggregate Root**, **State** (bảng chuyển trạng thái `Allowed`), **Factory Method** (`Order.Create`) |
| `OrderItem` | Lưu snapshot tên và đơn giá (`UnitPrice`) tại thời điểm đặt, không phụ thuộc thay đổi giá sau này của `MenuItem`. | **Entity** thuộc Aggregate `Order` |
| `Money`, `Address` | Giá trị tiền không âm (`Money >= 0`), địa chỉ giao hàng bất biến, so sánh theo giá trị. | **Value Object** (`readonly record struct` / `sealed record`) |
| `Shipper` | Tối đa `MaxActiveOrders = 2` đơn đang giữ; tăng `Version` mỗi lần thay đổi trạng thái nhận/trả/sẵn sàng để chống race condition. | **Optimistic Concurrency** (`Version`) |
| `Delivery`, `DeliveryCode` | Sinh mã 6 số bằng `RandomNumberGenerator`; lưu hash SHA-256 + salt 16 byte; dùng 1 lần, TTL 2 giờ, khóa sau 5 lần nhập sai. | **Encapsulation** & **Cryptographic Verification** |
| `IShipperSelectionStrategy` | Tách thuật toán chọn tài xế mặc định (`LeastActiveOrdersShipperStrategy`) khỏi dịch vụ gán đơn. | **Strategy** |
| `IShipperStore`, `IReviewStore` | Tách tầng Domain khỏi chi tiết lưu trữ (In-Memory / EF Core PostgreSQL). | **Repository / Port (Dependency Inversion)** |
| `Review` | Chỉ đánh giá khi đơn đã `Delivered`; mỗi đơn tối đa 1 lần (`order.MarkReviewed()`), điểm `1..5`. | **Domain Invariant Enforcement** |
| `User`, `RefreshToken` | Chuẩn hoá email thường, chuẩn hoá vai trò qua `UserRoles`, quản lý thu hồi và xoay vòng refresh token. | **Entity** & **Token Rotation Lifecycle** |
