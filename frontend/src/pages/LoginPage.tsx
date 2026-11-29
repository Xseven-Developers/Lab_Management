import React, { useState } from 'react';
import { apiFetch } from '../api/client';
import { useAppStore } from '../store/useAppStore';

export const LoginPage: React.FC = () => {
  const { loadMe, showToast } = useAppStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [apiUrl, setApiUrl] = useState(() => localStorage.getItem('lab_api_url') || '');
  const isHostedWithoutApi =
    !import.meta.env.VITE_API_URL &&
    typeof window !== 'undefined' &&
    !['localhost', '127.0.0.1'].includes(window.location.hostname);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (isHostedWithoutApi && !apiUrl.trim()) {
      setErrorMsg('Please enter your live Render Backend URL below before signing in.');
      return;
    }
    if (apiUrl.trim()) {
      localStorage.setItem('lab_api_url', apiUrl.trim().replace(/\/$/, ''));
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ access_token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      localStorage.setItem('lab_token', res.access_token);
      await loadMe();
    } catch (err: any) {
      const msg = err.message || 'Login failed';
      setErrorMsg(msg);
      showToast(msg);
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
      <div className="panel" style={{ width: '100%', maxWidth: 420, padding: 28 }}>
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--accent)' }}>Lab Software</div>
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>
            Medical Laboratory Management System
          </div>
        </div>

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              required
              autoFocus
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
              placeholder="Enter password"
              required
              style={{ width: '100%' }}
            />
          </div>
          {isHostedWithoutApi && (
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>
                Backend API URL (Render)
              </label>
              <input
                type="url"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                placeholder="https://lab-management-api.onrender.com"
                style={{ width: '100%' }}
              />
            </div>
          )}
          {errorMsg && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '8px 10px', borderRadius: 6, fontSize: 12.5 }}>
              {errorMsg}
            </div>
          )}
          <button type="submit" className="primary" style={{ justifyContent: 'center', marginTop: 4 }} disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
};
