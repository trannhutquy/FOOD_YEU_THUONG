const TOKEN_KEY = 'foodhub_access_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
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
      data?.message ||
      data?.detail ||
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
    apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    role: string;
  }) =>
    apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => apiFetch('/api/auth/me'),
  logout: () => apiFetch('/api/auth/logout', { method: 'POST' }),
};

export const restaurantApi = {
  list: () => apiFetch('/api/restaurants'),
  get: (id: string) => apiFetch(`/api/restaurants/${id}`),
  create: (payload: { name: string; address: string; phone?: string }) =>
    apiFetch('/api/restaurants', {
      method: 'POST',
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
    payload: { name: string; description?: string; price: number }
  ) =>
    apiFetch(`/api/restaurants/${restaurantId}/menu`, {
      method: 'POST',
      body: JSON.stringify(payload),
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
    deliveryAddress: string;
    items: { menuItemId: string; quantity: number }[];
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

export const deliveryApi = {
  available: () => apiFetch('/api/deliveries/available'),
  accept: (orderId: string) =>
    apiFetch(`/api/deliveries/${orderId}/accept`, { method: 'POST' }),
  pickup: (orderId: string) =>
    apiFetch(`/api/deliveries/${orderId}/pickup`, { method: 'POST' }),
  confirm: (orderId: string, code: string) =>
    apiFetch(`/api/deliveries/${orderId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ deliveryCode: code }),
    }),
  regenerateCode: (orderId: string) =>
    apiFetch(`/api/deliveries/${orderId}/regenerate-code`, { method: 'POST' }),
  setShipperAvailability: (isAvailable: boolean) =>
    apiFetch('/api/shippers/me/availability', {
      method: 'PUT',
      body: JSON.stringify({ isAvailable }),
    }),
};
