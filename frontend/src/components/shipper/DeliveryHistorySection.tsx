import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  History,
  MapPin,
  Package,
  RefreshCw,
} from 'lucide-react';
import { formatAddress, type DeliveryHistoryItemDto } from '../../api';
import {
  formatDateTime,
  formatVnd,
  getHistoryStage,
  getHistoryTimestamp,
  type ShipperHistoryStage,
} from './shipperUtils';

interface DeliveryHistorySectionProps {
  entries: DeliveryHistoryItemDto[];
  loading: boolean;
  onRefresh: () => void;
  onOpenOrder: (orderId: string) => void;
}

const STAGE_META: Record<
  ShipperHistoryStage,
  { label: string; badgeClass: string }
> = {
  Assigned: {
    label: 'Đã nhận đơn',
    badgeClass:
      'border-y-butter bg-y-light text-y-ink dark:border-y-ochre/60 dark:bg-y-amber/20 dark:text-y-lemon',
  },
  PickedUp: {
    label: 'Đang giao',
    badgeClass:
      'border-y-mustard bg-y-sunshine text-y-ink dark:border-y-golden/60 dark:bg-y-golden/25 dark:text-y-sunshine',
  },
  Delivered: {
    label: 'Đã giao xong',
    badgeClass:
      'border-green-300 bg-green-100 text-green-900 dark:border-green-700/60 dark:bg-green-900/40 dark:text-green-200',
  },
};

export function DeliveryHistorySection({
  entries,
  loading,
  onRefresh,
  onOpenOrder,
}: DeliveryHistorySectionProps) {
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'DELIVERED'>('ALL');

  const filtered = entries.filter((item) => {
    const stage = getHistoryStage(item);
    if (filter === 'ACTIVE') return stage !== 'Delivered';
    if (filter === 'DELIVERED') return stage === 'Delivered';
    return true;
  });

  const deliveredCount = entries.filter((e) => getHistoryStage(e) === 'Delivered').length;
  const activeCount = entries.length - deliveredCount;

  return (
    <div className="flex flex-col gap-4">
      {/* Quick stats */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-y-butter bg-y-light p-4 dark:border-y-ochre/50 dark:bg-y-amber/20">
          <div className="text-xs font-bold tracking-wide text-y-ink-soft uppercase dark:text-y-lemon/80">
            Tổng chuyến giao
          </div>
          <div className="mt-1 text-2xl font-black text-y-ink dark:text-y-sunshine">
            {entries.length}
          </div>
        </div>
        <div className="rounded-2xl border border-y-lemon bg-y-pastel p-4 dark:border-y-sidebar-border dark:bg-y-sidebar">
          <div className="text-xs font-bold tracking-wide text-y-ink-soft uppercase dark:text-y-light/70">
            Đang thực hiện
          </div>
          <div className="mt-1 text-2xl font-black text-y-ink dark:text-y-pastel">
            {activeCount}
          </div>
        </div>
        <div className="rounded-2xl border border-green-200 bg-green-50 p-4 dark:border-green-800/60 dark:bg-green-950/30">
          <div className="text-xs font-bold tracking-wide text-green-800 uppercase dark:text-green-300/80">
            Hoàn thành
          </div>
          <div className="mt-1 text-2xl font-black text-green-800 dark:text-green-300">
            {deliveredCount}
          </div>
        </div>
      </div>

      <section className="rounded-2xl border border-y-lemon bg-white p-4 shadow-[0_2px_12px_rgba(210,140,6,0.08)] sm:p-5 dark:border-y-sidebar-border dark:bg-y-sidebar">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-y-pastel pb-3.5 dark:border-y-sidebar-border">
          <div className="flex items-center gap-2">
            <History size={19} className="text-y-ochre dark:text-y-sunshine" />
            <h3 className="text-base font-extrabold text-y-ink sm:text-[17px] dark:text-y-pastel">
              Lịch sử chuyến giao
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 rounded-lg border border-y-lemon bg-y-pastel p-1 dark:border-y-sidebar-border dark:bg-y-sidebar-elevated">
              {(
                [
                  { key: 'ALL', label: 'Tất cả' },
                  { key: 'ACTIVE', label: 'Đang giao' },
                  { key: 'DELIVERED', label: 'Đã giao' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setFilter(opt.key)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                    filter === opt.key
                      ? 'bg-y-sunshine text-y-ink shadow-xs'
                      : 'text-y-ink-soft hover:text-y-ink dark:text-y-light/75 dark:hover:text-y-pastel'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-y-butter bg-y-pastel px-3 py-1.5 text-xs font-bold text-y-ink transition-colors hover:border-y-mustard hover:bg-y-light disabled:cursor-not-allowed disabled:opacity-55 dark:border-y-ochre/60 dark:bg-y-sidebar-elevated dark:text-y-lemon"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              {loading ? 'Đang tải...' : 'Làm mới'}
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-y-butter bg-y-pastel/75 px-5 py-10 text-center dark:border-y-ochre/40 dark:bg-y-sidebar-elevated/60">
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-y-butter bg-y-light text-y-ink dark:border-y-ochre/60 dark:bg-y-amber/20 dark:text-y-sunshine">
              <Package size={24} />
            </div>
            <h4 className="text-sm font-extrabold text-y-ink dark:text-y-lemon">
              {loading ? 'Đang tải lịch sử từ máy chủ...' : 'Chưa có chuyến giao nào'}
            </h4>
            <p className="max-w-xs text-xs text-y-ink-soft dark:text-y-light/75">
              {entries.length > 0
                ? 'Không có chuyến giao phù hợp bộ lọc hiện tại.'
                : 'Khi bạn nhận giao hoặc hoàn thành đơn ở Bảng điều phối, lịch sử sẽ đồng bộ trực tiếp từ hệ thống tại đây.'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filtered.map((entry) => {
              const stage = getHistoryStage(entry);
              const meta = STAGE_META[stage];
              const addrText = formatAddress(entry.deliveryAddress);

              return (
                <article
                  key={entry.deliveryId}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-y-lemon bg-white p-4 transition-colors hover:border-y-mustard sm:flex-row sm:items-center dark:border-y-sidebar-border dark:bg-y-sidebar-elevated/60 dark:hover:border-y-ochre"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-extrabold text-y-ink dark:text-y-pastel">
                        #{entry.orderId.slice(0, 8).toUpperCase()}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                      >
                        {stage === 'Delivered' && <CheckCircle2 size={11} />}
                        {meta.label}
                      </span>
                      {entry.isCodeLocked && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-800 dark:border-red-800/60 dark:bg-red-900/40 dark:text-red-200">
                          <AlertTriangle size={11} />
                          Mã bị khoá
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-xs text-y-ink-soft dark:text-y-light/65">
                        <Clock size={12} />
                        {formatDateTime(getHistoryTimestamp(entry))}
                      </span>
                    </div>

                    {addrText && (
                      <p className="flex items-start gap-1.5 text-xs text-y-ink/85 dark:text-y-pastel/85">
                        <MapPin
                          size={13}
                          className="mt-0.5 shrink-0 text-y-ochre dark:text-y-sunshine"
                        />
                        <span className="break-words">{addrText}</span>
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-y-ink-soft dark:text-y-light/75">
                      <span>
                        Thu hộ:{' '}
                        <strong className="font-extrabold text-y-ink dark:text-y-sunshine">
                          {formatVnd(entry.total)}
                        </strong>
                      </span>
                      {entry.codeFailedAttempts > 0 && stage !== 'Delivered' && (
                        <span className="text-red-700 dark:text-red-300">
                          Nhập sai mã: {entry.codeFailedAttempts}/5
                        </span>
                      )}
                    </div>
                  </div>

                  {stage !== 'Delivered' && (
                    <button
                      type="button"
                      onClick={() => onOpenOrder(entry.orderId)}
                      className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-y-sunshine to-y-golden px-3.5 py-2 text-xs font-extrabold whitespace-nowrap text-y-ink transition-all hover:from-y-golden hover:to-y-mustard"
                    >
                      Mở thao tác
                      <ArrowRight size={14} />
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
