import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  MapPin,
  PackageCheck,
  RefreshCw,
  Search,
  Star,
  Tag,
  Truck,
  XCircle,
} from 'lucide-react';
import {
  formatAddress,
  orderApi,
  reviewApi,
  type OrderDetailsDto,
  type RestaurantDto,
  type ReviewDto,
  type ShipperReviewsDto,
} from '@/api';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  formatDateTimeVi,
  formatVnd,
  ORDER_STATUS_META,
  ORDER_STEPS,
  type RecentOrderEntry,
} from './customerUtils';
import { StarDisplay, StarRatingInput } from './StarRating';

interface OrderTrackingSectionProps {
  restaurants: RestaurantDto[];
  recentOrders: RecentOrderEntry[];
  activeOrder: OrderDetailsDto | null;
  onOrderLoaded: (order: OrderDetailsDto, restaurantName?: string) => void;
  onReviewSaved: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function OrderTrackingSection({
  restaurants,
  recentOrders,
  activeOrder,
  onOrderLoaded,
  onReviewSaved,
  onNotify,
}: OrderTrackingSectionProps) {
  const [orderIdInput, setOrderIdInput] = useState(activeOrder?.id ?? '');
  const [loading, setLoading] = useState(false);

  const [existingReview, setExistingReview] = useState<ReviewDto | null>(null);
  const [shipperSummary, setShipperSummary] = useState<ShipperReviewsDto | null>(null);

  // Cancel dialog
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Review form
  const [restaurantRating, setRestaurantRating] = useState(5);
  const [restaurantComment, setRestaurantComment] = useState('');
  const [includeShipperRating, setIncludeShipperRating] = useState(true);
  const [shipperRating, setShipperRating] = useState(5);
  const [shipperComment, setShipperComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (activeOrder?.id) {
      setOrderIdInput(activeOrder.id);
    }
  }, [activeOrder?.id]);

  // Load existing review & shipper rating summary when activeOrder changes
  useEffect(() => {
    let active = true;
    async function loadExtras() {
      setExistingReview(null);
      setShipperSummary(null);
      if (!activeOrder) return;

      if (activeOrder.status === 'Delivered') {
        try {
          const rv = await reviewApi.byOrder(activeOrder.id);
          if (active) setExistingReview(rv);
        } catch {
          if (active) setExistingReview(null);
        }
      }

      if (activeOrder.shipperId) {
        try {
          const sp = await reviewApi.byShipper(activeOrder.shipperId);
          if (active) setShipperSummary(sp);
        } catch {
          if (active) setShipperSummary(null);
        }
      }
    }
    void loadExtras();
    return () => {
      active = false;
    };
  }, [activeOrder?.id, activeOrder?.status, activeOrder?.shipperId]);

  const restaurantNameOf = (restaurantId: string) =>
    restaurants.find((r) => r.id === restaurantId)?.name;

  async function lookupOrder(idToLoad?: string) {
    const id = (idToLoad ?? orderIdInput).trim();
    if (!id) {
      onNotify('info', 'Vui lòng nhập mã đơn hàng (Order ID GUID).');
      return;
    }
    const guidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!guidPattern.test(id)) {
      onNotify('error', 'Mã đơn hàng chưa đúng định dạng GUID. Vui lòng kiểm tra lại.');
      return;
    }
    setLoading(true);
    try {
      const data = await orderApi.get(id);
      onOrderLoaded(data, restaurantNameOf(data.restaurantId));
      setOrderIdInput(data.id);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không tìm thấy đơn hàng.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      onNotify('success', 'Đã sao chép mã xác nhận 6 số.');
    } catch {
      onNotify('info', `Mã xác nhận của bạn: ${code}`);
    }
  }

  async function handleConfirmCancel() {
    if (!activeOrder) return;
    setCancelling(true);
    try {
      const updated = await orderApi.cancel(
        activeOrder.id,
        cancelReason.trim() || 'Khách hàng chủ động hủy đơn'
      );
      onOrderLoaded(updated, restaurantNameOf(updated.restaurantId));
      setCancelOpen(false);
      setCancelReason('');
      onNotify('success', 'Đã hủy đơn hàng thành công.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể hủy đơn hàng.');
    } finally {
      setCancelling(false);
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!activeOrder) return;
    const rateShipper = Boolean(activeOrder.shipperId && includeShipperRating);
    setSubmittingReview(true);
    try {
      const created = await reviewApi.create(activeOrder.id, {
        restaurantRating,
        restaurantComment: restaurantComment.trim() || null,
        shipperRating: rateShipper ? shipperRating : null,
        shipperComment: rateShipper ? shipperComment.trim() || null : null,
      });
      setExistingReview(created);
      setRestaurantComment('');
      setShipperComment('');
      onReviewSaved();
      onNotify('success', 'Cảm ơn bạn! Đánh giá đã được lưu thành công.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không gửi được đánh giá.');
    } finally {
      setSubmittingReview(false);
    }
  }

  const canCancel = activeOrder?.status === 'Pending' || activeOrder?.status === 'Accepted';
  const currentStepIndex = activeOrder
    ? ORDER_STEPS.findIndex((s) => s.key === activeOrder.status)
    : -1;
  const isTerminalNegative =
    activeOrder?.status === 'Rejected' || activeOrder?.status === 'Cancelled';

  return (
    <div className="flex flex-col gap-5">
      {/* Lookup card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="size-[18px] text-primary" />
            Tra cứu đơn hàng
          </CardTitle>
          <CardDescription>
            Nhập mã đơn (GUID) hoặc chọn nhanh từ lịch sử đơn hàng gần đây trên thiết bị này.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3.5">
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              void lookupOrder();
            }}
          >
            <Input
              value={orderIdInput}
              onChange={(e) => setOrderIdInput(e.target.value)}
              placeholder="VD: 44444444-4444-4444-4444-444444444403"
              className="font-mono text-small"
            />
            <div className="flex gap-2">
              <Button type="submit" disabled={loading}>
                <Search className="size-4" />
                {loading ? 'Đang tìm...' : 'Tra cứu'}
              </Button>
              {activeOrder && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={loading}
                  onClick={() => void lookupOrder(activeOrder.id)}
                >
                  <RefreshCw className={cn('size-4', loading && 'animate-spin')} />
                  Làm mới
                </Button>
              )}
            </div>
          </form>

          {recentOrders.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-meta font-medium text-muted-foreground">
                <Clock className="size-3.5" />
                Đơn gần đây:
              </div>
              <div className="flex flex-wrap gap-2">
                {recentOrders.map((entry) => {
                  const selected = activeOrder?.id === entry.id;
                  const meta = entry.status ? ORDER_STATUS_META[entry.status] : null;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => void lookupOrder(entry.id)}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-meta transition-colors outline-none focus-visible:shadow-focus',
                        selected
                          ? 'border-primary bg-accent text-accent-foreground'
                          : 'border-border bg-secondary/50 text-foreground hover:border-border-strong hover:bg-secondary'
                      )}
                    >
                      <span className="font-mono font-semibold">{entry.id.slice(0, 8)}</span>
                      {entry.restaurantName && (
                        <span className="max-w-36 truncate text-muted-foreground">
                          {entry.restaurantName}
                        </span>
                      )}
                      {meta && (
                        <Badge variant={meta.variant} className="px-2 py-0 text-micro">
                          {meta.label}
                        </Badge>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {!activeOrder ? (
        <Card>
          <CardContent className="py-4">
            <EmptyState
              icon={<PackageCheck />}
              title="Chưa chọn đơn hàng để theo dõi"
              description="Đặt đơn mới ở mục Đặt món hoặc dán mã đơn hàng (Order ID) để xem tiến trình, mã xác nhận 6 số và đánh giá."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_1fr]">
          {/* Order status & details */}
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <div className="min-w-0">
                <CardTitle>
                  {restaurantNameOf(activeOrder.restaurantId) || 'Chi tiết đơn hàng'}
                </CardTitle>
                <CardDescription className="mt-1 font-mono text-meta">
                  Mã đơn: {activeOrder.id}
                </CardDescription>
              </div>
              <Badge variant={ORDER_STATUS_META[activeOrder.status]?.variant ?? 'secondary'} dot>
                {ORDER_STATUS_META[activeOrder.status]?.label ?? activeOrder.status}
              </Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {/* Highlighted 6-digit delivery code */}
              {activeOrder.deliveryConfirmationCode && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-primary/40 bg-accent p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                      <KeyRound className="size-5" />
                    </div>
                    <div>
                      <div className="text-meta font-semibold uppercase tracking-wide text-accent-foreground">
                        Mã xác nhận giao hàng (6 số)
                      </div>
                      <div className="mt-0.5 font-mono text-heading font-bold tracking-[0.22em] text-primary">
                        {activeOrder.deliveryConfirmationCode}
                      </div>
                      <p className="mt-0.5 text-meta text-muted-foreground">
                        Chỉ đọc mã này cho tài xế khi bạn đã nhận đủ món ăn.
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleCopyCode(activeOrder.deliveryConfirmationCode!)}
                  >
                    <Copy className="size-3.5" />
                    Sao chép
                  </Button>
                </div>
              )}

              {/* Timeline or negative alert */}
              {isTerminalNegative ? (
                <Alert variant="destructive">
                  <XCircle />
                  <AlertTitle>
                    {activeOrder.status === 'Rejected'
                      ? 'Đơn hàng đã bị quán từ chối'
                      : 'Đơn hàng đã được hủy'}
                  </AlertTitle>
                  <AlertDescription>
                    {activeOrder.rejectionReason ||
                      activeOrder.cancellationReason ||
                      'Không có lý do chi tiết.'}
                  </AlertDescription>
                </Alert>
              ) : (
                <div className="rounded-lg border bg-secondary/40 p-3.5">
                  <div className="mb-3 text-meta font-semibold text-muted-foreground">
                    Tiến trình xử lý đơn hàng
                  </div>
                  <ol className="flex flex-col gap-2.5 sm:grid sm:grid-cols-3 sm:gap-3 lg:grid-cols-6">
                    {ORDER_STEPS.map((step, idx) => {
                      const done = idx < currentStepIndex || activeOrder.status === 'Delivered';
                      const current = idx === currentStepIndex && activeOrder.status !== 'Delivered';
                      return (
                        <li key={step.key} className="flex items-center gap-2 sm:flex-col sm:items-start">
                          <span
                            className={cn(
                              'flex size-6 shrink-0 items-center justify-center rounded-full text-micro font-bold',
                              done
                                ? 'bg-success text-success-foreground'
                                : current
                                ? 'bg-primary text-primary-foreground ring-4 ring-primary/20'
                                : 'border border-border-strong bg-card text-muted-foreground'
                            )}
                          >
                            {done ? <CheckCircle2 className="size-3.5" /> : idx + 1}
                          </span>
                          <span
                            className={cn(
                              'text-meta leading-tight',
                              current || done ? 'font-semibold text-foreground' : 'text-muted-foreground'
                            )}
                          >
                            {step.label}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {/* Address & meta */}
              <div className="grid grid-cols-1 gap-2.5 rounded-lg border p-3.5 text-body sm:grid-cols-2">
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                  <div>
                    <div className="text-meta font-medium text-muted-foreground">Địa chỉ giao hàng</div>
                    <div className="font-medium text-foreground">
                      {formatAddress(activeOrder.deliveryAddress) || 'Chưa cập nhật'}
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Clock className="mt-0.5 size-4 shrink-0 text-primary" />
                  <div>
                    <div className="text-meta font-medium text-muted-foreground">Thời gian tạo đơn</div>
                    <div className="font-medium text-foreground">
                      {formatDateTimeVi(activeOrder.createdAtUtc)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Order items */}
              <div>
                <div className="mb-2 text-body font-semibold text-foreground">Danh sách món đã đặt</div>
                <div className="divide-y rounded-lg border">
                  {activeOrder.items.map((item) => (
                    <div key={item.menuItemId} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-body">
                      <div>
                        <span className="font-medium text-foreground">{item.name}</span>
                        <span className="ml-2 text-meta text-muted-foreground">
                          ×{item.quantity} ({formatVnd(item.unitPrice)})
                        </span>
                      </div>
                      <span className="font-semibold text-foreground">{formatVnd(item.lineTotal)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totals */}
              <div className="flex flex-col gap-1.5 rounded-lg bg-secondary/60 p-3.5 text-body">
                <div className="flex justify-between text-muted-foreground">
                  <span>Tạm tính</span>
                  <span>{formatVnd(activeOrder.subtotal)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Phí giao hàng</span>
                  <span>{formatVnd(activeOrder.shippingFee)}</span>
                </div>
                {activeOrder.discountAmount > 0 && (
                  <div className="flex justify-between font-medium text-success">
                    <span className="inline-flex items-center gap-1">
                      <Tag className="size-3.5" />
                      Giảm giá {activeOrder.appliedVoucherCode ? `(${activeOrder.appliedVoucherCode})` : ''}
                    </span>
                    <span>-{formatVnd(activeOrder.discountAmount)}</span>
                  </div>
                )}
                <Separator className="my-1" />
                <div className="flex justify-between text-lead font-bold text-foreground">
                  <span>Tổng thanh toán</span>
                  <span className="text-foreground">{formatVnd(activeOrder.total)}</span>
                </div>
              </div>

              {canCancel && (
                <div className="flex justify-end">
                  <Button variant="destructive" onClick={() => setCancelOpen(true)}>
                    <XCircle className="size-4" />
                    Hủy đơn hàng
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Right column: Shipper info + Review panel */}
          <div className="flex flex-col gap-5">
            {activeOrder.shipperId && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Truck className="size-[18px] text-primary" />
                    Thông tin tài xế giao hàng
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-2 text-body">
                  <div className="text-meta text-muted-foreground">
                    Mã tài xế: <span className="font-mono text-foreground">{activeOrder.shipperId}</span>
                  </div>
                  {shipperSummary && shipperSummary.totalReviews > 0 ? (
                    <div className="flex items-center gap-2">
                      <StarDisplay value={shipperSummary.averageRating} size="md" />
                      <span className="text-meta text-muted-foreground">
                        ({shipperSummary.totalReviews} đánh giá từ khách)
                      </span>
                    </div>
                  ) : (
                    <p className="text-meta text-muted-foreground">Tài xế chưa có đánh giá nào.</p>
                  )}
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Star className="size-[18px] fill-brand-turmeric text-brand-turmeric" />
                  Đánh giá đơn hàng
                </CardTitle>
                <CardDescription>
                  Mỗi đơn đã giao thành công (Delivered) được đánh giá một lần.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {activeOrder.status !== 'Delivered' ? (
                  <Alert variant="info">
                    <Clock />
                    <AlertTitle>Chưa thể đánh giá</AlertTitle>
                    <AlertDescription>
                      Bạn có thể đánh giá quán ăn và tài xế ngay sau khi đơn chuyển sang trạng thái Đã giao thành công.
                    </AlertDescription>
                  </Alert>
                ) : existingReview ? (
                  <div className="flex flex-col gap-3 rounded-lg border bg-secondary/50 p-3.5">
                    <Alert variant="success">
                      <CheckCircle2 />
                      <AlertTitle>Bạn đã đánh giá đơn hàng này</AlertTitle>
                      <AlertDescription>
                        Vào mục &ldquo;Đánh giá của tôi&rdquo; nếu bạn muốn cập nhật nhận xét.
                      </AlertDescription>
                    </Alert>
                    <div className="flex flex-col gap-1">
                      <div className="text-meta font-semibold text-muted-foreground">Quán ăn</div>
                      <StarDisplay value={existingReview.restaurantRating} size="md" />
                      {existingReview.restaurantComment && (
                        <p className="text-body text-foreground">{existingReview.restaurantComment}</p>
                      )}
                    </div>
                    {existingReview.shipperRating != null && (
                      <>
                        <Separator />
                        <div className="flex flex-col gap-1">
                          <div className="text-meta font-semibold text-muted-foreground">Tài xế (Shipper)</div>
                          <StarDisplay value={existingReview.shipperRating} size="md" />
                          {existingReview.shipperComment && (
                            <p className="text-body text-foreground">{existingReview.shipperComment}</p>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleSubmitReview} className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <Label>Đánh giá quán ăn *</Label>
                      <StarRatingInput
                        label="Đánh giá quán ăn"
                        value={restaurantRating}
                        onChange={setRestaurantRating}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="rv-rest-comment">Nhận xét về quán / món ăn</Label>
                      <Textarea
                        id="rv-rest-comment"
                        value={restaurantComment}
                        onChange={(e) => setRestaurantComment(e.target.value)}
                        maxLength={1000}
                        placeholder="Chia sẻ trải nghiệm về hương vị, đóng gói, thời gian chuẩn bị..."
                      />
                    </div>

                    {activeOrder.shipperId && (
                      <>
                        <Separator />
                        <label className="flex cursor-pointer items-center gap-2 text-body font-medium text-foreground">
                          <input
                            type="checkbox"
                            checked={includeShipperRating}
                            onChange={(e) => setIncludeShipperRating(e.target.checked)}
                            className="size-4 accent-primary"
                          />
                          Đánh giá thêm tài xế giao hàng (tuỳ chọn)
                        </label>
                        {includeShipperRating && (
                          <div className="flex flex-col gap-3 rounded-lg border bg-secondary/40 p-3">
                            <div className="flex flex-col gap-1.5">
                              <Label>Điểm tài xế</Label>
                              <StarRatingInput
                                label="Đánh giá tài xế"
                                value={shipperRating}
                                onChange={setShipperRating}
                              />
                            </div>
                            <div className="flex flex-col gap-1.5">
                              <Label htmlFor="rv-shipper-comment">Nhận xét về tài xế</Label>
                              <Textarea
                                id="rv-shipper-comment"
                                value={shipperComment}
                                onChange={(e) => setShipperComment(e.target.value)}
                                maxLength={1000}
                                placeholder="VD: Giao nhanh, thái độ thân thiện..."
                                className="min-h-16"
                              />
                            </div>
                          </div>
                        )}
                      </>
                    )}

                    <Button type="submit" disabled={submittingReview}>
                      <Star className="size-4" />
                      {submittingReview ? 'Đang gửi...' : 'Gửi đánh giá'}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Cancel confirmation dialog */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận hủy đơn hàng</DialogTitle>
            <DialogDescription>
              Bạn chỉ có thể hủy khi đơn đang ở trạng thái Chờ xác nhận hoặc Đã nhận đơn.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="cancel-reason">Lý do hủy đơn (tuỳ chọn)</Label>
            <Textarea
              id="cancel-reason"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="VD: Đổi địa chỉ giao hàng / Đặt nhầm món..."
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOpen(false)} disabled={cancelling}>
              Quay lại
            </Button>
            <Button variant="destructive" onClick={() => void handleConfirmCancel()} disabled={cancelling}>
              {cancelling ? 'Đang hủy...' : 'Xác nhận hủy'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
