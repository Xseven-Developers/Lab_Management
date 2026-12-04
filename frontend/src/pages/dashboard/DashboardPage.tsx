import React, { useEffect, useState } from 'react';
import {
  Users, FilePlus, TestTube, ClipboardList, AlertTriangle,
  Wallet, Clock, Package, Plus, SlidersHorizontal
} from 'lucide-react';
import { apiFetch } from '../../api/client';
import { getEffectivePermissions, useAppStore } from '../../store/useAppStore';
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
  const { user, previewRole, navigate, setSelectedRegistrationId, setHighlightedPatientId, showToast } = useAppStore();
  const canRegister = (getEffectivePermissions(user, previewRole).patient || []).includes('new');
  const [data, setData] = useState<any>(null);
  const [period, setPeriod] = useState<Period>('week');
  const [dateFrom, setDateFrom] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().slice(0, 10);
  });
  const [dateTo, setDateTo] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [showNewReg, setShowNewReg] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hoveredBar, setHoveredBar] = useState<number | null>(null);
  const [trendMetric, setTrendMetric] = useState<'revenue' | 'registrations'>('revenue');
  const [notifFilter, setNotifFilter] = useState<string>('all');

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

  // Smooth SVG Area / Line Chart ("Business Growth Trend")
  const trendPts: any[] = data.trend || [];
  const maxMetric = trendMetric === 'revenue'
    ? Math.max(1000, ...trendPts.map((t) => t.revenue || 0))
    : Math.max(5, ...trendPts.map((t) => t.registrations || 0));
  const svgW = 560;
  const svgH = 210;
  const padL = 44;
  const padR = 16;
  const padT = 22;
  const padB = 28;
  const chartW = svgW - padL - padR;
  const chartH = svgH - padT - padB;

  const coords = trendPts.map((t, i) => {
    const val = trendMetric === 'revenue' ? (t.revenue || 0) : (t.registrations || 0);
    const x = trendPts.length > 1 ? padL + (i / (trendPts.length - 1)) * chartW : padL + chartW / 2;
    const y = padT + chartH - (val / maxMetric) * chartH;
    return { x, y, ...t };
  });
  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const areaPath = coords.length > 0
    ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + chartH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + chartH).toFixed(1)} Z`
    : '';
  const activePt = hoveredIdx !== null ? coords[hoveredIdx] : coords[Math.floor(coords.length / 2)];
  const firstRev = coords.length > 0 ? (trendMetric === 'revenue' ? (coords[0].revenue || 0) : (coords[0].registrations || 0)) : 0;
  const lastRev = coords.length > 0 ? (trendMetric === 'revenue' ? (coords[coords.length - 1].revenue || 0) : (coords[coords.length - 1].registrations || 0)) : 0;
  const overallUp = lastRev >= firstRev;
  const growthColor = 'var(--accent)';

  // Rounded Pill Bar Chart ("Patient & Center Flow")
  const centerBars: any[] = (data.center_payments || []).slice(0, 7);
  const maxCenterVal = Math.max(1, ...centerBars.map((c) => (c.received || 0) + (c.approved || 0) + (c.remaining || 0)));
  const activeBarIdx = hoveredBar !== null ? hoveredBar : Math.min(3, Math.max(0, centerBars.length - 1));

  return (
    <div>
      {/* Welcome Greeting Strip + Today/Weekly/Monthly Filter + Actions (single row on desktop) */}
      <div className="panel between" style={{ padding: '14px 18px', gap: 10, alignItems: 'center' }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>
            Welcome, {user?.full_name}
          </h1>
          <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2, whiteSpace: 'nowrap' }}>
            {user?.role_name} · {user?.location_name} · {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
          </div>
        </div>
        <div className="dash-controls">
          <div className="seg" style={{ background: 'var(--bg)', borderRadius: 8, padding: 2, border: '1px solid var(--border)', flexShrink: 0 }}>
            {([
              { key: 'today', label: 'Today' },
              { key: 'week', label: 'Weekly' },
              { key: 'month', label: 'Monthly' },
              { key: 'custom', label: 'Custom' },
            ] as const).map((p) => (
              <button
                key={p.key}
                type="button"
                className={period === p.key ? 'active' : ''}
                style={{ borderRadius: 6, minHeight: 28, padding: '0 9px', fontSize: 12, whiteSpace: 'nowrap' }}
                onClick={() => setPeriod(p.key)}
              >
                {p.label}
              </button>
            ))}
          </div>
          {period === 'custom' && (
            <div className="row" style={{ gap: 4, flexWrap: 'nowrap', flexShrink: 0, alignItems: 'center' }}>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                style={{ width: 116, minHeight: 30, fontSize: 11.5, padding: '2px 6px' }}
              />
              <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>–</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                style={{ width: 116, minHeight: 30, fontSize: 11.5, padding: '2px 6px' }}
              />
              <button
                type="button"
                className="small primary"
                style={{ minHeight: 30, padding: '0 10px', whiteSpace: 'nowrap' }}
                onClick={() => load('custom', dateFrom, dateTo)}
              >
                Apply
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowCardSettings(true)}
            title="Customize visible KPI cards on Dashboard"
            style={{ minHeight: 32, padding: '0 10px', fontSize: 12, whiteSpace: 'nowrap', flexShrink: 0 }}
          >
            <SlidersHorizontal size={13} /> Card Settings
          </button>
          {canRegister && (
            <button
              type="button"
              className="primary"
              onClick={() => setShowNewReg(true)}
              style={{ minHeight: 32, padding: '0 12px', fontSize: 12.5, whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              <Plus size={14} /> New Registration
            </button>
          )}
        </div>
      </div>

      {/* Blue Glass KPI Cards (Left Circular Icon, White Text, Tabular Numbers) */}
      <div className="kpis">
        {displayedCards.map((c, idx) => {
          const Icon = c.icon;
          const shadeClass = `shade-${(idx % 4) + 1}`;
          return (
            <div key={c.key} className={`kpi-card ${shadeClass}`}>
              <div className="kpi-icon">
                <Icon size={18} strokeWidth={2} />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="kpi-lbl">{c.label}</div>
                <div className="kpi-num">{c.val}</div>
                <div className="kpi-trend">
                  {c.up ? '▲' : '▼'} {c.trend}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Theme Blue Line Chart + Center Flow Bar Chart */}
      <div className="dash-charts-grid">
        <div className="panel" style={{ marginBottom: 0 }}>
          <div className="between" style={{ marginBottom: 8 }}>
            <div className="row" style={{ gap: 10 }}>
              <h2 style={{ margin: 0, fontSize: 15 }}>Business Growth Trend</h2>
              <span className={`tag ${overallUp ? 'green' : 'crit'}`}>
                {overallUp ? '▲ Growth' : '▼ Decrease'}
              </span>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <div className="seg">
                <button type="button" className={trendMetric === 'revenue' ? 'active' : ''} style={{ minHeight: 24, fontSize: 11, padding: '0 8px' }} onClick={() => setTrendMetric('revenue')}>Revenue</button>
                <button type="button" className={trendMetric === 'registrations' ? 'active' : ''} style={{ minHeight: 24, fontSize: 11, padding: '0 8px' }} onClick={() => setTrendMetric('registrations')}>Patients</button>
              </div>
            </div>
          </div>
          <div style={{ position: 'relative' }}>
            {activePt && (
              <div
                style={{
                  position: 'absolute',
                  top: 4,
                  right: 12,
                  background: 'var(--surface)',
                  backdropFilter: 'blur(12px)',
                  border: '1px solid var(--glass-border)',
                  borderRadius: 10,
                  padding: '6px 12px',
                  boxShadow: 'var(--shadow)',
                  fontSize: 12,
                  pointerEvents: 'none',
                }}
              >
                <div style={{ color: 'var(--muted)', fontSize: 11 }}>{activePt.label}</div>
                <div>
                  <strong style={{ fontSize: 14, color: 'var(--accent)' }}>{formatMoney(activePt.revenue)}</strong>{' '}
                  <span style={{ color: 'var(--muted)' }}>({activePt.registrations} reg)</span>
                </div>
              </div>
            )}
            <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 220 }}>
              <defs>
                <linearGradient id="revAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.01" />
                </linearGradient>
              </defs>
              {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                const gy = padT + chartH - f * chartH;
                const val = Math.round(maxMetric * f);
                const lbl = trendMetric === 'revenue' && val >= 1000 ? `${Math.round(val / 1000)}k` : String(val);
                return (
                  <g key={f}>
                    <line x1={padL} y1={gy} x2={svgW - padR} y2={gy} stroke="var(--border)" strokeWidth="1" strokeDasharray="3 3" />
                    <text x={padL - 8} y={gy + 3} textAnchor="end" fontSize="10" fill="var(--muted)">
                      {lbl}
                    </text>
                  </g>
                );
              })}
              {areaPath && <path d={areaPath} fill="url(#revAreaGrad)" />}
              {linePath && <path d={linePath} fill="none" stroke={growthColor} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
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
                      fill={isActive ? growthColor : 'var(--surface-solid)'}
                      stroke={growthColor}
                      strokeWidth="2"
                    />
                    <text x={c.x} y={svgH - 8} textAnchor="middle" fontSize="10" fill="var(--muted)">
                      {c.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Collection Center Flow Bar Chart */}
        <div className="panel" style={{ marginBottom: 0 }}>
          <div className="between" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 15 }}>Collection Center Flow &amp; Collections</h2>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>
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
                    backdropFilter: 'blur(12px)',
                    border: '1px solid var(--glass-border)',
                    borderRadius: 10,
                    padding: '6px 12px',
                    boxShadow: 'var(--shadow)',
                    fontSize: 11.5,
                  }}
                >
                  <div style={{ fontWeight: 600, marginBottom: 2 }}>{centerBars[activeBarIdx].center}</div>
                  <div style={{ color: 'var(--st-green)', fontWeight: 600 }}>Received: {formatMoney(centerBars[activeBarIdx].received)}</div>
                  <div style={{ color: 'var(--accent)', fontWeight: 600 }}>Remaining: {formatMoney(centerBars[activeBarIdx].remaining)}</div>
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
                          borderRadius: 10,
                          display: 'flex',
                          alignItems: 'flex-end',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: '100%',
                            height: `${pct}%`,
                            background: isSel ? 'var(--accent)' : 'rgba(29, 78, 216, 0.28)',
                            borderRadius: 10,
                            transition: 'height 0.22s ease, background 0.2s ease',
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

      {/* Department Volume & Workflow Pipeline Charts */}
      <div className="grid2" style={{ marginBottom: 16 }}>
        <div className="panel" style={{ marginBottom: 0 }}>
          <div className="between" style={{ marginBottom: 10 }}>
            <h2 style={{ margin: 0, fontSize: 15 }}>Department / Test Category Volume</h2>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>Top categories</span>
          </div>
          {(() => {
            const cats: any[] = data.category_breakdown || [];
            const maxCat = Math.max(1, ...cats.map((c) => c.count || 0));
            return cats.length === 0 ? (
              <div style={{ color: 'var(--muted)', fontSize: 13 }}>No category volume in this range.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {cats.map((c) => (
                  <div key={c.category}>
                    <div className="between" style={{ fontSize: 12.5, marginBottom: 4 }}>
                      <strong>{c.category}</strong>
                      <span style={{ color: 'var(--muted)' }}>{c.count} tests · {formatMoney(c.revenue)}</span>
                    </div>
                    <div style={{ height: 10, borderRadius: 999, background: 'var(--surface2)', overflow: 'hidden' }}>
                      <div style={{ width: `${Math.max(8, Math.round((c.count / maxCat) * 100))}%`, height: '100%', background: 'var(--accent)', borderRadius: 999 }} />
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>

        <div className="panel" style={{ marginBottom: 0 }}>
          <div className="between" style={{ marginBottom: 10 }}>
            <h2 style={{ margin: 0, fontSize: 15 }}>Workflow &amp; TAT Pipeline</h2>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>Live sample stages</span>
          </div>
          {(() => {
            const pipe: any[] = data.workflow_pipeline || [];
            const maxStage = Math.max(1, ...pipe.map((p) => p.count || 0));
            const shades = ['rgba(29, 78, 216, 0.45)', 'rgba(29, 78, 216, 0.65)', 'rgba(29, 78, 216, 0.82)', 'var(--accent)'];
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {pipe.map((st, idx) => (
                  <div key={st.stage}>
                    <div className="between" style={{ fontSize: 12.5, marginBottom: 4 }}>
                      <strong>{st.stage}</strong>
                      <strong style={{ color: 'var(--accent)' }}>{st.count}</strong>
                    </div>
                    <div style={{ height: 12, borderRadius: 999, background: 'var(--surface2)', overflow: 'hidden' }}>
                      <div style={{ width: `${Math.max(6, Math.round((st.count / maxStage) * 100))}%`, height: '100%', background: shades[idx % shades.length], borderRadius: 999 }} />
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Notification Center + Pending Approvals */}
      <div className="grid2">
        <div className="panel" style={{ marginBottom: 0 }}>
          {(() => {
            const nSum = data.notifications_summary || {};
            const allNotifs: any[] = data.notifications || [];
            const shownNotifs = allNotifs.filter((n) => notifFilter === 'all' || n.category === notifFilter);
            return (
              <>
                <div className="between" style={{ marginBottom: 8 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <h2 style={{ margin: 0, fontSize: 15 }}>Notification Center</h2>
                    <span className={`tag ${(nSum.critical || 0) > 0 ? 'crit' : 'blue'}`}>{nSum.total ?? allNotifs.length}</span>
                  </div>
                  <button type="button" className="small" onClick={() => navigate('results', 'critical')}>
                    Open Full Center
                  </button>
                </div>
                <div className="row" style={{ gap: 4, flexWrap: 'wrap', marginBottom: 10 }}>
                  {[
                    { k: 'all', l: `All (${nSum.total ?? allNotifs.length})` },
                    { k: 'critical', l: `Critical (${nSum.critical ?? 0})` },
                    { k: 'approval', l: `Approval (${nSum.approval ?? 0})` },
                    { k: 'stock', l: `Stock (${nSum.stock ?? 0})` },
                    { k: 'qc', l: `QC (${nSum.qc ?? 0})` },
                    { k: 'tat', l: `TAT (${nSum.tat ?? 0})` },
                  ].map((tab) => (
                    <button
                      key={tab.k}
                      type="button"
                      className={`small ${notifFilter === tab.k ? 'primary' : ''}`}
                      style={{ minHeight: 24, fontSize: 11, padding: '0 8px' }}
                      onClick={() => setNotifFilter(tab.k)}
                    >
                      {tab.l}
                    </button>
                  ))}
                </div>
                {shownNotifs.length === 0 ? (
                  <div style={{ color: 'var(--muted)', fontSize: 13 }}>No active notifications in this category.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {shownNotifs.slice(0, 6).map((n: any) => (
                      <div
                        key={n.id}
                        className="between"
                        onClick={() => {
                          if (n.registration_id) setSelectedRegistrationId(n.registration_id);
                          navigate(n.target_menu || 'results', n.target_sub || 'critical');
                        }}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: '1px solid var(--border)',
                          background: 'var(--surface2)',
                          cursor: 'pointer',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{n.title}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{n.subtitle}</div>
                        </div>
                        <span className={`tag ${n.severity}`}>{n.status_label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            );
          })()}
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
      {canRegister && showNewReg && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>New Registration</h2>
              <button type="button" className="small" onClick={() => setShowNewReg(false)}>Close</button>
            </div>
            <RegistrationForm
              inModal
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
    </div>
  );
};
