import React, { useState } from 'react';
import { apiFetch } from '../api/client';
import { useAppStore } from '../store/useAppStore';

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', user: 'admin', pass: 'admin123' },
  { label: 'Main Lab', user: 'mainlab', pass: 'main123' },
  { label: 'Gulberg Center', user: 'gulberg', pass: 'gulberg123' },
  { label: 'Liberty Center', user: 'liberty', pass: 'liberty123' },
  { label: 'Cashier', user: 'cashier', pass: 'cashier123' },
  { label: 'Technical Admin', user: 'techadmin', pass: 'tech123' },
  { label: 'Technician', user: 'bilal', pass: 'tech123' },
  { label: 'Pathologist', user: 'sana', pass: 'patho123' },
];

export const LoginPage: React.FC = () => {
  const { loadMe, showToast } = useAppStore();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ access_token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      localStorage.setItem('lab_token', res.access_token);
      await loadMe();
    } catch (err: any) {
      showToast(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg)',
        padding: 16,
      }}
    >
      <div className="panel" style={{ width: '100%', maxWidth: 440, padding: 28 }}>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--accent)' }}>Lab Software</div>
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>
            Medical Laboratory Management System · Scope v5.1
          </div>
        </div>

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{ width: '100%' }}
            />
          </div>
          <button type="submit" className="primary" style={{ justifyContent: 'center', marginTop: 4 }} disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: 20, borderTop: '1px solid var(--border)', paddingTop: 14 }}>
          <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>
            Quick-fill demo logins (dev environment):
          </div>
          <div className="row" style={{ gap: 6 }}>
            {DEMO_ACCOUNTS.map((a) => (
              <button
                key={a.user}
                type="button"
                className="small"
                onClick={() => {
                  setUsername(a.user);
                  setPassword(a.pass);
                }}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
