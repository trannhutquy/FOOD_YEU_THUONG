import type { OrderStatus } from '@/api';

export const DEFAULT_SHIPPING_FEE = 15000;

export const ORDER_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'Pending', label: 'Chờ xác nhận' },
  { key: 'Accepted', label: 'Đã nhận đơn' },
  { key: 'Preparing', label: 'Đang chuẩn bị' },
  { key: 'ReadyForPickup', label: 'Chờ tài xế lấy' },
  { key: 'Delivering', label: 'Đang giao hàng' },
  { key: 'Delivered', label: 'Đã giao thành công' },
];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    variant: 'default' | 'secondary' | 'outline' | 'destructive' | 'warning' | 'success' | 'info' | 'violet';
  }
> = {
  Pending: { label: 'Chờ quán xác nhận', variant: 'warning' },
  Accepted: { label: 'Quán đã nhận đơn', variant: 'info' },
  Preparing: { label: 'Đang chế biến', variant: 'violet' },
  ReadyForPickup: { label: 'Sẵn sàng giao', variant: 'info' },
  Delivering: { label: 'Đang giao hàng', variant: 'default' },
  Delivered: { label: 'Đã giao thành công', variant: 'success' },
  Rejected: { label: 'Quán đã từ chối', variant: 'destructive' },
  Cancelled: { label: 'Đã hủy đơn', variant: 'destructive' },
};

export function formatVnd(amount?: number | null): string {
  return `${Number(amount || 0).toLocaleString('vi-VN')} ₫`;
}

export function formatDateTimeVi(iso?: string | null): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function getInitials(value?: string | null): string {
  if (!value) return 'KH';
  const base = value.includes('@') ? value.split('@')[0] : value;
  const parts = base
    .replace(/[._-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'KH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface RecentOrderEntry {
  id: string;
  restaurantName?: string;
  total?: number;
  status?: OrderStatus;
  savedAt: string;
}

function recentOrdersStorageKey(userId: string): string {
  return `foodhub_customer_recent_orders_${userId}`;
}

export function loadRecentOrders(userId: string): RecentOrderEntry[] {
  try {
    const raw = localStorage.getItem(recentOrdersStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentOrder(userId: string, entry: Omit<RecentOrderEntry, 'savedAt'>): RecentOrderEntry[] {
  const existing = loadRecentOrders(userId).filter((x) => x.id !== entry.id);
  const updated: RecentOrderEntry[] = [
    { ...entry, savedAt: new Date().toISOString() },
    ...existing,
  ].slice(0, 8);
  try {
    localStorage.setItem(recentOrdersStorageKey(userId), JSON.stringify(updated));
  } catch {
    // ignore storage quota errors
  }
  return updated;
}
