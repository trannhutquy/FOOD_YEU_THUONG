# Dự thảo nội dung Báo cáo Bài tập lớn – Phần của Lê Hà Hữu Thắng

> Tài liệu này chuẩn bị sẵn nội dung và cấu trúc bám sát mẫu chính thức `IN4211-mau-bao-cao-bai-tap-lon-v1.2-2026-11-14.docx` cho các mục Thắng chịu trách nhiệm chính (**Chương 1**, **Mục 3.4**, **Chương 5**, **Kết luận** và **Tài liệu tham khảo**) để ghép vào tệp Word chính thức của nhóm.

---

## CHƯƠNG 1. TỔNG QUAN ĐỀ TÀI

### 1.1. Giới thiệu bài toán
**FoodHub (ĐT18)** là hệ thống hỗ trợ đặt và giao đồ ăn trực tuyến kết nối bốn nhóm người dùng: Khách hàng (`Customer`), Chủ quán ăn (`Restaurant`), Tài xế giao hàng (`Shipper`) và Quản trị viên (`Admin`). Hệ thống giải quyết trọn vẹn quy trình từ quản lý thực đơn quán ăn, đặt đơn hàng, xử lý trạng thái đơn tại quán, điều phối tài xế giao hàng, xác nhận giao hàng an toàn bằng mã 6 số, đến đánh giá chất lượng quán ăn và tài xế sau khi hoàn tất đơn.

### 1.2. Vai trò người dùng
**Bảng 1.1. Vai trò người dùng**

| STT | Vai trò | Quyền chính |
|---|---|---|
| 1 | Quản trị viên (`Admin`) | Quản lý hệ thống, cấp lại mã xác nhận giao hàng 6 số khi mã bị khoá hoặc hết hạn; (mở rộng) quản lý mã giảm giá Voucher. |
| 2 | Chủ quán (`Restaurant`) | Đăng ký quán, cập nhật thông tin & trạng thái mở/đóng cửa, quản lý thực đơn (thêm/sửa/xoá/tạm hết món), xác nhận/từ chối/chuẩn bị/báo sẵn sàng đơn hàng, cấp lại mã 6 số. |
| 3 | Tài xế (`Shipper`) | Bật/tắt trạng thái sẵn sàng nhận đơn, xem danh sách đơn chờ giao, nhận tối đa 2 đơn cùng lúc, xác nhận lấy hàng và nhập mã 6 số để hoàn tất giao hàng. |
| 4 | Khách hàng (`Customer`) | Đăng ký/đăng nhập, xem danh sách quán và thực đơn, đặt đơn từ một quán, huỷ đơn trước khi chế biến, xem mã 6 số khi đang giao, gửi và cập nhật đánh giá sau khi nhận hàng. |

### 1.3. Phạm vi chức năng

#### 1.3.1. Chức năng cốt lõi
- **Xác thực và phân quyền:** Đăng ký, đăng nhập với mật khẩu băm BCrypt, cấp Access Token (JWT) và Refresh Token có xoay vòng và thu hồi khi đăng xuất hoặc phát hiện dùng lại token cũ.
- **Quản lý quán ăn và thực đơn:** Xem danh sách quán và thực đơn công khai; chủ quán toàn quyền quản lý quán và món ăn thuộc sở hữu của mình.
- **Đặt đơn và quản lý vòng đời đơn hàng:** Khách tạo đơn từ một quán, theo dõi trạng thái (`Pending` $\rightarrow$ `Accepted` $\rightarrow$ `Preparing` $\rightarrow$ `ReadyForPickup` $\rightarrow$ `Delivering` $\rightarrow$ `Delivered`, hoặc `Rejected`/`Cancelled`).
- **Giao hàng và xác nhận mã 6 số:** Shipper nhận giao tối đa 2 đơn đồng thời, lấy hàng sinh mã 6 số ngẫu nhiên an toàn (`RandomNumberGenerator`), khách đọc mã cho shipper xác nhận hoàn tất giao hàng.

#### 1.3.2. Chức năng mở rộng đã chọn
**Bảng 1.2. Chức năng mở rộng**

| STT | Chức năng mở rộng | Mô tả ngắn | Người phụ trách |
|---|---|---|---|
| 1 | Đánh giá quán và shipper (`Review`) | Khách hàng đánh giá quán (1–5 sao) và shipper (1–5 sao, tuỳ chọn) khi đơn đã `Delivered`; mỗi đơn chỉ được đánh giá đúng một lần; hỗ trợ cập nhật nhận xét và tính điểm trung bình. | Lê Hà Hữu Thắng |
| 2 | Khuyến mãi (`Voucher`) | Hỗ trợ mã giảm giá theo phần trăm, số tiền cố định hoặc miễn phí vận chuyển; kiểm tra hạn dùng, lượt dùng, giá trị đơn tối thiểu và giới hạn mỗi khách một lần. | Nguyễn Thuý Vy |
| 3 | Tự động gán shipper (`AutoAssignService`) | Tự động chọn tài xế đang bật nhận đơn và giữ ít đơn nhất (`LeastActiveOrdersShipperStrategy`) khi đơn chuyển sang `ReadyForPickup`, đảm bảo giới hạn 2 đơn và chống xung đột đồng thời. | Trần Nhựt Quy |

### 1.4. Quy tắc nghiệp vụ
**Bảng 1.3. Quy tắc nghiệp vụ**

| Mã | Quy tắc | Cài đặt tại |
|---|---|---|
| QT01 | Mỗi đơn hàng chỉ được chứa các món thuộc cùng một quán ăn; không thêm món tạm hết hàng; không đặt ở quán đang đóng cửa. | `FoodHub.Domain/Order.cs` (`Order.Create`, `Order.AddItem`) |
| QT02 | Chỉ chỉnh sửa món và áp giảm giá khi đơn đang ở trạng thái `Pending`; chuyển trạng thái phải tuân thủ đồ thị chuyển tiếp hợp lệ. | `FoodHub.Domain/Order.cs` (`Allowed`, `Transition`) |
| QT03 | Mỗi shipper chỉ được nhận tối đa 2 đơn đang hoạt động cùng lúc; chống race condition bằng Optimistic Concurrency (`Version`). | `FoodHub.Domain/Shipper.cs` (`AcceptOrder`, `MaxActiveOrders = 2`) |
| QT04 | Mã xác nhận giao hàng gồm 6 chữ số sinh bằng `RandomNumberGenerator`, lưu dạng băm SHA-256 + salt, hiệu lực 2 giờ, dùng 1 lần, khoá sau 5 lần nhập sai. | `FoodHub.Domain/DeliveryCode.cs` (`Create`, `VerifyOrThrow`) |
| QT05 | Chỉ khách hàng đặt đơn mới được đánh giá và chỉ khi đơn ở trạng thái `Delivered`; mỗi đơn chỉ đánh giá 1 lần; điểm từ 1 đến 5. | `FoodHub.Domain/Review.cs` (`Review.Create`), `Order.MarkReviewed` |

---

## MỤC 3.4. CHỨC NĂNG MỞ RỘNG ĐÁNH GIÁ (`Review`) *(ghép vào Chương 3)*

Chức năng đánh giá được thiết kế trọn vẹn theo 4 tầng Clean Architecture:
1. **Tầng Domain (`FoodHub.Domain/Review.cs`, `Order.cs`, `IReviewStore.cs`):**
   - Thực thể `Review` kiểm tra toàn bộ quy tắc QT05 trong phương thức khởi tạo `Review.Create(...)`: xác thực đúng khách hàng sở hữu đơn (`order.CustomerId == customerId`), đơn đã `Delivered`, chưa từng đánh giá (`!order.IsReviewed`), điểm quán trong đoạn `[1..5]`, nếu có điểm shipper thì đơn phải có `ShipperId` và điểm trong `[1..5]`, độ dài nhận xét tối đa 1000 ký tự, sau đó gọi `order.MarkReviewed()`.
   - Cổng lưu trữ `IReviewStore` tách biệt logic Domain khỏi chi tiết truy vấn dữ liệu.
2. **Tầng Application (`FoodHub.Application/Reviews/`):**
   - `ReviewService` điều phối `CreateReviewAsync`, `UpdateReviewCommentsAsync`, `GetByIdAsync`, `GetByOrderIdAsync`, `GetByRestaurantIdAsync` (tính `AverageRating` làm tròn 2 chữ số thập phân và tổng số đánh giá), `GetByShipperIdAsync` và `GetMyReviewsAsync`.
3. **Tầng Infrastructure (`FoodHub.Infrastructure/Persistence/Configurations/ReviewConfiguration.cs`, `ReviewRepository.cs`, `DataSeeder.cs`, `DatabaseSeeder.cs`):**
   - `ReviewConfiguration` ánh xạ bảng `reviews`, bổ sung `HasCheckConstraint` mức CSDL cho khoảng điểm `1..5` và chỉ mục duy nhất `HasIndex(x => x.OrderId).IsUnique()` để bảo đảm mỗi đơn chỉ có tối đa một đánh giá ở cả mức Domain lẫn mức PostgreSQL.
   - `DataSeeder` và `DatabaseSeeder` nạp sẵn 9 tài khoản mẫu (1 Admin, 2 chủ quán, 3 khách hàng, 3 shipper), 2 quán kèm 8 món ăn, 5 đơn hàng ở các trạng thái và 1 đánh giá mẫu để phục vụ kiểm thử Swagger ngay khi khởi động.
4. **Tầng API (`FoodHub.Api/Controllers/ReviewController.cs`):**
   - Cung cấp 7 endpoint RESTful rõ ràng (`POST /api/reviews/orders/{orderId}`, `PUT /api/reviews/{id}/comments`, `GET /api/reviews/me`, `GET /api/reviews/{id}`, `GET /api/reviews/orders/{orderId}`, `GET /api/reviews/restaurants/{restaurantId}`, `GET /api/reviews/shippers/{shipperId}`) gắn `[Authorize(Policy = "CustomerOnly")]` cho các thao tác tạo/sửa/xem cá nhân và `[AllowAnonymous]` cho các API tra cứu công khai.

---

## CHƯƠNG 5. LÀM VIỆC NHÓM

### 5.1. Quy trình làm việc
- Nhóm họp định kỳ mỗi đầu tuần (15–30 phút) để rà soát bảng GitHub Project (`To do`, `In progress`, `In review`, `Done`), kiểm tra tiến độ từng Issue theo Milestone tuần và ghi biên bản họp ngắn (`docs/meeting-minutes.md`).
- Quy trình Git: mọi thành viên làm việc trên nhánh tính năng riêng (`feature/order-domain`, `feature/vy-auth-restaurant-voucher`, `feature/review-domain`, `feature/review-service-api`, ...), tuyệt đối không commit trực tiếp lên `main`.
- Mỗi thay đổi đều được mở Pull Request liên kết Issue, yêu cầu ít nhất một thành viên khác review chéo và GitHub Actions CI (`dotnet build` + `dotnet test`) xanh trước khi merge.
- Theo dõi hiệu suất hàng tuần dựa trên số ngày commit/tuần, số PR đã merge, tỉ lệ hoàn thành Issue đúng hạn, chất lượng kiểm thử và độ bao phủ mã.

### 5.2. Bảng phân công nhiệm vụ
**Bảng 5.1. Bảng phân công nhiệm vụ**

| STT | MSSV | Họ và tên | Nhiệm vụ phụ trách (chức năng, lớp, tệp mã nguồn) | Ký tên |
|---|---|---|---|---|
| 1 | *(điền MSSV)* | Lê Hà Hữu Thắng (Nhóm trưởng) | Chức năng đánh giá quán & shipper (`Review.cs`, `IReviewStore.cs`, `ReviewService.cs`, `IReviewService.cs`, `ReviewDtos.cs`, `ReviewController.cs`, `ReviewConfiguration.cs`, `ReviewRepository.cs`); dữ liệu mẫu (`SampleAccounts.cs`, `DataSeeder.cs`, `DatabaseSeeder.cs`, `InMemoryReviewStore.cs`); kiểm thử (`ReviewTests.cs`, `ReviewServiceTests.cs`, `ReviewIntegrationTests.cs`, `DataSeederTests.cs`); `README.md`; bảng ca kiểm thử Swagger & quản lý Issues/Projects | |
| 2 | *(điền MSSV)* | Nguyễn Thuý Vy (Nhóm phó) | Xác thực JWT & Refresh Token xoay vòng, phân quyền (`User.cs`, `RefreshToken.cs`, `AuthService.cs`, `AuthController.cs`, `JwtTokenService.cs`, `BCryptPasswordHasher.cs`); quản lý quán & menu (`RestaurantService`, `MenuItemService`, `RestaurantController.cs`, `MenuItemController.cs`); chức năng mở rộng Voucher (`Voucher.cs`, `DiscountStrategies.cs`, `VoucherService.cs`, `VouchersController.cs`); kiểm thử xác thực & voucher (`AuthServiceTests.cs`, `RestaurantAndVoucherServiceTests.cs`, `VoucherTests.cs`) | |
| 3 | *(điền MSSV)* | Trần Nhựt Quy | Lõi Domain (`Order.cs`, `OrderItem.cs`, `OrderStatus.cs`, `Money.cs`, `Address.cs`, `Shipper.cs`, `Delivery.cs`, `DeliveryCode.cs`, `AutoAssignService.cs`, `IShipperSelectionStrategy.cs`); API đặt & giao đơn (`OrderService.cs`, `DeliveryService.cs`, `OrdersController.cs`, `DeliveriesController.cs`, `ShippersController.cs`, `ExceptionHandlingMiddleware.cs`); giao diện `frontend/`; `Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml`; kiểm thử Domain & API (`OrderTests.cs`, `OrderStatusTests.cs`, `DeliveryTests.cs`, `OrderServiceTests.cs`, `DeliveryServiceTests.cs`) | |
| 4 | `0024415463` | Đặng Hiếu *(tham gia từ tuần 12)* | Mở rộng kiểm thử đơn vị tầng Domain cho giới hạn 2 đơn của Shipper, mã xác nhận 6 số và tự động gán tài xế (`ShipperTests.cs`, `DeliveryCodeTests.cs`, `AutoAssignServiceTests.cs`); kiểm thử luồng giao hàng; báo cáo mục 5 (Kiểm thử & độ bao phủ) và chụp ảnh minh chứng kiểm thử | |

---

## KẾT LUẬN

### 1. Kết quả đạt được
- Xây dựng hoàn chỉnh hệ thống **FoodHub (ĐT18)** theo kiến trúc Clean Architecture 4 tầng bằng .NET 10, tích hợp EF Core Migrations với PostgreSQL 16 và đóng gói Docker Compose chạy một lệnh.
- Đáp ứng đầy đủ các quy tắc nghiệp vụ cốt lõi: mỗi đơn chỉ gồm món của một quán, shipper nhận tối đa 2 đơn kèm Optimistic Concurrency chống race condition, xác nhận giao hàng bằng mã 6 số bảo mật (giới hạn 5 lần thử, TTL 2 giờ, cấp lại mã), và phân quyền chặt chẽ theo 4 vai trò.
- Triển khai các chức năng mở rộng: đánh giá quán & shipper (chỉ đơn `Delivered`, mỗi đơn 1 lần), tự động gán shipper ít đơn nhất, và cấu trúc sẵn sàng cho tích hợp Voucher.
- Xây dựng hệ thống kiểm thử tự động (Unit Tests + Integration Tests) kết hợp bảng ca kiểm thử thủ công trên Swagger và CI GitHub Actions tự động kiểm tra trước mỗi lần merge.

### 2. Khó khăn và bài học kinh nghiệm
- **Khó khăn ban đầu:** Thành viên mới tiếp cận Git và Clean Architecture nên dễ phát sinh xung đột khi nhiều người chỉnh sửa cùng tầng hoặc tạo EF Core Migration song song.
- **Cách khắc phục:** Phân chia ranh giới rõ ràng theo từng Aggregate/Controller, quy ước luôn pull `main` trước khi tạo migration và review chéo qua Pull Request.
- **Bài học kinh nghiệm:** Viết quy tắc nghiệp vụ tập trung ở tầng Domain giúp kiểm thử đơn vị nhanh, độc lập với cơ sở dữ liệu; việc có `DataSeeder` chuẩn ngay từ đầu giúp cả nhóm kiểm thử Swagger và tích hợp rất thuận lợi.

### 3. Hướng phát triển
- Hoàn thiện giao diện web người dùng (React/Vite) kết nối trực tiếp các API hiện có.
- Bổ sung thông báo thời gian thực (SignalR) cho trạng thái đơn hàng và vị trí shipper.
- Bổ sung bộ lọc, phân trang và thống kê doanh thu/đánh giá theo thời gian cho chủ quán và quản trị viên.

---

## TÀI LIỆU THAM KHẢO
[1] Microsoft (2026), *ASP.NET Core Documentation (.NET 10)*, https://learn.microsoft.com/aspnet/core  
[2] Microsoft (2026), *Entity Framework Core Documentation & Optimistic Concurrency*, https://learn.microsoft.com/ef/core  
[3] xUnit.net (2026), *Getting Started with xUnit.net*, https://xunit.net/  
[4] Docker Inc. (2026), *Docker Compose Documentation*, https://docs.docker.com/compose/  
[5] Tài liệu học phần IN4211 – Phát triển phần mềm hướng đối tượng, Trường Đại học Đồng Tháp (2026).
