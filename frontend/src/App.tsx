import { useEffect, useState } from 'react';
import { LogOut, UtensilsCrossed } from 'lucide-react';
import { authApi, getEmailFromToken, getToken, setTokens } from './api';
import { AuthPage } from './components/AuthPage';
import { CustomerView } from './components/CustomerView';
import { RestaurantView } from './components/RestaurantView';
import { ShipperView } from './components/ShipperView';

export default function App() {
  const [user, setUser] = useState<{ id: string; role: string; email?: string | null } | null>(null);
  const [checking, setChecking] = useState(true);
  const [activeTab, setActiveTab] = useState<'Customer' | 'Restaurant' | 'Shipper'>('Customer');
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
      const role = me?.role;
      if (role === 'Restaurant' || role === 'Shipper' || role === 'Customer') {
        setActiveTab(role);
      } else if (role === 'Admin') {
        setActiveTab('Restaurant');
      }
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
  }

  function notify(type: 'success' | 'error', msg: string) {
    setNotice({ type, msg });
    setTimeout(() => setNotice(null), 4500);
  }

  if (checking) {
    return (
      <div className="auth-wrapper">
        <p className="muted">Đang kiểm tra phiên đăng nhập...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthPage onSuccess={loadMe} />;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <UtensilsCrossed size={22} />
          <span>FoodHub</span>
        </div>
        <div className="user-bar">
          <span>{user.email || user.id.slice(0, 8)}</span>
          <span className="badge">{user.role}</span>
          <button className="btn btn-secondary" onClick={handleLogout}>
            <LogOut size={15} /> Đăng xuất
          </button>
        </div>
      </header>

      <main className="container">
        <div className="tabs">
          <button
            className={`tab-btn ${activeTab === 'Customer' ? 'active' : ''}`}
            onClick={() => setActiveTab('Customer')}
          >
            Khách hàng
          </button>
          <button
            className={`tab-btn ${activeTab === 'Restaurant' ? 'active' : ''}`}
            onClick={() => setActiveTab('Restaurant')}
          >
            Nhà hàng
          </button>
          <button
            className={`tab-btn ${activeTab === 'Shipper' ? 'active' : ''}`}
            onClick={() => setActiveTab('Shipper')}
          >
            Shipper
          </button>
        </div>

        {notice && (
          <div className={`alert ${notice.type === 'error' ? 'alert-error' : 'alert-success'}`}>
            <span>{notice.msg}</span>
          </div>
        )}

        {activeTab === 'Customer' && <CustomerView onNotify={notify} />}
        {activeTab === 'Restaurant' && <RestaurantView onNotify={notify} />}
        {activeTab === 'Shipper' && <ShipperView onNotify={notify} />}
      </main>
    </div>
  );
}
