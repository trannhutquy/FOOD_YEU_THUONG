import type { AddressDto, DeliveryHistoryItemDto } from '../../api';

export interface AvailableOrder {
  orderId?: string;
  id?: string;
  restaurantId?: string;
  status?: string;
  deliveryAddress?: AddressDto | string | null;
  total?: number | string | null;
  createdAtUtc?: string;
}

export type ShipperHistoryStage = 'Assigned' | 'PickedUp' | 'Delivered';

export function getHistoryStage(item: DeliveryHistoryItemDto): ShipperHistoryStage {
  if (item.deliveredAtUtc || item.orderStatus === 'Delivered') return 'Delivered';
  if (item.pickedUpAtUtc || item.orderStatus === 'Delivering') return 'PickedUp';
  return 'Assigned';
}

export function getHistoryTimestamp(item: DeliveryHistoryItemDto): string {
  return item.deliveredAtUtc || item.pickedUpAtUtc || item.assignedAtUtc;
}

export const STATUS_META: Record<string, { label: string; badgeClass: string }> = {
  Pending: {
    label: 'Chờ duyệt',
    badgeClass:
      'border-y-lemon bg-y-pastel text-y-ink-soft dark:border-y-sidebar-border dark:bg-y-sidebar-elevated dark:text-y-light',
  },
  Accepted: {
    label: 'Đã xác nhận',
    badgeClass:
      'border-y-butter bg-y-light text-y-ink dark:border-y-ochre/60 dark:bg-y-amber/20 dark:text-y-lemon',
  },
  Preparing: {
    label: 'Đang chuẩn bị',
    badgeClass:
      'border-y-sunshine bg-y-lemon text-y-ink dark:border-y-mustard/60 dark:bg-y-ochre/25 dark:text-y-butter',
  },
  ReadyForPickup: {
    label: 'Sẵn sàng lấy',
    badgeClass:
      'border-green-300 bg-green-100 text-green-900 dark:border-green-700/60 dark:bg-green-900/40 dark:text-green-200',
  },
  Delivering: {
    label: 'Đang giao',
    badgeClass:
      'border-y-mustard bg-y-sunshine text-y-ink dark:border-y-golden/60 dark:bg-y-golden/25 dark:text-y-sunshine',
  },
  Delivered: {
    label: 'Đã giao',
    badgeClass:
      'border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-700/60 dark:bg-emerald-900/40 dark:text-emerald-200',
  },
  Rejected: {
    label: 'Đã từ chối',
    badgeClass:
      'border-red-200 bg-red-100 text-red-800 dark:border-red-700/60 dark:bg-red-900/40 dark:text-red-200',
  },
  Cancelled: {
    label: 'Đã huỷ',
    badgeClass:
      'border-stone-300 bg-stone-100 text-stone-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  },
};

export function getStatusMeta(status?: string) {
  if (!status) return null;
  return (
    STATUS_META[status] ?? {
      label: status,
      badgeClass:
        'border-y-butter bg-y-light text-y-ink dark:border-y-ochre/60 dark:bg-y-amber/20 dark:text-y-lemon',
    }
  );
}

export function formatVnd(value?: number | string | null): string {
  if (value == null || value === '') return '—';
  const num = Number(value);
  if (Number.isNaN(num)) return '—';
  return `${num.toLocaleString('vi-VN')} đ`;
}

export function formatTime(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  });
}

export function getInitials(value: string): string {
  const clean = value.trim();
  if (!clean) return 'TX';
  const local = clean.split('@')[0] || clean;
  const parts = local.split(/[._\s-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return local.slice(0, 2).toUpperCase();
}
