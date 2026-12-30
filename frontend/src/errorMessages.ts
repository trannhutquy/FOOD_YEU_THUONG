const ORDER_STATUS_VI: Record<string, string> = {
  Pending: 'Chờ xác nhận',
  Accepted: 'Đã nhận đơn',
  Preparing: 'Đang chuẩn bị',
  ReadyForPickup: 'Sẵn sàng giao',
  Delivering: 'Đang giao hàng',
  Delivered: 'Đã giao thành công',
  Rejected: 'Đã từ chối',
  Cancelled: 'Đã hủy',
};

const EXACT_ERROR_MAP: Record<string, string> = {
  // Address
  'Street is required.': 'Vui lòng nhập số nhà, tên đường.',
  'Ward is required.': 'Vui lòng nhập phường / xã.',
  'District is required.': 'Vui lòng nhập quận / huyện.',
  'City is required.': 'Vui lòng nhập tỉnh / thành phố.',
  'Delivery address is required.': 'Vui lòng nhập địa chỉ giao hàng.',

  // Auth & User
  'Cannot register an admin account.': 'Không thể tự đăng ký tài khoản Quản trị viên.',
  'Email is required.': 'Vui lòng nhập email.',
  'Password must be at least 8 characters.': 'Mật khẩu phải có ít nhất 8 ký tự.',
  'Password hash is required.': 'Dữ liệu mật khẩu không hợp lệ.',
  'Full name is required.': 'Vui lòng nhập họ và tên.',
  'Role is required.': 'Vui lòng chọn vai trò.',
  'Email is already registered.': 'Email này đã được đăng ký trước đó.',
  'Invalid email or password.': 'Email hoặc mật khẩu không đúng.',
  'Invalid refresh token.': 'Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại.',
  'Refresh token was already used.': 'Phiên đăng nhập đã được sử dụng trước đó, vui lòng đăng nhập lại.',
  'Refresh token expired.': 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.',
  'User no longer exists.': 'Tài khoản người dùng không còn tồn tại.',
  'User is required.': 'Thiếu thông tin người dùng.',
  'Token hash is required.': 'Dữ liệu token không hợp lệ.',

  // Restaurant & Menu
  'Restaurant is required.': 'Vui lòng chọn nhà hàng.',
  'Restaurant name is required.': 'Vui lòng nhập tên nhà hàng.',
  'Owner user is required.': 'Thiếu thông tin chủ quán.',
  'Restaurant not found.': 'Không tìm thấy nhà hàng.',
  'Restaurant is closed.': 'Nhà hàng hiện đang đóng cửa.',
  'You do not own this restaurant.': 'Bạn không phải chủ sở hữu của nhà hàng này.',
  'You do not own the restaurant for this order.': 'Bạn không phải chủ nhà hàng của đơn hàng này.',
  'Menu item name is required.': 'Vui lòng nhập tên món ăn.',
  'Menu item price must be greater than zero.': 'Giá món ăn phải lớn hơn 0.',
  'Price must be greater than zero.': 'Giá món ăn phải lớn hơn 0.',
  'Menu item not found.': 'Không tìm thấy món ăn.',
  'Menu item not found in this restaurant.': 'Không tìm thấy món ăn trong nhà hàng này.',
  'Menu item is not available.': 'Món ăn hiện đã tạm hết hàng.',
  'Money cannot be negative.': 'Số tiền không được âm.',

  // Order
  'Order id is required.': 'Thiếu mã đơn hàng.',
  'Order not found.': 'Không tìm thấy đơn hàng.',
  'Order item not found.': 'Không tìm thấy món trong đơn hàng.',
  'Customer is required.': 'Thiếu thông tin khách hàng.',
  'Customer id is required.': 'Thiếu mã khách hàng.',
  'Quantity must be greater than zero.': 'Số lượng món phải lớn hơn 0.',
  'Order must contain at least one item.': 'Đơn hàng phải có ít nhất 1 món ăn.',
  'An order can only contain items from one restaurant.': 'Mỗi đơn hàng chỉ được chứa món của cùng một nhà hàng.',
  'Cannot apply discount to an empty order.': 'Không thể áp mã giảm giá cho đơn hàng trống.',
  'Cannot accept an empty order.': 'Không thể nhận đơn hàng không có món nào.',
  'Rejection reason is required.': 'Vui lòng nhập lý do từ chối đơn hàng.',
  'Only the customer who placed this order can cancel it.': 'Chỉ khách hàng đặt đơn mới có thể hủy đơn này.',
  'You do not have permission to view this order.': 'Bạn không có quyền xem đơn hàng này.',
  'Order already has a shipper.': 'Đơn hàng này đã có tài xế nhận giao.',
  'Order is not ready to be assigned to a shipper.': 'Đơn hàng chưa ở trạng thái sẵn sàng để gán tài xế.',
  'Only the assigned shipper can pick up this order.': 'Chỉ tài xế được gán đơn mới có thể xác nhận lấy hàng.',

  // Shipper, Delivery & Delivery Code
  'Shipper is required.': 'Thiếu thông tin tài xế.',
  'Shipper id is required.': 'Thiếu mã tài xế.',
  'Shipper not found.': 'Không tìm thấy tài xế.',
  'Shipper profile not found.': 'Không tìm thấy hồ sơ tài xế của bạn.',
  'Shipper is not available.': 'Tài xế hiện đang tạm nghỉ, chưa nhận đơn.',
  'Shipper already holds this order.': 'Bạn đã nhận giao đơn hàng này rồi.',
  'Only delivered or cancelled orders can be released.': 'Chỉ có thể giải phóng đơn đã giao hoặc đã hủy.',
  'No available shipper can take this order right now.': 'Hiện chưa có tài xế nào sẵn sàng nhận đơn.',
  'Unable to assign a shipper due to concurrent updates.': 'Không thể gán tài xế do dữ liệu vừa thay đổi, vui lòng thử lại.',
  'Only the assigned shipper can confirm delivery.': 'Chỉ tài xế được gán mới có thể xác nhận giao hàng.',
  'Only the assigned shipper can confirm this delivery.': 'Chỉ tài xế được gán mới có thể xác nhận giao đơn này.',
  'Delivery not found for this order.': 'Chưa có thông tin giao hàng cho đơn này.',
  'Delivery code has not been generated yet.': 'Mã xác nhận giao hàng chưa được tạo.',
  'Cannot regenerate code for a completed delivery.': 'Không thể cấp lại mã cho đơn hàng đã giao xong.',
  'Delivery has not started yet.': 'Đơn hàng chưa bắt đầu giao.',
  'Order is not assigned to this shipper.': 'Đơn hàng không được gán cho tài xế này.',
  'Order does not match this delivery.': 'Đơn hàng không khớp với lượt giao hàng này.',
  'Delivery code TTL must be positive.': 'Thời hạn hiệu lực mã xác nhận phải lớn hơn 0.',
  'Protected code cannot be empty.': 'Mã xác nhận đã mã hóa không được rỗng.',
  'Delivery code has already been used.': 'Mã xác nhận giao hàng đã được sử dụng.',
  'Delivery code is locked due to too many failed attempts.': 'Mã xác nhận đã bị khóa do nhập sai quá số lần cho phép.',
  'Delivery code has expired.': 'Mã xác nhận giao hàng đã hết hạn.',
  'Cannot reset a delivery code that has already been used.': 'Không thể cấp lại mã đã được sử dụng.',
  'Only restaurant owners or admins can regenerate a delivery code.': 'Chỉ chủ quán hoặc Quản trị viên mới được cấp lại mã xác nhận.',

  // Review
  'Review id is required.': 'Thiếu mã đánh giá.',
  'Review not found.': 'Không tìm thấy đánh giá.',
  'Review not found for this order.': 'Đơn hàng này chưa có đánh giá.',
  'Only delivered orders can be reviewed.': 'Chỉ đơn hàng đã giao thành công mới được đánh giá.',
  'Order has already been reviewed.': 'Đơn hàng này đã được đánh giá rồi.',
  'Only the customer who placed the order can review it.': 'Chỉ khách hàng đặt đơn mới được đánh giá đơn này.',
  'Only the customer who placed this order can review it.': 'Chỉ khách hàng đặt đơn mới được đánh giá đơn này.',
  'Only the customer who wrote this review can update it.': 'Chỉ người viết đánh giá mới có quyền chỉnh sửa nhận xét này.',
  'Cannot review a shipper when no shipper was assigned to the order.': 'Không thể đánh giá tài xế vì đơn chưa được gán tài xế.',
  'Shipper rating is required when providing shipper feedback.': 'Vui lòng chọn số sao cho tài xế trước khi gửi nhận xét.',
  'Cannot update shipper comment because shipper was not reviewed.': 'Không thể sửa nhận xét tài xế vì bạn chưa chấm điểm tài xế.',

  // Voucher
  'Voucher id is required.': 'Thiếu mã định danh voucher.',
  'Voucher code is required.': 'Vui lòng nhập mã giảm giá.',
  'Voucher code already exists.': 'Mã giảm giá này đã tồn tại.',
  'Voucher not found.': 'Không tìm thấy mã giảm giá.',
  'Voucher service is not available.': 'Dịch vụ mã giảm giá hiện chưa khả dụng.',
  'Voucher value cannot be negative.': 'Giá trị giảm giá không được âm.',
  'Voucher value must be greater than zero.': 'Giá trị giảm giá phải lớn hơn 0.',
  'Percentage cannot exceed 100.': 'Phần trăm giảm giá không được vượt quá 100%.',
  'Percentage discount must be between 0 and 100.': 'Phần trăm giảm giá phải từ 0% đến 100%.',
  'Max discount must be greater than zero.': 'Mức giảm tối đa phải lớn hơn 0.',
  'Fixed discount amount must be greater than zero.': 'Số tiền giảm cố định phải lớn hơn 0.',
  'Minimum order value cannot be negative.': 'Giá trị đơn tối thiểu không được âm.',
  'Usage limit must be greater than zero.': 'Số lượt sử dụng tối đa phải lớn hơn 0.',
  'Voucher has expired.': 'Mã giảm giá đã hết hạn sử dụng.',
  'Voucher usage limit reached.': 'Mã giảm giá đã hết lượt sử dụng.',
  'Voucher was already used by this customer.': 'Bạn đã sử dụng mã giảm giá này rồi.',
  'Order value is below the voucher minimum.': 'Giá trị đơn hàng chưa đạt mức tối thiểu để áp dụng mã giảm giá.',
  'Unknown voucher type.': 'Loại mã giảm giá không hợp lệ.',

  // Generic HTTP / ASP.NET ProblemDetails
  'An unexpected error occurred.': 'Đã xảy ra lỗi hệ thống, vui lòng thử lại sau.',
  'One or more validation errors occurred.': 'Dữ liệu gửi lên chưa hợp lệ, vui lòng kiểm tra lại.',
  'Bad Request': 'Yêu cầu không hợp lệ.',
  'Unauthorized': 'Bạn chưa đăng nhập hoặc phiên đã hết hạn.',
  'Forbidden': 'Bạn không có quyền thực hiện thao tác này.',
  'Not Found': 'Không tìm thấy dữ liệu yêu cầu.',
  'Conflict': 'Dữ liệu bị xung đột hoặc đã tồn tại.',
  'Internal Server Error': 'Lỗi máy chủ nội bộ, vui lòng thử lại sau.',
};

const STATUS_FALLBACK_MAP: Record<number, string> = {
  400: 'Yêu cầu không hợp lệ. Vui lòng kiểm tra lại thông tin.',
  401: 'Bạn chưa đăng nhập hoặc phiên đăng nhập đã hết hạn.',
  403: 'Bạn không có quyền thực hiện thao tác này.',
  404: 'Không tìm thấy dữ liệu yêu cầu.',
  409: 'Dữ liệu bị xung đột hoặc đã tồn tại.',
  500: 'Lỗi hệ thống máy chủ, vui lòng thử lại sau.',
};

const FIELD_LABEL_VI: Record<string, string> = {
  email: 'Email',
  password: 'Mật khẩu',
  fullName: 'Họ và tên',
  role: 'Vai trò',
  name: 'Tên',
  price: 'Giá',
  street: 'Số nhà / đường',
  ward: 'Phường / xã',
  district: 'Quận / huyện',
  city: 'Tỉnh / thành phố',
  restaurantId: 'Mã nhà hàng',
  orderId: 'Mã đơn hàng',
  items: 'Danh sách món',
  code: 'Mã',
  voucherCode: 'Mã giảm giá',
  restaurantRating: 'Điểm đánh giá quán',
  shipperRating: 'Điểm đánh giá tài xế',
  restaurantComment: 'Nhận xét quán ăn',
  shipperComment: 'Nhận xét tài xế',
};

function translateSingleError(raw: string): string {
  const msg = raw.trim();
  if (!msg) return '';

  const exact = EXACT_ERROR_MAP[msg];
  if (exact) return exact;

  // Dynamic patterns from Domain / Application exceptions
  let match = msg.match(/^Cannot change order status from (\w+) to (\w+)\.$/i);
  if (match) {
    const from = ORDER_STATUS_VI[match[1]] ?? match[1];
    const to = ORDER_STATUS_VI[match[2]] ?? match[2];
    return `Không thể chuyển trạng thái đơn hàng từ "${from}" sang "${to}".`;
  }

  match = msg.match(/^Invalid delivery code\. (\d+) attempt\(s\) remaining\.$/i);
  if (match) {
    return `Mã xác nhận giao hàng không đúng. Bạn còn ${match[1]} lần thử.`;
  }

  match = msg.match(/^Delivery code is locked after (\d+) failed attempts\.$/i);
  if (match) {
    return `Mã xác nhận giao hàng đã bị khóa sau ${match[1]} lần nhập sai.`;
  }

  match = msg.match(/^Shipper cannot hold more than (\d+) active orders\.$/i);
  if (match) {
    return `Tài xế không thể nhận quá ${match[1]} đơn đang hoạt động cùng lúc.`;
  }

  match = msg.match(/^Menu item '([^']+)' not found\.$/i);
  if (match) {
    return `Không tìm thấy món ăn (${match[1]}).`;
  }

  match = msg.match(/^(Restaurant|Shipper) rating must be between (\d+) and (\d+)\.$/i);
  if (match) {
    const target = match[1].toLowerCase() === 'restaurant' ? 'quán ăn' : 'tài xế';
    return `Điểm đánh giá ${target} phải từ ${match[2]} đến ${match[3]} sao.`;
  }

  match = msg.match(/^(Restaurant|Shipper) comment cannot exceed (\d+) characters\.$/i);
  if (match) {
    const target = match[1].toLowerCase() === 'restaurant' ? 'quán ăn' : 'tài xế';
    return `Nhận xét về ${target} không được vượt quá ${match[2]} ký tự.`;
  }

  match = msg.match(/^Unknown role '([^']+)'\.$/i);
  if (match) {
    return `Vai trò "${match[1]}" không hợp lệ.`;
  }

  // ASP.NET Core DataAnnotations / model binding defaults
  match = msg.match(/^The (.+) field is required\.$/i);
  if (match) {
    const field = FIELD_LABEL_VI[match[1]] ?? match[1];
    return `Vui lòng nhập ${field}.`;
  }

  match = msg.match(/^The value '([^']*)' is not valid(?: for (.+))?\.$/i);
  if (match) {
    const field = match[2] ? FIELD_LABEL_VI[match[2]] ?? match[2] : 'dữ liệu';
    return `Giá trị "${match[1]}" không hợp lệ cho ${field}.`;
  }

  match = msg.match(/^The field (.+) must be a string with a minimum length of (\d+) and a maximum length of (\d+)\.$/i);
  if (match) {
    const field = FIELD_LABEL_VI[match[1]] ?? match[1];
    return `${field} phải có độ dài từ ${match[2]} đến ${match[3]} ký tự.`;
  }

  return msg;
}

export function translateApiError(rawMessages: string[] | string | null | undefined, status: number): string {
  if (Array.isArray(rawMessages) && rawMessages.length > 0) {
    const translated = rawMessages
      .map((m) => translateSingleError(String(m)))
      .filter(Boolean);
    if (translated.length > 0) {
      return [...new Set(translated)].join(' ');
    }
  }

  if (typeof rawMessages === 'string' && rawMessages.trim()) {
    return translateSingleError(rawMessages);
  }

  return STATUS_FALLBACK_MAP[status] ?? `Yêu cầu thất bại (mã ${status}).`;
}
