import { translateApiError } from './errorMessages';

const TOKEN_KEY = 'foodhub_access_token';
const REFRESH_TOKEN_KEY = 'foodhub_refresh_token';

export interface AddressDto {
  street: string;
  ward: string;
  district: string;
  city: string;
  note?: string | null;
}

export interface RestaurantDto {
  id: string;
  name: string;
  ownerUserId: string;
  isOpen: boolean;
}

export interface MenuItemDto {
  id: string;
  restaurantId: string;
  name: string;
  price: number;
  isAvailable: boolean;
}

export interface OrderItemDto {
  menuItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export type OrderStatus =
  | 'Pending'
  | 'Accepted'
  | 'Preparing'
  | 'ReadyForPickup'
  | 'Delivering'
  | 'Delivered'
  | 'Rejected'
  | 'Cancelled';

export interface OrderDetailsDto {
  id: string;
  customerId: string;
  restaurantId: string;
  status: OrderStatus;
  shipperId?: string | null;
  deliveryAddress?: AddressDto | null;
  items: OrderItemDto[];
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  total: number;
  appliedVoucherCode?: string | null;
  rejectionReason?: string | null;
  cancellationReason?: string | null;
  deliveryConfirmationCode?: string | null;
  createdAtUtc: string;
}

export interface VoucherValidationDto {
  code: string;
  type: string;
  discountAmount: number;
  finalTotal: number;
}

export interface ReviewDto {
  id: string;
  orderId: string;
  customerId: string;
  restaurantId: string;
  shipperId?: string | null;
  restaurantRating: number;
  restaurantComment?: string | null;
  shipperRating?: number | null;
  shipperComment?: string | null;
  createdAtUtc: string;
}

export interface RestaurantReviewsDto {
  restaurantId: string;
  averageRating: number;
  totalReviews: number;
  reviews: ReviewDto[];
}

export interface ShipperReviewsDto {
  shipperId: string;
  averageRating: number;
  totalReviews: number;
  reviews: ReviewDto[];
}

export function formatAddress(addr?: AddressDto | string | null): string {
  if (!addr) return '';
  if (typeof addr === 'string') return addr;
  const parts = [addr.street, addr.ward, addr.district, addr.city].filter(Boolean);
  return addr.note ? `${parts.join(', ')} (${addr.note})` : parts.join(', ');
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function setTokens(accessToken: string | null, refreshToken?: string | null) {
  setToken(accessToken);
  if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  else localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export function getEmailFromToken(): string | null {
  const token = getToken();
  if (!token) return null;
  try {
    const payloadPart = token.split('.')[1];
    if (!payloadPart) return null;
    const base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(json);
    return payload?.email || null;
  } catch {
    return null;
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(path, { ...options, headers });
  } catch {
    throw new Error(
      'Không thể kết nối đến máy chủ Backend (http://localhost:5037). Vui lòng kiểm tra xem Backend đã được bật chưa.'
    );
  }

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      throw new Error(
        'Không thể kết nối đến máy chủ Backend (http://localhost:5037). Vui lòng kiểm tra xem Backend đã chạy chưa.'
      );
    }
    const validationErrors =
      data?.errors && typeof data.errors === 'object'
        ? Object.values(data.errors).flat().map(String)
        : [];
    const fallbackMessage =
      data?.detail ||
      data?.message ||
      data?.title ||
      data?.error ||
      (typeof data === 'string' ? data : null);
    const msg = translateApiError(
      validationErrors.length > 0 ? validationErrors : fallbackMessage,
      res.status
    );
    throw new Error(msg);
  }
  return data as T;
}

export const authApi = {
  login: (email: string, password: string) =>
    apiFetch<{ accessToken: string; refreshToken: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    role: string;
    restaurantName?: string | null;
  }) =>
    apiFetch<{ accessToken: string; refreshToken: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  refresh: (refreshToken: string) =>
    apiFetch<{ accessToken: string; refreshToken: string }>('/api/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    }),
  me: () => apiFetch<{ id: string; role: string }>('/api/auth/me'),
  logout: async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return;
    await apiFetch('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  },
};

export const restaurantApi = {
  list: () => apiFetch<RestaurantDto[]>('/api/restaurants'),
  get: (id: string) => apiFetch<RestaurantDto>(`/api/restaurants/${id}`),
  create: (payload: { name: string; isOpen?: boolean }) =>
    apiFetch<RestaurantDto>('/api/restaurants', {
      method: 'POST',
      body: JSON.stringify({ name: payload.name, isOpen: payload.isOpen ?? true }),
    }),
  update: (id: string, payload: { name: string; isOpen?: boolean }) =>
    apiFetch<RestaurantDto>(`/api/restaurants/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  toggleOpen: (id: string, isOpen: boolean) =>
    apiFetch<RestaurantDto>(`/api/restaurants/${id}/open`, {
      method: 'PATCH',
      body: JSON.stringify({ isOpen }),
    }),
};

export const menuApi = {
  listAvailable: (restaurantId: string) =>
    apiFetch<MenuItemDto[]>(`/api/restaurants/${restaurantId}/menu`),
  listAll: (restaurantId: string) =>
    apiFetch<MenuItemDto[]>(`/api/restaurants/${restaurantId}/menu/all`),
  create: (
    restaurantId: string,
    payload: { name: string; price: number; isAvailable?: boolean }
  ) =>
    apiFetch<MenuItemDto>(`/api/restaurants/${restaurantId}/menu`, {
      method: 'POST',
      body: JSON.stringify({
        name: payload.name,
        price: payload.price,
        isAvailable: payload.isAvailable ?? true,
      }),
    }),
  toggleAvailability: (
    restaurantId: string,
    itemId: string,
    isAvailable: boolean
  ) =>
    apiFetch<MenuItemDto>(`/api/restaurants/${restaurantId}/menu/${itemId}/availability`, {
      method: 'PATCH',
      body: JSON.stringify({ isAvailable }),
    }),
  remove: (restaurantId: string, itemId: string) =>
    apiFetch(`/api/restaurants/${restaurantId}/menu/${itemId}`, {
      method: 'DELETE',
    }),
};

export const orderApi = {
  create: (payload: {
    restaurantId: string;
    deliveryAddress: AddressDto;
    items: { menuItemId: string; quantity: number }[];
    voucherCode?: string | null;
    shippingFee?: number;
  }) =>
    apiFetch<OrderDetailsDto>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  get: (id: string) => apiFetch<OrderDetailsDto>(`/api/orders/${id}`),
  cancel: (id: string, reason?: string) =>
    apiFetch<OrderDetailsDto>(`/api/orders/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason || 'Khách hàng hủy' }),
    }),
  accept: (id: string) => apiFetch<OrderDetailsDto>(`/api/orders/${id}/accept`, { method: 'POST' }),
  reject: (id: string, reason?: string) =>
    apiFetch<OrderDetailsDto>(`/api/orders/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason || 'Quán từ chối' }),
    }),
  preparing: (id: string) =>
    apiFetch<OrderDetailsDto>(`/api/orders/${id}/preparing`, { method: 'POST' }),
  ready: (id: string) => apiFetch<OrderDetailsDto>(`/api/orders/${id}/ready`, { method: 'POST' }),
};

export const deliveryApi = {
  available: () => apiFetch('/api/deliveries/available'),
  accept: (orderId: string) =>
    apiFetch(`/api/deliveries/${orderId}/accept`, { method: 'POST' }),
  pickup: (orderId: string) =>
    apiFetch(`/api/deliveries/${orderId}/pickup`, { method: 'POST' }),
  confirm: (orderId: string, code: string) =>
    apiFetch(`/api/deliveries/${orderId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  regenerateCode: (orderId: string) =>
    apiFetch(`/api/deliveries/${orderId}/regenerate-code`, { method: 'POST' }),
  setShipperAvailability: (isAvailable: boolean) =>
    apiFetch('/api/shippers/me/availability', {
      method: 'PUT',
      body: JSON.stringify({ isAvailable }),
    }),
};

export const voucherApi = {
  validate: (code: string, subtotal: number, shippingFee = 0) =>
    apiFetch<VoucherValidationDto>(
      `/api/vouchers/validate?code=${encodeURIComponent(code)}&subtotal=${subtotal}&shippingFee=${shippingFee}`
    ),
};

export const reviewApi = {
  create: (
    orderId: string,
    payload: {
      restaurantRating: number;
      restaurantComment?: string | null;
      shipperRating?: number | null;
      shipperComment?: string | null;
    }
  ) =>
    apiFetch<ReviewDto>(`/api/reviews/orders/${orderId}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateComments: (
    reviewId: string,
    payload: {
      restaurantComment?: string | null;
      shipperComment?: string | null;
    }
  ) =>
    apiFetch<ReviewDto>(`/api/reviews/${reviewId}/comments`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  myReviews: () => apiFetch<ReviewDto[]>('/api/reviews/me'),
  byOrder: (orderId: string) => apiFetch<ReviewDto>(`/api/reviews/orders/${orderId}`),
  byRestaurant: (restaurantId: string) =>
    apiFetch<RestaurantReviewsDto>(`/api/reviews/restaurants/${restaurantId}`),
  byShipper: (shipperId: string) =>
    apiFetch<ShipperReviewsDto>(`/api/reviews/shippers/${shipperId}`),
};
