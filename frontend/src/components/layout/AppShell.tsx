import React, { useState, useEffect } from 'react';
import {
  Search, Bell, Palette, LayoutGrid, PanelLeft, LogOut,
  ChevronDown, ChevronRight, Menu, ArrowLeft
} from 'lucide-react';
import { useAppStore, getEffectivePermissions, ThemeVariant } from '../../store/useAppStore';
import { apiFetch } from '../../api/client';

interface Props {
  children: React.ReactNode;
}

const MASTER_ADMIN_MENUS = [
  { sub: 'master-overview', label: 'Overview' },
  { sub: 'master-labs', label: 'Labs & Logins' },
  { sub: 'master-modules', label: 'Menu & Roles' },
  { sub: 'master-overrides', label: 'Lab Overrides' },
  { sub: 'master-msds', label: 'Test Master' },
  { sub: 'master-quotas', label: 'Billing & Quotas' },
  { sub: 'master-agents', label: 'OS Agents' },
  { sub: 'master-support', label: 'Support & Audit' },
];

export const AppShell: React.FC<Props> = ({ children }) => {
  const {
    user, viewMode, setViewMode, theme, setTheme,
    activeMenu, activeSub, navHistory, navigate, goBack, previewRole, setPreviewRole,
    setSelectedRegistrationId, selectedLocationId, setSelectedLocationId, exitImpersonation, logout, toast
  } = useAppStore();
  const isImpersonating = Boolean(localStorage.getItem('lab_master_token'));
  const [globalQ, setGlobalQ] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [expandedSide, setExpandedSide] = useState<string>(activeMenu);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => window.innerWidth > 960);
  const [isMobile, setIsMobile] = useState<boolean>(() => window.innerWidth <= 960);
  const [locations, setLocations] = useState<any[]>([]);
  const [notifData, setNotifData] = useState<{ counts: any; items: any[] }>({ counts: {}, items: [] });
  const [showNotifs, setShowNotifs] = useState(false);
  const [notifCat, setNotifCat] = useState<string>('all');
  const [suppressedMenu, setSuppressedMenu] = useState<string | null>(null);

  useEffect(() => {
    const syncIfStale = () => {
      if (!user) return;
      if (user.role_code === 'super') {
        apiFetch<any[]>('/admin/locations').then(setLocations).catch(() => {});
      }
      const adminCat = user.menu_catalog?.find((m) => m.menu === 'admin');
      const acctCat = user.menu_catalog?.find((m) => m.menu === 'accounting');
      const missingNew =
        (adminCat && !adminCat.submenus.some((s) => s.key === 'test-settings')) ||
        (acctCat && !acctCat.submenus.some((s) => s.key === 'cc-bills'));
      if (missingNew) {
        useAppStore.getState().loadMe().catch(() => {});
      }
    };
    syncIfStale();
    window.addEventListener('focus', syncIfStale);
    return () => window.removeEventListener('focus', syncIfStale);
  }, [user?.id, user?.role_code, user?.menu_catalog]);

  useEffect(() => {
    if (!user || user.role_code === 'tadmin') return;
    apiFetch<{ counts: any; items: any[] }>('/dashboard/notifications')
      .then(setNotifData)
      .catch(() => {});
  }, [user?.id, activeMenu, activeSub]);

  useEffect(() => {
    const onResize = () => {
      const mob = window.innerWidth <= 960;
      setIsMobile(mob);
      if (mob) setSidebarOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        document.getElementById('global-search-input')?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setExpandedSide(activeMenu);
  }, [activeMenu]);

  const handleGlobalSearch = async (val: string) => {
    setGlobalQ(val);
    if (val.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    try {
      const res = await apiFetch<any[]>(`/patients/find?q=${encodeURIComponent(val.trim())}`);
      setSearchResults(res);
    } catch {
      setSearchResults([]);
    }
  };

  if (!user) return null;

  const effectivePerms = getEffectivePermissions(user, previewRole);
  const hasAdminMenu = (effectivePerms['admin'] || []).length > 0;
  const visibleMenus = user.menu_catalog
    .filter((m) => (effectivePerms[m.menu] || []).length > 0 && !(hasAdminMenu && m.menu === 'msds'));

  const activeMenuObj = user.menu_catalog.find((m) => m.menu === activeMenu);
  const activeSubObj = activeMenuObj?.submenus.find((s) => s.key === activeSub);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top Header — always white/surface, NO Location selector per Scope §3.3 */}
      <header
        className="app-header"
        style={{
          background: 'var(--surface)',
          borderBottom: '1px solid var(--border)',
          padding: '8px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          position: 'sticky',
          top: 0,
          zIndex: 55,
          minHeight: 54,
        }}
      >
        <div className="row" style={{ gap: 10 }}>
          {(viewMode === 'sidebar' || isMobile) && (
            <button
              type="button"
              className="small"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={sidebarOpen}
              title={sidebarOpen ? 'Hide menu' : 'Show menu'}
            >
              <Menu size={16} />
            </button>
          )}
          <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--accent)', letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>
            Lab Software
          </div>
          {user.role_code !== 'super' && (
            <span className="tag blue hide-sm" title="Collection Center is locked for your role">{user.location_name}</span>
          )}
        </div>

        {/* Global Search */}
        <div className="header-search" style={{ position: 'relative', flex: '1 1 240px', maxWidth: 440 }}>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search size={15} style={{ position: 'absolute', left: 10, color: 'var(--muted)' }} />
            <input
              id="global-search-input"
              type="text"
              value={globalQ}
              onChange={(e) => handleGlobalSearch(e.target.value)}
              onKeyDown={async (e) => {
                if (e.key === 'Enter' && globalQ.trim().length >= 2) {
                  try {
                    const wl = await apiFetch<any[]>(`/worklist?status=All&search=${encodeURIComponent(globalQ.trim())}`);
                    if (wl.length > 0) {
                      setSelectedRegistrationId(wl[0].registration_id);
                      setSearchResults([]);
                      setGlobalQ('');
                      navigate('results', 'entry');
                    }
                  } catch {}
                }
              }}
              onBlur={() => setTimeout(() => setSearchResults([]), 200)}
              placeholder="Search patients, MR/Lab No, barcodes... (Ctrl+K)"
              style={{ width: '100%', paddingLeft: 32 }}
            />
          </div>
          {searchResults.length > 0 && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                background: 'var(--surface)',
                border: '1px solid var(--border2)',
                borderRadius: 6,
                marginTop: 4,
                zIndex: 80,
                boxShadow: '0 10px 24px rgba(0,0,0,0.14)',
              }}
            >
              {searchResults.map((p) => (
                <div
                  key={p.id}
                  onMouseDown={() => {
                    setSearchResults([]);
                    setGlobalQ('');
                    navigate('patient', 'list');
                  }}
                  style={{
                    padding: '8px 12px',
                    borderBottom: '1px solid var(--border)',
                    cursor: 'pointer',
                  }}
                >
                  <strong>{p.name}</strong> · {p.mr_number} · {p.mobile}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="row" style={{ gap: 8 }}>
          {(user.role_code === 'super' || user.role_code === 'tadmin') && (
            <select
              value={previewRole || ''}
              onChange={(e) => setPreviewRole(e.target.value || null)}
              title="Preview as Role"
              style={{ minHeight: 32, fontSize: 12 }}
            >
              <option value="">Preview: {user.role_name}</option>
              <option value="reception">Preview: Receptionist</option>
              <option value="tech">Preview: Technician</option>
              <option value="patho">Preview: Pathologist</option>
              <option value="cashier">Preview: Cashier</option>
            </select>
          )}
          <div className="seg" title="Switch layout view">
            <button
              type="button"
              className={viewMode === 'navbar' ? 'active' : ''}
              onClick={() => setViewMode('navbar')}
              title="Navbar View"
            >
              <LayoutGrid size={14} /> Navbar
            </button>
            <button
              type="button"
              className={viewMode === 'sidebar' ? 'active' : ''}
              onClick={() => setViewMode('sidebar')}
              title="Sidebar View"
            >
              <PanelLeft size={14} /> Sidebar
            </button>
          </div>
          <label className="row" style={{ gap: 4, margin: 0 }} title="Switch Application Theme">
            <Palette size={14} style={{ color: 'var(--accent)' }} />
            <select
              aria-label="Theme Variant"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeVariant)}
              style={{ minHeight: 32, fontSize: 12, padding: '2px 8px' }}
            >
              <option value="liquid-glass-blue">Liquid Glass Blue</option>
              <option value="professional">Professional</option>
              <option value="liquid-glass-light">Liquid Glass Light</option>
              <option value="liquid-glass-dark">Liquid Glass Dark</option>
            </select>
          </label>
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="small"
              onClick={() => setShowNotifs((prev) => !prev)}
              title="Notification Center"
              style={{ position: 'relative', paddingRight: (notifData.counts?.unread || notifData.counts?.total || 0) > 0 ? 10 : undefined }}
            >
              <Bell size={15} />
              {(notifData.counts?.unread || notifData.counts?.total || 0) > 0 && (
                <span
                  style={{
                    background: notifData.counts?.critical > 0 ? '#dc2626' : '#1d4ed8',
                    color: '#fff',
                    fontSize: 10,
                    fontWeight: 700,
                    lineHeight: '16px',
                    minWidth: 16,
                    height: 16,
                    padding: '0 4px',
                    borderRadius: 999,
                    textAlign: 'center',
                  }}
                >
                  {notifData.counts?.unread || notifData.counts?.total}
                </span>
              )}
            </button>
            {showNotifs && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  right: 0,
                  width: 370,
                  maxWidth: '92vw',
                  maxHeight: 460,
                  overflowY: 'auto',
                  background: 'color-mix(in srgb, var(--surface-solid) 94%, transparent)',
                  backdropFilter: 'blur(18px)',
                  WebkitBackdropFilter: 'blur(18px)',
                  border: '1px solid var(--glass-border)',
                  borderRadius: 12,
                  boxShadow: '0 18px 44px rgba(15, 23, 42, 0.22)',
                  padding: 12,
                  zIndex: 120,
                }}
              >
                <div className="between" style={{ marginBottom: 8 }}>
                  <strong style={{ fontSize: 13.5 }}>Notification Center ({notifData.counts?.total || 0})</strong>
                  <div className="row" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="small primary"
                      onClick={() => {
                        setShowNotifs(false);
                        navigate('results', 'critical');
                      }}
                    >
                      Open Center
                    </button>
                    <button type="button" className="small" onClick={() => setShowNotifs(false)}>×</button>
                  </div>
                </div>
                <div className="row" style={{ gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
                  {[
                    { k: 'all', l: `All (${notifData.counts?.total || 0})` },
                    { k: 'critical', l: `Critical (${notifData.counts?.critical || 0})` },
                    { k: 'approval', l: `Approval (${notifData.counts?.approval || 0})` },
                    { k: 'stock', l: `Stock (${notifData.counts?.stock || 0})` },
                    { k: 'qc', l: `QC (${notifData.counts?.qc || 0})` },
                    { k: 'tat', l: `TAT (${notifData.counts?.tat || 0})` },
                  ].map((tab) => (
                    <button
                      key={tab.k}
                      type="button"
                      className={`small ${notifCat === tab.k ? 'primary' : ''}`}
                      style={{ minHeight: 24, fontSize: 11, padding: '0 7px' }}
                      onClick={() => setNotifCat(tab.k)}
                    >
                      {tab.l}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(notifData.items || [])
                    .filter((x) => notifCat === 'all' || x.category === notifCat)
                    .slice(0, 12)
                    .map((n) => (
                      <div
                        key={n.id}
                        onClick={() => {
                          if (n.registration_id) setSelectedRegistrationId(n.registration_id);
                          setShowNotifs(false);
                          navigate(n.target_menu || 'results', n.target_sub || 'critical');
                        }}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 8,
                          background: 'var(--surface2)',
                          border: '1px solid var(--border)',
                          cursor: 'pointer',
                        }}
                      >
                        <div className="between" style={{ gap: 6 }}>
                          <strong style={{ fontSize: 12 }}>{n.title}</strong>
                          <span className={`tag ${n.severity}`}>{n.status_label}</span>
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>{n.subtitle}</div>
                      </div>
                    ))}
                  {(notifData.items || []).filter((x) => notifCat === 'all' || x.category === notifCat).length === 0 && (
                    <div style={{ padding: 14, textAlign: 'center', fontSize: 12, color: 'var(--muted)' }}>
                      No active alerts in this category.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          <div style={{ textAlign: 'right', lineHeight: 1.2, paddingLeft: 4 }}>
            <div style={{ fontWeight: 600, fontSize: 12.5 }}>{user.full_name}</div>
            <div style={{ fontSize: 11, color: 'var(--muted)' }}>{user.role_name}</div>
          </div>
          <button type="button" className="small danger" onClick={logout} title="Logout">
            <LogOut size={14} />
          </button>
        </div>
      </header>

      {/* Payment Due Notification Banner */}
      {user.billing_alert?.is_due && (
        <div
          style={{
            background: user.billing_alert.days_remaining <= 0 ? '#991b1b' : '#b45309',
            color: '#fff',
            padding: '7px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <span>⚠ {user.billing_alert.message}</span>
          <span style={{ fontSize: 11.5, opacity: 0.9 }}>Due Date: {user.billing_alert.expiry_date}</span>
        </div>
      )}

      {/* Impersonation Banner */}
      {isImpersonating && (
        <div
          style={{
            background: '#1E3A8A',
            color: '#fff',
            padding: '6px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <span>Impersonation Mode Active — Viewing as {user.lab_name} ({user.username})</span>
          <button
            type="button"
            className="small"
            style={{ background: '#fff', color: '#1E3A8A', fontWeight: 700 }}
            onClick={() => exitImpersonation()}
          >
            Exit Impersonation
          </button>
        </div>
      )}

      {/* View 1: Navbar View (Desktop/Tablet) */}
      {viewMode === 'navbar' && !isMobile && (
        <nav className="menubar">
          {user.role_code === 'tadmin' && !previewRole
            ? MASTER_ADMIN_MENUS.map((m) => (
                <div key={m.sub} className="menubar-item">
                  <button
                    type="button"
                    className={`menubar-btn ${activeSub === m.sub || (m.sub === 'master-overview' && activeSub === 'tadmin') ? 'active' : ''}`}
                    onClick={() => navigate('admin', m.sub)}
                  >
                    {m.label}
                  </button>
                </div>
              ))
            : visibleMenus.map((m) => {
            const allowedSubs = m.submenus.filter((s) =>
              s.key.startsWith('msds:')
                ? (effectivePerms['msds'] || []).includes(s.key.slice(5))
                : (effectivePerms[m.menu] || []).includes(s.key)
            );
            const isActive = activeMenu === m.menu || (m.menu === 'admin' && activeMenu === 'msds');
            return (
              <div
                key={m.menu}
                className={`menubar-item ${suppressedMenu === m.menu ? 'menu-suppressed' : ''}`}
                onMouseEnter={() => {
                  if (suppressedMenu && suppressedMenu !== m.menu) setSuppressedMenu(null);
                }}
                onMouseLeave={() => {
                  if (suppressedMenu === m.menu) setSuppressedMenu(null);
                }}
              >
                <button
                  type="button"
                  className={`menubar-btn ${isActive ? 'active' : ''}`}
                  onClick={() => {
                    const firstKey = allowedSubs[0]?.key;
                    setSuppressedMenu(m.menu);
                    (document.activeElement as HTMLElement | null)?.blur?.();
                    if (firstKey?.startsWith('msds:')) navigate('msds', firstKey.slice(5));
                    else navigate(m.menu, firstKey);
                  }}
                >
                  {m.label}
                  {allowedSubs.length > 1 && <ChevronDown size={13} />}
                </button>
                {allowedSubs.length > 0 && (
                  <div className="menubar-drop">
                    {allowedSubs.map((s) => {
                      const isMsdsSub = s.key.startsWith('msds:');
                      const subVal = isMsdsSub ? s.key.slice(5) : s.key;
                      const targetMenu = isMsdsSub ? 'msds' : m.menu;
                      const subActive = activeMenu === targetMenu && activeSub === subVal;
                      return (
                        <button
                          key={s.key}
                          type="button"
                          className={subActive ? 'sub-active' : undefined}
                          onClick={() => {
                            setSuppressedMenu(m.menu);
                            (document.activeElement as HTMLElement | null)?.blur?.();
                            navigate(targetMenu, subVal);
                          }}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      )}

      {/* Body */}
      <div style={{ display: 'flex', flex: 1, minWidth: 0, position: 'relative' }}>
        {/* Mobile Drawer Backdrop */}
        {isMobile && sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.45)',
              zIndex: 65,
            }}
          />
        )}

        {/* Sidebar (Desktop toggleable or Mobile/Tablet drawer) */}
        {(viewMode === 'sidebar' || isMobile) && sidebarOpen && (
          <aside
            className={isMobile ? 'mobile-sidebar-drawer' : ''}
            style={
              isMobile
                ? {
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    bottom: 0,
                    width: 260,
                    background: 'var(--surface)',
                    borderRight: '1px solid var(--border)',
                    padding: '14px 10px',
                    zIndex: 70,
                    overflowY: 'auto',
                    boxShadow: '6px 0 24px rgba(0,0,0,0.18)',
                  }
                : {
                    width: 236,
                    background: 'var(--surface)',
                    borderRight: '1px solid var(--border)',
                    padding: '12px 8px',
                    flexShrink: 0,
                    position: 'sticky',
                    top: 54,
                    height: 'calc(100vh - 54px)',
                    overflowY: 'auto',
                  }
            }
          >
            {isMobile && (
              <div className="between" style={{ padding: '0 6px 10px', borderBottom: '1px solid var(--border)', marginBottom: 10 }}>
                <strong style={{ color: 'var(--accent)' }}>Menu</strong>
                <button type="button" className="small" onClick={() => setSidebarOpen(false)}>×</button>
              </div>
            )}
            {user.role_code === 'tadmin' && !previewRole
              ? MASTER_ADMIN_MENUS.map((m) => {
                  const isActive = activeSub === m.sub || (m.sub === 'master-overview' && activeSub === 'tadmin');
                  return (
                    <button
                      key={m.sub}
                      type="button"
                      onClick={() => {
                        navigate('admin', m.sub);
                        if (isMobile) setSidebarOpen(false);
                      }}
                      style={{
                        width: '100%',
                        justifyContent: 'flex-start',
                        border: 'none',
                        marginBottom: 4,
                        background: isActive ? 'var(--accent)' : 'transparent',
                        color: isActive ? '#fff' : 'var(--text)',
                        fontWeight: 600,
                      }}
                    >
                      {m.label}
                    </button>
                  );
                })
              : visibleMenus.map((m) => {
              const allowedSubs = m.submenus.filter((s) =>
                s.key.startsWith('msds:')
                  ? (effectivePerms['msds'] || []).includes(s.key.slice(5))
                  : (effectivePerms[m.menu] || []).includes(s.key)
              );
              const isOpen = expandedSide === m.menu || (m.menu === 'admin' && activeMenu === 'msds');
              const isActive = activeMenu === m.menu || (m.menu === 'admin' && activeMenu === 'msds');
              return (
                <div key={m.menu} style={{ marginBottom: 4 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setExpandedSide(isOpen ? '' : m.menu);
                      if (allowedSubs.length === 1) {
                        const fk = allowedSubs[0].key;
                        if (fk.startsWith('msds:')) navigate('msds', fk.slice(5));
                        else navigate(m.menu, fk);
                        if (isMobile) setSidebarOpen(false);
                      }
                    }}
                    style={{
                      width: '100%',
                      justifyContent: 'space-between',
                      border: 'none',
                      background: isActive ? 'var(--accent)' : 'transparent',
                      color: isActive ? '#fff' : 'var(--text)',
                      fontWeight: 600,
                    }}
                  >
                    <span>{m.label}</span>
                    {allowedSubs.length > 1 &&
                      (isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}
                  </button>
                  {isOpen && allowedSubs.length > 1 && (
                    <div style={{ paddingLeft: 12, marginTop: 4, display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {allowedSubs.map((s) => {
                        const isMsdsSub = s.key.startsWith('msds:');
                        const subVal = isMsdsSub ? s.key.slice(5) : s.key;
                        const targetMenu = isMsdsSub ? 'msds' : m.menu;
                        const subActive = activeMenu === targetMenu && activeSub === subVal;
                        return (
                          <button
                            key={s.key}
                            type="button"
                            onClick={() => {
                              navigate(targetMenu, subVal);
                              if (isMobile) setSidebarOpen(false);
                            }}
                            style={{
                              width: '100%',
                              justifyContent: 'flex-start',
                              border: 'none',
                              minHeight: 32,
                              background: subActive ? 'var(--accent-bg)' : 'transparent',
                              color: subActive ? 'var(--accent)' : 'var(--muted)',
                              fontWeight: subActive ? 600 : 400,
                            }}
                          >
                            {s.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </aside>
        )}

        <main className="app-main" style={{ flex: 1, minWidth: 0, padding: '18px 24px', maxWidth: 1320, margin: '0 auto', width: '100%' }}>
          {/* Breadcrumb + Back Button */}
          <div className="between" style={{ marginBottom: 12, gap: 10 }}>
            <div className="row" style={{ gap: 8, fontSize: 12, color: 'var(--muted)' }}>
              {navHistory.length > 0 && (
                <button
                  type="button"
                  className="small"
                  onClick={goBack}
                  title="Go back to previous view"
                  style={{ minHeight: 28, padding: '0 10px', fontWeight: 600 }}
                >
                  <ArrowLeft size={14} /> Back
                </button>
              )}
              <span>
                {user.role_code === 'tadmin' && !previewRole ? (
                  <>
                    Administrator /{' '}
                    <strong style={{ color: 'var(--text)' }}>
                      {MASTER_ADMIN_MENUS.find(
                        (m) => m.sub === activeSub || (m.sub === 'master-overview' && activeSub === 'tadmin'),
                      )?.label || 'Overview'}
                    </strong>
                  </>
                ) : (
                  <>
                    {activeMenuObj?.label} / <strong style={{ color: 'var(--text)' }}>{activeSubObj?.label}</strong>
                  </>
                )}
              </span>
            </div>
          </div>
          <div key={`${activeMenu}-${activeSub}`} className="page-enter">
            {children}
          </div>
        </main>
      </div>

      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 20,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'var(--surface)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            color: 'var(--text)',
            border: '1px solid var(--glass-border)',
            padding: '10px 18px',
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 500,
            zIndex: 200,
            boxShadow: 'var(--shadow)',
          }}
        >
          {toast}
        </div>
      )}

      <footer
        style={{
          borderTop: '1px solid var(--border)',
          background: 'var(--surface)',
          padding: '8px 18px',
          fontSize: 12,
          color: 'var(--muted)',
          display: 'flex',
          justifyContent: 'space-between',
        }}
      >
        <span>Lab Software · Scope v5.1</span>
        <span>CC-isolated · Deterministic rules engine · Excel (.xlsx) & Barcode-only</span>
      </footer>
    </div>
  );
};
