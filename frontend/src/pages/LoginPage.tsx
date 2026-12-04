import React, { useState } from 'react';
import { Eye, EyeOff, FlaskConical, Lock, ShieldCheck, User as UserIcon } from 'lucide-react';
import { apiFetch, getApiBase } from '../api/client';
import { useAppStore } from '../store/useAppStore';

export const LoginPage: React.FC = () => {
  const { loadMe, showToast } = useAppStore();
  const [mode, setMode] = useState<'login' | 'patient-portal'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [mousePos, setMousePos] = useState<{ x: string; y: string; bgX: string; bgY: string; rx: number; ry: number }>({
    x: '12%',
    y: '12%',
    bgX: '0%',
    bgY: '0%',
    rx: 0,
    ry: 0,
  });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [portalQuery, setPortalQuery] = useState('');
  const [portalResult, setPortalResult] = useState<any>(null);
  const [portalError, setPortalError] = useState('');
  const [portalLoading, setPortalLoading] = useState(false);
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
      className="login-canvas"
      style={{ ['--bg-mx' as any]: mousePos.bgX, ['--bg-my' as any]: mousePos.bgY }}
      onMouseMove={(e) => {
        const bgX = `${Math.round((e.clientX / window.innerWidth) * 100)}%`;
        const bgY = `${Math.round((e.clientY / window.innerHeight) * 100)}%`;
        setMousePos((prev) => ({ ...prev, bgX, bgY }));
      }}
    >
      <div className="login-orb login-orb-1" />
      <div className="login-orb login-orb-2" />
      <div className="login-orb login-orb-3" />
      <div
        className="login-glass-card"
        style={{
          maxWidth: mode === 'patient-portal' ? 600 : 420,
          ['--mx' as any]: mousePos.x,
          ['--my' as any]: mousePos.y,
          transform: `perspective(1100px) rotateX(${mousePos.rx}deg) rotateY(${mousePos.ry}deg)`,
        }}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const px = (e.clientX - rect.left) / rect.width;
          const py = (e.clientY - rect.top) / rect.height;
          setMousePos((prev) => ({
            ...prev,
            x: `${Math.round(px * 100)}%`,
            y: `${Math.round(py * 100)}%`,
            rx: Number(((0.5 - py) * 3.5).toFixed(2)),
            ry: Number(((px - 0.5) * 3.5).toFixed(2)),
          }));
        }}
        onMouseLeave={() => setMousePos((prev) => ({ ...prev, rx: 0, ry: 0 }))}
      >
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div className="login-brand-mark">
            <FlaskConical size={22} strokeWidth={2.2} />
          </div>
          <div style={{ fontSize: 21, fontWeight: 700, color: 'var(--text)', letterSpacing: '-0.02em' }}>Lab Software</div>
          <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>
            Diagnostic Laboratory Management Platform
          </div>
        </div>

        <div className="seg" style={{ width: '100%', marginBottom: 18 }}>
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => setMode('login')}
          >
            Staff / Admin Login
          </button>
          <button
            type="button"
            className={mode === 'patient-portal' ? 'active' : ''}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => setMode('patient-portal')}
          >
            Patient Report Portal
          </button>
        </div>

        {mode === 'patient-portal' ? (
          <div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!portalQuery.trim()) return;
                setPortalError('');
                setPortalResult(null);
                setPortalLoading(true);
                try {
                  const res = await apiFetch<any>(`/public/report-status?q=${encodeURIComponent(portalQuery.trim())}`);
                  setPortalResult(res);
                } catch (err: any) {
                  setPortalError(err.message || 'No report found');
                } finally {
                  setPortalLoading(false);
                }
              }}
              style={{ display: 'flex', gap: 8, marginBottom: 14 }}
            >
              <input
                type="text"
                value={portalQuery}
                onChange={(e) => setPortalQuery(e.target.value)}
                placeholder="Enter Lab No, Report No, MR No, or Mobile..."
                style={{ flex: 1, height: 40, borderRadius: 10 }}
                autoFocus
              />
              <button type="submit" className="primary" disabled={portalLoading}>
                {portalLoading ? 'Checking...' : 'Check Status'}
              </button>
            </form>

            {portalError && (
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '8px 10px', borderRadius: 6, fontSize: 12.5 }}>
                {portalError}
              </div>
            )}

            {portalResult && (
              <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 14 }}>
                <div className="between" style={{ marginBottom: 10 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>{portalResult.patient_name}</div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      Lab No: <code>{portalResult.lab_number}</code> · MR: <code>{portalResult.mr_number}</code>
                      {portalResult.report_number && <> · Report: <code>{portalResult.report_number}</code></>}
                    </div>
                  </div>
                  <span className={`tag ${portalResult.overall_status === 'Ready' ? 'green' : 'amber'}`}>
                    {portalResult.overall_status}
                  </span>
                </div>

                <div style={{ fontSize: 12.5, marginBottom: 10, padding: '8px 10px', background: 'var(--surface2)', borderRadius: 6 }}>
                  <div><strong>Registered:</strong> {new Date(portalResult.registered_at).toLocaleString()}</div>
                  <div><strong>Approximate Ready Time (TAT {portalResult.tat_hours}h):</strong> {new Date(portalResult.estimated_ready_at).toLocaleString()}</div>
                </div>

                <div style={{ marginBottom: 10 }}>
                  <strong style={{ fontSize: 12 }}>Tests Included:</strong>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                    {(portalResult.tests || []).map((t: any, i: number) => (
                      <span key={i} className="tag blue">{t.test_code}: {t.status}</span>
                    ))}
                  </div>
                </div>

                {portalResult.payment_pending ? (
                  <div style={{ background: '#fef3c7', border: '1px solid #f59e0b', color: '#92400e', padding: '10px 12px', borderRadius: 6, fontSize: 13 }}>
                    <strong>Payment Pending:</strong> Balance of <strong>Rs {Number(portalResult.balance).toLocaleString()}</strong> (Total Rs {Number(portalResult.total_amount).toLocaleString()}, Paid Rs {Number(portalResult.paid_amount).toLocaleString()}) must be cleared at the lab counter before downloading the report.
                  </div>
                ) : portalResult.can_download ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {portalResult.report_results && portalResult.report_results.length > 0 && (
                      <div style={{ maxHeight: 220, overflow: 'auto', border: '1px solid var(--border)', borderRadius: 8, padding: 8, background: 'var(--surface-solid)' }}>
                        {portalResult.report_results.map((tr: any, ti: number) => (
                          <div key={ti} style={{ marginBottom: 8 }}>
                            <div style={{ fontWeight: 700, fontSize: 12, color: 'var(--accent)', marginBottom: 4 }}>{tr.test_name} ({tr.test_code})</div>
                            <table style={{ width: '100%', fontSize: 11.5 }}>
                              <thead>
                                <tr><th>Parameter</th><th className="num-col">Result</th><th>Ref Range</th><th>Flag</th></tr>
                              </thead>
                              <tbody>
                                {(tr.items || []).map((it: any, ii: number) => (
                                  <tr key={ii}>
                                    <td>{it.parameter}</td>
                                    <td className="num-col"><strong>{it.value}</strong> {it.unit}</td>
                                    <td style={{ color: 'var(--muted)' }}>{it.ref_range || '—'}</td>
                                    <td><span className={`tag ${it.flag === 'H' || it.flag === 'CH' || it.flag === 'L' || it.flag === 'CL' ? 'crit' : 'green'}`}>{it.flag || 'N'}</span></td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ))}
                      </div>
                    )}
                    <a
                      href={`${getApiBase()}/public/reports/${portalResult.report_id}/pdf?code=${encodeURIComponent(portalResult.lab_number)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="primary"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: 10,
                        background: 'var(--accent)',
                        color: '#fff',
                        textDecoration: 'none',
                        fontWeight: 600,
                      }}
                    >
                      Download Final Report (PDF)
                    </a>
                  </div>
                ) : (
                  <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                    Payment is cleared. Your report is currently at stage: <strong>{portalResult.overall_status}</strong>.
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 5, fontWeight: 500 }}>
              Username
            </label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <UserIcon size={15} style={{ position: 'absolute', left: 12, color: 'var(--muted)', pointerEvents: 'none' }} />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                required
                autoFocus
                style={{ width: '100%', paddingLeft: 36, height: 40, borderRadius: 10 }}
              />
            </div>
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 5, fontWeight: 500 }}>
              Password
            </label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Lock size={15} style={{ position: 'absolute', left: 12, color: 'var(--muted)', pointerEvents: 'none' }} />
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                required
                style={{ width: '100%', paddingLeft: 36, paddingRight: 38, height: 40, borderRadius: 10 }}
              />
              <button
                type="button"
                onClick={() => setShowPass((s) => !s)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute',
                  right: 6,
                  minHeight: 28,
                  padding: '0 6px',
                  border: 'none',
                  background: 'transparent',
                  boxShadow: 'none',
                  color: 'var(--muted)',
                }}
              >
                {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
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
                style={{ width: '100%', height: 40, borderRadius: 10 }}
              />
            </div>
          )}
          {errorMsg && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '8px 10px', borderRadius: 8, fontSize: 12.5 }}>
              {errorMsg}
            </div>
          )}
          <button
            type="submit"
            className="primary"
            style={{
              justifyContent: 'center',
              marginTop: 6,
              height: 42,
              borderRadius: 10,
              fontSize: 14,
              fontWeight: 600,
              backgroundImage: 'radial-gradient(circle at 0% 0%, rgba(255, 255, 255, 0.24) 0%, transparent 55%)',
            }}
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 11.5, color: 'var(--muted)', marginTop: 4 }}>
            <ShieldCheck size={13} />
            <span>CC-Isolated · Role-Controlled · Encrypted Session</span>
          </div>
        </form>
        )}
      </div>
    </div>
  );
};
