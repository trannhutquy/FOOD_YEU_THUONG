# Sơ đồ ER: hệ thống FoodHub (đồng bộ sau Tuần 9)

Tên bảng và cột khớp với mã nguồn EF Core (`InitialVySchema`, `AddOrderAndDeliverySchema`, `AddVoucherSchema`).

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "có nhiều"
    users ||--o{ restaurants : "sở hữu (OwnerUserId)"
    users ||--o| shippers : "là (UserId)"
    users ||--o{ orders : "đặt (CustomerId)"
    users ||--o{ voucher_redemptions : "khách đã dùng"
    restaurants ||--o{ menu_items : "có nhiều"
    restaurants ||--o{ orders : "nhận đơn (RestaurantId)"
    shippers ||--o{ orders : "giao (ShipperId)"
    orders ||--o{ order_items : "gồm"
    orders ||--o| deliveries : "theo dõi giao hàng"
    vouchers ||--o{ voucher_redemptions : "được dùng"

    users {
        uuid Id PK
        varchar Email UK
        varchar PasswordHash
        varchar FullName
        varchar Role "Customer, Restaurant, Shipper, Admin"
    }
    refresh_tokens {
        uuid Id PK
        uuid UserId FK
        varchar TokenHash UK "chỉ lưu bản băm SHA-256"
        timestamptz ExpiresAtUtc
        timestamptz RevokedAtUtc "null nếu còn hiệu lực"
        varchar ReplacedByTokenHash "token thay thế khi xoay vòng"
    }
    restaurants {
        uuid Id PK
        uuid OwnerUserId FK
        varchar Name
        boolean IsOpen
    }
    menu_items {
        uuid Id PK
        uuid RestaurantId FK
        varchar Name
        numeric Price "Money.Amount"
        boolean IsAvailable
    }
    shippers {
        uuid Id PK
        uuid UserId FK,UK
        boolean IsAvailable
        integer Version "concurrency token"
    }
    orders {
        uuid Id PK
        uuid CustomerId FK
        uuid RestaurantId FK
        uuid ShipperId FK
        varchar Status "Pending..Delivered"
        numeric ShippingFee
        numeric DiscountAmount
        varchar AppliedVoucherCode
        boolean IsReviewed
        timestamptz CreatedAtUtc
    }
    order_items {
        uuid Id PK
        uuid OrderId FK
        uuid MenuItemId
        varchar Name
        numeric UnitPrice
        integer Quantity
    }
    deliveries {
        uuid Id PK
        uuid OrderId FK,UK
        uuid ShipperId
        varchar CodeHash
        varchar CodeSalt
        varchar ProtectedCode
        timestamptz ExpiresAtUtc
        integer FailedAttempts
        boolean IsLocked
        boolean IsUsed
        timestamptz DeliveredAtUtc
    }
    vouchers {
        uuid Id PK
        varchar Code UK "chữ HOA"
        varchar Type "Percentage, FixedAmount, FreeShipping"
        numeric Value
        numeric MaxDiscount "null nếu không có trần"
        numeric MinOrderValue
        timestamptz ExpiresAtUtc
        integer UsageLimit
        integer UsedCount
        bigint Version "concurrency token"
    }
    voucher_redemptions {
        uuid VoucherId PK,FK
        uuid CustomerId PK,FK
        timestamptz RedeemedAtUtc
    }
```
