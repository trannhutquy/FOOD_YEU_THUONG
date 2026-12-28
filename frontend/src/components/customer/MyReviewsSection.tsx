import { useState } from 'react';
import { Pencil, RefreshCw, Star, Store, Truck } from 'lucide-react';
import { reviewApi, type RestaurantDto, type ReviewDto } from '@/api';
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
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { formatDateTimeVi } from './customerUtils';
import { StarDisplay } from './StarRating';

interface MyReviewsSectionProps {
  reviews: ReviewDto[];
  loading: boolean;
  restaurants: RestaurantDto[];
  onReload: () => void;
  onUpdated: (review: ReviewDto) => void;
  onOpenOrder: (orderId: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function MyReviewsSection({
  reviews,
  loading,
  restaurants,
  onReload,
  onUpdated,
  onOpenOrder,
  onNotify,
}: MyReviewsSectionProps) {
  const [editing, setEditing] = useState<ReviewDto | null>(null);
  const [restComment, setRestComment] = useState('');
  const [shipperComment, setShipperComment] = useState('');
  const [saving, setSaving] = useState(false);

  function openEdit(rv: ReviewDto) {
    setEditing(rv);
    setRestComment(rv.restaurantComment ?? '');
    setShipperComment(rv.shipperComment ?? '');
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const updated = await reviewApi.updateComments(editing.id, {
        restaurantComment: restComment.trim() || null,
        shipperComment: editing.shipperRating != null ? shipperComment.trim() || null : null,
      });
      onUpdated(updated);
      setEditing(null);
      onNotify('success', 'Đã cập nhật nhận xét đánh giá.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không cập nhật được nhận xét.');
    } finally {
      setSaving(false);
    }
  }

  const getRestName = (id: string) => restaurants.find((r) => r.id === id)?.name || 'Nhà hàng FoodHub';

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Star className="size-[18px] fill-brand-turmeric text-brand-turmeric" />
            Đánh giá của tôi
            <Badge variant="info">{reviews.length}</Badge>
          </CardTitle>
          <CardDescription className="mt-1">
            Xem lại toàn bộ đánh giá đã gửi và chỉnh sửa nội dung nhận xét bất cứ lúc nào.
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={onReload} disabled={loading}>
          <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
          Làm mới
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex flex-col gap-3">
            {[1, 2].map((i) => (
              <div key={i} className="rounded-lg border p-4">
                <Skeleton className="mb-2 h-5 w-1/3" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <EmptyState
            icon={<Star />}
            title="Bạn chưa có đánh giá nào"
            description="Sau khi nhận đơn hàng ở trạng thái Đã giao thành công, hãy gửi đánh giá để chia sẻ trải nghiệm của bạn."
          />
        ) : (
          <div className="flex flex-col gap-3">
            {reviews.map((rv) => (
              <div key={rv.id} className="rounded-lg border bg-card p-4 transition-colors hover:border-border-strong">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Store className="size-4 text-primary" />
                      <span className="text-lead font-semibold text-foreground">
                        {getRestName(rv.restaurantId)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenOrder(rv.orderId)}
                        className="cursor-pointer rounded bg-secondary px-2 py-0.5 font-mono text-micro text-link hover:underline"
                      >
                        Đơn #{rv.orderId.slice(0, 8)}
                      </button>
                    </div>
                    <div className="mt-1 text-meta text-subtle-foreground">
                      Gửi lúc {formatDateTimeVi(rv.createdAtUtc)}
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => openEdit(rv)}>
                    <Pencil className="size-3.5" />
                    Sửa nhận xét
                  </Button>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-md bg-secondary/50 p-3">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-meta font-semibold text-muted-foreground">Quán ăn</span>
                      <StarDisplay value={rv.restaurantRating} />
                    </div>
                    {rv.restaurantComment ? (
                      <p className="text-body text-foreground">{rv.restaurantComment}</p>
                    ) : (
                      <p className="text-meta italic text-muted-foreground">Chưa có nhận xét chữ.</p>
                    )}
                  </div>

                  {rv.shipperRating != null && (
                    <div className="rounded-md bg-secondary/50 p-3">
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-meta font-semibold text-muted-foreground">
                          <Truck className="size-3.5" /> Tài xế
                        </span>
                        <StarDisplay value={rv.shipperRating} />
                      </div>
                      {rv.shipperComment ? (
                        <p className="text-body text-foreground">{rv.shipperComment}</p>
                      ) : (
                        <p className="text-meta italic text-muted-foreground">Chưa có nhận xét chữ.</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      {/* Edit review comments dialog */}
      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chỉnh sửa nhận xét</DialogTitle>
            <DialogDescription>
              {editing ? `Đơn hàng #${editing.orderId.slice(0, 8)} — ${getRestName(editing.restaurantId)}` : ''}
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleSave} className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-rest-comment">Nhận xét quán ăn ({editing.restaurantRating} sao)</Label>
                <Textarea
                  id="edit-rest-comment"
                  value={restComment}
                  onChange={(e) => setRestComment(e.target.value)}
                  maxLength={1000}
                  placeholder="Nhập nhận xét mới cho quán ăn..."
                />
              </div>

              {editing.shipperRating != null && (
                <>
                  <Separator />
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="edit-shipper-comment">
                      Nhận xét tài xế ({editing.shipperRating} sao)
                    </Label>
                    <Textarea
                      id="edit-shipper-comment"
                      value={shipperComment}
                      onChange={(e) => setShipperComment(e.target.value)}
                      maxLength={1000}
                      placeholder="Nhập nhận xét mới cho tài xế..."
                    />
                  </div>
                </>
              )}

              <DialogFooter className="-mx-[18px] -mb-4 mt-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)} disabled={saving}>
                  Hủy
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
