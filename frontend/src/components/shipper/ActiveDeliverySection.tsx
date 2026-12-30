import {
  AlertTriangle,
  Check,
  CheckCircle2,
  MapPin,
  Package,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatAddress, type DeliveryHistoryItemDto } from '../../api';
import { formatVnd, getHistoryStage, getStatusMeta } from './shipperUtils';

interface ActiveDeliverySectionProps {
  activeOrderId: string;
  pickedUpOrderId: string | null;
  deliveryCode: string;
  isPickingUp: boolean;
  isConfirming: boolean;
  activeOrderCount: number;
  maxActiveOrders: number;
  deliveries?: DeliveryHistoryItemDto[];
  onOrderIdChange: (value: string) => void;
  onClearOrderId: () => void;
  onDeliveryCodeChange: (value: string) => void;
  onPickup: () => void;
  onConfirm: () => void;
}

export function ActiveDeliverySection({
  activeOrderId,
  pickedUpOrderId,
  deliveryCode,
  isPickingUp,
  isConfirming,
  activeOrderCount,
  maxActiveOrders,
  deliveries = [],
  onOrderIdChange,
  onClearOrderId,
  onDeliveryCodeChange,
  onPickup,
  onConfirm,
}: ActiveDeliverySectionProps) {
  const trimmedOrderId = activeOrderId.trim();
  const hasOrderId = trimmedOrderId.length > 0;
  const selectedMeta = deliveries.find((o) => o.orderId === trimmedOrderId);
  const isPickedUp =
    hasOrderId &&
    (pickedUpOrderId === trimmedOrderId ||
      (selectedMeta ? getHistoryStage(selectedMeta) === 'PickedUp' : false));
  const statusMeta = getStatusMeta(selectedMeta?.orderStatus);
  const inProgressOrders = deliveries
    .filter((o) => getHistoryStage(o) !== 'Delivered' && o.orderStatus !== 'Cancelled')
    .slice(0, maxActiveOrders);
  const selectedAddr = formatAddress(selectedMeta?.deliveryAddress);

  return (
    <section
      aria-label="Thao tác giao hàng"
      className="rounded-2xl border border-y-lemon bg-white p-4 shadow-[0_2px_12px_rgba(210,140,6,0.08)] sm:p-5 dark:border-y-sidebar-border dark:bg-y-sidebar"
    >
      {/* Header */}
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-y-pastel pb-3.5 dark:border-y-sidebar-border">
        <div className="flex min-w-0 items-center gap-2">
          <ShieldCheck size={19} className="shrink-0 text-y-ochre dark:text-y-sunshine" />
          <h3 className="text-base font-extrabold text-y-ink sm:text-[17px] dark:text-y-pastel">
            Thao tác giao hàng
          </h3>
        </div>
        <span className="rounded-full border border-y-butter bg-y-light px-2.5 py-0.5 text-[11px] font-bold text-y-ink dark:border-y-ochre/60 dark:bg-y-amber/25 dark:text-y-lemon">
          {activeOrderCount}/{maxActiveOrders} đơn đang giữ
        </span>
      </div>

      {/* Quick-switch active orders */}
      {inProgressOrders.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-y-ink-soft dark:text-y-light/70">
            Đang giữ:
          </span>
          {inProgressOrders.map((entry) => {
            const active = entry.orderId === trimmedOrderId;
            const stage = getHistoryStage(entry);
            return (
              <button
                key={entry.orderId}
                type="button"
                onClick={() => onOrderIdChange(entry.orderId)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-xs font-bold transition-colors ${
                  active
                    ? 'border-y-mustard bg-y-sunshine text-y-ink'
                    : 'border-y-lemon bg-y-pastel text-y-ink hover:bg-y-light dark:border-y-sidebar-border dark:bg-y-sidebar-elevated dark:text-y-light'
                }`}
              >
                <span>#{entry.orderId.slice(0, 8).toUpperCase()}</span>
                <span className="font-sans text-[10px] opacity-80">
                  {stage === 'PickedUp' ? '• Đã lấy' : '• Đã nhận'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Selected order summary banner */}
      {selectedMeta && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-y-butter bg-y-pastel px-3.5 py-2.5 dark:border-y-ochre/40 dark:bg-y-amber/15">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-xs font-extrabold text-y-ink dark:text-y-lemon">
                #{selectedMeta.orderId.slice(0, 8).toUpperCase()}
              </span>
              {statusMeta && (
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusMeta.badgeClass}`}
                >
                  {statusMeta.label}
                </span>
              )}
            </div>
            {selectedAddr && (
              <p className="mt-1 flex items-start gap-1 text-xs text-y-ink-soft dark:text-y-pastel/85">
                <MapPin size={13} className="mt-0.5 shrink-0 text-y-ochre dark:text-y-sunshine" />
                <span className="break-words">{selectedAddr}</span>
              </p>
            )}
          </div>
          <div className="text-right">
            <div className="text-[10px] font-bold text-y-ink-soft uppercase dark:text-y-lemon/70">
              Thu hộ
            </div>
            <div className="text-sm font-black text-y-ink dark:text-y-sunshine">
              {formatVnd(selectedMeta.total)}
            </div>
          </div>
        </div>
      )}

      {/* Code locked warning */}
      {selectedMeta?.isCodeLocked && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-200">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" />
          <span>
            Mã xác nhận 6 số đã bị khoá do nhập sai {selectedMeta.codeFailedAttempts} lần. Vui lòng liên hệ chủ quán hoặc quản trị viên để cấp lại mã mới.
          </span>
        </div>
      )}

      {/* 3-Step Workflow */}
      <div className="flex flex-col">
        {/* Step 1: Order ID */}
        <div className="grid grid-cols-[34px_minmax(0,1fr)] gap-3.5">
          <div className="flex flex-col items-center" aria-hidden="true">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-extrabold transition-all ${
                hasOrderId
                  ? 'border-green-600 bg-green-600 text-white'
                  : 'border-y-mustard bg-y-golden text-y-ink shadow-[0_0_0_4px_rgba(254,211,57,0.38)]'
              }`}
            >
              {hasOrderId ? <Check size={15} strokeWidth={3} /> : '1'}
            </span>
            <span
              className={`my-1.5 min-h-4 w-0.5 flex-1 rounded-full ${
                hasOrderId ? 'bg-green-300 dark:bg-green-700' : 'bg-y-lemon dark:bg-y-sidebar-border'
              }`}
            />
          </div>

          <div
            className={`mb-3.5 rounded-xl border p-3.5 transition-all ${
              hasOrderId
                ? 'border-y-lemon bg-white dark:border-y-sidebar-border dark:bg-y-sidebar-elevated/50'
                : 'border-y-butter bg-y-pastel shadow-[0_3px_10px_rgba(235,168,2,0.12)] dark:border-y-ochre/50 dark:bg-y-amber/15'
            }`}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="shipper-order-id"
                className="text-sm font-extrabold text-y-ink dark:text-y-pastel"
              >
                Bước 1: Order ID đang giao
              </label>
              {hasOrderId && (
                <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-bold text-green-800 dark:bg-green-900/40 dark:text-green-300">
                  Đã chọn
                </span>
              )}
            </div>
            <p className="mb-2.5 text-xs leading-relaxed text-y-ink-soft dark:text-y-light/75">
              Tự động điền khi bạn bấm &ldquo;Nhận giao&rdquo; ở danh sách bên trái hoặc chọn đơn đang giữ ở trên.
            </p>
            <div className="relative flex items-center">
              <input
                id="shipper-order-id"
                placeholder="Nhập hoặc dán Order ID..."
                value={activeOrderId}
                onChange={(e) => onOrderIdChange(e.target.value)}
                className="w-full rounded-xl border-[1.5px] border-y-lemon bg-white py-2.5 pr-10 pl-3.5 font-mono text-sm font-semibold text-y-ink transition-all focus:border-y-golden focus:ring-[3px] focus:ring-y-sunshine/35 focus:outline-none dark:border-y-sidebar-border dark:bg-y-sidebar-elevated dark:text-y-pastel"
              />
              {activeOrderId && (
                <button
                  type="button"
                  aria-label="Xoá Order ID"
                  title="Xoá nhanh"
                  onClick={onClearOrderId}
                  className="absolute right-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-y-pastel text-y-ink-soft transition-colors hover:bg-y-lemon hover:text-y-ink dark:bg-y-sidebar dark:text-y-light dark:hover:bg-y-ochre/30"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Step 2: Pickup */}
        <div className="grid grid-cols-[34px_minmax(0,1fr)] gap-3.5">
          <div className="flex flex-col items-center" aria-hidden="true">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-extrabold transition-all ${
                isPickedUp
                  ? 'border-green-600 bg-green-600 text-white'
                  : hasOrderId
                    ? 'border-y-mustard bg-y-golden text-y-ink shadow-[0_0_0_4px_rgba(254,211,57,0.38)]'
                    : 'border-y-lemon bg-y-light text-y-ink-soft dark:border-y-sidebar-border dark:bg-y-sidebar-elevated dark:text-y-light/60'
              }`}
            >
              {isPickedUp ? <Check size={15} strokeWidth={3} /> : '2'}
            </span>
            <span
              className={`my-1.5 min-h-4 w-0.5 flex-1 rounded-full ${
                isPickedUp ? 'bg-green-300 dark:bg-green-700' : 'bg-y-lemon dark:bg-y-sidebar-border'
              }`}
            />
          </div>

          <div
            className={`mb-3.5 rounded-xl border p-3.5 transition-all ${
              isPickedUp
                ? 'border-y-lemon bg-white dark:border-y-sidebar-border dark:bg-y-sidebar-elevated/50'
                : hasOrderId
                  ? 'border-y-butter bg-y-pastel shadow-[0_3px_10px_rgba(235,168,2,0.12)] dark:border-y-ochre/50 dark:bg-y-amber/15'
                  : 'border-y-pastel bg-y-cream dark:border-y-sidebar-border dark:bg-y-sidebar-elevated/40'
            }`}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-sm font-extrabold text-y-ink dark:text-y-pastel">
                Bước 2: Lấy hàng tại quán
              </span>
              {isPickedUp && (
                <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-bold text-green-800 dark:bg-green-900/40 dark:text-green-300">
                  Đã lấy hàng
                </span>
              )}
            </div>
            <p className="mb-2.5 text-xs leading-relaxed text-y-ink-soft dark:text-y-light/75">
              Xác nhận sau khi nhận đủ món từ quán (đơn cần ở trạng thái Sẵn sàng lấy) để hệ thống gửi mã 6 số cho khách.
            </p>
            <button
              type="button"
              disabled={!hasOrderId || isPickingUp}
              onClick={onPickup}
              className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-[1.5px] px-4 py-3 text-[15px] font-extrabold transition-all active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55 ${
                isPickedUp
                  ? 'border-green-300 bg-green-100 text-green-800 hover:bg-green-200 dark:border-green-700 dark:bg-green-900/40 dark:text-green-200'
                  : 'border-y-ochre bg-y-light text-y-ink hover:border-y-mustard hover:bg-y-sunshine dark:border-y-ochre dark:bg-y-amber/20 dark:text-y-lemon dark:hover:bg-y-golden dark:hover:text-y-ink'
              }`}
            >
              <Package size={17} />
              {isPickingUp ? 'Đang xác nhận...' : 'Đã lấy hàng tại quán (Pickup)'}
            </button>
          </div>
        </div>

        {/* Step 3: 6-digit Confirmation */}
        <div className="grid grid-cols-[34px_minmax(0,1fr)] gap-3.5">
          <div className="flex flex-col items-center" aria-hidden="true">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-extrabold transition-all ${
                isPickedUp
                  ? 'border-y-mustard bg-y-golden text-y-ink shadow-[0_0_0_4px_rgba(254,211,57,0.38)]'
                  : 'border-y-lemon bg-y-light text-y-ink-soft dark:border-y-sidebar-border dark:bg-y-sidebar-elevated dark:text-y-light/60'
              }`}
            >
              3
            </span>
          </div>

          <div
            className={`rounded-xl border p-3.5 transition-all ${
              isPickedUp
                ? 'border-y-butter bg-y-pastel shadow-[0_3px_10px_rgba(235,168,2,0.12)] dark:border-y-ochre/50 dark:bg-y-amber/15'
                : 'border-y-pastel bg-y-cream dark:border-y-sidebar-border dark:bg-y-sidebar-elevated/40'
            }`}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="shipper-otp-code"
                className="text-sm font-extrabold text-y-ink dark:text-y-pastel"
              >
                Bước 3: Xác nhận đã giao
              </label>
            </div>

            <div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold text-y-ink-soft dark:text-y-light/75">
              <span>Mã xác nhận 6 số từ khách hàng</span>
              <span className="rounded-md border border-y-lemon bg-y-light px-1.5 py-0.5 font-mono font-extrabold text-y-ink dark:border-y-ochre/50 dark:bg-y-amber/25 dark:text-y-lemon">
                {deliveryCode.length}/6
              </span>
            </div>

            <input
              id="shipper-otp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="••••••"
              value={deliveryCode}
              onChange={(e) =>
                onDeliveryCodeChange(e.target.value.replace(/\D/g, '').slice(0, 6))
              }
              className="mb-3 w-full rounded-xl border-2 border-y-butter bg-white px-4 py-3 text-center indent-[0.32em] font-mono text-2xl font-black tracking-[0.32em] text-y-ink transition-all placeholder:font-bold placeholder:text-y-lemon focus:border-y-golden focus:bg-y-cream focus:ring-4 focus:ring-y-sunshine/40 focus:outline-none sm:indent-[0.42em] sm:text-[1.75rem] sm:tracking-[0.42em] dark:border-y-ochre/70 dark:bg-y-sidebar-elevated dark:text-y-sunshine dark:placeholder:text-y-sidebar-border"
            />

            <button
              type="button"
              disabled={
                !hasOrderId ||
                deliveryCode.length !== 6 ||
                isConfirming ||
                Boolean(selectedMeta?.isCodeLocked)
              }
              onClick={onConfirm}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-y-sunshine to-y-golden px-4 py-3 text-[15px] font-extrabold text-y-ink shadow-[0_3px_10px_rgba(217,154,13,0.32)] transition-all hover:from-y-golden hover:to-y-mustard hover:shadow-[0_5px_14px_rgba(210,140,6,0.38)] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55"
            >
              <CheckCircle2 size={18} />
              {isConfirming ? 'Đang xác nhận...' : 'Xác nhận đã giao'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
