# Bảng ca kiểm thử thủ công trên Swagger UI (ĐT18 – FoodHub)

- **Người thực hiện:** Lê Hà Hữu Thắng (Nhóm trưởng) · **Cập nhật luồng giao hàng:** Đặng Hiếu (`0024415463`)
- **Thời gian thực hiện:** Tuần 9–11 (Thắng); Tuần 13–14 (Hiếu bổ sung và đối chiếu lại luồng giao hàng trên nhánh `main` sau PR #19, #20)
- **Môi trường kiểm thử:**
  - Swagger UI: `http://localhost:8080/swagger` (Docker Compose) / `http://localhost:5037/swagger` (`dotnet run`)
  - Cơ sở dữ liệu: PostgreSQL 16 (nạp dữ liệu mẫu tự động qua `DatabaseSeeder.SeedAsync`) và đối chiếu kiểm thử tích hợp HTTP (`WebApplicationFactory`).
- **Tài khoản mẫu sử dụng:**
  - Admin: `admin@foodhub.com` / `AdminPassword123!`
  - Chủ quán Cơm Tấm Sen Hồng: `owner.comtam@foodhub.com` / `OwnerPassword123!`
  - Chủ quán Bún Bò Huế Xưa: `owner.bunbo@foodhub.com` / `OwnerPassword123!`
  - Shipper 1 (Nhanh): `shipper.nhanh@foodhub.com` / `ShipperPassword123!`
  - Shipper 2 (Nam): `shipper.nam@foodhub.com` / `ShipperPassword123!`
  - Shipper 3 (Bình - tạm nghỉ): `shipper.binh@foodhub.com` / `ShipperPassword123!`
  - Khách hàng 1 (Thắng): `customer.thang@foodhub.com` / `CustomerPassword123!`
  - Khách hàng 2 (Vy): `customer.vy@foodhub.com` / `CustomerPassword123!`

---

## 1. Nhóm Xác thực & Phân quyền (`AuthController`)

| Mã ca | API / Endpoint | Vai trò | Bước thực hiện | Kết quả mong đợi | Kết quả thực tế | Đạt | Issue |
|---|---|---|---|---|---|---|---|
| **TC-01** | `GET /swagger/index.html` | Mọi người | Mở trình duyệt tới `/swagger` ở môi trường `Development`. | Hiển thị giao diện Swagger UI với đủ 8 nhóm Controller (`Auth`, `Deliveries`, `MenuItem`, `Orders`, `Restaurant`, `Review`, `Shippers`, `Vouchers`) và nút `Authorize`. | Hiển thị đầy đủ Swagger UI v1, schema rõ ràng. | Đạt | — |
| **TC-02** | `POST /api/auth/register` | Công khai | Gửi email mới (`khach.moi@foodhub.com`), mật khẩu $\ge 8$ ký tự, `role: "Customer"`. | `201 Created`, trả về `accessToken` và `refreshToken`. | `201 Created`, nhận đủ cặp token JWT. | Đạt | — |
| **TC-03** | `POST /api/auth/register` | Công khai | Đăng ký trùng email (khác hoa/thường, ví dụ `CUSTOMER.THANG@FOODHUB.COM`). | `409 Conflict`, thông báo `Email is already registered.` | `409 Conflict`, trả về `ProblemDetails` đúng mã lỗi. | Đạt | — |
| **TC-04** | `POST /api/auth/register` | Công khai | Gửi `role: "Admin"` để tự đăng ký tài khoản Admin. | `403 Forbidden`, chặn tự đăng ký Admin. | `403 Forbidden` (`Cannot register an admin account.`). | Đạt | — |
| **TC-05** | `POST /api/auth/login` | Công khai | Đăng nhập tài khoản mẫu `customer.thang@foodhub.com` / `CustomerPassword123!`. | `200 OK`, trả về `accessToken` và `refreshToken`. | `200 OK`, dùng `accessToken` dán vào nút `Authorize` thành công. | Đạt | — |
| **TC-06** | `POST /api/auth/login` | Công khai | Đăng nhập sai mật khẩu hoặc email không tồn tại. | `401 Unauthorized`, thông báo lỗi giống hệt nhau để tránh dò email. | `401 Unauthorized` (`Invalid email or password.`). | Đạt | — |
| **TC-07** | `GET /api/auth/me` | Đã đăng nhập | Gọi không có token, sau đó gọi kèm Bearer token hợp lệ. | Không token $\rightarrow$ `401`; có token $\rightarrow$ `200 OK` gồm `id` và `role`. | Không token trả `401`; có token trả `200 OK`. | Đạt | — |
| **TC-08** | `POST /api/auth/refresh` | Công khai | Đổi token lấy cặp mới, sau đó cố gửi lại `refreshToken` cũ lần nữa. | Lần 1 `200 OK` (xoay vòng); dùng lại token cũ $\rightarrow$ `401` và thu hồi toàn bộ phiên. | Lần 1 `200 OK`; dùng lại token cũ trả `401` và token mới cũng bị vô hiệu. | Đạt | — |

---

## 2. Nhóm Quán ăn & Thực đơn (`RestaurantController`, `MenuItemController`)

| Mã ca | API / Endpoint | Vai trò | Bước thực hiện | Kết quả mong đợi | Kết quả thực tế | Đạt | Issue |
|---|---|---|---|---|---|---|---|
| **TC-09** | `GET /api/restaurants` | Công khai | Gọi lấy danh sách quán ăn không cần token. | `200 OK`, thấy 2 quán mẫu (*Cơm Tấm Sen Hồng*, *Bún Bò Huế Xưa*). | `200 OK`, trả đúng 2 quán kèm `isOpen = true`. | Đạt | — |
| **TC-10** | `GET /api/restaurants/{id}/menu` | Công khai | Gọi xem thực đơn công khai của quán `...2201`. | `200 OK`, chỉ trả các món có `isAvailable = true`. | `200 OK`, trả 5 món của Cơm Tấm Sen Hồng. | Đạt | — |
| **TC-11** | `POST /api/restaurants/{id}/menu` | `Customer` | Dùng token Khách hàng thêm món vào quán `...2201`. | `403 Forbidden`. | `403 Forbidden`. | Đạt | — |
| **TC-12** | `POST /api/restaurants/{id}/menu` | `Restaurant` (chủ quán khác) | Dùng token chủ quán Bún Bò (`owner.bunbo@foodhub.com`) thêm món vào quán Cơm Tấm (`...2201`). | `403 Forbidden` (kiểm tra quyền sở hữu quán). | `403 Forbidden` (`You do not own this restaurant.`). | Đạt | — |
| **TC-13** | `POST /api/restaurants/{id}/menu`, `PUT`, `PATCH`, `DELETE` | `Restaurant` (đúng chủ quán) | Dùng token `owner.comtam@foodhub.com` thêm món mới, sửa giá, tắt `isAvailable`, xem `/menu/all`, rồi xoá món vừa tạo. | Lần lượt `201`, `200`, `200`, `200`, `204 NoContent`. | Các thao tác CRUD và bật/tắt trạng thái hoạt động đúng mong đợi. | Đạt | — |

---

## 3. Nhóm Đặt đơn & Vòng đời đơn hàng (`OrdersController`)

| Mã ca | API / Endpoint | Vai trò | Bước thực hiện | Kết quả mong đợi | Kết quả thực tế | Đạt | Issue |
|---|---|---|---|---|---|---|---|
| **TC-14** | `POST /api/orders` | `Customer` | Chọn `restaurantId` của quán 1 (`...2201`) nhưng thêm món thuộc quán 2 (`66666666-...6606`). | `400 BadRequest` (vi phạm quy tắc một đơn một quán). | `400 BadRequest` (`An order can only contain items from one restaurant.`). | Đạt | — |
| **TC-15** | `POST /api/orders` | `Customer` | Đặt đơn hợp lệ gồm 2 món cùng quán Cơm Tấm Sen Hồng (`...6601`, `...6605`), `shippingFee: 15000`. | `201 Created`, `status: "Pending"`, tính đúng `subtotal` và `total`. | `201 Created`, tổng tiền chính xác. | Đạt | — |
| **TC-16** | `POST /api/orders/{id}/accept` $\rightarrow$ `preparing` $\rightarrow$ `ready` | `Restaurant` | Chủ quán nhận đơn (`accept`), nấu (`preparing`), báo xong (`ready`). | Đều `200 OK`; khi `ready` tự động gán shipper đang bật ít đơn nhất (`Shipper 2` đang có 0 đơn). | `200 OK`; `shipperId` được gán cho `Shipper 2`. | Đạt | — |
| **TC-17** | `POST /api/orders/{id}/ready` (khi chưa `Preparing`) | `Restaurant` | Gọi thẳng `/ready` cho đơn đang ở trạng thái `Pending` (`...4405`). | `400 BadRequest` (chuyển trạng thái sai thứ tự). | `400 BadRequest` (`Cannot change order status from Pending to ReadyForPickup.`). | Đạt | — |
| **TC-18** | `POST /api/orders/{id}/cancel` | `Customer` | Khách huỷ đơn của mình khi còn `Pending`/`Accepted`; thử huỷ khi đã `Preparing` (`...4404`). | `Pending`/`Accepted` $\rightarrow$ `200 Cancelled`; `Preparing` $\rightarrow$ `400 BadRequest`. | Đúng quy tắc vòng đời đơn hàng. | Đạt | — |
| **TC-19** | `POST /api/orders` (có `voucherCode`) | `Customer` | Admin tạo mã `WELCOME15K`, khách đặt đơn truyền `voucherCode: "welcome15k"`, sau đó thử huỷ đơn và áp lại mã. | Áp giảm giá `15000`, chặn dùng lần 2 khi đơn còn hiệu lực (`400`), và tự hoàn lượt khi huỷ đơn để dùng lại được. | `201 Created` (`discountAmount: 15000`), huỷ đơn hoàn lượt và đặt lại thành công (PR #17). | Đạt | **ISS-02** (đã fix) |

---

## 4. Nhóm Giao hàng, Giới hạn 2 đơn & Mã 6 số (`DeliveriesController`, `ShippersController`)

| Mã ca | API / Endpoint | Vai trò | Bước thực hiện | Kết quả mong đợi | Kết quả thực tế | Đạt | Issue |
|---|---|---|---|---|---|---|---|
| **TC-20** | `GET /api/deliveries/available` | `Shipper` | Đăng nhập `shipper.nam@foodhub.com` và xem danh sách đơn sẵn sàng. | `200 OK`, trả về các đơn chưa có shipper (`Accepted`/`Preparing`/`ReadyForPickup`). | `200 OK`, hiển thị đơn `...4404`. | Đạt | — |
| **TC-21** | `POST /api/deliveries/{orderId}/accept` | `Shipper` | Cho 1 shipper nhận liên tiếp 3 đơn đang ở trạng thái `Accepted`. | Đơn 1, 2 `200 OK`; đơn thứ 3 trả `400 BadRequest` (vượt giới hạn 2 đơn). | Đơn 3 bị chặn với `400 BadRequest`. | Đạt | — |
| **TC-22** | `POST /api/deliveries/{orderId}/pickup` & `GET /api/orders/{id}` | `Shipper` & `Customer` | Shipper bấm `pickup`; sau đó Shipper và Khách cùng gọi `GET /api/orders/{id}`. | Đơn sang `Delivering`; **chỉ Khách** thấy `deliveryConfirmationCode` (6 số), Shipper thấy `null`. | Shipper thấy `null`; Khách thấy mã 6 số hợp lệ. | Đạt | — |
| **TC-23** | `POST /api/deliveries/{orderId}/confirm` (nhập sai 5 lần) | `Shipper` | Nhập sai mã 6 số 5 lần liên tiếp, sau đó thử nhập lại. | 5 lần trả `400 BadRequest`; sau lần thứ 5 mã bị khoá (`isCodeLocked = true`). | Đúng như mô tả; mã bị khoá sau 5 lần sai. | Đạt | — |
| **TC-24** | `POST /api/deliveries/{orderId}/regenerate-code` | `Restaurant` / `Admin` | Chủ quán hoặc Admin cấp lại mã mới cho đơn bị khoá mã, rồi Shipper xác nhận bằng mã mới. | Cấp lại `200 OK` (`isCodeLocked = false`); xác nhận mã mới $\rightarrow$ `200 Delivered`. | Xác nhận giao hàng thành công, giải phóng slot của shipper. | Đạt | — |
| **TC-25** | `PUT /api/shippers/me/availability` | `Shipper` | Đăng nhập `shipper.binh@foodhub.com` (Shipper 3), bật `isAvailable = true`. | `200 OK`, trả `{ "isAvailable": true }`. | Hoạt động chính xác (bổ sung ở tuần 11). | Đạt | **ISS-01** (đã fix) |

### 4.2. Ca kiểm thử mở rộng luồng giao hàng, bảo mật mã 6 số & phân quyền (Đặng Hiếu bổ sung – Tuần 13–14)

| Mã ca | API / Endpoint | Vai trò | Bước thực hiện | Kết quả mong đợi | Kết quả thực tế | Đạt | Đối chiếu tự động |
|---|---|---|---|---|---|---|---|
| **TC-33** | `GET /api/deliveries/available`, `POST /api/deliveries/{orderId}/accept` | Chưa đăng nhập / `Customer` | Gọi không kèm Bearer token; sau đó gọi bằng token của Khách hàng (`Customer`). | Không token $\rightarrow$ `401 Unauthorized`; `Customer` $\rightarrow$ `403 Forbidden`. | Trả đúng `401` và `403` theo policy `ShipperOnly`. | Đạt | `DeliveryFlowIntegrationTests` |
| **TC-34** | `POST /api/deliveries/{orderId}/pickup` | `Shipper` (được gán / shipper khác) | (a) Shipper đã nhận đơn nhưng cố `pickup` khi đơn mới `Accepted` (chưa `ReadyForPickup`); (b) Shipper khác không được gán đơn gọi `pickup`. | (a) `400 BadRequest`; (b) `403 Forbidden`. | Chặn đúng trạng thái và quyền sở hữu đơn giao. | Đạt | `DeliveryFlowIntegrationTests` |
| **TC-35** | `POST /api/deliveries/{orderId}/confirm` | `Shipper` (được gán / shipper khác) | (a) Gọi `confirm` trước khi `pickup`; (b) Shipper khác gọi `confirm`; (c) Sau khi đã xác nhận thành công (`Delivered`), gửi lại đúng mã 6 số đó lần thứ 2. | (a) `400 BadRequest`; (b) `403 Forbidden`; (c) `400 BadRequest` (mã chỉ dùng 1 lần). | Mã 6 số dùng 1 lần duy nhất; chặn shipper khác và sai thứ tự trạng thái. | Đạt | `DeliveryFlowIntegrationTests` |
| **TC-36** | `POST /api/deliveries/{orderId}/confirm` $\rightarrow$ `accept` đơn thứ 3 | `Shipper` | Shipper đang giữ 2 đơn (bị chặn khi nhận đơn thứ 3); hoàn tất giao đơn 1 bằng mã 6 số (`Delivered`), sau đó bấm `accept` đơn thứ 3. | Hoàn tất đơn 1 $\rightarrow$ `200 OK`, tự động giải phóng slot; nhận đơn 3 $\rightarrow$ `200 OK`. | Giải phóng slot đúng sau khi `Delivered`, nhận đơn 3 thành công. | Đạt | `DeliveryFlowIntegrationTests` |
| **TC-37** | `PUT /api/shippers/me/availability` (`false` $\rightarrow$ `true`) | `Shipper` & `Restaurant` | Shipper tắt sẵn sàng (`isAvailable = false`) rồi thử nhận đơn thủ công và cho quán gọi `/ready` (không còn shipper nào khác); sau đó bật lại `true` và quán gọi `/ready`. | Khi `false`: nhận thủ công và auto-assign đều bị chặn `400 BadRequest`; khi bật lại `true`: `/ready` trả `200 OK` và tự động gán shipper. | Hoạt động đúng cả hai chiều tắt/bật trạng thái sẵn sàng. | Đạt | `DeliveryFlowIntegrationTests` |
| **TC-38** | `POST /api/deliveries/{orderId}/regenerate-code` | `Customer` / Chủ quán khác / Chủ quán sở hữu | Gọi cấp lại mã bằng token `Customer`, token chủ quán khác, và token chủ quán sở hữu đơn sau khi mã bị khoá 5 lần sai. | `Customer` và Chủ quán khác $\rightarrow$ `403 Forbidden`; Chủ quán sở hữu $\rightarrow$ `200 OK`, mở khoá (`isCodeLocked = false`, `codeFailedAttempts = 0`) và sinh mã 6 số mới. | Bảo vệ phân quyền chặt chẽ; mã mới xác nhận giao hàng thành công. | Đạt | `DeliveryFlowIntegrationTests` |

---

## 5. Nhóm Đánh giá quán và shipper (`ReviewController`)

| Mã ca | API / Endpoint | Vai trò | Bước thực hiện | Kết quả mong đợi | Kết quả thực tế | Đạt | Issue |
|---|---|---|---|---|---|---|---|
| **TC-26** | `POST /api/reviews/orders/{orderId}` | `Customer` | Dùng token `customer.thang@foodhub.com` đánh giá đơn đang `Pending` (`...4405`). | `400 BadRequest` (chưa `Delivered`). | `400 BadRequest` (`Only delivered orders can be reviewed.`). | Đạt | — |
| **TC-27** | `POST /api/reviews/orders/{orderId}` | `Customer` | Đánh giá đơn `Delivered` của người khác (`...4403` của Vy sau khi giao) hoặc dùng token Shipper. | Khách khác `403 Forbidden`; Shipper `403 Forbidden`. | Trả đúng `403 Forbidden`. | Đạt | — |
| **TC-28** | `POST /api/reviews/orders/{orderId}` | `Customer` | Đánh giá hợp lệ cho đơn mẫu chờ đánh giá `44444444-4444-4444-4444-444444444402` (`restaurantRating: 5`, `shipperRating: 5`). | `201 Created`, trả `ReviewDto` và `Location` header trỏ tới `/api/reviews/{id}`. | `201 Created`, dữ liệu lưu xuống CSDL và cập nhật `IsReviewed = true`. | Đạt | — |
| **TC-29** | `POST /api/reviews/orders/{orderId}` (lần 2) | `Customer` | Gửi đánh giá lần thứ 2 cho đơn `...4401` (đã đánh giá) hoặc `...4402` (vừa đánh giá). | `409 Conflict` (`Order has already been reviewed.`). | `409 Conflict`. | Đạt | — |
| **TC-30** | `POST /api/reviews/orders/{orderId}` (sao ngoài 1–5) | `Customer` | Gửi `restaurantRating: 6` hoặc `0`, hoặc gửi `shipperComment` mà không có `shipperRating`. | `400 BadRequest`. | `400 BadRequest` kèm thông báo chi tiết. | Đạt | — |
| **TC-31** | `PUT /api/reviews/{id}/comments` | `Customer` | Chủ đánh giá cập nhật nhận xét quán/shipper; khách khác thử sửa. | Chủ đánh giá `200 OK`; khách khác `403 Forbidden`. | Cập nhật thành công và kiểm tra quyền sở hữu chặt chẽ. | Đạt | — |
| **TC-32** | `GET /api/reviews/restaurants/{id}`, `shippers/{id}`, `orders/{id}`, `me` | Công khai / `Customer` | Xem điểm trung bình của quán Cơm Tấm (`...2201`), Shipper 1 (`...3301`) và danh sách đánh giá cá nhân (`/me`). | `200 OK`, tính đúng `averageRating`, `totalReviews`, sắp xếp mới nhất trước. | Tính toán đúng, phản hồi nhanh. | Đạt | **ISS-03** (đã fix) |
