const TOKEN_KEY = 'foodhub_access_token';
const REFRESH_TOKEN_KEY = 'foodhub_refresh_token';

export interface AddressDto {
  street: string;
  ward: string;
  district: string;
  city: string;
  note?: string | null;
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
        ? Object.values(data.errors).flat().join(' ')
        : '';
    const msg =
      validationErrors ||
      data?.detail ||
      data?.message ||
      data?.title ||
      data?.error ||
      (typeof data === 'string' && data) ||
      `Yêu cầu thất bại (mã ${res.status})`;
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
  list: () => apiFetch('/api/restaurants'),
  get: (id: string) => apiFetch(`/api/restaurants/${id}`),
  create: (payload: { name: string; isOpen?: boolean }) =>
    apiFetch('/api/restaurants', {
      method: 'POST',
      body: JSON.stringify({ name: payload.name, isOpen: payload.isOpen ?? true }),
    }),
  update: (id: string, payload: { name: string; isOpen?: boolean }) =>
    apiFetch(`/api/restaurants/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  toggleOpen: (id: string, isOpen: boolean) =>
    apiFetch(`/api/restaurants/${id}/open`, {
      method: 'PATCH',
      body: JSON.stringify({ isOpen }),
    }),
};

export const menuApi = {
  listAvailable: (restaurantId: string) =>
    apiFetch(`/api/restaurants/${restaurantId}/menu`),
  listAll: (restaurantId: string) =>
    apiFetch(`/api/restaurants/${restaurantId}/menu/all`),
  create: (
    restaurantId: string,
    payload: { name: string; price: number; isAvailable?: boolean }
  ) =>
    apiFetch(`/api/restaurants/${restaurantId}/menu`, {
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
    apiFetch(`/api/restaurants/${restaurantId}/menu/${itemId}/availability`, {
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
    apiFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  get: (id: string) => apiFetch(`/api/orders/${id}`),
  cancel: (id: string, reason?: string) =>
    apiFetch(`/api/orders/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason || 'Khách hàng hủy' }),
    }),
  accept: (id: string) => apiFetch(`/api/orders/${id}/accept`, { method: 'POST' }),
  reject: (id: string, reason?: string) =>
    apiFetch(`/api/orders/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason || 'Quán từ chối' }),
    }),
  preparing: (id: string) =>
    apiFetch(`/api/orders/${id}/preparing`, { method: 'POST' }),
  ready: (id: string) => apiFetch(`/api/orders/${id}/ready`, { method: 'POST' }),
};

export interface ShipperProfileDto {
  shipperId: string;
  userId: string;
  isAvailable: boolean;
  activeOrderCount: number;
  maxActiveOrders: number;
}

export interface DeliveryHistoryItemDto {
  deliveryId: string;
  orderId: string;
  restaurantId: string;
  orderStatus: string;
  deliveryAddress?: AddressDto | null;
  total: number;
  assignedAtUtc: string;
  pickedUpAtUtc?: string | null;
  deliveredAtUtc?: string | null;
  isCodeLocked: boolean;
  codeFailedAttempts: number;
}

export const deliveryApi = {
  available: () => apiFetch('/api/deliveries/available'),
  history: () => apiFetch<DeliveryHistoryItemDto[]>('/api/deliveries/history'),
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
  getShipperProfile: () => apiFetch<ShipperProfileDto>('/api/shippers/me'),
  setShipperAvailability: (isAvailable: boolean) =>
    apiFetch<{ isAvailable: boolean }>('/api/shippers/me/availability', {
      method: 'PUT',
      body: JSON.stringify({ isAvailable }),
    }),
};

export const voucherApi = {
  validate: (code: string, subtotal: number, shippingFee = 0) =>
    apiFetch<{
      code: string;
      type: string;
      discountAmount: number;
      finalTotal: number;
    }>(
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
    apiFetch(`/api/reviews/orders/${orderId}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  byRestaurant: (restaurantId: string) =>
    apiFetch(`/api/reviews/restaurants/${restaurantId}`),
};
