import { create } from 'zustand';
import { apiFetch } from '../api/client';

export type ThemeVariant = 'liquid-glass-blue' | 'professional' | 'liquid-glass-light' | 'liquid-glass-dark';

const VALID_THEMES: ThemeVariant[] = ['liquid-glass-blue', 'professional', 'liquid-glass-light', 'liquid-glass-dark'];

export function normalizeTheme(raw: string | null | undefined): ThemeVariant {
  if (raw === 'dark') return 'liquid-glass-dark';
  if (raw === 'light') return 'liquid-glass-blue';
  if (raw && (VALID_THEMES as string[]).includes(raw)) return raw as ThemeVariant;
  return 'liquid-glass-blue';
}

export function getSavedThemeForUser(username?: string | null): ThemeVariant {
  const userKey = username ? localStorage.getItem(`lab_theme_${username}`) : null;
  return normalizeTheme(userKey || localStorage.getItem('lab_theme'));
}

export interface MeResponse {
  id: number;
  username: string;
  full_name: string;
  lab_id: number;
  lab_name: string;
  role_code: string;
  role_name: string;
  location_id: number | null;
  location_name: string;
  location_code: string;
  permissions: Record<string, string[]>;
  actions: Record<string, boolean>;
  menu_catalog: { menu: string; label: string; submenus: { key: string; label: string }[] }[];
  billing_alert?: { is_due: boolean; days_remaining: number; expiry_date: string; due_amount: string; message: string } | null;
}

interface AppState {
  user: MeResponse | null;
  viewMode: 'navbar' | 'sidebar';
  theme: ThemeVariant;
  toast: string | null;
  activeMenu: string;
  activeSub: string;
  navHistory: { menu: string; sub: string }[];
  previewRole: string | null;
  highlightedPatientId: number | null;
  selectedRegistrationId: number | null;
  selectedLocationId: number | null;
  setViewMode: (m: 'navbar' | 'sidebar') => void;
  setTheme: (t: ThemeVariant) => void;
  toggleTheme: () => void;
  showToast: (msg: string) => void;
  navigate: (menu: string, sub?: string) => void;
  goBack: () => void;
  setPreviewRole: (roleCode: string | null) => void;
  setHighlightedPatientId: (id: number | null) => void;
  setSelectedRegistrationId: (id: number | null) => void;
  setSelectedLocationId: (id: number | null) => void;
  loadMe: () => Promise<void>;
  startImpersonation: (token: string) => Promise<void>;
  exitImpersonation: () => Promise<void>;
  logout: () => void;
}

const PREVIEW_ROLE_PERMS: Record<string, Record<string, string[]>> = {
  reception: {
    dashboard: ['overview'],
    patient: ['new', 'list', 'doctors'],
    samples: ['tracking', 'home', 'camps', 'labels'],
    results: ['patient-reports'],
    accounting: ['invoices'],
    reports: ['online'],
  },
  tech: {
    dashboard: ['overview'],
    samples: ['tracking', 'labels'],
    results: ['entry', 'pending'],
    stock: ['list', 'issue', 'expiry', 'test-wise'],
    qc: ['runs', 'summary', 'equipment', 'machines'],
    msds: ['tests', 'parameters', 'normal-values', 'interpretations'],
  },
  patho: {
    dashboard: ['overview'],
    results: ['entry', 'verification', 'critical', 'pending', 'patient-reports'],
    qc: ['runs', 'summary'],
    reports: ['templates', 'analytics'],
    msds: ['tests', 'parameters', 'normal-values', 'interpretations'],
  },
  cashier: {
    dashboard: ['overview'],
    patient: ['list'],
    accounting: ['invoices', 'payments'],
    reports: ['online'],
  },
};

export const useAppStore = create<AppState>((set, get) => ({
  user: null,
  viewMode: (localStorage.getItem('lab_view') as 'navbar' | 'sidebar') || 'navbar',
  theme: getSavedThemeForUser(null),
  toast: null,
  activeMenu: 'dashboard',
  activeSub: 'overview',
  navHistory: [],
  previewRole: null,
  highlightedPatientId: null,
  selectedRegistrationId: null,
  selectedLocationId: null,

  setViewMode: (m) => {
    localStorage.setItem('lab_view', m);
    set({ viewMode: m });
  },

  setPreviewRole: (roleCode) => {
    set({ previewRole: roleCode, activeMenu: 'dashboard', activeSub: 'overview' });
  },

  setTheme: (t) => {
    const next = normalizeTheme(t);
    const uname = get().user?.username;
    localStorage.setItem('lab_theme', next);
    if (uname) localStorage.setItem(`lab_theme_${uname}`, next);
    document.documentElement.setAttribute('data-theme', next);
    set({ theme: next });
  },

  toggleTheme: () => {
    const order: ThemeVariant[] = ['liquid-glass-blue', 'professional', 'liquid-glass-light', 'liquid-glass-dark'];
    const idx = order.indexOf(get().theme);
    get().setTheme(order[(idx + 1) % order.length]);
  },

  showToast: (msg) => {
    set({ toast: msg });
    setTimeout(() => {
      if (get().toast === msg) set({ toast: null });
    }, 3200);
  },

  navigate: (menu, sub) => {
    const u = get().user;
    const pr = get().previewRole;
    const perms = pr && PREVIEW_ROLE_PERMS[pr] ? PREVIEW_ROLE_PERMS[pr] : u?.permissions || {};
    let targetSub = sub;
    if (!targetSub && u) {
      const allowed = perms[menu] || [];
      targetSub = allowed[0] || 'overview';
    }
    const finalSub = targetSub || 'overview';
    const curMenu = get().activeMenu;
    const curSub = get().activeSub;
    if (menu !== curMenu || finalSub !== curSub) {
      const nextHistory = [...get().navHistory, { menu: curMenu, sub: curSub }].slice(-30);
      set({ activeMenu: menu, activeSub: finalSub, navHistory: nextHistory });
      if (typeof window !== 'undefined' && window.history?.pushState) {
        window.history.pushState({ menu, sub: finalSub }, '', `#${menu}/${finalSub}`);
      }
    }
  },

  goBack: () => {
    const hist = get().navHistory;
    if (hist.length === 0) return;
    const prev = hist[hist.length - 1];
    set({ activeMenu: prev.menu, activeSub: prev.sub, navHistory: hist.slice(0, -1) });
  },

  setHighlightedPatientId: (id) => set({ highlightedPatientId: id }),
  setSelectedRegistrationId: (id) => set({ selectedRegistrationId: id }),
  setSelectedLocationId: (id) => set({ selectedLocationId: id }),

  loadMe: async () => {
    const me = await apiFetch<MeResponse>('/auth/me');
    const userTheme = getSavedThemeForUser(me.username);
    document.documentElement.setAttribute('data-theme', userTheme);
    if (me.role_code === 'tadmin') {
      set({ user: me, theme: userTheme, previewRole: null, activeMenu: 'admin', activeSub: 'master-overview', navHistory: [] });
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        window.history.replaceState({ menu: 'admin', sub: 'master-overview' }, '', '#admin/master-overview');
      }
    } else {
      set({ user: me, theme: userTheme, previewRole: null, activeMenu: 'dashboard', activeSub: 'overview', navHistory: [] });
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        window.history.replaceState({ menu: 'dashboard', sub: 'overview' }, '', '#dashboard/overview');
      }
    }
  },

  startImpersonation: async (token: string) => {
    const cur = localStorage.getItem('lab_token');
    if (cur && !localStorage.getItem('lab_master_token')) {
      localStorage.setItem('lab_master_token', cur);
    }
    localStorage.setItem('lab_token', token);
    await get().loadMe();
  },

  exitImpersonation: async () => {
    const master = localStorage.getItem('lab_master_token');
    if (master) {
      localStorage.setItem('lab_token', master);
      localStorage.removeItem('lab_master_token');
      await get().loadMe();
    }
  },

  logout: () => {
    localStorage.removeItem('lab_token');
    localStorage.removeItem('lab_master_token');
    set({ user: null, previewRole: null, activeMenu: 'dashboard', activeSub: 'overview', navHistory: [] });
  },
}));

export function getEffectivePermissions(user: MeResponse | null, previewRole: string | null): Record<string, string[]> {
  if (!user) return {};
  if (previewRole && PREVIEW_ROLE_PERMS[previewRole]) return PREVIEW_ROLE_PERMS[previewRole];
  return user.permissions;
}
