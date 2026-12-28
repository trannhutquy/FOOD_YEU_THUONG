import { useEffect, useState } from 'react';
import { LogOut, ShieldCheck, Store, Truck } from 'lucide-react';
import { authApi, getEmailFromToken, getToken, setTokens } from './api';
import { UiProvider } from '@/lib/ui-config';
import { AuthPage } from './components/AuthPage';
import { CustomerPortal } from './components/customer/CustomerPortal';
import { RestaurantView } from './components/RestaurantView';
import { ShipperView } from './components/ShipperView';

interface SessionUser {
  id: string;
  role: string;
  email?: string | null;
}

export default function App() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  async function loadMe() {
    if (!getToken()) {
      setUser(null);
      setChecking(false);
      return;
    }
    try {
      const me = await authApi.me();
      const email = getEmailFromToken();
      setUser({ ...me, email });
    } catch {
      setTokens(null, null);
      setUser(null);
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    loadMe();
  }, []);

  async function handleLogout() {
    try {
      await authApi.logout();
    } catch {
      // ignore
    }
    setTokens(null, null);
    setUser(null);
    setNotice(null);
  }

  function notify(type: 'success' | 'error', msg: string) {
    setNotice({ type, msg });
    window.setTimeout(() => setNotice(null), 4500);
  }

  if (checking) {
    return (
      <UiProvider>
        <div className="flex min-h-screen items-center justify-center bg-frame text-control text-muted-foreground">
          Đang kiểm tra phiên đăng nhập...
        </div>
      </UiProvider>
    );
  }

  if (!user) {
    return (
      <UiProvider>
        <AuthPage onSuccess={loadMe} />
      </UiProvider>
    );
  }

  // Tách biệt hoàn toàn Cổng Khách hàng (DThU Kit) khỏi các vai trò vận hành khác.
  if (user.role === 'Customer') {
    return (
      <UiProvider>
        <CustomerPortal user={user} onLogout={handleLogout} />
      </UiProvider>
    );
  }

  const isRestaurant = user.role === 'Restaurant' || user.role === 'RestaurantOwner';
  const isShipper = user.role === 'Shipper';
  const isAdmin = user.role === 'Admin';

  const roleMeta = isRestaurant
    ? { label: 'Cổng Nhà hàng', badge: 'Nhà hàng', icon: <Store size={20} /> }
    : isShipper
    ? { label: 'Cổng Tài xế (Shipper)', badge: 'Shipper', icon: <Truck size={20} /> }
    : { label: 'Cổng Quản trị (Admin)', badge: 'Admin', icon: <ShieldCheck size={20} /> };

  return (
    <UiProvider>
      <div className="app-shell">
        <header className="topbar">
          <div className="brand">
            {roleMeta.icon}
            <span>FoodHub — {roleMeta.label}</span>
          </div>
          <div className="user-bar">
            <span>{user.email || user.id.slice(0, 8)}</span>
            <span className="badge">{roleMeta.badge}</span>
            <button className="btn btn-secondary" onClick={handleLogout}>
              <LogOut size={15} /> Đăng xuất
            </button>
          </div>
        </header>

        <main className="container">
          {notice && (
            <div className={`alert ${notice.type === 'error' ? 'alert-error' : 'alert-success'}`}>
              <span>{notice.msg}</span>
            </div>
          )}

          {isRestaurant && <RestaurantView onNotify={notify} />}
          {isShipper && <ShipperView onNotify={notify} />}
          {isAdmin && (
            <div className="stack">
              <div className="alert" style={{ background: 'var(--accent)', color: 'var(--accent-foreground)', border: '1px solid var(--border)' }}>
                <span>
                  Tài khoản Quản trị đang tách biệt khỏi Cổng Khách hàng. Hiện sử dụng công cụ quản lý quán &amp; cấp lại mã 6 số bên dưới.
                </span>
              </div>
              <RestaurantView onNotify={notify} />
            </div>
          )}
          {!isRestaurant && !isShipper && !isAdmin && (
            <div className="alert alert-error">
              <span>Vai trò tài khoản ({user.role}) chưa được hỗ trợ trên giao diện này.</span>
            </div>
          )}
        </main>
      </div>
    </UiProvider>
  );
}
