# Quản lý Issues & Lỗi ghi nhận khi kiểm thử (Tuần 1–14)

- **Người phụ trách:** Lê Hà Hữu Thắng (Quản lý GitHub Issues & Projects, kiểm thử thủ công Swagger)
- **Bảng GitHub Project:** 4 cột `To do` | `In progress` | `In review` | `Done`
- **Nhãn chuẩn:** `domain`, `api`, `test`, `docs`, `devops`, `evidence`

---

## 1. Danh sách Issues theo lịch học kỳ (Tuần 1–14)

| Mã Issue | Milestone | Tiêu đề | Nhãn | Người nhận | Trạng thái | Ghi chú / PR liên kết |
|---|---|---|---|---|---|---|
| **#1** | Tuần 1–2 | Tạo khung giải pháp Clean Architecture, Dockerfile, CI cơ bản | `devops` | Quy | Done | PR #1, #2 |
| **#2** | Tuần 1–2 | Thiết kế sơ đồ ER cho Users, RefreshTokens, Restaurants, MenuItems | `docs` | Vy | Done | PR #3 (`docs/er-draft.md`) |
| **#3** | Tuần 1–2 | Khởi tạo GitHub Project, nhãn, Issues tuần 1–14, cập nhật README đầu kỳ | `docs` | Thắng | Done | PR #7 (`README.md`) |
| **#4** | Tuần 3–4 | Cài đặt `Order`, `OrderItem`, `OrderStatus`, `Money`, `Restaurant`, `MenuItem` và unit tests | `domain`, `test` | Quy | Done | PR #4, #5 |
| **#5** | Tuần 3–4 | Cài đặt đăng ký, đăng nhập, JWT Access Token & unit tests | `api`, `test` | Vy | Done | PR #12 |
| **#6** | Tuần 3–4 | Cài đặt thực thể Domain `Review` (chỉ đơn Delivered, mỗi đơn 1 lần) kèm `ReviewTests` | `domain`, `test` | Thắng | Done | PR #7 (`Review.cs`, `ReviewTests.cs`) |
| **#7** | Tuần 5–6 | Cài đặt `Shipper` (giới hạn 2 đơn, optimistic concurrency), `DeliveryCode` 6 số | `domain`, `test` | Quy | Done | PR #6 |
| **#8** | Tuần 5–6 | Cài đặt Refresh Token xoay vòng và phân quyền theo vai trò | `api`, `test` | Vy | Done | PR #12 |
| **#9** | Tuần 5–6 | Tạo `SampleAccounts`, `DataSeeder`, `InMemoryReviewStore` và kiểm thử dữ liệu mẫu | `domain`, `test` | Thắng | Done | PR #7, #9, #10 |
| **#10** | Tuần 7–8 | Cài đặt `OrderService`, `DeliveryService`, `OrdersController`, `DeliveriesController` | `api`, `test` | Quy | Done | PR #8, #13 |
| **#11** | Tuần 7–8 | Cài đặt API quản lý quán và thực đơn (`RestaurantController`, `MenuItemController`) | `api`, `test` | Vy | Done | PR #12 |
| **#12** | Tuần 7–8 | Cài đặt `ReviewService`, `ReviewConfiguration`, `ReviewRepository`, `ReviewController`, `DatabaseSeeder` | `api`, `test` | Thắng | Done | PR #15 (`feature/review-service-api`) |
| **#13** | Tuần 9–10 | Kiểm thử thủ công toàn bộ luồng trên Swagger và ghi nhận lỗi thành Issue | `test`, `docs` | Thắng | Done | `docs/swagger-manual-test-cases.md` |
| **#14** | Tuần 9–10 | Cài đặt `Voucher`, `DiscountStrategies`, `VoucherService` và `VouchersController` | `domain`, `api` | Vy | Done | PR #17 (`feature/vy-voucher-tests-docs`) |
| **#15** | Tuần 11 | Hoàn thiện chức năng đánh giá (`GET /api/reviews/me`, bổ sung coverage, `README.md` chuẩn) | `api`, `docs`, `test` | Thắng | Done | PR #15 (`feature/review-service-api`) |
| **#16** | Tuần 11 | Tích hợp `AutoAssignService` & tích hợp `Voucher` (`RedeemAsync`/`RefundAsync`) vào `OrderService` | `domain`, `api` | Quy, Vy | Done | PR #13, #17 |
| **#17** | Tuần 12 | Bổ sung unit tests biên cho `Shipper`, `DeliveryCode` và `AutoAssignService` | `domain`, `test` | Hiếu | Done | PR #19 (`feature/delivery-tests`) |
| **#18** | Tuần 13 | Xây dựng kiểm thử tích hợp HTTP luồng giao hàng (`DeliveryFlowIntegrationTests`) | `api`, `test` | Hiếu | In review | Nhánh `feature/delivery-flow-integration-tests` |
| **#19** | Tuần 13 | Chạy thử `docker compose up --build` sạch trên máy khác & chụp ảnh `MinhChung` kiểm thử/độ bao phủ | `devops`, `evidence` | Hiếu | Done | `MinhChung/` (`test-results-180-pass.png`, `coverage-summary-html.jpg`, `docker-compose-clean-up.png`) |
| **#20** | Tuần 14 | Viết báo cáo Mục 5 (Kiểm thử & độ bao phủ), cập nhật Slide 11 và mở rộng ca Swagger luồng giao hàng | `docs`, `test` | Hiếu | In review | Nhánh `docs/testing-report-and-swagger` |

---

## 2. Các lỗi & vấn đề phát hiện khi kiểm thử thủ công & chạy sạch Docker Compose (Tuần 9–14)

| Mã lỗi | Mô tả vấn đề phát hiện | Mức độ | Nhãn | Người xử lý | Trạng thái | Cách khắc phục / Ghi chú |
|---|---|---|---|---|---|---|
| **ISS-01** | `SampleAccounts` & `DataSeeder` ban đầu chỉ có 2 tài khoản Shipper (`ShipperNhanh`, `ShipperNam`), chưa đủ **3 Shipper** như quy định tại Mục 9 tài liệu hướng dẫn (gồm 1 shipper đang tạm nghỉ để kiểm thử bộ lọc khả dụng). | Trung bình | `api`, `test` | Thắng | **Đã sửa** | Bổ sung `SampleAccounts.ShipperBinh` (`shipper.binh@foodhub.com`), `DataSeeder.Shipper3Id` (`isAvailable = false`), `DatabaseSeeder` và cập nhật `DataSeederTests`. |
| **ISS-02** | Trường `voucherCode` trong `POST /api/orders` ở thời điểm kiểm thử tuần 10 chưa áp dụng giảm giá và chưa có nhóm API `/api/vouchers` trên Swagger do nhánh Voucher chưa merge vào `main`. | Cao | `api`, `domain` | Vy (hỗ trợ: Quy) | **Đã sửa** | Đã hoàn thiện `Voucher`, `VoucherService`, `VouchersController` và tích hợp `RedeemAsync`/`RefundAsync` vào `OrderService` ở PR #17. |
| **ISS-03** | Khách hàng chưa có endpoint xem danh sách các đánh giá do chính mình đã gửi; đồng thời `GET /api/reviews/{id}` chưa có ca kiểm thử tích hợp bao phủ (độ bao phủ 0%). | Thấp | `api`, `test` | Thắng | **Đã sửa** | Thêm `GET /api/reviews/me` (`CustomerOnly`), bổ sung `GetByCustomerIdAsync` trong `IReviewStore`/`ReviewRepository`/`ReviewService` và viết thêm integration tests phủ 100% các endpoint của `ReviewController`. |
| **ISS-04** | `README.md` chưa có huy hiệu GitHub Actions CI, chưa có bảng phân công đầy đủ của 3 thành viên và chưa liệt kê đủ các nhóm API chính trên Swagger theo yêu cầu mục 14.5. | Trung bình | `docs` | Thắng | **Đã sửa** | Cập nhật hoàn chỉnh `README.md` với huy hiệu CI, bảng phân công, bảng API Swagger, 9 tài khoản mẫu và hướng dẫn đo độ bao phủ mã. |
| **ISS-05** | Khi chạy thử `docker compose up` sạch trên máy khác (máy Đặng Hiếu) nếu chưa tạo tệp `.env` từ `.env.example`, biến `${DB_PASSWORD}` bị rỗng khiến container `db` (PostgreSQL 16) thoát mã lỗi `1` (`POSTGRES_PASSWORD is not specified`) và container lỗi cũ vẫn giữ cấu hình rỗng nếu chỉ bấm Start lại trên Docker Desktop. | Trung bình | `devops`, `docs` | Hiếu (hỗ trợ: Quy) | **Đã xác minh** | Thực hiện đúng quy trình trong `README.md`: sao chép `.env.example` $\rightarrow$ `.env`, dọn sạch container/volume cũ bằng `docker compose down -v`, sau đó chạy `docker compose up --build`. Đã xác minh PostgreSQL 16 `healthy`, tự migrate + `DatabaseSeeder`, gọi `GET /api/restaurants` trên `http://localhost:8080/swagger` trả `200 OK` cùng đủ 2 quán mẫu (lưu ảnh minh chứng tại `MinhChung/docker-compose-clean-up.png`). |
