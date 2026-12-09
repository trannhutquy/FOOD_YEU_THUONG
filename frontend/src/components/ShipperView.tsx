import { useEffect, useState } from 'react';
import { Bike, CheckCircle, Package } from 'lucide-react';
import { deliveryApi } from '../api';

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
      onNotify('success', 'Đã xác nhận lấy hàng tại quán');
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  async function handleConfirm() {
    if (!activeOrderId.trim() || !deliveryCode.trim()) {
      onNotify('error', 'Nhập Order ID và mã xác nhận giao hàng');
      return;
    }
    try {
      await deliveryApi.confirm(activeOrderId.trim(), deliveryCode.trim());
      onNotify('success', 'Giao hàng thành công!');
      setDeliveryCode('');
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  return (
    <div className="stack">
      <div className="card row-between">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Bike size={20} color="#ea580c" />
          <strong>Trạng thái tài xế</strong>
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
              {availableOrders.map((o) => (
                <div key={o.orderId || o.id} className="card row-between" style={{ padding: '0.8rem' }}>
                  <div>
                    <strong>Đơn #{(o.orderId || o.id).slice(0, 8)}</strong>
                    <p className="muted">{o.deliveryAddress || 'Xem chi tiết'}</p>
                  </div>
                  <button
                    className="btn btn-primary"
                    onClick={() => handleAccept(o.orderId || o.id)}
                  >
                    Nhận giao
                  </button>
                </div>
              ))}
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
            <label>Mã xác nhận từ khách hàng</label>
            <input
              className="input"
              placeholder="Nhập mã giao hàng..."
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
