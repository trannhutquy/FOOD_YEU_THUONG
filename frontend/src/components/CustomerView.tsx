import { useEffect, useState } from 'react';
import { ShoppingBag, Store, Search, XCircle, Plus, Minus } from 'lucide-react';
import { menuApi, orderApi, restaurantApi } from '../api';

interface Props {
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

export function CustomerView({ onNotify }: Props) {
  const [restaurants, setRestaurants] = useState<any[]>([]);
  const [selectedRest, setSelectedRest] = useState<any | null>(null);
  const [menu, setMenu] = useState<any[]>([]);
  const [cart, setCart] = useState<Record<string, { item: any; qty: number }>>({});
  const [address, setAddress] = useState('');
  const [orderIdInput, setOrderIdInput] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<any | null>(null);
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
    try {
      const items = await menuApi.listAvailable(rest.id);
      setMenu(Array.isArray(items) ? items : items?.items || []);
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  function updateCart(item: any, delta: number) {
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
  const total = cartItems.reduce((sum, c) => sum + (c.item.price || 0) * c.qty, 0);

  async function handleOrder() {
    if (!selectedRest || cartItems.length === 0) return;
    if (!address.trim()) {
      onNotify('error', 'Vui lòng nhập địa chỉ giao hàng');
      return;
    }
    setLoading(true);
    try {
      const res = await orderApi.create({
        restaurantId: selectedRest.id,
        deliveryAddress: address,
        items: cartItems.map((c) => ({ menuItemId: c.item.id, quantity: c.qty })),
      });
      onNotify('success', `Đặt đơn thành công! Mã đơn: ${res.id}`);
      setCart({});
      setOrderIdInput(res.id);
      setTrackedOrder(res);
    } catch (err: any) {
      onNotify('error', err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleTrackOrder() {
    if (!orderIdInput.trim()) return;
    try {
      const data = await orderApi.get(orderIdInput.trim());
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
      handleTrackOrder();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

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
                  <p className="muted">{r.address}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Theo dõi đơn hàng */}
        <div className="card">
          <h3 style={{ marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Search size={18} /> Theo dõi & Hủy đơn hàng
          </h3>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.85rem' }}>
            <input
              className="input"
              placeholder="Nhập Order ID (GUID)..."
              value={orderIdInput}
              onChange={(e) => setOrderIdInput(e.target.value)}
            />
            <button className="btn btn-primary" onClick={handleTrackOrder}>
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
              {trackedOrder.deliveryCode && (
                <p style={{ marginTop: '0.3rem' }}>
                  Mã xác nhận giao hàng: <strong>{trackedOrder.deliveryCode}</strong>
                </p>
              )}
              <button
                className="btn btn-danger"
                style={{ marginTop: '0.75rem' }}
                onClick={handleCancelOrder}
              >
                <XCircle size={15} /> Hủy đơn
              </button>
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
              <p className="muted">Quán chưa có món nào.</p>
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
                  <hr style={{ borderColor: '#e2e8f0' }} />
                  <div className="row-between">
                    <strong>Tổng cộng</strong>
                    <strong style={{ color: '#ea580c' }}>{total.toLocaleString()} đ</strong>
                  </div>
                </div>
                <div className="field">
                  <label>Địa chỉ giao hàng</label>
                  <input
                    className="input"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="123 Đường ABC, Quận 1..."
                  />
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
