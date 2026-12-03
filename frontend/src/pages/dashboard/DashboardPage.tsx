import React, { useEffect, useState } from 'react';
import {
  Users, FilePlus, TestTube, ClipboardList, AlertTriangle,
  Wallet, Clock, Package, Plus, Search, SlidersHorizontal,
  TrendingUp, TrendingDown
} from 'lucide-react';
import { apiFetch } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import { formatMoney } from '../../utils/lab';
import { RegistrationForm } from '../patient/RegistrationForm';

type Period = 'today' | 'week' | 'month' | 'custom';

const ALL_CARD_KEYS = [
  'total_patients',
  'todays_registrations',
  'pending_results',
  'revenue_today',
  'pending_samples',
  'critical_results',
  'outstanding_payments',
  'stock_alerts',
] as const;

export const DashboardPage: React.FC = () => {
  const { user, navigate, setSelectedRegistrationId, setHighlightedPatientId, showToast } = useAppStore();
  const [data, setData] = useState<any>(null);
  const [period, setPeriod] = useState<Period>('week');
  const [dateFrom, setDateFrom] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().slice(0, 10);
  });
  const [dateTo, setDateTo] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [showNewReg, setShowNewReg] = useState(false);
  const [showFindPat, setShowFindPat] = useState(false);
  const [findQ, setFindQ] = useState('');
  const [findRes, setFindRes] = useState<any[]>([]);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hoveredBar, setHoveredBar] = useState<number | null>(null);

  // Card customization settings (persisted in localStorage)
  const [showCardSettings, setShowCardSettings] = useState(false);
  const [cardLimit, setCardLimit] = useState<number>(() => {
    const saved = localStorage.getItem('dash_card_limit');
    return saved ? Number(saved) : 4;
  });
  const [visibleCards, setVisibleCards] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('dash_visible_cards');
      return saved ? JSON.parse(saved) : [...ALL_CARD_KEYS];
    } catch {
      return [...ALL_CARD_KEYS];
    }
  });

  const load = async (p: Period = period, df: string = dateFrom, dt: string = dateTo) => {
    try {
      const qs = new URLSearchParams({ period: p });
      if (p === 'custom') {
        if (df) qs.set('date_from', df);
        if (dt) qs.set('date_to', dt);
      }
      const res = await apiFetch(`/dashboard/overview?${qs.toString()}`);
      setData(res);
    } catch (e: any) {
      showToast(e.message);
    }
  };

  useEffect(() => {
    load(period, dateFrom, dateTo);
  }, [period]);

  const searchPatients = async (q: string) => {
    setFindQ(q);
    if (q.trim().length < 2) {
      setFindRes([]);
      return;
    }
    const res = await apiFetch<any[]>(`/patients/find?q=${encodeURIComponent(q.trim())}`);
    setFindRes(res);
  };

  if (!data) return <div className="panel">Loading dashboard...</div>;

  const k = data.kpis || {};
  const allCards = [
    { key: 'total_patients', label: period === 'custom' ? 'Patients (Custom Range)' : 'Total Patients', val: String(k.total_patients ?? 0).padStart(2, '0'), trend: period === 'custom' ? `${dateFrom} → ${dateTo}` : 'Active period', up: true, icon: Users },
    { key: 'todays_registrations', label: period === 'today' ? "Today's Registrations" : period === 'week' ? 'Weekly Registrations' : period === 'month' ? 'Monthly Registrations' : 'Registrations (Range)', val: String(k.todays_registrations ?? 0).padStart(2, '0'), trend: 'Registered samples', up: true, icon: FilePlus },
    { key: 'pending_results', label: 'Pending Results', val: String(k.pending_results ?? 0).padStart(2, '0'), trend: 'In lab queue', up: false, icon: ClipboardList },
    { key: 'revenue_today', label: period === 'today' ? 'Revenue Today' : period === 'week' ? 'Revenue (Week)' : period === 'month' ? 'Revenue (Month)' : 'Revenue (Range)', val: formatMoney(k.revenue_today), trend: 'Collected amount', up: true, icon: Wallet },
    { key: 'pending_samples', label: 'Pending Samples', val: String(k.pending_samples ?? 0).padStart(2, '0'), trend: 'Awaiting processing', up: false, icon: TestTube },
    { key: 'critical_results', label: 'Critical Results', val: String(k.critical_results ?? 0).padStart(2, '0'), trend: 'Needs attention', up: false, icon: AlertTriangle },
    { key: 'outstanding_payments', label: 'Outstanding Dues', val: formatMoney(k.outstanding_payments), trend: 'Receivable balance', up: true, icon: Clock },
    { key: 'stock_alerts', label: 'Stock Alerts', val: String(k.stock_alerts ?? 0).padStart(2, '0'), trend: 'Low / near-expiry', up: false, icon: Package },
  ];

  const displayedCards = allCards.filter((c) => visibleCards.includes(c.key)).slice(0, cardLimit);

  // Smooth SVG Area / Line Chart ("Revenue Trend")
  const trendPts: any[] = data.trend || [];
  const maxRev = Math.max(1000, ...trendPts.map((t) => t.revenue || 0));
  const svgW = 560;
  const svgH = 210;
  const padL = 44;
  const padR = 16;
  const padT = 22;
  const padB = 28;
  const chartW = svgW - padL - padR;
  const chartH = svgH - padT - padB;

  const coords = trendPts.map((t, i) => {
    const x = trendPts.length > 1 ? padL + (i / (trendPts.length - 1)) * chartW : padL + chartW / 2;
    const y = padT + chartH - ((t.revenue || 0) / maxRev) * chartH;
    return { x, y, ...t };
  });
  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const areaPath = coords.length > 0
    ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + chartH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + chartH).toFixed(1)} Z`
    : '';
  const activePt = hoveredIdx !== null ? coords[hoveredIdx] : coords[Math.floor(coords.length / 2)];
  const firstRev = coords.length > 0 ? (coords[0].revenue || 0) : 0;
  const lastRev = coords.length > 0 ? (coords[coords.length - 1].revenue || 0) : 0;
  const overallUp = lastRev >= firstRev;
  const growthColor = overallUp ? '#16a34a' : '#dc2626';

  // Rounded Pill Bar Chart ("Patient & Center Flow")
  const centerBars: any[] = (data.center_payments || []).slice(0, 7);
  const maxCenterVal = Math.max(1, ...centerBars.map((c) => (c.received || 0) + (c.approved || 0) + (c.remaining || 0)));
  const activeBarIdx = hoveredBar !== null ? hoveredBar : Math.min(3, Math.max(0, centerBars.length - 1));

  return (
    <div>
      {/* Welcome Greeting Strip + Today/Weekly/Monthly Filter + Actions */}
      <div className="panel between" style={{ padding: '16px 20px', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 21, fontWeight: 700, letterSpacing: '-0.02em' }}>
            Welcome, {user?.full_name}
          </h1>
          <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>
            {user?.role_name} · {user?.location_name} · {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
          </div>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <div className="seg" style={{ background: 'var(--bg)', borderRadius: 10, padding: 3, border: '1px solid var(--border)' }}>
            {([
              { key: 'today', label: 'Today' },
              { key: 'week', label: 'Weekly' },
              { key: 'month', label: 'Monthly' },
              { key: 'custom', label: 'Custom Range' },
            ] as const).map((p) => (
              <button
                key={p.key}
                type="button"
                className={period === p.key ? 'active' : ''}
                style={{ borderRadius: 8, minHeight: 30, fontSize: 12.5 }}
                onClick={() => setPeriod(p.key)}
              >
                {p.label}
              </button>
            ))}
          </div>
          {period === 'custom' && (
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} style={{ minHeight: 32, fontSize: 12 }} />
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>to</span>
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} style={{ minHeight: 32, fontSize: 12 }} />
              <button type="button" className="small primary" onClick={() => load('custom', dateFrom, dateTo)}>
                Apply
              </button>
            </div>
          )}
          <button type="button" onClick={() => setShowCardSettings(true)} title="Customize visible KPI cards on Dashboard">
            <SlidersHorizontal size={14} /> Card Settings
          </button>
          <button type="button" onClick={() => setShowFindPat(true)}>
            <Search size={14} /> Search Patient
          </button>
          <button type="button" className="primary" onClick={() => setShowNewReg(true)}>
            <Plus size={14} /> New Registration
          </button>
        </div>
      </div>

      {/* Minimal White KPI Cards (matching screenshot) */}
      <div className="dash-kpi-grid">
        {displayedCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.key} className="dash-kpi-card">
              <div className="dash-kpi-head">
                <Icon size={15} style={{ color: 'var(--muted)' }} />
                <span>{c.label}</span>
              </div>
              <div className="dash-kpi-val">{c.val}</div>
              <div className="dash-kpi-trend" style={{ color: c.up ? '#10b981' : '#ef4444' }}>
                {c.up ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                <span>{c.trend}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Professional Area/Line Chart + Rounded Pill Bar Chart */}
      <div className="dash-charts-grid">
        {/* Business Growth Trend Area Chart (Green = Growth, Red = Decrease) */}
        <div className="panel" style={{ marginBottom: 0 }}>
          <div className="between" style={{ marginBottom: 8 }}>
            <div className="row" style={{ gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 15 }}>Business Growth Trend</h2>
              <span className={`tag ${overallUp ? 'green' : 'crit'}`}>
                {overallUp ? '▲ Growth' : '▼ Decrease'}
              </span>
            </div>
            <span style={{ fontSize: 12, color: 'var(--muted)', border: '1px solid var(--border)', borderRadius: 8, padding: '4px 10px' }}>
              {period === 'today' ? 'Today' : period === 'week' ? 'Last 7 Days' : period === 'month' ? 'Last 12 Days' : `${dateFrom} → ${dateTo}`}
            </span>
          </div>
          <div style={{ position: 'relative' }}>
            {activePt && (
              <div
                style={{
                  position: 'absolute',
                  top: 4,
                  right: 12,
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  padding: '6px 12px',
                  boxShadow: '0 4px 14px rgba(15, 23, 42, 0.12)',
                  fontSize: 12,
                  pointerEvents: 'none',
                }}
              >
                <div style={{ color: 'var(--muted)', fontSize: 11 }}>{activePt.label}</div>
                <div>
                  <strong style={{ fontSize: 14, color: growthColor }}>{formatMoney(activePt.revenue)}</strong>{' '}
                  <span style={{ color: 'var(--muted)' }}>({activePt.registrations} reg)</span>
                </div>
              </div>
            )}
            <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 220 }}>
              <defs>
                <linearGradient id="revAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={growthColor} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={growthColor} stopOpacity="0.01" />
                </linearGradient>
              </defs>
              {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                const gy = padT + chartH - f * chartH;
                const val = Math.round(maxRev * f);
                const lbl = val >= 1000 ? `${Math.round(val / 1000)}k` : String(val);
                return (
                  <g key={f}>
                    <line x1={padL} y1={gy} x2={svgW - padR} y2={gy} stroke="var(--border)" strokeWidth="1" />
                    <text x={padL - 8} y={gy + 3} textAnchor="end" fontSize="10" fill="#94a3b8">
                      {lbl}
                    </text>
                  </g>
                );
              })}
              {areaPath && <path d={areaPath} fill="url(#revAreaGrad)" />}
              {coords.slice(1).map((c, idx) => {
                const prev = coords[idx];
                const segUp = (c.revenue || 0) >= (prev.revenue || 0);
                const segColor = segUp ? '#16a34a' : '#dc2626';
                return (
                  <line
                    key={`seg-${idx}`}
                    x1={prev.x}
                    y1={prev.y}
                    x2={c.x}
                    y2={c.y}
                    stroke={segColor}
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                );
              })}
              {activePt && (
                <line
                  x1={activePt.x}
                  y1={activePt.y}
                  x2={activePt.x}
                  y2={padT + chartH}
                  stroke={growthColor}
                  strokeDasharray="3 3"
                  strokeWidth="1.2"
                />
              )}
              {coords.map((c, i) => {
                const isActive = activePt?.label === c.label;
                const prevRev = i > 0 ? (coords[i - 1].revenue || 0) : (c.revenue || 0);
                const ptColor = (c.revenue || 0) >= prevRev ? '#16a34a' : '#dc2626';
                return (
                  <g
                    key={i}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  >
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={isActive ? 5 : 3.2}
                      fill={isActive ? ptColor : 'var(--surface)'}
                      stroke={ptColor}
                      strokeWidth="2"
                    />
                    <text x={c.x} y={svgH - 8} textAnchor="middle" fontSize="10" fill="#94a3b8">
                      {c.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Center / Patient Flow Rounded Pill Bar Chart */}
        <div className="panel" style={{ marginBottom: 0 }}>
          <div className="between" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 15 }}>Collection Center Flow &amp; Collections</h2>
            <span style={{ fontSize: 12, color: 'var(--muted)', border: '1px solid var(--border)', borderRadius: 8, padding: '4px 10px' }}>
              {period === 'today' ? 'Today' : period === 'week' ? 'Week' : 'Month'}
            </span>
          </div>

          {centerBars.length === 0 ? (
            <div style={{ color: 'var(--muted)', fontSize: 13, padding: 24, textAlign: 'center' }}>
              No center collection records yet.
            </div>
          ) : (
            <div style={{ position: 'relative', paddingTop: 28 }}>
              {centerBars[activeBarIdx] && (
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    right: 8,
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    padding: '6px 12px',
                    boxShadow: '0 4px 14px rgba(15, 23, 42, 0.12)',
                    fontSize: 11.5,
                  }}
                >
                  <div style={{ fontWeight: 600, marginBottom: 2 }}>{centerBars[activeBarIdx].center}</div>
                  <div style={{ color: '#0d9488' }}>Received: {formatMoney(centerBars[activeBarIdx].received)}</div>
                  <div style={{ color: '#1d4ed8' }}>Remaining: {formatMoney(centerBars[activeBarIdx].remaining)}</div>
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', height: 175, gap: 10 }}>
                {centerBars.map((b, i) => {
                  const tot = (b.received || 0) + (b.approved || 0) + (b.remaining || 0);
                  const pct = Math.max(18, Math.round((tot / maxCenterVal) * 100));
                  const isSel = i === activeBarIdx;
                  return (
                    <div
                      key={b.location_id}
                      onMouseEnter={() => setHoveredBar(i)}
                      onClick={() => navigate('accounting', 'invoices')}
                      style={{
                        flex: 1,
                        maxWidth: 34,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 8,
                        cursor: 'pointer',
                      }}
                    >
                      <div
                        style={{
                          width: '100%',
                          height: 145,
                          background: 'var(--surface2)',
                          borderRadius: 12,
                          display: 'flex',
                          alignItems: 'flex-end',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: '100%',
                            height: `${pct}%`,
                            background: isSel ? '#0d9488' : 'var(--border2)',
                            borderRadius: 12,
                            transition: 'height 0.25s ease, background 0.2s ease',
                          }}
                        />
                      </div>
                      <span style={{ fontSize: 10.5, color: isSel ? 'var(--text)' : 'var(--muted)', fontWeight: isSel ? 600 : 400 }}>
                        {b.code || b.center.slice(0, 4)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Critical Alerts + Pending Approvals (matching screenshot cards) */}
      <div className="grid2">
        <div className="panel" style={{ marginBottom: 0 }}>
          <div className="between" style={{ marginBottom: 12 }}>
            <div className="row" style={{ gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 15 }}>Critical Alerts</h2>
              <span className="tag crit">{data.critical_alerts.length}</span>
            </div>
            <button type="button" className="small" onClick={() => navigate('results', 'critical')}>
              View Queue
            </button>
          </div>
          {data.critical_alerts.length === 0 ? (
            <div style={{ color: 'var(--muted)', fontSize: 13 }}>No unacknowledged critical alerts.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data.critical_alerts.map((c: any) => (
                <div
                  key={c.id}
                  className="between"
                  style={{
                    padding: '12px 14px',
                    borderRadius: 12,
                    border: '1px solid var(--border)',
                    background: 'var(--surface2)',
                  }}
                >
                  <div className="row" style={{ gap: 10 }}>
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: '50%',
                        background: 'var(--red-bg)',
                        color: 'var(--red)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: 12,
                      }}
                    >
                      CR
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>
                        {c.patient_name} — {c.parameter}: {c.value}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {c.test_name} · {c.lab_number}
                      </div>
                    </div>
                  </div>
                  <span className={`tag ${c.notified ? 'green' : 'crit'}`}>
                    {c.notified ? 'Notified' : 'Pending Call'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="panel" style={{ marginBottom: 0 }}>
          <div className="between" style={{ marginBottom: 12 }}>
            <div className="row" style={{ gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 15 }}>Pending Approvals</h2>
              <span className="tag amber">{data.pending_approvals.length}</span>
            </div>
            <button type="button" className="small" onClick={() => navigate('results', 'entry')}>
              Open Workbench
            </button>
          </div>
          {data.pending_approvals.length === 0 ? (
            <div style={{ color: 'var(--muted)', fontSize: 13 }}>No results waiting for approval.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data.pending_approvals.slice(0, 4).map((p: any) => (
                <div
                  key={p.registration_test_id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 12,
                    border: '1px solid var(--border)',
                    background: 'var(--surface2)',
                  }}
                >
                  <div className="between" style={{ marginBottom: 8 }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{p.patient_name}</div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {p.test_name} · {p.lab_number}
                      </div>
                    </div>
                    <span className="tag blue">{p.priority}</span>
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <span className="tag amber" style={{ fontSize: 11 }}>{p.status}</span>
                    <button
                      type="button"
                      className="small primary"
                      style={{ flex: 1, justifyContent: 'center' }}
                      onClick={() => {
                        setSelectedRegistrationId(p.registration_id);
                        navigate('results', 'entry');
                      }}
                    >
                      Inspect in Result Workbench
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Customize Cards Modal */}
      {showCardSettings && (
        <div className="modal-backdrop" onClick={() => setShowCardSettings(false)}>
          <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Dashboard Card Settings</h2>
              <button type="button" className="small" onClick={() => setShowCardSettings(false)}>Close</button>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                How many KPI cards to display
              </label>
              <div className="seg">
                {[4, 6, 8].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={cardLimit === n ? 'active' : ''}
                    onClick={() => {
                      setCardLimit(n);
                      localStorage.setItem('dash_card_limit', String(n));
                    }}
                  >
                    {n} Cards
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                Select visible cards
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {allCards.map((c) => {
                  const checked = visibleCards.includes(c.key);
                  return (
                    <label key={c.key} className="between" style={{ padding: '6px 8px', border: '1px solid var(--border)', borderRadius: 8, cursor: 'pointer' }}>
                      <span style={{ fontSize: 13 }}>{c.label}</span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          const next = checked
                            ? visibleCards.filter((x) => x !== c.key)
                            : [...visibleCards, c.key];
                          if (next.length === 0) return;
                          setVisibleCards(next);
                          localStorage.setItem('dash_visible_cards', JSON.stringify(next));
                        }}
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New Registration Popup */}
      {showNewReg && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>New Registration</h2>
              <button type="button" className="small" onClick={() => setShowNewReg(false)}>Close</button>
            </div>
            <RegistrationForm
              onSuccess={(res) => {
                setShowNewReg(false);
                setHighlightedPatientId(res.patient_id);
                showToast(`Registered ${res.lab_number} (${res.invoice_number})`);
                navigate('patient', 'list');
              }}
              onCancel={() => setShowNewReg(false)}
            />
          </div>
        </div>
      )}

      {/* Search Patient Popup */}
      {showFindPat && (
        <div className="modal-backdrop" onClick={() => setShowFindPat(false)}>
          <div className="modal-card" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Find Patient</h2>
              <button type="button" className="small" onClick={() => setShowFindPat(false)}>Close</button>
            </div>
            <input
              type="text"
              autoFocus
              value={findQ}
              onChange={(e) => searchPatients(e.target.value)}
              placeholder="Search by MR No, Lab No, Name, CNIC, or Mobile..."
              style={{ width: '100%', marginBottom: 12 }}
            />
            {findRes.map((p) => (
              <div
                key={p.id}
                onClick={() => {
                  setShowFindPat(false);
                  setHighlightedPatientId(p.id);
                  navigate('patient', 'list');
                }}
                style={{
                  padding: '10px 12px',
                  borderBottom: '1px solid var(--border)',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <strong>{p.name}</strong> ({p.age_years || '—'} / {p.gender})
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                    {p.mr_number} · {p.mobile} · {p.cnic || 'No CNIC'}
                  </div>
                </div>
                <span className="tag blue">Open</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
