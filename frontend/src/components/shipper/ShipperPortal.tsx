import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bike,
  CheckCircle2,
  Clock,
  History,
  Info,
  LogOut,
  Menu,
  Moon,
  Package,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import {
  deliveryApi,
  type DeliveryHistoryItemDto,
  type ShipperProfileDto,
} from '../../api';
import { ActiveDeliverySection } from './ActiveDeliverySection';
import { AvailableOrdersSection } from './AvailableOrdersSection';
import { DeliveryHistorySection } from './DeliveryHistorySection';
import { getHistoryStage, getInitials, type AvailableOrder } from './shipperUtils';

type ShipperNavKey = 'dispatch' | 'active' | 'history';

interface ShipperPortalProps {
  user: { id: string; role: string; email?: string | null };
  onLogout: () => void;
}

const DARK_KEY = 'foodhub_shipper_dark';

const NAV_ITEMS: {
  key: ShipperNavKey;
  label: string;
  description: string;
  icon: typeof Bike;
}[] = [
  {
    key: 'dispatch',
    label: 'Bảng điều phối',
    description: 'Nhận đơn & thao tác nhanh',
    icon: Bike,
  },
  {
    key: 'active',
    label: 'Thao tác giao hàng',
    description: 'Lấy hàng & mã 6 số',
    icon: ShieldCheck,
  },
  {
    key: 'history',
    label: 'Lịch sử chuyến',
    description: 'Đồng bộ từ máy chủ',
    icon: History,
  },
];

export function ShipperPortal({ user, onLogout }: ShipperPortalProps) {
  const [section, setSection] = useState<ShipperNavKey>('dispatch');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem(DARK_KEY) === '1');

  const [profile, setProfile] = useState<ShipperProfileDto | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [availableOrders, setAvailableOrders] = useState<AvailableOrder[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [history, setHistory] = useState<DeliveryHistoryItemDto[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [acceptingOrderId, setAcceptingOrderId] = useState<string | null>(null);

  const [activeOrderId, setActiveOrderId] = useState('');
  const [pickedUpOrderId, setPickedUpOrderId] = useState<string | null>(null);
  const [isPickingUp, setIsPickingUp] = useState(false);
  const [deliveryCode, setDeliveryCode] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);

  const [notice, setNotice] = useState<{
    type: 'success' | 'error' | 'info';
    msg: string;
  } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem(DARK_KEY, dark ? '1' : '0');
    return () => {
      document.documentElement.classList.remove('dark');
    };
  }, [dark]);

  const notify = useCallback((type: 'success' | 'error' | 'info', msg: string) => {
    setNotice({ type, msg });
    window.setTimeout(() => {
      setNotice((cur) => (cur?.msg === msg ? null : cur));
    }, 4500);
  }, []);

  const loadProfile = useCallback(async () => {
    setLoadingProfile(true);
    try {
      const data = await deliveryApi.getShipperProfile();
      setProfile(data);
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Không thể tải trạng thái tài xế'
      );
    } finally {
      setLoadingProfile(false);
    }
  }, [notify]);

  const loadAvailable = useCallback(async () => {
    setIsLoadingOrders(true);
    try {
      const data = await deliveryApi.available();
      const items = Array.isArray(data) ? data : data?.items || [];
      setAvailableOrders(items);
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Không thể tải danh sách đơn hàng'
      );
    } finally {
      setIsLoadingOrders(false);
    }
  }, [notify]);

  const loadHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    try {
      const data = await deliveryApi.history();
      const items = Array.isArray(data) ? data : [];
      setHistory(items);

      // Auto-select latest in-progress delivery when reopening the portal
      setActiveOrderId((cur) => {
        if (cur.trim()) return cur;
        const latestActive = items.find((item) => getHistoryStage(item) !== 'Delivered');
        if (!latestActive) return '';
        if (getHistoryStage(latestActive) === 'PickedUp') {
          setPickedUpOrderId(latestActive.orderId);
        }
        return latestActive.orderId;
      });
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Không thể tải lịch sử giao hàng'
      );
    } finally {
      setIsLoadingHistory(false);
    }
  }, [notify]);

  const syncAll = useCallback(async () => {
    await Promise.all([loadProfile(), loadAvailable(), loadHistory()]);
  }, [loadProfile, loadAvailable, loadHistory]);

  useEffect(() => {
    void syncAll();
  }, [syncAll]);

  const isOnline = profile?.isAvailable ?? false;
  const maxActiveOrders = profile?.maxActiveOrders ?? 2;
  const inProgressCount = history.filter((item) => getHistoryStage(item) !== 'Delivered').length;
  const activeOrderCount = profile?.activeOrderCount ?? inProgressCount;

  async function toggleAvailability(isAvailable: boolean) {
    if (isTogglingStatus || loadingProfile || isOnline === isAvailable) return;
    setIsTogglingStatus(true);
    try {
      const res = await deliveryApi.setShipperAvailability(isAvailable);
      const nextState =
        typeof res?.isAvailable === 'boolean' ? res.isAvailable : isAvailable;
      setProfile((prev) =>
        prev
          ? { ...prev, isAvailable: nextState }
          : {
              shipperId: '',
              userId: user.id,
              isAvailable: nextState,
              activeOrderCount: inProgressCount,
              maxActiveOrders: 2,
            }
      );
      notify(
        'success',
        nextState
          ? 'Đã bật trạng thái sẵn sàng nhận đơn'
          : 'Đã chuyển sang trạng thái tạm nghỉ'
      );
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Không thể cập nhật trạng thái tài xế'
      );
    } finally {
      setIsTogglingStatus(false);
    }
  }

  async function handleAccept(order: AvailableOrder) {
    const orderId = order.orderId || order.id || '';
    if (!orderId || acceptingOrderId) return;
    setAcceptingOrderId(orderId);
    try {
      await deliveryApi.accept(orderId);
      setActiveOrderId(orderId);
      setPickedUpOrderId(null);
      setDeliveryCode('');
      notify('success', 'Đã nhận đơn giao hàng! Hãy di chuyển đến quán để lấy hàng.');
      void syncAll();
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Không thể nhận đơn hàng này'
      );
    } finally {
      setAcceptingOrderId(null);
    }
  }

  async function handlePickup() {
    const orderId = activeOrderId.trim();
    if (!orderId || isPickingUp) return;
    setIsPickingUp(true);
    try {
      await deliveryApi.pickup(orderId);
      setPickedUpOrderId(orderId);
      notify('success', 'Đã xác nhận lấy hàng tại quán (đã sinh mã 6 số cho khách)');
      void loadHistory();
      void loadProfile();
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Không thể xác nhận lấy hàng'
      );
    } finally {
      setIsPickingUp(false);
    }
  }

  async function handleConfirm() {
    const orderId = activeOrderId.trim();
    const code = deliveryCode.trim();
    if (!orderId || !code) {
      notify('error', 'Nhập Order ID và mã xác nhận 6 số từ khách hàng');
      return;
    }
    if (code.length !== 6) {
      notify('error', 'Mã xác nhận phải gồm đúng 6 chữ số');
      return;
    }
    if (isConfirming) return;
    setIsConfirming(true);
    try {
      await deliveryApi.confirm(orderId, code);
      notify('success', 'Giao hàng thành công! Tuyệt vời.');
      setDeliveryCode('');
      setPickedUpOrderId(null);
      setActiveOrderId('');
      void syncAll();
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Mã xác nhận không hợp lệ'
      );
      // Reload history so failed attempts / locked status update immediately
      void loadHistory();
    } finally {
      setIsConfirming(false);
    }
  }

  function handleOrderIdChange(value: string) {
    setActiveOrderId(value);
    const trimmed = value.trim();
    const match = history.find((item) => item.orderId === trimmed);
    if (match && getHistoryStage(match) === 'PickedUp') {
      setPickedUpOrderId(trimmed);
    } else if (pickedUpOrderId && trimmed !== pickedUpOrderId) {
      setPickedUpOrderId(null);
    }
  }

  function handleClearOrderId() {
    setActiveOrderId('');
    setPickedUpOrderId(null);
    setDeliveryCode('');
  }

  function handleOpenOrderFromHistory(orderId: string) {
    handleOrderIdChange(orderId);
    setSection('active');
  }

  const activeNavMeta = NAV_ITEMS.find((item) => item.key === section) ?? NAV_ITEMS[0];
  const toggleDisabled = isTogglingStatus || loadingProfile;

  function renderSidebarContent(closeAfterClick = false) {
    return (
      <div className="flex h-full flex-col">
        {/* Brand */}
        <div className="flex items-center justify-between gap-2 border-b border-y-sidebar-border px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-y-sunshine to-y-golden text-y-ink shadow-[0_4px_12px_rgba(252,196,21,0.35)]">
              <Bike size={22} strokeWidth={2.3} />
            </div>
            <div>
              <div className="text-base leading-tight font-extrabold tracking-tight text-y-pastel">
                FoodHub
              </div>
              <div className="text-[11px] font-semibold text-y-sunshine">
                Cổng Tài xế (Shipper)
              </div>
            </div>
          </div>
          {closeAfterClick && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="cursor-pointer rounded-lg p-1.5 text-y-light/70 hover:bg-y-sidebar-elevated hover:text-y-pastel"
              aria-label="Đóng menu"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Driver live status summary */}
        <div className="px-3 pt-3">
          <div
            className={`rounded-xl border px-3 py-2.5 ${
              isOnline
                ? 'border-y-ochre/50 bg-y-amber/15'
                : 'border-y-sidebar-border bg-y-sidebar-elevated'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                {!loadingProfile && isOnline && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
                )}
                <span
                  className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                    loadingProfile
                      ? 'bg-y-butter'
                      : isOnline
                        ? 'bg-green-500'
                        : 'bg-stone-500'
                  }`}
                />
              </span>
              <span className="text-xs font-bold text-y-pastel">
                {loadingProfile
                  ? 'Đang đồng bộ...'
                  : isOnline
                    ? 'Đang trực tuyến'
                    : 'Đang tạm nghỉ'}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1 text-[11px] text-y-light/70">
              <Package size={12} className="text-y-sunshine" />
              <span>
                Đang giữ {activeOrderCount}/{maxActiveOrders} đơn
              </span>
            </div>
          </div>
        </div>

        {/* Nav items */}
        <nav className="flex flex-1 flex-col gap-1 p-3" aria-label="Điều hướng tài xế">
          <div className="mb-1 px-2.5 text-[10px] font-bold tracking-wider text-y-butter/50 uppercase">
            Chức năng
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setSection(item.key);
                  if (closeAfterClick) setMobileMenuOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-y-sunshine ${
                  active
                    ? 'bg-gradient-to-r from-y-sunshine to-y-golden text-y-ink shadow-[0_4px_12px_rgba(252,196,21,0.3)]'
                    : 'text-y-light/85 hover:bg-y-sidebar-elevated hover:text-y-pastel'
                }`}
              >
                <Icon size={18} className="shrink-0" strokeWidth={active ? 2.4 : 2} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">{item.label}</div>
                  <div
                    className={`truncate text-[11px] ${
                      active ? 'text-y-ink/75' : 'text-y-light/55'
                    }`}
                  >
                    {item.description}
                  </div>
                </div>
                {item.key === 'dispatch' && availableOrders.length > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                      active
                        ? 'bg-y-ink/15 text-y-ink'
                        : 'bg-y-golden/20 text-y-sunshine'
                    }`}
                  >
                    {availableOrders.length}
                  </span>
                )}
                {item.key === 'active' && activeOrderCount > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                      active
                        ? 'bg-y-ink/15 text-y-ink'
                        : 'bg-y-sidebar-elevated text-y-lemon'
                    }`}
                  >
                    {activeOrderCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom user box */}
        <div className="border-t border-y-sidebar-border p-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-y-sidebar-elevated p-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-y-sunshine text-xs font-extrabold text-y-ink">
              {getInitials(user.email || user.id)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-bold text-y-pastel">
                {user.email || `Tài xế ${user.id.slice(0, 6)}`}
              </div>
              <div className="text-[11px] text-y-butter/70">Tài khoản Shipper</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="mt-2 flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-y-light/80 transition-colors hover:bg-y-sidebar-elevated hover:text-y-sunshine"
          >
            <LogOut size={16} />
            Đăng xuất
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-y-cream text-y-ink dark:bg-[#16120c] dark:text-y-pastel">
      {/* Desktop sidebar */}
      <aside className="hidden w-[256px] shrink-0 border-r border-y-sidebar-border bg-y-sidebar text-y-pastel lg:sticky lg:top-0 lg:block lg:h-screen">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[264px] border-r border-y-sidebar-border bg-y-sidebar text-y-pastel shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Topbar */}
        <header className="sticky top-0 z-30 flex min-h-[64px] flex-wrap items-center justify-between gap-3 border-b border-y-lemon bg-white/95 px-4 py-2.5 backdrop-blur lg:px-6 dark:border-y-sidebar-border dark:bg-y-sidebar/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Mở menu điều hướng"
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-y-butter bg-y-pastel text-y-ink lg:hidden dark:border-y-sidebar-border dark:bg-y-sidebar-elevated dark:text-y-sunshine"
            >
              <Menu size={18} />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base leading-tight font-extrabold text-y-ink sm:text-lg dark:text-y-pastel">
                {activeNavMeta.label}
              </h1>
              <p className="hidden truncate text-xs text-y-ink-soft sm:block dark:text-y-light/65">
                {activeNavMeta.description} · FoodHub Driver
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Compact segmented availability toggle */}
            <div
              role="group"
              aria-label="Chuyển trạng thái nhận đơn"
              className="inline-flex items-center gap-0.5 rounded-xl border border-y-butter bg-y-light p-0.5 dark:border-y-sidebar-border dark:bg-y-sidebar-elevated"
            >
              <button
                type="button"
                disabled={toggleDisabled}
                aria-pressed={isOnline}
                onClick={() => void toggleAvailability(true)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-[9px] px-2.5 py-1.5 text-xs font-bold transition-all disabled:cursor-wait disabled:opacity-65 sm:px-3 ${
                  !loadingProfile && isOnline
                    ? 'bg-y-golden text-y-ink shadow-xs'
                    : 'text-y-ink-soft hover:bg-y-lemon dark:text-y-light/75'
                }`}
              >
                <Bike size={13} />
                <span className="hidden sm:inline">Sẵn sàng</span>
              </button>
              <button
                type="button"
                disabled={toggleDisabled}
                aria-pressed={!isOnline}
                onClick={() => void toggleAvailability(false)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-[9px] px-2.5 py-1.5 text-xs font-bold transition-all disabled:cursor-wait disabled:opacity-65 sm:px-3 ${
                  !loadingProfile && !isOnline
                    ? 'bg-y-sidebar text-y-pastel shadow-xs dark:bg-y-ochre dark:text-y-ink'
                    : 'text-y-ink-soft hover:bg-y-lemon dark:text-y-light/75'
                }`}
              >
                <Clock size={13} />
                <span className="hidden sm:inline">Tạm nghỉ</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setDark((prev) => !prev)}
              aria-label={dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              title={dark ? 'Chế độ sáng' : 'Chế độ tối'}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-y-lemon bg-y-cream text-y-ink transition-colors hover:border-y-mustard hover:bg-y-light dark:border-y-sidebar-border dark:bg-y-sidebar-elevated dark:text-y-sunshine"
            >
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <span className="hidden items-center gap-1.5 rounded-full border border-y-butter bg-y-light px-2.5 py-1 text-xs font-bold text-y-ink md:inline-flex dark:border-y-ochre/60 dark:bg-y-amber/20 dark:text-y-lemon">
              <span
                className={`h-2 w-2 rounded-full ${
                  loadingProfile ? 'bg-y-ochre' : isOnline ? 'bg-green-600' : 'bg-stone-500'
                }`}
              />
              Shipper
            </span>

            <button
              type="button"
              onClick={onLogout}
              className="hidden cursor-pointer items-center gap-1.5 rounded-lg border border-y-lemon bg-white px-3 py-1.5 text-xs font-bold text-y-ink transition-colors hover:border-y-mustard hover:bg-y-pastel sm:inline-flex dark:border-y-sidebar-border dark:bg-y-sidebar-elevated dark:text-y-pastel dark:hover:border-y-ochre"
            >
              <LogOut size={14} />
              Đăng xuất
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-5 p-4 lg:p-6">
          {/* Status Hero Banner on Dispatch view */}
          {section === 'dispatch' && (
            <section
              aria-label="Tổng quan trạng thái tài xế"
              className="flex flex-col items-stretch justify-between gap-4 rounded-2xl border border-y-butter border-t-4 border-t-y-golden bg-gradient-to-br from-y-pastel via-y-cream to-white p-4 shadow-[0_4px_16px_rgba(235,168,2,0.14)] sm:flex-row sm:flex-wrap sm:items-center sm:p-5 dark:border-y-ochre/50 dark:from-y-sidebar-elevated dark:via-y-sidebar dark:to-y-sidebar"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div
                  aria-hidden="true"
                  className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-y-sunshine to-y-golden text-y-ink shadow-[0_4px_12px_rgba(252,196,21,0.4)]"
                >
                  <Bike size={28} strokeWidth={2.2} />
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-lg font-extrabold tracking-tight text-y-ink dark:text-y-pastel">
                      Trạng thái tài xế
                    </strong>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-y-butter bg-y-light px-2.5 py-0.5 text-xs font-bold text-y-ink dark:border-y-ochre/60 dark:bg-y-amber/20 dark:text-y-lemon">
                      <Package size={13} className="text-y-ochre dark:text-y-sunshine" />
                      {activeOrderCount}/{maxActiveOrders} đơn (Tối đa {maxActiveOrders} cùng lúc)
                    </span>
                  </div>
                  <div
                    role="status"
                    className={`inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold sm:text-[13px] ${
                      loadingProfile
                        ? 'border-y-butter bg-y-light text-y-ink dark:border-y-ochre/50 dark:bg-y-amber/20 dark:text-y-lemon'
                        : isOnline
                          ? 'border-green-300 bg-green-100 text-green-900 dark:border-green-700/60 dark:bg-green-900/40 dark:text-green-200'
                          : 'border-stone-300 bg-stone-100 text-stone-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                    }`}
                  >
                    <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                      {!loadingProfile && isOnline && (
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-75" />
                      )}
                      <span
                        className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                          loadingProfile
                            ? 'bg-y-ochre'
                            : isOnline
                              ? 'bg-green-600'
                              : 'bg-stone-500'
                        }`}
                      />
                    </span>
                    <span>
                      {loadingProfile
                        ? 'Đang đồng bộ trạng thái tài xế...'
                        : isOnline
                          ? 'Đang trực tuyến – Sẵn sàng nhận đơn'
                          : 'Đang tạm nghỉ'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid w-full grid-cols-2 gap-1 rounded-xl border border-y-butter bg-y-light p-1 sm:inline-flex sm:w-auto sm:items-center dark:border-y-sidebar-border dark:bg-y-sidebar-elevated">
                <button
                  type="button"
                  disabled={toggleDisabled}
                  aria-pressed={isOnline}
                  onClick={() => void toggleAvailability(true)}
                  className={`inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] px-2.5 py-2.5 text-xs font-extrabold transition-all disabled:cursor-wait disabled:opacity-65 sm:px-4 sm:py-2 sm:text-sm ${
                    !loadingProfile && isOnline
                      ? 'bg-gradient-to-b from-y-sunshine to-y-golden text-y-ink shadow-[0_2px_8px_rgba(217,154,13,0.35)]'
                      : 'bg-transparent text-y-ink-soft hover:bg-y-lemon dark:text-y-light/75'
                  }`}
                >
                  <Bike size={15} />
                  Sẵn sàng nhận đơn
                </button>
                <button
                  type="button"
                  disabled={toggleDisabled}
                  aria-pressed={!isOnline}
                  onClick={() => void toggleAvailability(false)}
                  className={`inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] px-2.5 py-2.5 text-xs font-extrabold transition-all disabled:cursor-wait disabled:opacity-65 sm:px-4 sm:py-2 sm:text-sm ${
                    !loadingProfile && !isOnline
                      ? 'bg-y-sidebar text-y-pastel shadow-[0_2px_8px_rgba(31,25,16,0.28)] dark:bg-y-ochre dark:text-y-ink'
                      : 'bg-transparent text-y-ink-soft hover:bg-y-lemon dark:text-y-light/75'
                  }`}
                >
                  <Clock size={15} />
                  Tạm nghỉ
                </button>
              </div>
            </section>
          )}

          {/* Notice Banner */}
          {notice && (
            <div
              role="alert"
              className={`relative flex items-center gap-2.5 rounded-xl border px-4 py-3 pr-10 text-sm font-medium ${
                notice.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-200'
                  : notice.type === 'success'
                    ? 'border-green-200 bg-green-50 text-green-800 dark:border-green-800/60 dark:bg-green-950/40 dark:text-green-200'
                    : 'border-y-butter bg-y-light text-y-ink dark:border-y-ochre/60 dark:bg-y-amber/20 dark:text-y-lemon'
              }`}
            >
              {notice.type === 'error' ? (
                <AlertCircle size={17} className="shrink-0" />
              ) : notice.type === 'success' ? (
                <CheckCircle2 size={17} className="shrink-0" />
              ) : (
                <Info size={17} className="shrink-0" />
              )}
              <span>{notice.msg}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Đóng thông báo"
                className="absolute top-2.5 right-2.5 cursor-pointer rounded p-0.5 opacity-70 hover:opacity-100"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Section Views */}
          {section === 'dispatch' && (
            <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1.15fr_1fr]">
              <AvailableOrdersSection
                orders={availableOrders}
                loading={isLoadingOrders}
                isOnline={isOnline}
                acceptingOrderId={acceptingOrderId}
                activeOrderId={activeOrderId}
                onRefresh={() => void syncAll()}
                onAccept={(order) => void handleAccept(order)}
              />
              <ActiveDeliverySection
                activeOrderId={activeOrderId}
                pickedUpOrderId={pickedUpOrderId}
                deliveryCode={deliveryCode}
                isPickingUp={isPickingUp}
                isConfirming={isConfirming}
                activeOrderCount={activeOrderCount}
                maxActiveOrders={maxActiveOrders}
                deliveries={history}
                onOrderIdChange={handleOrderIdChange}
                onClearOrderId={handleClearOrderId}
                onDeliveryCodeChange={setDeliveryCode}
                onPickup={() => void handlePickup()}
                onConfirm={() => void handleConfirm()}
              />
            </div>
          )}

          {section === 'active' && (
            <div className="mx-auto w-full max-w-2xl">
              <ActiveDeliverySection
                activeOrderId={activeOrderId}
                pickedUpOrderId={pickedUpOrderId}
                deliveryCode={deliveryCode}
                isPickingUp={isPickingUp}
                isConfirming={isConfirming}
                activeOrderCount={activeOrderCount}
                maxActiveOrders={maxActiveOrders}
                deliveries={history}
                onOrderIdChange={handleOrderIdChange}
                onClearOrderId={handleClearOrderId}
                onDeliveryCodeChange={setDeliveryCode}
                onPickup={() => void handlePickup()}
                onConfirm={() => void handleConfirm()}
              />
            </div>
          )}

          {section === 'history' && (
            <DeliveryHistorySection
              entries={history}
              loading={isLoadingHistory}
              onRefresh={() => void loadHistory()}
              onOpenOrder={handleOpenOrderFromHistory}
            />
          )}
        </main>
      </div>
    </div>
  );
}
