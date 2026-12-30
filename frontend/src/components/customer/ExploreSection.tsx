import { useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  MessageSquareText,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Star,
  Store,
  Tag,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import {
  menuApi,
  orderApi,
  restaurantApi,
  reviewApi,
  type MenuItemDto,
  type OrderDetailsDto,
  type RestaurantDto,
  type RestaurantReviewsDto,
  type VoucherValidationDto,
  voucherApi,
} from '@/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { DEFAULT_SHIPPING_FEE, formatDateTimeVi, formatVnd } from './customerUtils';
import { StarDisplay } from './StarRating';

interface ExploreSectionProps {
  restaurants: RestaurantDto[];
  loadingRestaurants: boolean;
  onReloadRestaurants: () => void;
  onOrderCreated: (order: OrderDetailsDto, restaurantName: string) => void;
  onCartCountChange: (count: number) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function ExploreSection({
  restaurants,
  loadingRestaurants,
  onReloadRestaurants,
  onOrderCreated,
  onCartCountChange,
  onNotify,
}: ExploreSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [menuSearch, setMenuSearch] = useState('');
  const [selectedRest, setSelectedRest] = useState<RestaurantDto | null>(null);
  const [menu, setMenu] = useState<MenuItemDto[]>([]);
  const [loadingMenu, setLoadingMenu] = useState(false);

  const [ratingsMap, setRatingsMap] = useState<Record<string, RestaurantReviewsDto>>({});
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [reviewDialogRest, setReviewDialogRest] = useState<RestaurantDto | null>(null);

  const [cart, setCart] = useState<Record<string, { item: MenuItemDto; qty: number }>>({});
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherPreview, setVoucherPreview] = useState<VoucherValidationDto | null>(null);
  const [checkingVoucher, setCheckingVoucher] = useState(false);

  const [street, setStreet] = useState('');
  const [ward, setWard] = useState('Phường 1');
  const [district, setDistrict] = useState('TP. Cao Lãnh');
  const [city, setCity] = useState('Đồng Tháp');
  const [note, setNote] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Load restaurant review summaries whenever restaurants list updates
  useEffect(() => {
    let active = true;
    async function loadSummaries() {
      const results = await Promise.all(
        restaurants.map(async (r) => {
          try {
            const summary = await reviewApi.byRestaurant(r.id);
            return [r.id, summary] as const;
          } catch {
            return null;
          }
        })
      );
      if (!active) return;
      const next: Record<string, RestaurantReviewsDto> = {};
      for (const entry of results) {
        if (entry) next[entry[0]] = entry[1];
      }
      setRatingsMap(next);
    }
    if (restaurants.length > 0) loadSummaries();
    return () => {
      active = false;
    };
  }, [restaurants]);

  // Select first open restaurant automatically when data arrives
  useEffect(() => {
    if (!selectedRest && restaurants.length > 0) {
      const firstOpen = restaurants.find((r) => r.isOpen) ?? restaurants[0];
      void selectRestaurant(firstOpen);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurants]);

  const cartItems = useMemo(() => Object.values(cart), [cart]);
  const totalCartCount = useMemo(
    () => cartItems.reduce((sum, entry) => sum + entry.qty, 0),
    [cartItems]
  );

  useEffect(() => {
    onCartCountChange(totalCartCount);
  }, [totalCartCount, onCartCountChange]);

  const subtotal = useMemo(
    () => cartItems.reduce((sum, c) => sum + c.item.price * c.qty, 0),
    [cartItems]
  );
  const estimatedTotal = voucherPreview
    ? voucherPreview.finalTotal
    : subtotal + (cartItems.length > 0 ? DEFAULT_SHIPPING_FEE : 0);

  const filteredRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return restaurants;
    return restaurants.filter((r) => r.name.toLowerCase().includes(q));
  }, [restaurants, searchQuery]);

  const filteredMenu = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    if (!q) return menu;
    return menu.filter((m) => m.name.toLowerCase().includes(q));
  }, [menu, menuSearch]);

  async function selectRestaurant(rest: RestaurantDto) {
    if (selectedRest?.id !== rest.id) {
      setCart({});
      setVoucherPreview(null);
      setMenuSearch('');
    }
    setSelectedRest(rest);
    setLoadingMenu(true);
    try {
      const items = await menuApi.listAvailable(rest.id);
      setMenu(Array.isArray(items) ? items : []);
    } catch (err) {
      setMenu([]);
      onNotify('error', err instanceof Error ? err.message : 'Không tải được thực đơn quán.');
    } finally {
      setLoadingMenu(false);
    }
  }

  async function openRestaurantReviews(rest: RestaurantDto) {
    setReviewDialogRest(rest);
    setReviewDialogOpen(true);
    try {
      const fresh = await reviewApi.byRestaurant(rest.id);
      setRatingsMap((prev) => ({ ...prev, [rest.id]: fresh }));
    } catch {
      // keep existing cache if refresh fails
    }
  }

  function updateCart(item: MenuItemDto, delta: number) {
    if (selectedRest && !selectedRest.isOpen) {
      onNotify('error', 'Quán hiện đang đóng cửa, chưa thể thêm món.');
      return;
    }
    setVoucherPreview(null);
    setCart((prev) => {
      const current = prev[item.id]?.qty ?? 0;
      const next = current + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      }
      return { ...prev, [item.id]: { item, qty: next } };
    });
  }

  function clearCart() {
    setCart({});
    setVoucherPreview(null);
  }

  async function handleValidateVoucher() {
    if (!voucherCode.trim()) {
      setVoucherPreview(null);
      onNotify('info', 'Vui lòng nhập mã giảm giá cần kiểm tra.');
      return;
    }
    if (subtotal <= 0) {
      onNotify('error', 'Hãy thêm món vào giỏ hàng trước khi kiểm tra mã giảm giá.');
      return;
    }
    setCheckingVoucher(true);
    try {
      const res = await voucherApi.validate(voucherCode.trim(), subtotal, DEFAULT_SHIPPING_FEE);
      setVoucherPreview(res);
      onNotify('success', `Áp mã ${res.code} thành công: giảm ${formatVnd(res.discountAmount)}.`);
    } catch (err) {
      setVoucherPreview(null);
      onNotify('error', err instanceof Error ? err.message : 'Mã giảm giá không hợp lệ.');
    } finally {
      setCheckingVoucher(false);
    }
  }

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRest || cartItems.length === 0) return;
    if (!selectedRest.isOpen) {
      onNotify('error', 'Quán hiện đang đóng cửa, không thể đặt đơn.');
      return;
    }
    if (!street.trim() || !ward.trim() || !district.trim() || !city.trim()) {
      onNotify('error', 'Vui lòng nhập đầy đủ số nhà/đường, phường/xã, quận/huyện và tỉnh/thành phố.');
      return;
    }

    setSubmittingOrder(true);
    try {
      // Ensure restaurant status is still fresh before checkout
      const latestRest = await restaurantApi.get(selectedRest.id).catch(() => selectedRest);
      if (!latestRest.isOpen) {
        onNotify('error', 'Quán vừa đóng cửa, vui lòng chọn quán khác.');
        setSelectedRest(latestRest);
        return;
      }

      const order = await orderApi.create({
        restaurantId: selectedRest.id,
        deliveryAddress: {
          street: street.trim(),
          ward: ward.trim(),
          district: district.trim(),
          city: city.trim(),
          note: note.trim() || null,
        },
        items: cartItems.map((c) => ({ menuItemId: c.item.id, quantity: c.qty })),
        voucherCode: voucherCode.trim() || null,
        shippingFee: DEFAULT_SHIPPING_FEE,
      });

      setCart({});
      setVoucherCode('');
      setVoucherPreview(null);
      setNote('');
      onOrderCreated(order, selectedRest.name);
      onNotify('success', `Đặt đơn thành công! Mã đơn: ${order.id.slice(0, 8)}...`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể tạo đơn hàng.');
    } finally {
      setSubmittingOrder(false);
    }
  }

  const activeDialogSummary = reviewDialogRest ? ratingsMap[reviewDialogRest.id] : undefined;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_370px]">
      {/* Left column: Restaurants + Menu */}
      <div className="flex flex-col gap-5">
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Store className="size-[18px] text-primary" />
                Khám phá nhà hàng
              </CardTitle>
              <CardDescription className="mt-1">
                Chọn một quán ăn để xem thực đơn và đặt món (mỗi đơn gồm món từ một quán).
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={onReloadRestaurants} disabled={loadingRestaurants}>
              <RefreshCw className={cn('size-3.5', loadingRestaurants && 'animate-spin')} />
              Tải lại
            </Button>
          </CardHeader>
          <CardContent className="flex flex-col gap-3.5">
              <div className="rounded-lg bg-brand-turmeric px-4 py-2.5 text-body font-medium text-brand-turmeric-foreground shadow-sm">
                <span className="inline-flex items-center gap-2">
                  <Tag className="size-4 shrink-0" />
                  <span>
                    Phí giao tiêu chuẩn {formatVnd(DEFAULT_SHIPPING_FEE)} · Áp mã voucher trong giỏ hàng để được giảm giá.
                  </span>
                </span>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm tên quán ăn..."
                  className="pl-9"
                />
              </div>

            {loadingRestaurants ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {[1, 2].map((i) => (
                  <div key={i} className="rounded-lg border p-3.5">
                    <Skeleton className="mb-2 h-5 w-2/3" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                ))}
              </div>
            ) : filteredRestaurants.length === 0 ? (
              <EmptyState
                icon={<Store />}
                title="Không tìm thấy quán ăn"
                description="Thử từ khóa khác hoặc nhấn Tải lại để cập nhật danh sách quán."
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {filteredRestaurants.map((rest) => {
                  const isSelected = selectedRest?.id === rest.id;
                  const summary = ratingsMap[rest.id];
                  return (
                    <div
                      key={rest.id}
                      onClick={() => void selectRestaurant(rest)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          void selectRestaurant(rest);
                        }
                      }}
                      className={cn(
                        'flex cursor-pointer flex-col gap-2.5 rounded-lg border bg-card p-3.5 text-left transition-all outline-none focus-visible:shadow-focus',
                        isSelected
                          ? 'border-primary bg-accent/50 shadow-sm'
                          : 'border-border hover:border-border-strong hover:bg-secondary/60'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-lead font-semibold text-foreground">
                            {rest.name}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-meta text-muted-foreground">
                            {summary && summary.totalReviews > 0 ? (
                              <>
                                <StarDisplay value={summary.averageRating} />
                                <span>({summary.totalReviews} đánh giá)</span>
                              </>
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <Star className="size-3.5 text-border-strong" />
                                Chưa có đánh giá
                              </span>
                            )}
                          </div>
                        </div>
                        <Badge variant={rest.isOpen ? 'success' : 'destructive'} dot>
                          {rest.isOpen ? 'Đang mở' : 'Đóng cửa'}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-2">
                        <span className="text-meta text-subtle-foreground">
                          {isSelected ? 'Đang xem thực đơn' : 'Bấm để chọn món'}
                        </span>
                        <Button
                          variant="link"
                          size="xs"
                          className="text-link"
                          onClick={(e) => {
                            e.stopPropagation();
                            void openRestaurantReviews(rest);
                          }}
                        >
                          <MessageSquareText className="size-3" />
                          Xem đánh giá
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Menu card */}
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <UtensilsCrossed className="size-[18px] text-primary" />
                {selectedRest ? `Thực đơn — ${selectedRest.name}` : 'Thực đơn'}
              </CardTitle>
              <CardDescription className="mt-1">
                {selectedRest
                  ? selectedRest.isOpen
                    ? 'Chỉ hiển thị các món hiện đang còn bán.'
                    : 'Quán đang tạm đóng cửa, bạn chỉ có thể xem trước thực đơn.'
                  : 'Hãy chọn một nhà hàng phía trên để xem món.'}
              </CardDescription>
            </div>
            {selectedRest && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void openRestaurantReviews(selectedRest)}
              >
                <Star className="size-3.5 text-brand-turmeric fill-brand-turmeric" />
                Đánh giá quán
              </Button>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-3.5">
            {!selectedRest ? (
              <EmptyState
                icon={<UtensilsCrossed />}
                title="Chưa chọn nhà hàng"
                description="Chọn một quán ăn ở danh sách phía trên để khám phá thực đơn."
              />
            ) : (
              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle-foreground" />
                  <Input
                    value={menuSearch}
                    onChange={(e) => setMenuSearch(e.target.value)}
                    placeholder="Lọc món ăn trong quán..."
                    className="pl-9"
                  />
                </div>

                {loadingMenu ? (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="rounded-lg border p-3">
                        <Skeleton className="mb-2 h-4 w-3/4" />
                        <Skeleton className="h-4 w-1/3" />
                      </div>
                    ))}
                  </div>
                ) : filteredMenu.length === 0 ? (
                  <EmptyState
                    icon={<UtensilsCrossed />}
                    title="Không có món ăn phù hợp"
                    description="Quán chưa có món đang bán hoặc không khớp từ khóa tìm kiếm."
                  />
                ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {filteredMenu.map((item, idx) => {
                      const qty = cart[item.id]?.qty ?? 0;
                      const isVeg = /chay|rau|salad|nấm|đậu hũ|tàu hũ/i.test(item.name);
                      const thumbBg = isVeg
                        ? 'bg-brand-green'
                        : idx % 3 === 0
                        ? 'bg-brand-orange'
                        : idx % 3 === 1
                        ? 'bg-brand-turmeric'
                        : 'bg-brand-green';
                      const thumbIconColor = isVeg
                        ? 'text-brand-green'
                        : idx % 3 === 0
                        ? 'text-brand-orange'
                        : idx % 3 === 1
                        ? 'text-brand-turmeric-foreground'
                        : 'text-brand-green';
                      return (
                        <div
                          key={item.id}
                          className={cn(
                            'flex items-center justify-between gap-3 rounded-xl border bg-card p-3 shadow-card transition-colors',
                            qty > 0 ? 'border-primary/60 bg-accent/35' : 'border-border'
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div
                              aria-hidden="true"
                              className={cn(
                                'flex size-12 shrink-0 items-center justify-center rounded-xl',
                                thumbBg
                              )}
                            >
                              <span
                                className={cn(
                                  'flex size-8 items-center justify-center rounded-full bg-cream',
                                  thumbIconColor
                                )}
                              >
                                <UtensilsCrossed className="size-4" />
                              </span>
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-base font-semibold text-foreground">
                                {item.name}
                              </div>
                              <div className="mt-0.5 text-body font-bold text-foreground">
                                {formatVnd(item.price)}
                              </div>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {qty > 0 ? (
                              <>
                                <Button
                                  variant="outline"
                                  size="icon-sm"
                                  aria-label={`Giảm số lượng ${item.name}`}
                                  onClick={() => updateCart(item, -1)}
                                >
                                  <Minus />
                                </Button>
                                <span className="min-w-6 text-center text-control font-semibold text-foreground">
                                  {qty}
                                </span>
                                <Button
                                  size="icon-sm"
                                  aria-label={`Tăng số lượng ${item.name}`}
                                  disabled={!selectedRest.isOpen}
                                  onClick={() => updateCart(item, 1)}
                                >
                                  <Plus />
                                </Button>
                              </>
                            ) : (
                              <Button
                                size="sm"
                                disabled={!selectedRest.isOpen}
                                onClick={() => updateCart(item, 1)}
                              >
                                <Plus className="size-3.5" />
                                Thêm
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Right column: Sticky Cart & Checkout */}
      <div className="flex flex-col gap-4 xl:sticky xl:top-[76px] xl:self-start">
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ShoppingBag className="size-[18px] text-primary" />
                Giỏ hàng
                {totalCartCount > 0 && <Badge variant="info">{totalCartCount}</Badge>}
              </CardTitle>
              {selectedRest && (
                <CardDescription className="mt-1">{selectedRest.name}</CardDescription>
              )}
            </div>
            {cartItems.length > 0 && (
              <Button variant="ghost" size="sm" onClick={clearCart}>
                <Trash2 className="size-3.5" />
                Xóa
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {cartItems.length === 0 ? (
              <EmptyState
                className="py-6"
                icon={<ShoppingBag />}
                title="Giỏ hàng đang trống"
                description="Chọn món ăn từ thực đơn bên trái để bắt đầu đặt hàng."
              />
            ) : (
              <form onSubmit={handlePlaceOrder} className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  {cartItems.map(({ item, qty }) => (
                    <div key={item.id} className="flex items-center justify-between gap-2 text-body">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-foreground">{item.name}</div>
                        <div className="text-meta text-muted-foreground">
                          {formatVnd(item.price)} × {qty}
                        </div>
                      </div>
                      <span className="shrink-0 font-semibold text-foreground">
                        {formatVnd(item.price * qty)}
                      </span>
                    </div>
                  ))}
                </div>

                <Separator />

                {/* Voucher */}
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="voucher-code" className="flex items-center gap-1.5">
                    <Tag className="size-3.5 text-primary" />
                    Mã giảm giá (Voucher)
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="voucher-code"
                      value={voucherCode}
                      onChange={(e) => {
                        setVoucherCode(e.target.value);
                        setVoucherPreview(null);
                      }}
                      placeholder="VD: FOOD20"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={checkingVoucher}
                      onClick={() => void handleValidateVoucher()}
                    >
                      {checkingVoucher ? 'Đang kiểm...' : 'Áp mã'}
                    </Button>
                  </div>
                  {voucherPreview && (
                    <p className="text-meta font-medium text-success">
                      Đã áp dụng {voucherPreview.code}: giảm {formatVnd(voucherPreview.discountAmount)}
                    </p>
                  )}
                </div>

                <Separator />

                {/* Delivery address */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-1.5 text-body font-semibold text-foreground">
                    <MapPin className="size-4 text-primary" />
                    Địa chỉ giao hàng
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="addr-street">Số nhà, tên đường *</Label>
                    <Input
                      id="addr-street"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="VD: 12 Lê Lợi"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                      <Label htmlFor="addr-ward">Phường / Xã *</Label>
                      <Input
                        id="addr-ward"
                        value={ward}
                        onChange={(e) => setWard(e.target.value)}
                        required
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <Label htmlFor="addr-district">Quận / Huyện *</Label>
                      <Input
                        id="addr-district"
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="addr-city">Tỉnh / Thành phố *</Label>
                    <Input
                      id="addr-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      required
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="addr-note">Ghi chú cho tài xế</Label>
                    <Textarea
                      id="addr-note"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="VD: Gọi khi tới cổng chính..."
                      className="min-h-16"
                    />
                  </div>
                </div>

                <Separator />

                {/* Totals */}
                <div className="flex flex-col gap-1.5 text-body">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Tạm tính</span>
                    <span>{formatVnd(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Phí giao hàng</span>
                    <span>{formatVnd(DEFAULT_SHIPPING_FEE)}</span>
                  </div>
                  {voucherPreview && (
                    <div className="flex justify-between font-medium text-success">
                      <span>Giảm giá ({voucherPreview.code})</span>
                      <span>-{formatVnd(voucherPreview.discountAmount)}</span>
                    </div>
                  )}
                  <div className="mt-1 flex justify-between text-lead font-bold text-foreground">
                    <span>Tổng thanh toán</span>
                    <span className="text-foreground">{formatVnd(estimatedTotal)}</span>
                  </div>
                </div>

                <Button type="submit" size="lg" className="w-full" disabled={submittingOrder || !selectedRest?.isOpen}>
                  {submittingOrder ? 'Đang gửi đơn...' : 'Đặt đơn ngay'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Restaurant Reviews Dialog */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent className="sm:max-w-[36rem]">
          <DialogHeader>
            <DialogTitle>Đánh giá — {reviewDialogRest?.name}</DialogTitle>
            <DialogDescription>
              Tổng hợp nhận xét từ các khách hàng đã nhận đơn thành công.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            {activeDialogSummary && activeDialogSummary.totalReviews > 0 ? (
              <>
                <div className="flex items-center justify-between rounded-lg border bg-secondary/70 p-3.5">
                  <div>
                    <div className="text-meta text-muted-foreground">Điểm trung bình</div>
                    <div className="mt-0.5 text-heading font-bold text-foreground">
                      {activeDialogSummary.averageRating.toFixed(2)} / 5
                    </div>
                  </div>
                  <div className="text-right">
                    <StarDisplay value={activeDialogSummary.averageRating} size="md" showValue={false} />
                    <div className="mt-1 text-meta text-muted-foreground">
                      {activeDialogSummary.totalReviews} lượt đánh giá
                    </div>
                  </div>
                </div>
                <ScrollArea className="max-h-72 pr-2">
                  <div className="flex flex-col gap-2.5">
                    {activeDialogSummary.reviews.map((rv) => (
                      <div key={rv.id} className="rounded-lg border bg-card p-3">
                        <div className="flex items-center justify-between gap-2">
                          <StarDisplay value={rv.restaurantRating} />
                          <span className="text-meta text-subtle-foreground">
                            {formatDateTimeVi(rv.createdAtUtc)}
                          </span>
                        </div>
                        {rv.restaurantComment ? (
                          <p className="mt-1.5 text-body text-foreground">{rv.restaurantComment}</p>
                        ) : (
                          <p className="mt-1.5 text-meta italic text-muted-foreground">
                            Khách không để lại nhận xét chữ.
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </>
            ) : (
              <EmptyState
                className="py-6"
                icon={<MessageSquareText />}
                title="Chưa có đánh giá nào"
                description="Hãy là người đầu tiên trải nghiệm và đánh giá quán ăn này sau khi nhận hàng."
              />
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDialogOpen(false)}>
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
