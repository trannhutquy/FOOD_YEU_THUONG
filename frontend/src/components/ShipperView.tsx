import { useEffect, useState } from 'react';
import { Bike, CheckCircle, Package } from 'lucide-react';
import { deliveryApi, formatAddress } from '../api';

interface Props {
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

export function ShipperView({ onNotify }: Props) {
  const [availableOrders, setAvailableOrders] = useState<any[]>([]);
  const [activeOrderId, setActiveOrderId] = useState('');
  const [deliveryCode, setDeliveryCode] = useState('');

  useEffect(() => {
    loadAvailable();
  }, []);

  async function loadAvailable() {
    try {
      const data = await deliveryApi.available();
      setAvailableOrders(Array.isArray(data) ? data : data?.items || []);
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  async function toggleAvailability(isAvailable: boolean) {
    try {
      await deliveryApi.setShipperAvailability(isAvailable);
      onNotify('success', isAvailable ? 'Đã bật trạng thái sẵn sàng' : 'Đã tắt trạng thái');
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  async function handleAccept(orderId: string) {
    try {
      await deliveryApi.accept(orderId);
      setActiveOrderId(orderId);
      onNotify('success', 'Đã nhận đơn giao hàng');
      loadAvailable();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  async function handlePickup() {
    if (!activeOrderId.trim()) return;
    try {
      await deliveryApi.pickup(activeOrderId.trim());
      onNotify('success', 'Đã xác nhận lấy hàng tại quán (đã sinh mã 6 số cho khách)');
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  async function handleConfirm() {
    if (!activeOrderId.trim() || !deliveryCode.trim()) {
      onNotify('error', 'Nhập Order ID và mã xác nhận 6 số từ khách hàng');
      return;
    }
    try {
      await deliveryApi.confirm(activeOrderId.trim(), deliveryCode.trim());
      onNotify('success', 'Giao hàng thành công!');
      setDeliveryCode('');
      loadAvailable();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  return (
    <div className="stack">
      <div className="card row-between">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Bike size={20} color="var(--brand-orange)" />
          <strong>Trạng thái tài xế (Tối đa 2 đơn cùng lúc)</strong>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-primary" onClick={() => toggleAvailability(true)}>
            Sẵn sàng nhận đơn
          </button>
          <button className="btn btn-secondary" onClick={() => toggleAvailability(false)}>
            Tạm nghỉ
          </button>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="row-between" style={{ marginBottom: '0.85rem' }}>
            <h3>Đơn sẵn sàng giao</h3>
            <button className="btn btn-secondary" onClick={loadAvailable}>
              Làm mới
            </button>
          </div>
          {availableOrders.length === 0 ? (
            <p className="muted">Hiện chưa có đơn nào sẵn sàng.</p>
          ) : (
            <div className="stack">
              {availableOrders.map((o) => {
                const id = o.orderId || o.id;
                const addrText = formatAddress(o.deliveryAddress);
                return (
                  <div key={id} className="card row-between" style={{ padding: '0.8rem' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <strong>Đơn #{id.slice(0, 8)}</strong>
                        {o.status && <span className="badge">{o.status}</span>}
                      </div>
                      <p className="muted">{addrText || 'Chưa có địa chỉ'}</p>
                      {o.total != null && (
                        <p className="muted">
                          Tổng thu: <strong>{Number(o.total).toLocaleString()} đ</strong>
                        </p>
                      )}
                    </div>
                    <button className="btn btn-primary" onClick={() => handleAccept(id)}>
                      Nhận giao
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card">
          <h3 style={{ marginBottom: '0.85rem' }}>Thao tác giao hàng</h3>
          <div className="field">
            <label>Order ID đang giao</label>
            <input
              className="input"
              placeholder="Nhập Order ID..."
              value={activeOrderId}
              onChange={(e) => setActiveOrderId(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
            <button className="btn btn-secondary" onClick={handlePickup}>
              <Package size={15} /> Đã lấy hàng (Pickup)
            </button>
          </div>
          <div className="field">
            <label>Mã xác nhận 6 số từ khách hàng</label>
            <input
              className="input"
              maxLength={6}
              placeholder="Nhập mã 6 số khách đọc..."
              value={deliveryCode}
              onChange={(e) => setDeliveryCode(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" onClick={handleConfirm}>
            <CheckCircle size={15} /> Xác nhận đã giao
          </button>
        </div>
      </div>
    </div>
  );
}
