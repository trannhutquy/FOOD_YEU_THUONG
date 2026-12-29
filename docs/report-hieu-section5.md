# Dự thảo Báo cáo Bài tập lớn – Mục 5: Kiểm thử và Độ bao phủ (Phần của Đặng Hiếu)

> Tài liệu này do **Đặng Hiếu (`0024415463`)** biên soạn theo phân công tuần 12–14 để cập nhật **Mục 5 (Kiểm thử và độ bao phủ)** trong tệp báo cáo Word chính thức của nhóm (`BaoCao_FoodHub`) và **Slide 11** trong bài trình bày (`docs/Slide_FoodHub_DT18.pptx`).
> Toàn bộ số liệu dưới đây được đo trực tiếp bằng `dotnet test --no-build -c Release --collect:"XPlat Code Coverage"` trên mã nguồn hợp nhất (sau PR #19 `feature/delivery-tests`, PR #20 `fix/system-audit-fixes` và nhánh `feature/delivery-flow-integration-tests`).

---

## 5. KIỂM THỬ VÀ ĐỘ BAO PHỦ

### 5.1. Chiến lược kiểm thử tự động
Hệ thống FoodHub áp dụng mô hình kim tự tháp kiểm thử tự động bằng **xUnit** kết hợp **Coverlet (`XPlat Code Coverage`)**, chạy tự động trên **GitHub Actions CI** (`.github/workflows/ci.yml`) ở mỗi lần push và Pull Request vào nhánh `main`:

1. **Kiểm thử đơn vị tầng Domain (`FoodHub.Domain.Tests`):** Kiểm tra độc lập toàn bộ quy tắc nghiệp vụ cốt lõi và các bất biến (invariants) không phụ thuộc cơ sở dữ liệu hay HTTP: `Order`, `OrderItem`, `OrderStatus`, `Shipper` (giới hạn tối đa 2 đơn, `Version` chống race condition), `Delivery`, `DeliveryCode` (mã 6 số, SHA-256 + salt, TTL 2 giờ, khoá sau 5 lần sai, reset mã), `AutoAssignService` (tự động gán shipper ít đơn nhất, retry xung đột đồng thời, tie-break), `Review`, `User`, `Restaurant`, `MenuItem`, `Voucher` và các chiến lược `IDiscountStrategy`.
2. **Kiểm thử đơn vị tầng Application (`FoodHub.Application.Tests`):** Kiểm tra các ca sử dụng `AuthService`, `RestaurantService`, `MenuItemService`, `VoucherService`, `ReviewService` bằng các fake repository trong bộ nhớ, xác minh logic xoay vòng/thu hồi refresh token, kiểm tra quyền sở hữu và hoàn lượt voucher.
3. **Kiểm thử tích hợp API & Service (`FoodHub.Api.Tests`):** Sử dụng `WebApplicationFactory<Program>` kết hợp EF Core InMemory và DataProtection để kiểm thử end-to-end qua HTTP đầy đủ mã trạng thái (`200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`), bao gồm bộ kiểm thử chuyên biệt cho luồng giao hàng **`DeliveryFlowIntegrationTests`** (`đặt đơn → nhận đơn → lấy hàng → sinh & bảo mật mã 6 số → xác nhận giao hàng → giải phóng slot → cấp lại mã → bật/tắt trạng thái shipper`).

**Bảng 5.1. Thống kê số lượng và kết quả các bộ kiểm thử tự động**

| Bộ kiểm thử | Phạm vi kiểm tra chính | Môi trường dữ liệu | Kết quả thực thi |
|---|---|---|---:|
| `FoodHub.Domain.Tests` | `Order`, `OrderStatus`, `Shipper` (2 đơn, `Version`), `Delivery`, `DeliveryCode` (mã 6 số, TTL, khoá/reset), `AutoAssignService` (concurrency, tie-break), `Review`, `User`, `Voucher` & Strategy | Domain thuần C# (không CSDL) | **112 / 112 PASS** |
| `FoodHub.Application.Tests` | `AuthService` (JWT, refresh token rotation), `RestaurantService`, `MenuItemService`, `VoucherService`, `ReviewService` | Fake in-memory repositories | **29 / 29 PASS** |
| `FoodHub.Api.Tests` | `OrderServiceTests`, `DeliveryServiceTests`, `DataSeederTests`, `ApiIntegrationTests`, `ReviewIntegrationTests`, **`DeliveryFlowIntegrationTests`** (HTTP E2E, phân quyền 401/403, Swagger JSON) | `WebApplicationFactory` + EF Core InMemory | **39 / 39 PASS** |
| **Tổng cộng** | **Toàn bộ hệ thống tự động trên CI** | — | **180 / 180 PASS (0 lỗi)** |

---

### 5.2. Chi tiết các ca kiểm thử trọng tâm luồng giao hàng (Đặng Hiếu phụ trách)

#### a) Kiểm thử đơn vị tầng Domain (PR #19 – nhánh `feature/delivery-tests`)

| Lớp kiểm thử | Các ca kiểm thử bổ sung & trọng tâm | Quy tắc / Hành vi được xác minh |
|---|---|---|
| `ShipperTests.cs` | `AcceptOrder_ThirdActiveOrder_Throws`, `AcceptOrder_WhenUnavailable_Throws`, `ReleaseOrder_WhenDeliveredOrCancelled_FreesSlotForNewOrder`, `ReleaseOrder_WhileDelivering_Throws`, `Constructor_EmptyUserId_ThrowsDomainException`, `Restore_WithEmptyIdOrUserId_ThrowsDomainException`, `SetAvailability_SameValue_DoesNotIncrementVersion`, `SetAvailability_DifferentValue_UpdatesFlagAndIncrementsVersion`, `AcceptOrder_DuplicateOrder_ThrowsAndDoesNotChangeState` | Bảo vệ cứng giới hạn tối đa 2 đơn hoạt động; kiểm tra guard `Guid.Empty`; chỉ tăng `Version` khi trạng thái thật sự đổi; chặn nhận trùng cùng 1 đơn; không cho giải phóng đơn khi đang `Delivering`. |
| `DeliveryCodeTests.cs` | `Create_GeneratesSixDigitHashedCode`, `Create_NonPositiveTtl_ThrowDomainException`, `SetProtectedCode_EmptyOrWhitespace_ThrowsDomainException`, `SetProtectedCode_ValidValue_StoresProtectedCode`, `VerifyOrThrow_ValidCode_MarksUsedAndCannotReuse`, `VerifyOrThrow_ExpiredCode_Throws`, `VerifyOrThrow_AtExactExpiryWithSurroundingSpaces_Succeeds`, `VerifyOrThrow_FourWrongAttemptsThenValid_Succeeds`, `VerifyOrThrow_FiveWrongAttempts_LocksCodeEvenForValidAttemptAfterward`, `Reset_AfterLock_GeneratesNewWorkingCode`, `Reset_WhenAlreadyUsed_ThrowsDomainException`, `Reset_NonPositiveTtl_ThrowsDomainException` | Xác minh mã 6 chữ số ngẫu nhiên lưu băm SHA-256; kiểm tra biên TTL $\le 0$, đúng mốc hết hạn kèm khoảng trắng, 4 lần sai vẫn nhập đúng được, lần sai thứ 5 khoá vĩnh viễn cho tới khi `Reset`, chặn reset mã đã dùng. |
| `AutoAssignServiceTests.cs` | `MarkReadyWithAutoAssign_SelectsAvailableShipperWithFewestActiveOrders`, `MarkReadyWithAutoAssign_WhenNoShipperAvailable_ThrowsAndKeepsOrderPreparing`, `MarkReadyWithAutoAssign_WhenOrderAlreadyHasShipper_MarksReadyWithoutReassigning`, `AcceptOrder_TwoConcurrentRequestsForLastSlot_OnlyOneSucceedsAndNeverExceedsTwo`, `MarkReadyWithAutoAssign_OnConcurrencyConflict_RetriesAndAssignsOrder`, `MarkReadyWithAutoAssign_WhenAllRetriesConflict_ThrowsAndUnassignsOrder`, `AcceptOrderAsync_ShipperNotFound_ThrowsAndLeavesOrderUnassigned`, `LeastActiveOrdersStrategy_WhenTiedOnActiveOrders_SelectsSmallestId` | Kiểm chứng chiến lược chọn shipper ít đơn nhất và quy tắc phá hoà (`Id` nhỏ nhất); chống race condition khi 2 luồng cùng tranh slot cuối; retry khi đụng `ConcurrencyException` và hoàn tác gán đơn nếu thất bại. |

#### b) Kiểm thử tích hợp HTTP API luồng giao hàng (nhánh `feature/delivery-flow-integration-tests`)

Tệp `tests/FoodHub.Api.Tests/DeliveryFlowIntegrationTests.cs` kiểm chứng toàn trình qua HTTP thật với `WebApplicationFactory<Program>`:

| Tên ca kiểm thử (`[Fact]`) | Kịch bản kiểm tra qua HTTP | Mã HTTP & Kết quả xác minh |
|---|---|---|
| `DeliveryFlow_PlaceAcceptPickupConfirmWithSixDigitCode_MarksDeliveredAndPreventsCodeReuse` | Đặt đơn → quán duyệt (`accept`) → shipper xem `/api/deliveries/available` & nhận đơn → quán nấu & `ready` → shipper `pickup` sinh mã 6 số → kiểm tra chỉ `Customer` thấy mã (`Shipper` và `Restaurant` thấy `null`) → shipper nhập mã xác nhận `Delivered` → thử gửi lại mã lần 2. | `201` / `200` toàn luồng; bảo mật mã 6 số đúng vai trò; tái sử dụng mã lần 2 bị chặn `400 BadRequest`. |
| `DeliveryFlow_CompletingDelivery_FreesShipperSlotForThirdOrder` | Shipper nhận 2 đơn liên tiếp → cố nhận đơn 3 bị chặn → hoàn tất giao đơn 1 (`Delivered`) → nhận lại đơn 3. | Đơn 3 ban đầu `400 BadRequest`; sau khi giao xong đơn 1 thì nhận đơn 3 `200 OK`. |
| `DeliveryFlow_InvalidStateNotFoundAndLockedCode_Return400And404` | Gọi `accept`/`pickup` với `orderId` không tồn tại; gọi `pickup` trước khi `ReadyForPickup`; gọi `confirm` trước khi `pickup`; nhập sai mã 5 lần rồi nhập lại đúng mã cũ. | Trả đúng `404 NotFound` cho đơn không tồn tại và `400 BadRequest` cho mọi lỗi trạng thái và mã đã bị khoá. |
| `DeliveryFlow_AuthenticationAndAuthorization_Enforces401And403` | Gọi các endpoint giao hàng không token; `Customer` gọi endpoint của `Shipper`; `Shipper B` cố `pickup`/`confirm` đơn của `Shipper A`; `Customer` & chủ quán khác gọi `regenerate-code`. | Chưa đăng nhập trả `401 Unauthorized`; sai vai trò hoặc sai quyền sở hữu trả `403 Forbidden`. |
| `DeliveryFlow_AvailabilityToggleAndRegenerateCodeAfterLock_CompletesDelivery` | Shipper tắt sẵn sàng (`PUT /api/shippers/me/availability = false`) → bị chặn nhận thủ công và auto-assign; bật lại `true` → quán `ready` tự động gán shipper → nhập sai mã 5 lần → chủ quán gọi `regenerate-code` → khách đọc mã mới → shipper xác nhận thành công. | Tắt/bật sẵn sàng `200 OK`; chặn khi offline `400`; cấp lại mã mở khoá (`IsCodeLocked = false`, `CodeFailedAttempts = 0`); xác nhận mã mới `200 OK` (`Delivered`). |

---

### 5.3. Kết quả độ bao phủ mã nguồn (Code Coverage)

Độ bao phủ được thu thập bằng `coverlet.collector` (định dạng `Cobertura XML`) và tổng hợp bằng **ReportGenerator** (`-assemblyfilters:"+FoodHub.*;-*.Tests" -classfilters:"-*.Migrations.*;-*DesignTime*"`) qua cả 3 bộ kiểm thử (`Domain.Tests`, `Application.Tests`, `Api.Tests`), loại trừ mã tự sinh của EF Core Migrations và `DesignTimeDbContextFactory`:

**Bảng 5.2. Độ bao phủ dòng lệnh hợp nhất theo từng tầng (ReportGenerator)**

| Tầng (Assembly) | Dòng đã phủ / Dòng có thể phủ | Độ bao phủ dòng | Ngưỡng mục tiêu | Đánh giá |
|---|---:|---:|---:|---|
| `FoodHub.Domain` | 692 / 713 | **97,0%** | ≥ 80% | **Đạt (+17,0%)** |
| `FoodHub.Application` | 699 / 711 | **98,3%** | — | **Rất cao** |
| `FoodHub.Infrastructure` *(runtime)* | 811 / 835 | **97,1%** | — | **Rất cao** |
| `FoodHub.Api` | 228 / 234 | **97,4%** | — | **Rất cao** |
| **Toàn dự án (runtime)** | **2.430 / 2.493** | **97,4%** *(Branch: **83,9%**, 529/630)* | **≥ 70%** | **Đạt (+27,4%)** |

**Bảng 5.3. Độ bao phủ chi tiết các lớp thuộc luồng giao hàng (ReportGenerator)**

| Lớp / Thành phần | Tầng | Dòng đã phủ / Dòng có thể phủ | Độ bao phủ dòng |
|---|---|---:|---:|
| `DeliveriesController` | API | 6 / 6 | **100,0%** |
| `ShippersController` | API | 4 / 4 | **100,0%** |
| `DeliveryService` | Application | 109 / 109 | **100,0%** |
| `Shipper` | Domain | 50 / 50 | **100,0%** |
| `DeliveryCode` | Domain | 63 / 63 | **100,0%** |
| `Delivery` | Domain | 52 / 52 | **100,0%** |
| `LeastActiveOrdersShipperStrategy` | Domain | 6 / 6 | **100,0%** |
| `AutoAssignService` | Domain | 39 / 40 | **97,5%** |

---

### 5.4. Kiểm thử thủ công trên Swagger UI & Minh chứng (`MinhChung/`)

- Bảng ca kiểm thử thủ công đầy đủ cho toàn bộ hệ thống (TC-01 → TC-38, trong đó Hiếu cập nhật và mở rộng phần luồng giao hàng từ **TC-20 → TC-25** và **TC-33 → TC-38**) được lưu tại `docs/swagger-manual-test-cases.md`.
- Lệnh tái tạo kết quả kiểm thử và xuất báo cáo HTML độ bao phủ để chụp ảnh lưu vào thư mục `MinhChung/`:

```powershell
dotnet restore
dotnet build --no-restore -c Release
dotnet test --no-build -c Release --collect:"XPlat Code Coverage"
reportgenerator -reports:"tests/**/coverage.cobertura.xml" -targetdir:"coverage-report" -reporttypes:Html
```

- **Danh mục ảnh minh chứng Đặng Hiếu đã chụp và lưu trong `MinhChung/`:**
  1. `MinhChung/test-results-180-pass.png`: Kết quả chạy `dotnet test -c Release` hiển thị `total: 180, failed: 0, succeeded: 180`.
  2. `MinhChung/coverage-summary-html.jpg`: Trang tổng quan ReportGenerator HTML thể hiện `Line coverage: 97.4% (2430/2493)` và `Branch coverage: 83.9% (529/630)`.
  3. `MinhChung/coverage-chart-180-pass.png`: Biểu đồ độ bao phủ dòng lệnh theo từng tầng (Domain 97,0%, Application 98,3%, Infrastructure 97,1%, API 97,4%, Tổng 97,4%).
  4. `MinhChung/docker-compose-clean-up.png`: Kết quả chạy sạch `docker compose down -v && docker compose up --build` và gọi thành công `GET /api/restaurants` (`200 OK`) trên `http://localhost:8080/swagger`.

---

## NỘI DUNG CẬP NHẬT SLIDE 11 (BÀI TRÌNH BÀY POWERPOINT)

- **Tiêu đề:** Kiểm thử tự động và độ bao phủ mã nguồn
- **Người trình bày:** Đặng Hiếu (`11/14`)
- **Nội dung chính:**
  - `180/180` ca kiểm thử PASS (`112 Domain` + `29 Application` + `39 API`)
  - Mở rộng Unit Test (`Shipper`, `DeliveryCode`, `AutoAssign`) & thêm `DeliveryFlowIntegrationTests` E2E
  - Độ bao phủ `Domain` đạt **97,0%** (mục tiêu ≥ 80%); luồng giao hàng đạt **97,5–100%**
  - Toàn dự án (runtime) đạt **97,4%** dòng / **83,9%** nhánh (mục tiêu ≥ 70%), CI luôn xanh
