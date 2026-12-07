# FOOD_YEU_THUONG — ĐT18 FoodHub

Hệ thống giao đồ ăn trực tuyến **FoodHub** (Học phần **IN4211 – Phát triển phần mềm hướng đối tượng**, HK1 2026–2027).

> **Nhóm 3 thành viên:**
> - **Lê Hà Hữu Thắng** (Nhóm trưởng) — Đánh giá quán & shipper (`Review`, `ReviewService`, `ReviewController`), `DataSeeder` & tài khoản mẫu, kiểm thử Review, `README.md`
> - **Nguyễn Thuý Vy** (Nhóm phó) — Xác thực JWT & Refresh Token, phân quyền, quản lý quán & menu, Voucher
> - **Trần Nhựt Quy** — Lõi Domain (`Order`, `Shipper`, `Delivery`, `DeliveryCode`, `AutoAssignService`), API đặt/giao đơn, Docker & CI

---

## 1. Quy tắc nghiệp vụ cốt lõi
1. **Một đơn – Một quán:** Mỗi đơn hàng chỉ chứa các món thuộc cùng một quán ăn.
2. **Giới hạn nhận đơn của Shipper:** Mỗi tài xế nhận tối đa **2 đơn cùng lúc** (chống race condition bằng `Version` / optimistic concurrency).
3. **Xác nhận giao hàng bằng mã 6 số:** Khách hàng đọc mã 6 số bí mật (`DeliveryCode`, có giới hạn số lần nhập sai và thời hạn) cho shipper để hoàn tất giao hàng.
4. **Đánh giá quán và shipper (`Review`):** Chỉ cho phép đánh giá khi đơn hàng đã ở trạng thái **`Delivered`**, và **mỗi đơn chỉ được đánh giá đúng một lần**.

---

## 2. Kiến trúc giải pháp (.NET 10 Clean Architecture)
```text
src/
├── FoodHub.Domain/            # Lõi nghiệp vụ: Order, Delivery, Shipper, DeliveryCode, Review, User, Restaurant, MenuItem
├── FoodHub.Application/       # Use Cases & DTOs: AuthService, RestaurantService, OrderService, DeliveryService, ReviewService
├── FoodHub.Infrastructure/    # EF Core (AppDbContext, Configurations, Migrations), Repositories, BCrypt, JWT, DataSeeder
└── FoodHub.Api/               # Controllers (Auth, Restaurant, MenuItem, Orders, Deliveries, Shippers, Review), Swagger, Middleware
tests/
├── FoodHub.Domain.Tests/      # Kiểm thử đơn vị tầng Domain (xUnit)
├── FoodHub.Application.Tests/ # Kiểm thử đơn vị tầng Application
└── FoodHub.Api.Tests/         # Kiểm thử tích hợp HTTP (WebApplicationFactory) & DataSeeder
```

- Tài liệu sơ đồ ER nháp: [docs/er-draft.md](docs/er-draft.md)
- Sơ đồ lớp tầng Domain: [docs/domain-class-diagram.md](docs/domain-class-diagram.md)

---

## 3. Swagger & Kiểm thử API
Khi chạy ở môi trường `Development` (bao gồm Docker Compose), mở Swagger UI tại:
- `http://localhost:8080/swagger` (Docker) hoặc `http://localhost:5037/swagger` (`dotnet run --project src/FoodHub.Api`).

Dùng nút **Authorize** trên Swagger UI và dán **Access Token** (JWT) nhận được từ `POST /api/auth/login` hoặc `POST /api/auth/register` để thử các API yêu cầu đăng nhập và phân quyền (`Customer`, `Restaurant`, `Shipper`, `Admin`).

### Các API đánh giá (`ReviewController`)
- `POST /api/reviews/orders/{orderId}` (`CustomerOnly`) — Gửi đánh giá quán (1–5 sao) và tài xế (1–5 sao, tùy chọn) cho đơn đã `Delivered` (mỗi đơn 1 lần).
- `PUT /api/reviews/{id}/comments` (`CustomerOnly`) — Khách hàng cập nhật nhận xét đánh giá của mình.
- `GET /api/reviews/{id}` — Xem chi tiết một đánh giá.
- `GET /api/reviews/orders/{orderId}` — Xem đánh giá của một đơn hàng.
- `GET /api/reviews/restaurants/{restaurantId}` — Xem danh sách đánh giá và điểm trung bình của quán.
- `GET /api/reviews/shippers/{shipperId}` — Xem danh sách đánh giá và điểm trung bình của shipper.

---

## 4. Tài khoản mẫu & Dữ liệu mẫu (`DataSeeder`, `DatabaseSeeder`)
Khi ứng dụng khởi chạy với PostgreSQL (lần đầu khi bảng `users` còn trống), `DatabaseSeeder.SeedAsync` tự động nạp sẵn toàn bộ tài khoản mẫu (mật khẩu đã băm bằng BCrypt để đăng nhập thật trên Swagger), quán ăn, thực đơn, shipper, đơn hàng, lượt giao hàng và đánh giá mẫu:

| Vai trò | Họ và tên | Email đăng nhập | Mật khẩu mẫu | Ghi chú |
|---|---|---|---|---|
| **Admin** | Quản Trị Viên Hệ Thống | `admin@foodhub.com` | `AdminPassword123!` | Toàn quyền quản trị hệ thống |
| **Restaurant** | Lê Văn Dũng | `owner.comtam@foodhub.com` | `OwnerPassword123!` | Chủ quán *Cơm Tấm Sen Hồng* |
| **Restaurant** | Nguyễn Văn An | `owner.bunbo@foodhub.com` | `OwnerPassword123!` | Chủ quán *Bún Bò Huế Xưa* |
| **Shipper** | Lê Văn Nhanh | `shipper.nhanh@foodhub.com` | `ShipperPassword123!` | Shipper 1 (đang giao `OrderDelivering`) |
| **Shipper** | Phạm Văn Cường | `shipper.tocdo@foodhub.com` | `ShipperPassword123!` | Shipper 2 (sẵn sàng nhận đơn) |
| **Customer** | Lê Hà Hữu Thắng | `customer.thang@foodhub.com` | `CustomerPassword123!` | Có sẵn 1 đơn `Delivered` đã đánh giá và 1 đơn `Delivered` chờ đánh giá (`44444444-4444-4444-4444-444444444402`) |
| **Customer** | Nguyễn Thuý Vy | `customer.vy@foodhub.com` | `CustomerPassword123!` | Có đơn đang giao (`44444444-4444-4444-4444-444444444403`) |
| **Customer** | Trần Nhựt Quy | `customer.quy@foodhub.com` | `CustomerPassword123!` | Có đơn đang chuẩn bị (`44444444-4444-4444-4444-444444444404`) |

---

## 5. Thiết lập biến môi trường & Cơ sở dữ liệu (PostgreSQL)
1. Tạo tệp `.env` từ `.env.example` (đặt `DB_PASSWORD` và `JWT_KEY` dài tối thiểu 32 ký tự).
2. Chạy database và áp dụng EF Core migration:
   ```powershell
   docker compose up db -d
   $env:ConnectionStrings__Default = "Host=localhost;Port=5432;Database=foodhub;Username=foodhub;Password=<DB_PASSWORD>"
   $env:Jwt__Key = "<JWT_KEY_AT_LEAST_32_CHARS>"
   dotnet ef database update -p src/FoodHub.Infrastructure -s src/FoodHub.Api
   ```
3. Hoặc chạy toàn bộ qua Docker Compose:
   ```powershell
   docker compose up --build
   ```

---

## 6. Build & Kiểm thử tự động
```powershell
dotnet build
dotnet test --collect:"XPlat Code Coverage"
```
