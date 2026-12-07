import { useEffect, useState } from 'react';
import { ChefHat, Plus, Trash2 } from 'lucide-react';
import { menuApi, orderApi, restaurantApi } from '../api';

interface Props {
  onNotify: (type: 'success' | 'error', msg: string) => void;
}

export function RestaurantView({ onNotify }: Props) {
  const [restaurants, setRestaurants] = useState<any[]>([]);
  const [restId, setRestId] = useState('');
  const [newRestName, setNewRestName] = useState('');
  const [newRestAddr, setNewRestAddr] = useState('');
  const [menu, setMenu] = useState<any[]>([]);
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [orderId, setOrderId] = useState('');

  useEffect(() => {
    loadRestaurants();
  }, []);

  async function loadRestaurants() {
    try {
      const data = await restaurantApi.list();
      const list = Array.isArray(data) ? data : data?.items || [];
      setRestaurants(list);
      if (list.length > 0 && !restId) {
        setRestId(list[0].id);
        loadMenu(list[0].id);
      }
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  async function loadMenu(id: string) {
    if (!id) return;
    try {
      const data = await menuApi.listAll(id);
      setMenu(Array.isArray(data) ? data : data?.items || []);
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  async function handleCreateRestaurant(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await restaurantApi.create({ name: newRestName, address: newRestAddr });
      onNotify('success', 'Đã tạo nhà hàng mới');
      setNewRestName('');
      setNewRestAddr('');
      await loadRestaurants();
      if (res?.id) {
        setRestId(res.id);
        loadMenu(res.id);
      }
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  async function handleToggleOpen(isOpen: boolean) {
    if (!restId) return;
    try {
      await restaurantApi.toggleOpen(restId, isOpen);
      onNotify('success', isOpen ? 'Đã mở cửa quán' : 'Đã đóng cửa quán');
      loadRestaurants();
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  async function handleAddMenuItem(e: React.FormEvent) {
    e.preventDefault();
    if (!restId) return;
    try {
      await menuApi.create(restId, {
        name: itemName,
        price: Number(itemPrice),
      });
      onNotify('success', 'Đã thêm món mới');
      setItemName('');
      setItemPrice('');
      loadMenu(restId);
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  async function handleDeleteItem(itemId: string) {
    try {
      await menuApi.remove(restId, itemId);
      onNotify('success', 'Đã xóa món');
      loadMenu(restId);
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  async function handleOrderAction(action: 'accept' | 'reject' | 'preparing' | 'ready') {
    if (!orderId.trim()) {
      onNotify('error', 'Vui lòng nhập Order ID');
      return;
    }
    try {
      if (action === 'accept') await orderApi.accept(orderId.trim());
      if (action === 'reject') await orderApi.reject(orderId.trim());
      if (action === 'preparing') await orderApi.preparing(orderId.trim());
      if (action === 'ready') await orderApi.ready(orderId.trim());
      onNotify('success', `Đã cập nhật đơn sang trạng thái: ${action}`);
    } catch (err: any) {
      onNotify('error', err.message);
    }
  }

  return (
    <div className="stack">
      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <ChefHat size={18} /> Quản lý nhà hàng
          </h3>
          <div className="field">
            <label>Chọn nhà hàng</label>
            <select
              className="select"
              value={restId}
              onChange={(e) => {
                setRestId(e.target.value);
                loadMenu(e.target.value);
              }}
            >
              <option value="">-- Chọn nhà hàng --</option>
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.isOpen ? 'Mở' : 'Đóng'})
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
            <button className="btn btn-primary" onClick={() => handleToggleOpen(true)}>
              Mở cửa
            </button>
            <button className="btn btn-secondary" onClick={() => handleToggleOpen(false)}>
              Đóng cửa
            </button>
          </div>

          <form onSubmit={handleCreateRestaurant}>
            <p className="muted" style={{ marginBottom: '0.5rem' }}>Hoặc tạo nhà hàng mới:</p>
            <div className="field">
              <input
                className="input"
                placeholder="Tên nhà hàng"
                value={newRestName}
                onChange={(e) => setNewRestName(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <input
                className="input"
                placeholder="Địa chỉ"
                value={newRestAddr}
                onChange={(e) => setNewRestAddr(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-secondary">
              <Plus size={15} /> Tạo nhà hàng
            </button>
          </form>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: '0.85rem' }}>Xử lý đơn hàng</h3>
          <div className="field">
            <label>Order ID (GUID)</label>
            <input
              className="input"
              placeholder="Nhập mã đơn hàng cần xử lý..."
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={() => handleOrderAction('accept')}>
              Nhận đơn
            </button>
            <button className="btn btn-secondary" onClick={() => handleOrderAction('preparing')}>
              Đang nấu
            </button>
            <button className="btn btn-primary" onClick={() => handleOrderAction('ready')}>
              Sẵn sàng giao
            </button>
            <button className="btn btn-danger" onClick={() => handleOrderAction('reject')}>
              Từ chối
            </button>
          </div>
        </div>
      </div>

      {restId && (
        <div className="card">
          <h3 style={{ marginBottom: '0.85rem' }}>Thực đơn của quán</h3>
          <form
            onSubmit={handleAddMenuItem}
            style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}
          >
            <input
              className="input"
              style={{ flex: 2, minWidth: 180 }}
              placeholder="Tên món ăn"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              required
            />
            <input
              className="input"
              style={{ flex: 1, minWidth: 120 }}
              type="number"
              placeholder="Giá (VNĐ)"
              value={itemPrice}
              onChange={(e) => setItemPrice(e.target.value)}
              required
            />
            <button type="submit" className="btn btn-primary">
              <Plus size={15} /> Thêm món
            </button>
          </form>

          <div className="grid-3">
            {menu.map((m) => (
              <div key={m.id} className="card row-between" style={{ padding: '0.75rem' }}>
                <div>
                  <strong>{m.name}</strong>
                  <p className="muted">{Number(m.price || 0).toLocaleString()} đ</p>
                </div>
                <button className="btn btn-danger" onClick={() => handleDeleteItem(m.id)}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
