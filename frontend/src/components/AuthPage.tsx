import { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { authApi, setToken } from '../api';

interface AuthPageProps {
  onSuccess: () => void;
}

export function AuthPage({ onSuccess }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('Customer');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await authApi.login(email, password);
        const token = res?.accessToken || res?.token;
        if (!token) throw new Error('Không nhận được Access Token từ server');
        setToken(token);
        onSuccess();
      } else {
        await authApi.register({ email, password, fullName, phone, role });
        const res = await authApi.login(email, password);
        const token = res?.accessToken || res?.token;
        if (token) setToken(token);
        onSuccess();
      }
    } catch (err: any) {
      setError(err.message || 'Đăng nhập/Đăng ký thất bại');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-wrapper">
      <div className="card auth-card">
        <div className="brand" style={{ marginBottom: '1rem', justifyContent: 'center' }}>
          <UtensilsCrossed size={24} />
          <span>FoodHub — ĐT18</span>
        </div>

        <div className="tabs" style={{ justifyContent: 'center' }}>
          <button
            type="button"
            className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => setMode('login')}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
            onClick={() => setMode('register')}
          >
            Đăng ký
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <>
              <div className="field">
                <label>Họ và tên</label>
                <input
                  className="input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  placeholder="Nguyễn Văn A"
                />
              </div>
              <div className="field">
                <label>Số điện thoại</label>
                <input
                  className="input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0901234567"
                />
              </div>
              <div className="field">
                <label>Vai trò</label>
                <select
                  className="select"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option value="Customer">Khách hàng (Customer)</option>
                  <option value="Restaurant">Nhà hàng (Restaurant)</option>
                  <option value="Shipper">Tài xế (Shipper)</option>
                </select>
              </div>
            </>
          )}

          <div className="field">
            <label>Email</label>
            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="user@foodhub.vn"
            />
          </div>

          <div className="field">
            <label>Mật khẩu</label>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '0.5rem' }}
            disabled={loading}
          >
            {loading
              ? 'Đang xử lý...'
              : mode === 'login'
              ? 'Đăng nhập'
              : 'Tạo tài khoản'}
          </button>
        </form>
      </div>
    </div>
  );
}
