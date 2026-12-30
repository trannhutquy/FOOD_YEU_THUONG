import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  LogOut,
  Menu,
  Moon,
  PackageCheck,
  ShoppingBag,
  Star,
  Sun,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  orderApi,
  restaurantApi,
  reviewApi,
  type OrderDetailsDto,
  type RestaurantDto,
  type ReviewDto,
} from '@/api';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getInitials, loadRecentOrders, saveRecentOrder, type RecentOrderEntry } from './customerUtils';
import foodYeuThuongLogo from '@/assets/food-yeu-thuong-logo.jpg';
import { ExploreSection } from './ExploreSection';
import { MyReviewsSection } from './MyReviewsSection';
import { OrderTrackingSection } from './OrderTrackingSection';

type CustomerNavKey = 'explore' | 'orders' | 'reviews';

interface CustomerPortalProps {
  user: { id: string; role: string; email?: string | null };
  onLogout: () => void;
}

const DARK_KEY = 'foodhub_theme_dark';

const NAV_ITEMS: { key: CustomerNavKey; label: string; description: string; icon: typeof UtensilsCrossed }[] = [
  { key: 'explore', label: 'Đặt món', description: 'Chọn quán & đặt hàng', icon: UtensilsCrossed },
  { key: 'orders', label: 'Theo dõi đơn', description: 'Mã 6 số & tiến trình', icon: PackageCheck },
  { key: 'reviews', label: 'Đánh giá của tôi', description: 'Lịch sử & chỉnh sửa', icon: Star },
];

export function CustomerPortal({ user, onLogout }: CustomerPortalProps) {
  const [section, setSection] = useState<CustomerNavKey>('explore');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem(DARK_KEY) === '1');

  const [restaurants, setRestaurants] = useState<RestaurantDto[]>([]);
  const [loadingRestaurants, setLoadingRestaurants] = useState(true);
  const [cartCount, setCartCount] = useState(0);

  const [recentOrders, setRecentOrders] = useState<RecentOrderEntry[]>(() => loadRecentOrders(user.id));
  const [activeOrder, setActiveOrder] = useState<OrderDetailsDto | null>(null);

  const [myReviews, setMyReviews] = useState<ReviewDto[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; msg: string } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem(DARK_KEY, dark ? '1' : '0');
  }, [dark]);

  const notify = useCallback((type: 'success' | 'error' | 'info', msg: string) => {
    setNotice({ type, msg });
    window.setTimeout(() => {
      setNotice((cur) => (cur?.msg === msg ? null : cur));
    }, 4500);
  }, []);

  const loadRestaurants = useCallback(async () => {
    setLoadingRestaurants(true);
    try {
      const data = await restaurantApi.list();
      setRestaurants(Array.isArray(data) ? data : []);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Không tải được danh sách nhà hàng.');
    } finally {
      setLoadingRestaurants(false);
    }
  }, [notify]);

  const loadMyReviews = useCallback(async () => {
    setLoadingReviews(true);
    try {
      const data = await reviewApi.myReviews();
      setMyReviews(Array.isArray(data) ? data : []);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Không tải được danh sách đánh giá.');
    } finally {
      setLoadingReviews(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadRestaurants();
    void loadMyReviews();
  }, [loadRestaurants, loadMyReviews]);

  function handleOrderSaved(order: OrderDetailsDto, restaurantName?: string) {
    setActiveOrder(order);
    const updated = saveRecentOrder(user.id, {
      id: order.id,
      restaurantName: restaurantName || restaurants.find((r) => r.id === order.restaurantId)?.name,
      total: order.total,
      status: order.status,
    });
    setRecentOrders(updated);
  }

  function handleOrderCreated(order: OrderDetailsDto, restaurantName: string) {
    handleOrderSaved(order, restaurantName);
    setSection('orders');
  }

  async function handleOpenOrderFromReview(orderId: string) {
    setSection('orders');
    try {
      const data = await orderApi.get(orderId);
      handleOrderSaved(data);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Không tải được chi tiết đơn hàng.');
    }
  }

  const activeNavMeta = NAV_ITEMS.find((n) => n.key === section) ?? NAV_ITEMS[0];

  function renderSidebarContent(closeAfterClick = false) {
    return (
      <div className="flex h-full flex-col">
        {/* Brand */}
        <div className="flex items-center justify-between gap-2 border-b border-sidebar-border px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-0.5 shadow-sm">
              <img
                src={foodYeuThuongLogo}
                alt="Food Yêu Thương"
                className="size-full object-contain"
              />
            </div>
            <div>
              <div className="text-lead leading-tight font-bold text-sidebar-foreground dark:text-white">FoodHub</div>
              <div className="text-micro text-sidebar-foreground/75">Cổng Khách hàng</div>
            </div>
          </div>
          {closeAfterClick && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-md p-1 text-sidebar-foreground hover:bg-black/10 dark:hover:bg-white/10"
              aria-label="Đóng menu"
            >
              <X className="size-5" />
            </button>
          )}
        </div>

        {/* Nav items */}
        <nav className="flex flex-1 flex-col gap-1 p-3" aria-label="Điều hướng khách hàng">
          <div className="mb-1 px-2.5 text-micro font-semibold uppercase tracking-wider text-sidebar-foreground/60">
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
                className={cn(
                  'flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                  active
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-sm'
                    : 'text-sidebar-foreground hover:bg-white/45 dark:hover:bg-white/10'
                )}
              >
                <Icon className="size-[18px] shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-control font-semibold">{item.label}</div>
                  <div className="truncate text-micro opacity-75">{item.description}</div>
                </div>
                {item.key === 'explore' && cartCount > 0 && (
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-micro font-bold',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-white text-brand-brick dark:bg-brand-turmeric dark:text-brand-turmeric-foreground'
                    )}
                  >
                    {cartCount}
                  </span>
                )}
                {item.key === 'reviews' && myReviews.length > 0 && (
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-micro font-semibold',
                      active
                        ? 'bg-primary/20 text-sidebar-accent-foreground'
                        : 'bg-white/50 text-sidebar-foreground dark:bg-white/15'
                    )}
                  >
                    {myReviews.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom user box */}
        <div className="border-t border-sidebar-border p-3">
          <div className="flex items-center gap-2.5 rounded-lg bg-white/55 p-2.5 dark:bg-white/10">
            <Avatar className="size-8 border border-sidebar-border">
              <AvatarFallback className="border-none bg-sidebar-primary text-sidebar-primary-foreground">
                {getInitials(user.email || user.id)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="truncate text-body font-semibold text-sidebar-foreground dark:text-white">
                {user.email || `Khách ${user.id.slice(0, 6)}`}
              </div>
              <div className="text-micro text-sidebar-foreground/75">Tài khoản Khách hàng</div>
            </div>
          </div>
          <Button
            variant="ghost"
            className="mt-2 w-full justify-start text-sidebar-foreground hover:bg-white/45 hover:text-foreground dark:hover:bg-white/10 dark:hover:text-white"
            onClick={onLogout}
          >
            <LogOut className="size-4" />
            Đăng xuất
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-frame text-foreground">
      {/* Desktop sidebar */}
      <aside className="hidden w-[256px] shrink-0 bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:block lg:h-screen">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-overlay flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[264px] bg-sidebar text-sidebar-foreground shadow-lg">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-chrome flex h-[62px] items-center justify-between gap-3 border-b bg-card/95 px-4 backdrop-blur lg:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon-sm"
              className="lg:hidden"
              aria-label="Mở menu điều hướng"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu />
            </Button>
            <div>
              <h1 className="text-title leading-tight font-bold text-foreground">
                {activeNavMeta.label}
              </h1>
              <p className="hidden text-meta text-muted-foreground sm:block">
                {activeNavMeta.description}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {cartCount > 0 && section !== 'explore' && (
              <Button variant="secondary" size="sm" onClick={() => setSection('explore')}>
                <ShoppingBag className="size-3.5 text-primary" />
                Giỏ hàng ({cartCount})
              </Button>
            )}
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              onClick={() => setDark((d) => !d)}
              title={dark ? 'Chế độ sáng' : 'Chế độ tối'}
            >
              {dark ? <Sun /> : <Moon />}
            </Button>
            <Badge variant="info" dot className="hidden sm:inline-flex">
              Khách hàng
            </Badge>
            <Button variant="outline" size="sm" onClick={onLogout} className="hidden sm:inline-flex">
              <LogOut className="size-3.5" />
              Đăng xuất
            </Button>
          </div>
        </header>

        {/* Main content */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 lg:p-6">
          {notice && (
            <div className="mb-4">
              <Alert
                variant={
                  notice.type === 'error'
                    ? 'destructive'
                    : notice.type === 'success'
                    ? 'success'
                    : 'info'
                }
                className="pr-10"
              >
                {notice.type === 'error' ? (
                  <AlertCircle />
                ) : notice.type === 'success' ? (
                  <CheckCircle2 />
                ) : (
                  <Info />
                )}
                <AlertDescription className="font-medium">{notice.msg}</AlertDescription>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  className="absolute top-2 right-2.5 cursor-pointer rounded p-0.5 opacity-70 hover:opacity-100"
                  aria-label="Đóng thông báo"
                >
                  <X className="size-4" />
                </button>
              </Alert>
            </div>
          )}

          {section === 'explore' && (
            <ExploreSection
              restaurants={restaurants}
              loadingRestaurants={loadingRestaurants}
              onReloadRestaurants={() => void loadRestaurants()}
              onOrderCreated={handleOrderCreated}
              onCartCountChange={setCartCount}
              onNotify={notify}
            />
          )}

          {section === 'orders' && (
            <OrderTrackingSection
              restaurants={restaurants}
              recentOrders={recentOrders}
              activeOrder={activeOrder}
              onOrderLoaded={handleOrderSaved}
              onReviewSaved={() => void loadMyReviews()}
              onNotify={notify}
            />
          )}

          {section === 'reviews' && (
            <MyReviewsSection
              reviews={myReviews}
              loading={loadingReviews}
              restaurants={restaurants}
              onReload={() => void loadMyReviews()}
              onUpdated={(updated) =>
                setMyReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
              }
              onOpenOrder={(orderId) => void handleOpenOrderFromReview(orderId)}
              onNotify={notify}
            />
          )}
        </main>
      </div>
    </div>
  );
}
