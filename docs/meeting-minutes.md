# Biên bản họp nhóm hàng tuần (Tuần 1–11)

- **Đề tài:** ĐT18 – FoodHub – Hệ thống giao đồ ăn (`FOOD_YEU_THUONG`)
- **Học phần:** IN4211 – Phát triển phần mềm hướng đối tượng (HK1, 2026–2027)
- **Thành viên tham gia:** Lê Hà Hữu Thắng (Nhóm trưởng, thư ký), Nguyễn Thuý Vy (Nhóm phó), Trần Nhựt Quy (Thành viên)

---

## Tuần 1–2: Chốt yêu cầu, dựng nền tảng & quy trình Git
- **Nội dung đã thống nhất:**
  - Chốt công nghệ: ASP.NET Core Web API (.NET 10), EF Core + PostgreSQL 16, xUnit + Coverlet, Swagger, JWT + BCrypt, Docker Compose, GitHub Actions.
  - Chốt 3 chức năng mở rộng: Đánh giá (`Review` – Thắng), Voucher (`Voucher` – Vy), Tự động gán shipper (`AutoAssignService` – Quy).
  - Quy ước Git: không commit thẳng lên `main`, tạo nhánh `feature/...`, mở Pull Request, có ít nhất 1 người review và CI xanh mới merge.
- **Công việc phân công:**
  - Quy: dựng khung Clean Architecture, `Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml`.
  - Vy: thiết kế `docs/er-draft.md` và dựng mẫu báo cáo Word theo quy định.
  - Thắng: thực hành Git, thiết lập GitHub Project (4 cột) & Issues cả học kỳ, viết PR đầu tiên vào `README.md`, soạn khung báo cáo phần mình.
- **Trạng thái:** Hoàn thành.

## Tuần 3–4: Lõi Domain & Xác thực cơ bản
- **Tiến độ:**
  - Quy: hoàn thành `Order`, `OrderItem`, `OrderStatus`, `Money`, `Restaurant`, `MenuItem` kèm unit tests (PR #4, #5).
  - Vy: triển khai đăng ký, đăng nhập, JWT Access Token (nhánh `feature/vy-auth-restaurant-voucher`).
  - Thắng: cài đặt lớp Domain `Review` (chỉ đánh giá khi `Delivered`, mỗi đơn 1 lần, sao 1–5) kèm bộ unit tests `ReviewTests` (PR #7).
- **Vướng mắc & xử lý:** Quy hướng dẫn Thắng nắm rõ quy tắc bất biến của Aggregate `Order` và cách tách Domain khỏi EF Core.
- **Trạng thái:** Hoàn thành.

## Tuần 5–6: Hoàn thiện lõi Domain, Phân quyền & Seed Data
- **Tiến độ:**
  - Quy: hoàn thành `Shipper` (giới hạn 2 đơn, `Version` chống race condition), `Delivery`, `DeliveryCode` 6 số và unit tests concurrency (PR #6).
  - Vy: hoàn thành Refresh Token xoay vòng và phân quyền theo vai trò (PR #12).
  - Thắng: xây dựng `SampleAccounts`, `DataSeeder`, `InMemoryReviewStore`, `InMemoryShipperStore` và `DataSeederTests` (PR #7, #9, #10).
- **Trạng thái:** Hoàn thành (bổ sung thêm Shipper thứ 3 ở tuần 11 để khớp đúng 3 shipper theo tài liệu hướng dẫn).

## Tuần 7–8: Luồng nghiệp vụ chính (Order, Restaurant/Menu, Review API)
- **Tiến độ:**
  - Quy: hoàn thành `OrderService`, `DeliveryService`, `OrdersController`, `DeliveriesController`, `ShippersController`, `docs/domain-class-diagram.md` (PR #8, #13).
  - Vy: hoàn thành `RestaurantController`, `MenuItemController` và kiểm thử xác thực/quán (PR #12).
  - Thắng: xây dựng `ReviewService`, `ReviewConfiguration`, `ReviewRepository`, migration `AddReviewSchema`, `DatabaseSeeder` và `ReviewController` (nhánh `feature/review-service-api`).
- **Trạng thái:** Hoàn thành mã nguồn; chuẩn bị merge PR `feature/review-service-api`.

## Tuần 9–10: Luồng giao hàng & Kiểm thử thủ công trên Swagger
- **Tiến độ:**
  - Quy: hoàn thiện API xác nhận giao hàng bằng mã 6 số, khoá sau 5 lần sai và cấp lại mã (`regenerate-code`).
  - Vy: tiếp tục xây dựng module `Voucher` và `VoucherService`.
  - Thắng: kiểm thử thủ công toàn bộ các nhóm API trên Swagger bằng tài khoản mẫu, lập bảng ca kiểm thử `docs/swagger-manual-test-cases.md` và ghi nhận lỗi vào `docs/issues-and-bugs.md`.
- **Vướng mắc ghi nhận:**
  - Phát hiện thiếu tài khoản Shipper thứ 3 trong `SampleAccounts` (`ISS-01`) $\rightarrow$ Thắng tự bổ sung.
  - Voucher chưa tích hợp vào `OrderService` (`ISS-02`) $\rightarrow$ chuyển Vy và Quy xử lý ở tuần 11.
- **Trạng thái:** Thắng hoàn thành kiểm thử thủ công & log Issues; Vy đang hoàn thiện nhánh Voucher.

## Tuần 11: Chức năng mở rộng & Hoàn thiện tài liệu dự án
- **Tiến độ:**
  - Quy: hoàn thiện `AutoAssignService` (`LeastActiveOrdersShipperStrategy`) tích hợp vào `MarkReadyAsync`.
  - Vy: tích hợp `Voucher` vào `OrderService` (đang thực hiện trên nhánh riêng).
  - Thắng: hoàn thiện chức năng đánh giá (`GET /api/reviews/me`, bổ sung kiểm thử phủ 100% các endpoint `ReviewController`), hoàn thiện `README.md` (huy hiệu CI, bảng phân công, hướng dẫn Docker/Swagger/tài khoản mẫu/độ bao phủ) và chuẩn hoá khung báo cáo phần mình (`docs/report-thang-sections.md`).
- **Kế hoạch tuần 12:** Chạy đo độ bao phủ toàn giải pháp (`Domain >= 80%`, toàn dự án `>= 70%`), bổ sung kiểm thử API và chụp ảnh minh chứng.
