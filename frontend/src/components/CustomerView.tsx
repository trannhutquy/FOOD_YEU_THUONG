import { useEffect, useState } from 'react';
import { ShoppingBag, Store, Search, XCircle, Plus, Minus, Star, Tag } from 'lucide-react';
import { formatAddress, menuApi, orderApi, restaurantApi, reviewApi, voucherApi } from '../api';

interface Props {
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

const DEFAULT_SHIPPING_FEE = 15000;

export function CustomerView({ onNotify }: Props) {
  const [restaurants, setRestaurants] = useState<any[]>([]);
  const [selectedRest, setSelectedRest] = useState<any | null>(null);
  const [menu, setMenu] = useState<any[]>([]);
  const [cart, setCart] = useState<Record<string, { item: any; qty: number }>>({});
  const [street, setStreet] = useState('');
  const [ward, setWard] = useState('Phường 1');
  const [district, setDistrict] = useState('TP. Cao Lãnh');
  const [city, setCity] = useState('Đồng Tháp');
  const [note, setNote] = useState('');
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherPreview, setVoucherPreview] = useState<{ discountAmount: number; finalTotal: number } | null>(null);

  const [orderIdInput, setOrderIdInput] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<any | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [shipperRating, setShipperRating] = useState(5);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadRestaurants();
  }, []);

  async function loadRestaurants() {
    try {
      const data = await restaurantApi.list();
      setRestaurants(Array.isArray(data) ? data : data?.items || []);
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  async function selectRestaurant(rest: any) {
    setSelectedRest(rest);
    setCart({});
    setVoucherPreview(null);
    try {
      const items = await menuApi.listAvailable(rest.id);
      setMenu(Array.isArray(items) ? items : items?.items || []);
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  function updateCart(item: any, delta: number) {
    setVoucherPreview(null);
    setCart((prev) => {
      const cur = prev[item.id]?.qty || 0;
      const next = cur + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      }
      return { ...prev, [item.id]: { item, qty: next } };
    });
  }

  const cartItems = Object.values(cart);
  const subtotal = cartItems.reduce((sum, c) => sum + (c.item.price || 0) * c.qty, 0);
  const estimatedTotal = voucherPreview
    ? voucherPreview.finalTotal
    : subtotal + (cartItems.length > 0 ? DEFAULT_SHIPPING_FEE : 0);

  async function handleValidateVoucher() {
    if (!voucherCode.trim()) {
      setVoucherPreview(null);
      return;
    }
    try {
      const res = await voucherApi.validate(voucherCode.trim(), subtotal, DEFAULT_SHIPPING_FEE);
      setVoucherPreview({ discountAmount: res.discountAmount, finalTotal: res.finalTotal });
      onNotify('success', `Áp mã ${res.code}: giảm ${res.discountAmount.toLocaleString()} đ`);
    } catch (err: any) {
      setVoucherPreview(null);
      onNotify('error', err.message);
    }
  }

  async function handleOrder() {
    if (!selectedRest || cartItems.length === 0) return;
    if (!street.trim() || !ward.trim() || !district.trim() || !city.trim()) {
      onNotify('error', 'Vui lòng nhập đầy đủ số nhà/đường, phường/xã, quận/huyện và tỉnh/thành phố');
      return;
    }
    setLoading(true);
    try {
      const res = await orderApi.create({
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
      onNotify('success', `Đặt đơn thành công! Mã đơn: ${res.id}`);
      setCart({});
      setVoucherCode('');
      setVoucherPreview(null);
      setOrderIdInput(res.id);
      setTrackedOrder(res);
    } catch (err: any) {
      onNotify('error', err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleTrackOrder(customId?: string) {
    const id = (customId ?? orderIdInput).trim();
    if (!id) return;
    try {
      const data = await orderApi.get(id);
      setTrackedOrder(data);
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  async function handleCancelOrder() {
    if (!trackedOrder?.id) return;
    try {
      await orderApi.cancel(trackedOrder.id);
      onNotify('success', 'Đã hủy đơn hàng');
      await handleTrackOrder(trackedOrder.id);
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!trackedOrder?.id) return;
    try {
      await reviewApi.create(trackedOrder.id, {
        restaurantRating: reviewRating,
        restaurantComment: reviewComment.trim() || null,
        shipperRating: trackedOrder.shipperId ? shipperRating : null,
      });
      onNotify('success', 'Đã gửi đánh giá đơn hàng thành công!');
      setReviewComment('');
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  const canCancel = trackedOrder?.status === 'Pending' || trackedOrder?.status === 'Accepted';

  return (
    <div className="stack">
      <div className="grid-2">
        {/* Danh sách quán */}
        <div className="card">
          <div className="row-between" style={{ marginBottom: '0.85rem' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Store size={18} /> Danh sách nhà hàng
            </h3>
            <button className="btn btn-secondary" onClick={loadRestaurants}>
              Tải lại
            </button>
          </div>
          {restaurants.length === 0 ? (
            <p className="muted">Chưa có nhà hàng nào.</p>
          ) : (
            <div className="stack">
              {restaurants.map((r) => (
                <div
                  key={r.id}
                  className="card"
                  style={{
                    padding: '0.85rem',
                    borderColor: selectedRest?.id === r.id ? '#ea580c' : undefined,
                    cursor: 'pointer',
                  }}
                  onClick={() => selectRestaurant(r)}
                >
                  <div className="row-between">
                    <strong>{r.name}</strong>
                    <span className={`badge ${r.isOpen ? 'badge-green' : 'badge-gray'}`}>
                      {r.isOpen ? 'Đang mở' : 'Đóng cửa'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Theo dõi đơn hàng */}
        <div className="card">
          <h3 style={{ marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Search size={18} /> Theo dõi, Mã 6 số & Đánh giá đơn
          </h3>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.85rem' }}>
            <input
              className="input"
              placeholder="Nhập Order ID (GUID)..."
              value={orderIdInput}
              onChange={(e) => setOrderIdInput(e.target.value)}
            />
            <button className="btn btn-primary" onClick={() => handleTrackOrder()}>
              Tra cứu
            </button>
          </div>
          {trackedOrder && (
            <div className="card" style={{ background: '#f8fafc', padding: '0.9rem' }}>
              <div className="row-between" style={{ marginBottom: '0.4rem' }}>
                <strong>Trạng thái:</strong>
                <span className="badge">{trackedOrder.status}</span>
              </div>
              <p className="muted">Mã đơn: {trackedOrder.id}</p>
              {trackedOrder.deliveryAddress && (
                <p className="muted">Giao tới: {formatAddress(trackedOrder.deliveryAddress)}</p>
              )}
              <p className="muted">
                Tổng thanh toán: <strong>{Number(trackedOrder.total || 0).toLocaleString()} đ</strong>
                {trackedOrder.discountAmount > 0 && (
                  <span> (Đã giảm {Number(trackedOrder.discountAmount).toLocaleString()} đ)</span>
                )}
              </p>

              {trackedOrder.deliveryConfirmationCode && (
                <div
                  style={{
                    marginTop: '0.6rem',
                    padding: '0.6rem 0.75rem',
                    background: '#ffedd5',
                    borderRadius: 8,
                    color: '#9a3412',
                  }}
                >
                  Mã xác nhận 6 số đọc cho Shipper:{' '}
                  <strong style={{ fontSize: '1.1rem', letterSpacing: '0.12em' }}>
                    {trackedOrder.deliveryConfirmationCode}
                  </strong>
                </div>
              )}

              {canCancel && (
                <button
                  className="btn btn-danger"
                  style={{ marginTop: '0.75rem' }}
                  onClick={handleCancelOrder}
                >
                  <XCircle size={15} /> Hủy đơn
                </button>
              )}

              {trackedOrder.status === 'Delivered' && (
                <form onSubmit={handleSubmitReview} style={{ marginTop: '0.85rem', borderTop: '1px solid #e2e8f0', paddingTop: '0.75rem' }}>
                  <p style={{ fontWeight: 600, fontSize: '0.88rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Star size={15} color="#ea580c" /> Đánh giá đơn hàng (1–5 sao)
                  </p>
                  <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <select
                      className="select"
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>Quán: {n} sao</option>
                      ))}
                    </select>
                    {trackedOrder.shipperId && (
                      <select
                        className="select"
                        value={shipperRating}
                        onChange={(e) => setShipperRating(Number(e.target.value))}
                      >
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>Shipper: {n} sao</option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      className="input"
                      placeholder="Nhận xét về món ăn..."
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                    />
                    <button type="submit" className="btn btn-primary">
                      Gửi
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Thực đơn & Giỏ hàng */}
      {selectedRest && (
        <div className="grid-2">
          <div className="card">
            <h3 style={{ marginBottom: '0.85rem' }}>Thực đơn — {selectedRest.name}</h3>
            {menu.length === 0 ? (
              <p className="muted">Quán chưa có món nào đang bán.</p>
            ) : (
              <div className="stack">
                {menu.map((m) => (
                  <div key={m.id} className="row-between card" style={{ padding: '0.75rem' }}>
                    <div>
                      <strong>{m.name}</strong>
                      <p className="muted">{Number(m.price || 0).toLocaleString()} đ</p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <button className="btn btn-secondary" onClick={() => updateCart(m, -1)}>
                        <Minus size={14} />
                      </button>
                      <span style={{ minWidth: 20, textAlign: 'center' }}>
                        {cart[m.id]?.qty || 0}
                      </span>
                      <button className="btn btn-primary" onClick={() => updateCart(m, 1)}>
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h3 style={{ marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <ShoppingBag size={18} /> Giỏ hàng
            </h3>
            {cartItems.length === 0 ? (
              <p className="muted">Chưa chọn món nào.</p>
            ) : (
              <>
                <div className="stack" style={{ marginBottom: '1rem' }}>
                  {cartItems.map(({ item, qty }) => (
                    <div key={item.id} className="row-between">
                      <span>
                        {item.name} x{qty}
                      </span>
                      <strong>{(item.price * qty).toLocaleString()} đ</strong>
                    </div>
                  ))}
                  <div className="row-between muted">
                    <span>Phí giao hàng</span>
                    <span>{DEFAULT_SHIPPING_FEE.toLocaleString()} đ</span>
                  </div>
                  {voucherPreview && (
                    <div className="row-between" style={{ color: '#15803d', fontSize: '0.9rem' }}>
                      <span>Giảm giá voucher</span>
                      <span>-{voucherPreview.discountAmount.toLocaleString()} đ</span>
                    </div>
                  )}
                  <hr style={{ borderColor: '#e2e8f0' }} />
                  <div className="row-between">
                    <strong>Tổng cộng</strong>
                    <strong style={{ color: '#ea580c' }}>{estimatedTotal.toLocaleString()} đ</strong>
                  </div>
                </div>

                <div className="field">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Tag size={14} /> Mã giảm giá (tuỳ chọn)
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      className="input"
                      value={voucherCode}
                      onChange={(e) => {
                        setVoucherCode(e.target.value);
                        setVoucherPreview(null);
                      }}
                      placeholder="VD: FOOD20"
                    />
                    <button type="button" className="btn btn-secondary" onClick={handleValidateVoucher}>
                      Kiểm tra
                    </button>
                  </div>
                </div>

                <div className="field">
                  <label>Số nhà, tên đường *</label>
                  <input
                    className="input"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="12 Lê Lợi"
                    required
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <div className="field">
                    <label>Phường / Xã *</label>
                    <input
                      className="input"
                      value={ward}
                      onChange={(e) => setWard(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Quận / Huyện *</label>
                    <input
                      className="input"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <div className="field">
                    <label>Tỉnh / Thành phố *</label>
                    <input
                      className="input"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Ghi chú giao hàng</label>
                    <input
                      className="input"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Gọi khi tới cổng"
                    />
                  </div>
                </div>

                <button
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  disabled={loading}
                  onClick={handleOrder}
                >
                  {loading ? 'Đang đặt...' : 'Đặt đơn ngay'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
