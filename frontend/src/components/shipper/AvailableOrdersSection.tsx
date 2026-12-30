import { useMemo, useState } from 'react';
import { Bike, Clock, MapPin, Package, RefreshCw, Search } from 'lucide-react';
import { formatAddress } from '../../api';
import {
  formatTime,
  formatVnd,
  getStatusMeta,
  type AvailableOrder,
} from './shipperUtils';

interface AvailableOrdersSectionProps {
  orders: AvailableOrder[];
  loading: boolean;
  isOnline: boolean;
  acceptingOrderId: string | null;
  activeOrderId: string;
  onRefresh: () => void;
  onAccept: (order: AvailableOrder) => void;
}

const FILTER_OPTIONS = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'ReadyForPickup', label: 'Sẵn sàng lấy' },
  { key: 'Preparing', label: 'Đang chuẩn bị' },
  { key: 'Accepted', label: 'Đã xác nhận' },
] as const;

type FilterKey = (typeof FILTER_OPTIONS)[number]['key'];

export function AvailableOrdersSection({
  orders,
  loading,
  isOnline,
  acceptingOrderId,
  activeOrderId,
  onRefresh,
  onAccept,
}: AvailableOrdersSectionProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterKey>('ALL');

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'ALL' && order.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const id = (order.orderId || order.id || '').toLowerCase();
      const addr = formatAddress(order.deliveryAddress).toLowerCase();
      return id.includes(q) || addr.includes(q);
    });
  }, [orders, query, statusFilter]);

  const trimmedActiveId = activeOrderId.trim();

  return (
    <section
      aria-label="Đơn sẵn sàng giao"
      className="rounded-2xl border border-y-lemon bg-white p-4 shadow-[0_2px_12px_rgba(210,140,6,0.08)] sm:p-5 dark:border-y-sidebar-border dark:bg-y-sidebar"
    >
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-y-pastel pb-3.5 dark:border-y-sidebar-border">
        <div className="flex min-w-0 items-center gap-2">
          <Package size={19} className="shrink-0 text-y-ochre dark:text-y-sunshine" />
          <h3 className="text-base font-extrabold text-y-ink sm:text-[17px] dark:text-y-pastel">
            Đơn sẵn sàng giao
          </h3>
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border border-y-butter bg-y-light px-1.5 text-xs font-extrabold text-y-ink dark:border-y-ochre/60 dark:bg-y-amber/25 dark:text-y-lemon">
            {filteredOrders.length}
          </span>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-y-butter bg-y-pastel px-3 py-2 text-xs font-bold text-y-ink transition-colors hover:border-y-mustard hover:bg-y-light active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55 sm:text-[13px] dark:border-y-ochre/60 dark:bg-y-sidebar-elevated dark:text-y-lemon dark:hover:border-y-golden"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Đang tải...' : 'Làm mới'}
        </button>
      </div>

      {/* Search & Status Filter */}
      {orders.length > 0 && (
        <div className="mb-4 flex flex-col gap-2.5">
          <div className="relative flex items-center">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 text-y-ink-soft/70 dark:text-y-butter/70"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo mã đơn hoặc địa chỉ giao..."
              className="w-full rounded-xl border border-y-lemon bg-y-cream py-2 pr-3 pl-9 text-sm text-y-ink transition-all placeholder:text-y-ink-soft/60 focus:border-y-golden focus:bg-white focus:ring-[3px] focus:ring-y-sunshine/35 focus:outline-none dark:border-y-sidebar-border dark:bg-y-sidebar-elevated dark:text-y-pastel dark:placeholder:text-y-light/40"
            />
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo trạng thái đơn">
            {FILTER_OPTIONS.map((opt) => {
              const active = statusFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setStatusFilter(opt.key)}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                    active
                      ? 'border-y-mustard bg-y-sunshine text-y-ink shadow-xs'
                      : 'border-y-lemon bg-y-cream text-y-ink-soft hover:border-y-butter hover:bg-y-light hover:text-y-ink dark:border-y-sidebar-border dark:bg-y-sidebar-elevated dark:text-y-light/80 dark:hover:border-y-ochre'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* List or Empty State */}
      {filteredOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border-[1.5px] border-dashed border-y-butter bg-y-pastel/75 px-5 py-10 text-center dark:border-y-ochre/40 dark:bg-y-sidebar-elevated/60">
          <div
            aria-hidden="true"
            className="relative mb-1 flex h-17 w-17 items-center justify-center rounded-full border border-y-butter bg-y-light text-y-ink dark:border-y-ochre/60 dark:bg-y-amber/20 dark:text-y-sunshine"
          >
            <Bike size={30} strokeWidth={2} />
            <span className="absolute -right-0.5 -bottom-0.5 flex h-6.5 w-6.5 items-center justify-center rounded-full border-2 border-y-pastel bg-y-golden text-y-ink dark:border-y-sidebar">
              <Package size={13} strokeWidth={2.4} />
            </span>
          </div>
          <h4 className="text-base font-extrabold text-y-ink dark:text-y-lemon">
            {loading
              ? 'Đang tìm đơn hàng quanh bạn...'
              : orders.length > 0
                ? 'Không có đơn phù hợp bộ lọc'
                : 'Hiện chưa có đơn nào sẵn sàng'}
          </h4>
          <p className="max-w-xs text-sm text-y-ink-soft dark:text-y-light/75">
            {orders.length > 0
              ? 'Thử xoá từ khoá tìm kiếm hoặc chọn "Tất cả" để xem toàn bộ đơn sẵn sàng.'
              : isOnline
                ? 'Hãy giữ trạng thái trực tuyến và nhấn Làm mới để kiểm tra đơn mới từ quán.'
                : 'Bạn đang tạm nghỉ. Bật "Sẵn sàng nhận đơn" ở thanh trên để bắt đầu nhận chuyến.'}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3.5">
          {filteredOrders.map((order) => {
            const id = order.orderId || order.id || '';
            const addrText = formatAddress(order.deliveryAddress);
            const statusMeta = getStatusMeta(order.status);
            const timeText = formatTime(order.createdAtUtc);
            const isAccepting = acceptingOrderId === id;
            const isSelected = Boolean(trimmedActiveId) && trimmedActiveId === id;

            return (
              <article
                key={id}
                className={`overflow-hidden rounded-2xl border border-l-4 border-l-y-golden bg-white transition-all hover:border-y-mustard hover:shadow-[0_6px_18px_rgba(235,168,2,0.18)] dark:bg-y-sidebar-elevated/70 ${
                  isSelected
                    ? 'border-y-mustard ring-2 ring-y-sunshine/45'
                    : 'border-y-lemon dark:border-y-sidebar-border'
                }`}
              >
                <div className="flex flex-col gap-2.5 p-4 pb-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[15px] font-extrabold tracking-wide text-y-ink dark:text-y-pastel">
                        #{id.slice(0, 8).toUpperCase()}
                      </span>
                      {statusMeta && (
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      )}
                    </div>
                    {timeText && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-y-ink-soft dark:text-y-light/70">
                        <Clock size={12} />
                        {timeText}
                      </span>
                    )}
                  </div>

                  <div className="flex items-start gap-2 text-sm leading-relaxed break-words text-y-ink/90 dark:text-y-pastel/90">
                    <MapPin
                      size={17}
                      className="mt-0.5 shrink-0 text-y-ochre dark:text-y-sunshine"
                    />
                    <span>{addrText || 'Chưa có địa chỉ giao hàng'}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-y-butter bg-y-pastel px-4 py-3 dark:border-y-sidebar-border dark:bg-y-amber/15">
                  <div className="flex flex-col leading-tight">
                    <span className="text-[11px] font-bold tracking-wider text-y-ink-soft uppercase dark:text-y-lemon/75">
                      Tổng thu hộ
                    </span>
                    <span className="text-lg font-black text-y-ink dark:text-y-sunshine">
                      {formatVnd(order.total)}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(acceptingOrderId)}
                    onClick={() => onAccept(order)}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-y-sunshine to-y-golden px-4 py-2.5 text-sm font-extrabold whitespace-nowrap text-y-ink shadow-[0_3px_10px_rgba(217,154,13,0.3)] transition-all hover:from-y-golden hover:to-y-mustard hover:shadow-[0_5px_14px_rgba(210,140,6,0.35)] active:translate-y-px active:bg-y-amber disabled:cursor-not-allowed disabled:opacity-55 sm:flex-none"
                  >
                    <Bike size={16} />
                    {isAccepting ? 'Đang nhận...' : 'Nhận giao'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
