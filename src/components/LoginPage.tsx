import { useState } from 'react';
import { Eye, EyeOff, Loader2, Lock, User, Zap } from 'lucide-react';
import { api, setStoredToken } from '../api/client';
import type { UserInfo } from '../types';

interface LoginPageProps {
  onLoginSuccess: (user: UserInfo) => void;
}

export function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.login(username.trim(), password);
      setStoredToken(res.access_token);
      onLoginSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-shell">
      <div className="login-card">
        <div className="login-brand">
          <div className="brand-mark">
            <Zap size={20} strokeWidth={2.3} />
          </div>
          <div>
            <div className="brand-title" style={{ fontSize: 18 }}>
              BáoGiá AI
            </div>
            <div className="brand-sub">Bóc tách Gemini · Excel nhiều sheet · Kiểm soát Admin</div>
          </div>
        </div>

        <h1 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em' }}>
          Đăng nhập hệ thống
        </h1>
        <p style={{ margin: '0 0 18px', fontSize: 13, color: 'var(--ink-muted)' }}>
          Sử dụng tài khoản được cấp để lập báo giá, chụp giấy tờ vào Excel hoặc kiểm duyệt dữ liệu.
        </p>

        {error && <div className="banner error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 14 }}>
            <label className="field-label" htmlFor="login-username">
              Tên đăng nhập
            </label>
            <div style={{ position: 'relative' }}>
              <User size={15} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)', pointerEvents: 'none' }} />
              <input
                id="login-username"
                className="input"
                style={{ paddingLeft: 34 }}
                placeholder="Nhập tên đăng nhập..."
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
          </div>

          <div style={{ marginBottom: 18 }}>
            <label className="field-label" htmlFor="login-password">
              Mật khẩu
            </label>
            <div style={{ position: 'relative' }}>
              <Lock size={15} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)', pointerEvents: 'none' }} />
              <input
                id="login-password"
                type={showPass ? 'text' : 'password'}
                className="input"
                style={{ paddingLeft: 34, paddingRight: 38 }}
                placeholder="Nhập mật khẩu..."
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', padding: '5px 7px', minHeight: 'auto' }}
                onClick={() => setShowPass((v) => !v)}
                aria-label="Hiện hoặc ẩn mật khẩu"
              >
                {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <button
            id="btn-login-submit"
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '10px 14px' }}
            disabled={loading}
          >
            {loading ? <Loader2 size={16} className="spin" /> : null}
            {loading ? 'Đang xác thực...' : 'Đăng nhập'}
          </button>
        </form>
      </div>
    </div>
  );
}
