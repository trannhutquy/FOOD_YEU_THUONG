# ĐT18 – FoodHub – Hệ thống giao đồ ăn (`FOOD_YEU_THUONG`)

[![CI](https://github.com/trannhutquy/FOOD_YEU_THUONG/actions/workflows/ci.yml/badge.svg)](https://github.com/trannhutquy/FOOD_YEU_THUONG/actions)

Hệ thống giao đồ ăn trực tuyến **FoodHub** (Học phần **IN4211 – Phát triển phần mềm hướng đối tượng**, Học kỳ 1, năm học 2026–2027, Trường Đại học Đồng Tháp).

---

## 1. Bảng phân công thành viên

| STT | Họ và tên | Vai trò | Nhiệm vụ mã nguồn | Nhiệm vụ tài liệu, kiểm thử & vận hành |
|---|---|---|---|---|
| 1 | **Lê Hà Hữu Thắng** | Nhóm trưởng | Chức năng mở rộng **Đánh giá quán & shipper** (`Review`, `ReviewService`, `ReviewController`, `ReviewConfiguration`, `ReviewRepository`); `SampleAccounts`, `DataSeeder`, `DatabaseSeeder`; kiểm thử đơn vị & tích hợp cho `Review` và `DataSeeder` | Quản lý GitHub Issues/Projects & biên bản họp; `README.md`; **bảng ca kiểm thử thủ công trên Swagger**; báo cáo mục 1, 7, 8; quay video demo & gom `MinhChung`; đóng gói `.zip` |
| 2 | **Nguyễn Thuý Vy** | Nhóm phó | Xác thực JWT & Refresh Token xoay vòng, phân quyền theo vai trò (`AuthService`, `AuthController`); quản lý quán & thực đơn (`RestaurantController`, `MenuItemController`); chức năng mở rộng **Voucher khuyến mãi** (`Voucher`, `DiscountStrategies`, `VoucherService`, `VouchersController`); kiểm thử xác thực & voucher | Sơ đồ ER (`docs/er-draft.md`), cấu hình Swagger, định dạng báo cáo Word & xuất PDF, Slide PowerPoint, báo cáo mục 3, 4 |
| 3 | **Trần Nhựt Quy** | Thành viên | Lõi Domain (`Order`, `OrderItem`, `OrderStatus`, `Shipper`, `Delivery`, `DeliveryCode`); chức năng mở rộng **Tự động gán shipper** (`AutoAssignService`, `LeastActiveOrdersShipperStrategy`); API đặt đơn & giao hàng (`OrdersController`, `DeliveriesController`, `ShippersController`); giao diện Web React/Vite (`frontend/`); kiểm thử Domain & API | Khung giải pháp Clean Architecture, `Dockerfile`, `docker-compose.yml`, GitHub Actions CI (`.github/workflows/ci.yml`), sơ đồ lớp Domain (`docs/domain-class-diagram.md`), báo cáo mục 2 và 6 |
| 4 | **Đặng Hiếu** (`0024415463`) | Thành viên *(từ tuần 12)* | Mở rộng kiểm thử đơn vị cho `Shipper` (giới hạn 2 đơn, `Version`), `DeliveryCode` (mã 6 số, TTL, khoá/reset) và `AutoAssignService` (`ShipperTests`, `DeliveryCodeTests`, `AutoAssignServiceTests`); kiểm thử luồng giao hàng | Chụp ảnh minh chứng kiểm thử & độ bao phủ mã; kiểm chứng `docker compose up` sạch; cập nhật bảng kiểm thử luồng giao hàng; báo cáo mục 5 & slide phần kiểm thử |

---

## 2. Quy tắc nghiệp vụ cốt lõi
1. **Một đơn – Một quán (`Order.AddItem`):** Mỗi đơn hàng chỉ chứa các món thuộc cùng một quán ăn; không thêm món tạm hết hàng; không đặt khi quán đóng cửa; chỉ chỉnh sửa món khi đơn ở trạng thái `Pending`.
2. **Giới hạn nhận đơn của Shipper (`Shipper.AcceptOrder`):** Mỗi tài xế nhận tối đa **2 đơn đang hoạt động cùng lúc** (`MaxActiveOrders = 2`), chống race condition bằng cột `Version` (Optimistic Concurrency).
3. **Xác nhận giao hàng bằng mã 6 số (`DeliveryCode`):** Sinh mã ngẫu nhiên an toàn (`RandomNumberGenerator`) khi đơn chuyển sang `Delivering`, lưu băm SHA-256 kèm salt, chỉ khách đặt đơn xem được mã, dùng 1 lần, thời hạn 2 giờ, khoá sau 5 lần nhập sai (chủ quán/Admin cấp lại qua `/regenerate-code`).
4. **Đánh giá quán và shipper (`Review`):** Chỉ cho phép khách hàng đặt đơn gửi đánh giá khi đơn đã ở trạng thái **`Delivered`**, và **mỗi đơn chỉ được đánh giá đúng một lần** (`Order.IsReviewed` + chỉ mục duy nhất `IX_reviews_OrderId`).
5. **Khuyến mãi (`Voucher` & `IDiscountStrategy`):** Hỗ trợ giảm theo phần trăm (có trần), số tiền cố định và miễn phí giao hàng; kiểm tra hạn dùng, tổng lượt dùng (`Voucher.Version` chống race condition), giá trị đơn tối thiểu, mỗi khách 1 lần, và tự động hoàn lượt (`RefundAsync`) khi đơn bị huỷ hoặc từ chối.

---

## 3. Kiến trúc giải pháp (.NET 10 Clean Architecture)
```text
src/
├── FoodHub.Domain/            # Lõi nghiệp vụ: Order, Delivery, Shipper, DeliveryCode, Voucher, Review, User, Restaurant, MenuItem
├── FoodHub.Application/       # Use Cases & DTOs: AuthService, RestaurantService, VoucherService, OrderService, DeliveryService, ReviewService
├── FoodHub.Infrastructure/    # EF Core (AppDbContext, Configurations, Migrations), Repositories, BCrypt, JWT, DataSeeder, DatabaseSeeder
└── FoodHub.Api/               # Controllers (Auth, Restaurant, MenuItem, Vouchers, Orders, Deliveries, Shippers, Review), Swagger, Middleware
frontend/                      # Giao diện Web React + TypeScript + Vite cho Customer, Restaurant, Shipper
tests/
├── FoodHub.Domain.Tests/      # Kiểm thử đơn vị tầng Domain (xUnit)
├── FoodHub.Application.Tests/ # Kiểm thử đơn vị tầng Application
└── FoodHub.Api.Tests/         # Kiểm thử tích hợp HTTP (WebApplicationFactory) & DataSeeder
docs/
├── er-draft.md                # Sơ đồ ER (Vy)
├── domain-class-diagram.md    # Sơ đồ lớp tầng Domain (Quy)
├── swagger-manual-test-cases.md # Bảng ca kiểm thử thủ công trên Swagger (Thắng, Hiếu)
├── issues-and-bugs.md         # Kế hoạch Issues & lỗi ghi nhận khi kiểm thử (Thắng)
├── meeting-minutes.md         # Biên bản họp nhóm hàng tuần (Thắng)
└── report-thang-sections.md   # Dự thảo nội dung báo cáo phần của Thắng (Mục 1, 3.4, 5, Kết luận)
```

---

## 4. Chạy hệ thống bằng Docker & Thiết lập môi trường

### Cách 1: Chạy toàn bộ với Docker Compose (PostgreSQL + API)
1. Tạo tệp `.env` từ `.env.example` (đặt `DB_PASSWORD` và `JWT_KEY` dài tối thiểu 32 ký tự):
   ```powershell
   Copy-Item .env.example .env
   ```
2. Khởi chạy PostgreSQL và FoodHub API (hệ thống tự chạy `Database.MigrateAsync()` và nạp dữ liệu mẫu `DatabaseSeeder.SeedAsync()` ở lần đầu):
   ```powershell
   docker compose up --build
   ```

### Cách 2: Chạy PostgreSQL trên Docker và API bằng `dotnet run`
```powershell
docker compose up db -d
$env:ConnectionStrings__Default = "Host=localhost;Port=5432;Database=foodhub;Username=foodhub;Password=<DB_PASSWORD>"
$env:Jwt__Key = "<JWT_KEY_AT_LEAST_32_CHARS>"
dotnet ef database update -p src/FoodHub.Infrastructure -s src/FoodHub.Api
dotnet run --project src/FoodHub.Api
```

---

## 5. Swagger UI & Danh sách API chính

Khi chạy ở môi trường `Development` (bao gồm Docker Compose), mở Swagger UI tại:
- **Docker:** `http://localhost:8080/swagger`
- **Local (`dotnet run`):** `http://localhost:5037/swagger`

Bấm nút **Authorize** trên Swagger UI và dán **Access Token** (JWT) nhận được từ `POST /api/auth/login` hoặc `POST /api/auth/register` để thử các API yêu cầu đăng nhập và phân quyền (`Customer`, `Restaurant`, `Shipper`, `Admin`).

| Nhóm | Phương thức & Đường dẫn | Vai trò | Mô tả |
|---|---|---|---|
| **Auth** | `POST /api/auth/register`, `login`, `refresh`, `logout`; `GET /api/auth/me` | Công khai / Đã đăng nhập | Đăng ký, đăng nhập JWT, xoay vòng refresh token, đăng xuất |
| **Quán & Menu** | `GET /api/restaurants`, `GET /api/restaurants/{id}`, `GET /api/restaurants/{restaurantId}/menu` | Công khai | Xem danh sách quán ăn và thực đơn còn bán |
| **Quán & Menu** | `POST/PUT/PATCH /api/restaurants/**`, `GET .../menu/all`, `POST/PUT/PATCH/DELETE .../menu/**` | `Restaurant` | Chủ quán quản lý quán và thực đơn của mình |
| **Voucher** | `POST /api/vouchers`, `GET /api/vouchers`; `GET /api/vouchers/validate` | `Admin` / `Customer` | Admin tạo & xem mã khuyến mãi; khách kiểm tra trước số tiền giảm |
| **Đơn hàng** | `POST /api/orders`, `GET /api/orders/{id}`, `POST /api/orders/{id}/cancel` | `Customer` / Liên quan | Đặt đơn (1 quán, hỗ trợ áp mã voucher), xem chi tiết (chỉ khách thấy mã 6 số), huỷ đơn (hoàn lượt voucher) |
| **Đơn hàng** | `POST /api/orders/{id}/accept`, `reject`, `preparing`, `ready` | `Restaurant` | Xử lý vòng đời đơn hàng và tự động gán shipper khi `ready` |
| **Giao hàng** | `PUT /api/shippers/me/availability`; `GET /api/deliveries/available`; `POST /api/deliveries/{orderId}/accept`, `pickup`, `confirm` | `Shipper` | Bật/tắt nhận đơn, nhận giao (tối đa 2 đơn), lấy hàng, nhập mã 6 số |
| **Giao hàng** | `POST /api/deliveries/{orderId}/regenerate-code` | `Restaurant`, `Admin` | Cấp lại mã 6 số khi mã bị khoá hoặc hết hạn |
| **Đánh giá** | `POST /api/reviews/orders/{orderId}`, `PUT /api/reviews/{id}/comments`, `GET /api/reviews/me` | `Customer` | Gửi đánh giá 1–5 sao (chỉ đơn `Delivered`, mỗi đơn 1 lần), sửa nhận xét, xem đánh giá của tôi |
| **Đánh giá** | `GET /api/reviews/{id}`, `orders/{orderId}`, `restaurants/{restaurantId}`, `shippers/{shipperId}` | Công khai | Xem chi tiết đánh giá và điểm trung bình của quán/shipper |

---

## 6. Tài khoản mẫu & Dữ liệu mẫu (`DataSeeder`, `DatabaseSeeder`)

Khi ứng dụng khởi chạy với PostgreSQL (lần đầu khi bảng `users` còn trống), `DatabaseSeeder.SeedAsync` tự động nạp sẵn toàn bộ tài khoản mẫu (mật khẩu đã băm bằng BCrypt để đăng nhập thật trên Swagger), **2 quán ăn kèm thực đơn**, **1 Admin**, **2 chủ quán**, **3 khách hàng** và **3 shipper**:

| Vai trò | Họ và tên | Email đăng nhập | Mật khẩu mẫu | Ghi chú dữ liệu mẫu |
|---|---|---|---|---|
| **Admin** | Quản Trị Viên Hệ Thống | `admin@foodhub.com` | `AdminPassword123!` | Toàn quyền quản trị, có thể cấp lại mã giao hàng |
| **Restaurant** | Lê Văn Dũng | `owner.comtam@foodhub.com` | `OwnerPassword123!` | Chủ quán *Cơm Tấm Sen Hồng* (`22222222-2222-2222-2222-222222222201`) |
| **Restaurant** | Nguyễn Văn An | `owner.bunbo@foodhub.com` | `OwnerPassword123!` | Chủ quán *Bún Bò Huế Xưa* (`22222222-2222-2222-2222-222222222202`) |
| **Shipper** | Lê Văn Nhanh | `shipper.nhanh@foodhub.com` | `ShipperPassword123!` | Shipper 1 (`33333333-3333-3333-3333-333333333301`, đang bật nhận đơn, giữ 1 đơn `Delivering`) |
| **Shipper** | Phạm Văn Nam | `shipper.nam@foodhub.com` | `ShipperPassword123!` | Shipper 2 (`33333333-3333-3333-3333-333333333302`, đang bật nhận đơn, 0 đơn) |
| **Shipper** | Nguyễn Văn Bình | `shipper.binh@foodhub.com` | `ShipperPassword123!` | Shipper 3 (`33333333-3333-3333-3333-333333333303`, đang tạm nghỉ `IsAvailable = false`) |
| **Customer** | Lê Hà Hữu Thắng | `customer.thang@foodhub.com` | `CustomerPassword123!` | Có đơn `Delivered` đã đánh giá (`...4401`), đơn `Delivered` chờ đánh giá (`...4402`), và đơn `Pending` (`...4405`) |
| **Customer** | Nguyễn Thuý Vy | `customer.vy@foodhub.com` | `CustomerPassword123!` | Có đơn đang giao `Delivering` (`44444444-4444-4444-4444-444444444403`) kèm mã 6 số |
| **Customer** | Trần Nhựt Quy | `customer.quy@foodhub.com` | `CustomerPassword123!` | Có đơn đang chuẩn bị `Preparing` (`44444444-4444-4444-4444-444444444404`) |

---

## 7. Build, Kiểm thử tự động & Độ bao phủ mã

Chạy toàn bộ kiểm thử đơn vị và tích hợp:
```powershell
dotnet build
dotnet test --collect:"XPlat Code Coverage"
```

Tạo báo cáo HTML độ bao phủ mã (mục tiêu: Domain $\ge 80\%$, toàn dự án $\ge 70\%$):
```powershell
dotnet tool install -g dotnet-reportgenerator-globaltool
reportgenerator -reports:"tests/**/coverage.cobertura.xml" -targetdir:"coverage-report" -reporttypes:Html
```
Mở `coverage-report/index.html` để xem chi tiết độ bao phủ từng tầng.
