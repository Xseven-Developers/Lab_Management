import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../api/client';
import { useAppStore, ThemeVariant } from '../../store/useAppStore';
import { formatDateTime, formatMoney } from '../../utils/lab';

export const AdminModule: React.FC = () => {
  const { user, activeSub, showToast, startImpersonation, navigate, theme, setTheme } = useAppStore();
  const [locations, setLocations] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [rolesData, setRolesData] = useState<any>({ roles: [], catalog: [] });
  const [selectedRole, setSelectedRole] = useState<any>(null);
  const [rules, setRules] = useState<any[]>([]);
  const [numbering, setNumbering] = useState<any[]>([]);
  const [regFields, setRegFields] = useState<any[]>([]);
  const [testSettings, setTestSettings] = useState<any>({
    auto_calculate_formulas: true,
    critical_alert_confirm: true,
    auto_approve_normal: false,
    allow_partial_approval: true,
    decimal_precision: 2,
    flag_high_label: 'H',
    flag_low_label: 'L',
    flag_critical_label: 'C',
    prev_history_count: 2,
    show_ranges: true,
    show_method_units: true,
    show_interpretations: true,
    default_report_template: 'Standard laboratory A4',
    default_body_style: 'Standard Table',
    default_tat_hours: 6,
    barcode_format: 'Code128',
    auto_deduct_stock_on_approve: true,
    warn_low_stock_reg: true,
  });
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [labs, setLabs] = useState<any[]>([]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [printerRole, setPrinterRole] = useState('All Roles');
  const [printerMap, setPrinterMap] = useState<Record<string, string>>({
    report_a4: 'HP LaserJet Pro (A4)',
    report_half: 'Canon LBP (A4 Half)',
    invoice_receipt: 'Epson TM-T88 (Thermal 80mm)',
    specimen_label: 'Zebra ZD220 (Barcode Label)',
  });
  const [dashCardLimit, setDashCardLimit] = useState<number>(() => Number(localStorage.getItem('dash_card_limit') || '4'));
  const [dashVisibleCards, setDashVisibleCards] = useState<string[]>(() => {
    try {
      const s = localStorage.getItem('dash_visible_cards');
      return s ? JSON.parse(s) : ['total_patients', 'todays_registrations', 'pending_results', 'revenue_today', 'pending_samples', 'critical_results', 'outstanding_payments', 'stock_alerts'];
    } catch {
      return ['total_patients', 'todays_registrations', 'pending_results', 'revenue_today', 'pending_samples', 'critical_results', 'outstanding_payments', 'stock_alerts'];
    }
  });

  // New User / Center Login modal
  const [showNewUser, setShowNewUser] = useState(false);
  const [uName, setUName] = useState('');
  const [uFull, setUFull] = useState('');
  const [uPass, setUPass] = useState('');
  const [uRoleId, setURoleId] = useState('');
  const [uLocId, setULocId] = useState('');
  const [lockedUserCC, setLockedUserCC] = useState<{ id: number; name: string } | null>(null);
  const [newRuleModal, setNewRuleModal] = useState<{ label: string } | null>(null);
  const [securityModal, setSecurityModal] = useState<{ id: number; name: string; amount: string } | null>(null);
  const [ccControlsModal, setCcControlsModal] = useState<{ id: number; name: string; controls: any } | null>(null);
  const [resetPassModal, setResetPassModal] = useState<{ id: number; username: string; password: string } | null>(null);
  const [auditRole, setAuditRole] = useState('');
  const [auditUser, setAuditUser] = useState('');
  const [appliedAuditRole, setAppliedAuditRole] = useState('');
  const [appliedAuditUser, setAppliedAuditUser] = useState('');

  // Platform Owner (Multi-Lab Control Center) state
  const [newLabModal, setNewLabModal] = useState<{
    name: string; code: string; subscription_plan: string; subscription_expiry: string;
    phone: string; email: string; admin_username: string; admin_full_name: string; admin_password: string;
    max_collection_centers: string; max_employees: string;
  } | null>(null);
  const [manageLab, setManageLab] = useState<any>(null);
  const [manageTab, setManageTab] = useState<'plan' | 'rules' | 'users' | 'roles' | 'audit'>('plan');
  const [labControls, setLabControls] = useState<{ rules: any[]; settings: any[] }>({ rules: [], settings: [] });
  const [labUsersData, setLabUsersData] = useState<{ users: any[]; locations: any[] }>({ users: [], locations: [] });
  const [labRolesData, setLabRolesData] = useState<{ roles: any[]; catalog: any[] }>({ roles: [], catalog: [] });
  const [labSelectedRole, setLabSelectedRole] = useState<any>(null);
  const [labAuditLogs, setLabAuditLogs] = useState<any[]>([]);
  const [platformNewUser, setPlatformNewUser] = useState<{ username: string; full_name: string; password: string; role_id: string; location_id: string } | null>(null);
  const [platformResetPass, setPlatformResetPass] = useState<{ id: number; username: string; password: string } | null>(null);
  const [labCodeQuery, setLabCodeQuery] = useState('');
  const [selectedQuickLabId, setSelectedQuickLabId] = useState<string>('');
  const [selectedPlatformUser, setSelectedPlatformUser] = useState<any>(null);
  const [platformUserEdit, setPlatformUserEdit] = useState<{ full_name: string; role_id: string; location_id: string; is_active: boolean } | null>(null);
  const [labAuditUserId, setLabAuditUserId] = useState<string>('');
  const [platformOverview, setPlatformOverview] = useState<any>(null);
  const [platformAgents, setPlatformAgents] = useState<any[]>([]);
  const [msdsMaster, setMsdsMaster] = useState<any[]>([]);
  const [msdsSearch, setMsdsSearch] = useState('');
  const [moduleLabId, setModuleLabId] = useState<string>('');
  const [labModules, setLabModules] = useState<{ disabled_modules: string[]; modules: any[] }>({ disabled_modules: [], modules: [] });
  const [overrideLabId, setOverrideLabId] = useState<string>('');
  const [overrideControls, setOverrideControls] = useState<{ rules: any[]; settings: any[]; numbering: any[]; reg_fields: any[] }>({ rules: [], settings: [], numbering: [], reg_fields: [] });
  const [newAgentModal, setNewAgentModal] = useState<{ lab_id: string; name: string; os_type: string } | null>(null);
  const [supportLabId, setSupportLabId] = useState<string>('');
  const [platformAuditLogs, setPlatformAuditLogs] = useState<any[]>([]);
  const [clientPayments, setClientPayments] = useState<any[]>([]);
  const [newClientPayment, setNewClientPayment] = useState<{ lab_id: string; amount: string; payment_method: string; reference_no: string; period_months: string; notes: string } | null>(null);
  const [overrideUsersData, setOverrideUsersData] = useState<{ users: any[]; locations: any[] }>({ users: [], locations: [] });
  const [overrideRolesData, setOverrideRolesData] = useState<{ roles: any[] }>({ roles: [] });
  const [newScopedRuleModal, setNewScopedRuleModal] = useState<{ rule_key: string; label: string; scope_type: string; role_id: string; location_id: string } | null>(null);
  const [roleModal, setRoleModal] = useState<{ scope: 'lab' | 'platform'; labId?: number; mode: 'create' | 'rename'; roleId?: number; name: string } | null>(null);
  const [moduleRolesData, setModuleRolesData] = useState<{ roles: any[]; catalog: any[] }>({ roles: [], catalog: [] });
  const [moduleUsersData, setModuleUsersData] = useState<{ users: any[]; locations: any[] }>({ users: [], locations: [] });
  const [moduleRoleId, setModuleRoleId] = useState<string>('');
  const [moduleUserId, setModuleUserId] = useState<string>('');
  const [moduleUserCustom, setModuleUserCustom] = useState<{ allow: Record<string, string[]>; deny: Record<string, string[]> }>({ allow: {}, deny: {} });
  const [ccNumbering, setCcNumbering] = useState<any[]>([]);
  const [newCCNumModal, setNewCCNumModal] = useState<{ scope: 'lab' | 'platform'; labId?: number; location_id: string; kind: string; prefix: string; frequency: string; next_value: string } | null>(null);
  const [platformCCNum, setPlatformCCNum] = useState<any[]>([]);
  const [phcItems, setPhcItems] = useState<any[]>([]);
  const [platformPhcItems, setPlatformPhcItems] = useState<any[]>([]);
  const [labUserOverrideId, setLabUserOverrideId] = useState<string>('');
  const [labUserCustom, setLabUserCustom] = useState<{ allow: Record<string, string[]>; deny: Record<string, string[]> }>({ allow: {}, deny: {} });

  const loadCentersAndUsers = () => {
    apiFetch<any[]>('/admin/locations').then(setLocations);
    apiFetch<any[]>('/admin/users').then(setUsers);
    apiFetch('/admin/roles').then((d) => {
      setRolesData(d);
      if (d.roles.length > 0 && !uRoleId) setURoleId(String(d.roles[0].id));
    });
  };

  useEffect(() => {
    if (activeSub === 'centers') {
      loadCentersAndUsers();
    }
        if (activeSub === 'users') {
      apiFetch('/admin/roles').then((d) => {
        setRolesData(d);
        if (d.roles.length > 0) setSelectedRole(d.roles[0]);
      });
      apiFetch<any[]>('/admin/users').then(setUsers).catch(() => {});
    }
    if (activeSub === 'workflow') apiFetch<any[]>('/admin/workflow-rules').then(setRules);
    if (activeSub === 'numbering') {
      apiFetch<any[]>('/admin/numbering').then(setNumbering);
      apiFetch<any[]>('/admin/cc-numbering').then(setCcNumbering).catch(() => {});
      apiFetch<any[]>('/admin/locations').then(setLocations).catch(() => {});
    }
    if (activeSub === 'workspace') {
      apiFetch<any[]>('/admin/phc-compliance').then(setPhcItems).catch(() => {});
    }
    if (activeSub === 'print') {
      apiFetch<any>('/admin/roles').then(setRolesData).catch(() => {});
      try {
        const saved = localStorage.getItem(`lab_printers_${printerRole}`) || localStorage.getItem('lab_printers_All Roles');
        if (saved) setPrinterMap((prev) => ({ ...prev, ...JSON.parse(saved) }));
      } catch {}
    }
    if (activeSub === 'test-settings') {
      apiFetch<any>('/admin/test-settings').then(setTestSettings).catch(() => {});
    }
    if (activeSub === 'reg-fields') apiFetch<any[]>('/admin/registration-fields').then(setRegFields);
    if (activeSub === 'audit') {
      apiFetch<any[]>('/admin/audit-logs').then(setAuditLogs);
      apiFetch<any[]>('/admin/users').then(setUsers).catch(() => {});
      apiFetch('/admin/roles').then(setRolesData).catch(() => {});
    }
    if (activeSub === 'tadmin' || activeSub.startsWith('master-')) {
      apiFetch<any[]>('/admin/platform/laboratories').then((ls) => {
        setLabs(ls);
        const firstId = ls[0]?.id ? String(ls[0].id) : '';
        if (!moduleLabId && firstId) setModuleLabId(firstId);
        if (!overrideLabId && firstId) setOverrideLabId(firstId);
        if (!supportLabId && firstId) setSupportLabId(firstId);
      });
      if (activeSub === 'tadmin' || activeSub === 'master-overview') {
        apiFetch<any>('/admin/platform/overview').then(setPlatformOverview).catch(() => {});
      }
      if (activeSub === 'master-msds') {
        apiFetch<any[]>('/admin/platform/msds-master').then(setMsdsMaster).catch(() => {});
      }
      if (activeSub === 'master-agents') {
        apiFetch<any[]>('/admin/platform/agents').then(setPlatformAgents).catch(() => {});
      }
      if (activeSub === 'master-quotas') {
        apiFetch<any[]>('/admin/platform/client-payments').then(setClientPayments).catch(() => {});
      }
      if (activeSub === 'master-support') {
        apiFetch<any[]>('/admin/platform/audit-logs').then(setPlatformAuditLogs).catch(() => {});
      }
    }
  }, [activeSub]);

  useEffect(() => {
    if (activeSub === 'master-modules' && moduleLabId) {
      apiFetch<any>(`/admin/platform/laboratories/${moduleLabId}/modules`).then(setLabModules).catch(() => {});
      apiFetch<any>(`/admin/platform/laboratories/${moduleLabId}/roles`).then((rd) => {
        setModuleRolesData(rd);
        const firstRid = rd.roles?.[0]?.id ? String(rd.roles[0].id) : '';
        setModuleRoleId(firstRid);
      }).catch(() => {});
      apiFetch<any>(`/admin/platform/laboratories/${moduleLabId}/users`).then((ud) => {
        setModuleUsersData(ud);
        setModuleUserId('');
      }).catch(() => {});
    }
  }, [activeSub, moduleLabId]);

  useEffect(() => {
    if (activeSub === 'master-modules' && moduleUserId) {
      apiFetch<any>(`/admin/platform/users/${moduleUserId}/permissions`).then((d) => {
        setModuleUserCustom(d.custom || { allow: {}, deny: {} });
      }).catch(() => {});
    }
  }, [activeSub, moduleUserId]);

  useEffect(() => {
    if (activeSub === 'users' && labUserOverrideId) {
      apiFetch<any>(`/admin/users/${labUserOverrideId}/permissions`).then((d) => {
        setLabUserCustom(d.custom || { allow: {}, deny: {} });
      }).catch(() => {});
    }
  }, [activeSub, labUserOverrideId]);

  useEffect(() => {
    if (activeSub === 'master-overrides' && overrideLabId) {
      apiFetch<any>(`/admin/platform/laboratories/${overrideLabId}/controls`).then(setOverrideControls).catch(() => {});
      apiFetch<any>(`/admin/platform/laboratories/${overrideLabId}/users`).then(setOverrideUsersData).catch(() => {});
      apiFetch<any>(`/admin/platform/laboratories/${overrideLabId}/roles`).then(setOverrideRolesData).catch(() => {});
      apiFetch<any[]>(`/admin/platform/laboratories/${overrideLabId}/cc-numbering`).then(setPlatformCCNum).catch(() => {});
      apiFetch<any[]>(`/admin/platform/laboratories/${overrideLabId}/phc-compliance`).then(setPlatformPhcItems).catch(() => {});
    }
  }, [activeSub, overrideLabId]);

  const renderRoleAndCCModals = () => (
    <>
      {roleModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 420 }}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>{roleModal.mode === 'create' ? 'Create New Role' : 'Rename Role'}</h2>
              <button type="button" className="small" onClick={() => setRoleModal(null)}>✕ Close</button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!roleModal.name.trim()) return;
                try {
                  if (roleModal.scope === 'lab') {
                    if (roleModal.mode === 'create') {
                      const created = await apiFetch<any>('/admin/roles', { method: 'POST', body: JSON.stringify({ name: roleModal.name }) });
                      const d = await apiFetch('/admin/roles');
                      setRolesData(d);
                      setSelectedRole(d.roles.find((x: any) => x.id === created.id) || d.roles[0]);
                      showToast(`Role '${roleModal.name}' created`);
                    } else if (roleModal.roleId) {
                      await apiFetch(`/admin/roles/${roleModal.roleId}`, { method: 'PUT', body: JSON.stringify({ name: roleModal.name }) });
                      const d = await apiFetch('/admin/roles');
                      setRolesData(d);
                      setSelectedRole(d.roles.find((x: any) => x.id === roleModal.roleId) || d.roles[0]);
                      showToast(`Role renamed to '${roleModal.name}'`);
                    }
                  } else if (roleModal.labId) {
                    if (roleModal.mode === 'create') {
                      const created = await apiFetch<any>(`/admin/platform/laboratories/${roleModal.labId}/roles`, { method: 'POST', body: JSON.stringify({ name: roleModal.name }) });
                      const rd = await apiFetch<any>(`/admin/platform/laboratories/${roleModal.labId}/roles`);
                      setModuleRolesData(rd);
                      setLabRolesData(rd);
                      setModuleRoleId(String(created.id));
                      showToast(`Role '${roleModal.name}' created in lab`);
                    } else if (roleModal.roleId) {
                      await apiFetch(`/admin/platform/laboratories/${roleModal.labId}/roles/${roleModal.roleId}`, { method: 'PUT', body: JSON.stringify({ name: roleModal.name }) });
                      const rd = await apiFetch<any>(`/admin/platform/laboratories/${roleModal.labId}/roles`);
                      setModuleRolesData(rd);
                      setLabRolesData(rd);
                      showToast(`Role renamed to '${roleModal.name}'`);
                    }
                  }
                  setRoleModal(null);
                } catch (err: any) {
                  showToast(err.message || 'Failed to save role');
                }
              }}
            >
              <label>
                Role Name * (e.g. Molecular Biologist, Night Supervisor)
                <input required value={roleModal.name} onChange={(e) => setRoleModal({ ...roleModal, name: e.target.value })} autoFocus />
              </label>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setRoleModal(null)}>Cancel</button>
                <button type="submit" className="primary">{roleModal.mode === 'create' ? 'Create Role' : 'Save Role Name'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {newCCNumModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 460 }}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Set Collection Center Numbering</h2>
              <button type="button" className="small" onClick={() => setNewCCNumModal(null)}>✕ Close</button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const locList = newCCNumModal.scope === 'platform' ? overrideUsersData.locations : locations;
                const locId = Number(newCCNumModal.location_id || locList[0]?.id || 0);
                if (!locId) { showToast('Select a Collection Center'); return; }
                const body = {
                  location_id: locId,
                  kind: newCCNumModal.kind,
                  prefix: newCCNumModal.prefix,
                  frequency: newCCNumModal.frequency,
                  next_value: Number(newCCNumModal.next_value) || 1001,
                  is_locked_by_master: newCCNumModal.scope === 'platform',
                };
                if (newCCNumModal.scope === 'platform' && newCCNumModal.labId) {
                  await apiFetch(`/admin/platform/laboratories/${newCCNumModal.labId}/cc-numbering`, { method: 'POST', body: JSON.stringify(body) });
                  const list = await apiFetch<any[]>(`/admin/platform/laboratories/${newCCNumModal.labId}/cc-numbering`);
                  setPlatformCCNum(list);
                } else {
                  await apiFetch('/admin/cc-numbering', { method: 'POST', body: JSON.stringify(body) });
                  const list = await apiFetch<any[]>('/admin/cc-numbering');
                  setCcNumbering(list);
                }
                setNewCCNumModal(null);
                showToast('CC numbering saved');
              }}
            >
              <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label style={{ gridColumn: '1 / -1' }}>
                  Collection Center *
                  <select value={newCCNumModal.location_id} onChange={(e) => setNewCCNumModal({ ...newCCNumModal, location_id: e.target.value })}>
                    {(newCCNumModal.scope === 'platform' ? overrideUsersData.locations : locations).map((loc: any) => (
                      <option key={loc.id} value={String(loc.id)}>{loc.name} ({loc.code})</option>
                    ))}
                  </select>
                </label>
                <label>
                  Document Kind
                  <select value={newCCNumModal.kind} onChange={(e) => setNewCCNumModal({ ...newCCNumModal, kind: e.target.value })}>
                    <option value="MR">MR Number</option>
                    <option value="LAB">Lab / Sample Number</option>
                    <option value="INV">Invoice Number</option>
                    <option value="RPT">Report Number</option>
                  </select>
                </label>
                <label>
                  Frequency
                  <select value={newCCNumModal.frequency} onChange={(e) => setNewCCNumModal({ ...newCCNumModal, frequency: e.target.value })}>
                    <option>Daily</option>
                    <option>Monthly</option>
                    <option>Yearly</option>
                  </select>
                </label>
                <label>
                  Prefix * (e.g. GUL-LAB-)
                  <input required value={newCCNumModal.prefix} onChange={(e) => setNewCCNumModal({ ...newCCNumModal, prefix: e.target.value })} />
                </label>
                <label>
                  Next Value *
                  <input type="number" min={1} required value={newCCNumModal.next_value} onChange={(e) => setNewCCNumModal({ ...newCCNumModal, next_value: e.target.value })} />
                </label>
              </div>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setNewCCNumModal(null)}>Cancel</button>
                <button type="submit" className="primary">Save CC Numbering</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );

  if (activeSub === 'users') {
    const roleEmployees = selectedRole ? users.filter((u) => u.role_id === selectedRole.id) : [];
    const targetOverrideUser = roleEmployees.find((u) => String(u.id) === labUserOverrideId) || null;
    return (
      <div>
        <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h1 style={{ margin: 0 }}>Roles &amp; User Menu Permissions</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Create or rename roles, set role menus, and grant/remove menus per individual employee</div>
          </div>
          <button type="button" className="primary" onClick={() => setRoleModal({ scope: 'lab', mode: 'create', name: '' })}>
            + Create New Role
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 10, marginBottom: 14 }}>
          {rolesData.roles.map((r: any) => {
            const empCount = users.filter((u) => u.role_id === r.id).length;
            const isSel = selectedRole?.id === r.id;
            return (
              <div
                key={r.id}
                className="panel"
                onClick={() => {
                  setSelectedRole(r);
                  setLabUserOverrideId('');
                }}
                style={{
                  marginBottom: 0,
                  padding: '12px 14px',
                  cursor: 'pointer',
                  border: isSel ? '2px solid var(--accent)' : '1px solid var(--border)',
                  background: isSel ? 'var(--accent-bg)' : 'var(--surface)',
                }}
              >
                <div className="between" style={{ marginBottom: 4 }}>
                  <strong style={{ fontSize: 13.5 }}>{r.name}</strong>
                  <span className={`tag ${isSel ? 'blue' : ''}`}>{empCount} users</span>
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Code: <code>{r.code}</code></div>
              </div>
            );
          })}
        </div>

        {selectedRole && (
          <div className="panel" style={{ marginBottom: 14 }}>
            <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <div className="row" style={{ gap: 8 }}>
                <h2 style={{ margin: 0 }}>{selectedRole.name}</h2>
                <button type="button" className="small" onClick={() => setRoleModal({ scope: 'lab', mode: 'rename', roleId: selectedRole.id, name: selectedRole.name })}>
                  Rename Role
                </button>
              </div>
              <button
                type="button"
                className="primary"
                onClick={async () => {
                  await apiFetch(`/admin/roles/${selectedRole.id}/permissions`, {
                    method: 'PUT',
                    body: JSON.stringify({
                      permissions: selectedRole.permissions,
                      actions: selectedRole.actions,
                    }),
                  });
                  const fresh = await apiFetch('/admin/roles');
                  setRolesData(fresh);
                  await useAppStore.getState().loadMe();
                  showToast('Role permissions saved');
                }}
              >
                Save Role Permissions
              </button>
            </div>
            <table>
              <thead><tr><th>Menu</th><th>Sub-Menus</th></tr></thead>
              <tbody>
                {rolesData.catalog.map((m: any) => (
                  <tr key={m.menu}>
                    <td><strong>{m.label}</strong></td>
                    <td>
                      <div className="row" style={{ gap: 12 }}>
                        {m.submenus.map((s: any) => {
                          const checked = (selectedRole.permissions[m.menu] || []).includes(s.key);
                          return (
                            <label key={s.key} className="row" style={{ gap: 4, cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const cur = selectedRole.permissions[m.menu] || [];
                                  const next = e.target.checked
                                    ? [...cur, s.key]
                                    : cur.filter((x: string) => x !== s.key);
                                  setSelectedRole({
                                    ...selectedRole,
                                    permissions: { ...selectedRole.permissions, [m.menu]: next },
                                  });
                                }}
                              />
                              {s.label}
                            </label>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ marginTop: 14, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
              <strong style={{ display: 'block', marginBottom: 8 }}>Payment & Clinical Authorities</strong>
              <div className="row" style={{ gap: 16 }}>
                {[
                  { key: 'add_payment', label: 'Add Payments' },
                  { key: 'edit_payment', label: 'Edit Payments' },
                  { key: 'delete_payment', label: 'Delete Payments' },
                  { key: 'edit_result', label: 'Edit Results' },
                  { key: 'approve_report', label: 'Approve & Release Reports' },
                  { key: 'return_result', label: 'Return for Correction' },
                  { key: 'print_report', label: 'Print & Download Reports' },
                  { key: 'change_cc', label: 'Change CC on Registration' },
                ].map((act) => (
                  <label key={act.key} className="row" style={{ gap: 4, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(selectedRole.actions?.[act.key])}
                      onChange={(e) =>
                        setSelectedRole({
                          ...selectedRole,
                          actions: { ...(selectedRole.actions || {}), [act.key]: e.target.checked },
                        })
                      }
                    />
                    {act.label}
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {selectedRole && (
          <div className="panel">
            <div className="between" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
              <div>
                <h2 style={{ margin: 0 }}>Employee-Wise Menu Override — {selectedRole.name}</h2>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>Grant extra menus or remove role menus for a specific user in this role</div>
              </div>
              <select value={labUserOverrideId} onChange={(e) => setLabUserOverrideId(e.target.value)} style={{ minWidth: 240 }}>
                <option value="">Select Employee in {selectedRole.name}...</option>
                {roleEmployees.map((u) => (
                  <option key={u.id} value={String(u.id)}>{u.full_name} ({u.username})</option>
                ))}
              </select>
            </div>
            {targetOverrideUser && (
              <div>
                <div className="grid3" style={{ gap: 10, marginBottom: 12 }}>
                  {rolesData.catalog.map((m: any) => (
                    <div key={m.menu} style={{ padding: 10, border: '1px solid var(--border)', borderRadius: 6 }}>
                      <strong style={{ fontSize: 12.5 }}>{m.label}</strong>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                        {m.submenus.filter((s: any) => s.key !== 'tadmin').map((s: any) => {
                          const roleHas = (selectedRole.permissions[m.menu] || []).includes(s.key);
                          const isAllowed = (labUserCustom.allow?.[m.menu] || []).includes(s.key);
                          const isDenied = (labUserCustom.deny?.[m.menu] || []).includes(s.key);
                          const effectiveChecked = (roleHas || isAllowed) && !isDenied;
                          return (
                            <label key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                              <input
                                type="checkbox"
                                checked={effectiveChecked}
                                onChange={(e) => {
                                  const want = e.target.checked;
                                  const nextAllow = { ...labUserCustom.allow };
                                  const nextDeny = { ...labUserCustom.deny };
                                  nextAllow[m.menu] = (nextAllow[m.menu] || []).filter((x) => x !== s.key);
                                  nextDeny[m.menu] = (nextDeny[m.menu] || []).filter((x) => x !== s.key);
                                  if (want && !roleHas) nextAllow[m.menu].push(s.key);
                                  if (!want && roleHas) nextDeny[m.menu].push(s.key);
                                  setLabUserCustom({ allow: nextAllow, deny: nextDeny });
                                }}
                              />
                              {s.label}
                              {isAllowed && <span className="tag green" style={{ fontSize: 9.5 }}>+Allow</span>}
                              {isDenied && <span className="tag crit" style={{ fontSize: 9.5 }}>-Removed</span>}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    await apiFetch(`/admin/users/${targetOverrideUser.id}/permissions`, {
                      method: 'PUT',
                      body: JSON.stringify(labUserCustom),
                    });
                    showToast(`Saved custom menu access for ${targetOverrideUser.username}`);
                  }}
                >
                  Save User Menu Override
                </button>
              </div>
            )}
          </div>
        )}
        {renderRoleAndCCModals()}
      </div>
    );
  }

  if (activeSub === 'workflow') {
    return (
      <div>
        <div className="between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Workflow Rules</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Deterministic rules enforced by the backend (Super Admin)</div>
          </div>
          <button
            type="button"
            className="primary"
            onClick={() => setNewRuleModal({ label: '' })}
          >
            + New Workflow Rule
          </button>
        </div>
        <div className="panel">
          {rules.map((r) => (
            <div key={r.id} className="between" style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
              <span>
                {r.label}
                {r.is_locked_by_master && (
                  <span className="tag amber" style={{ marginLeft: 8, fontSize: 11 }}>Locked by Master</span>
                )}
              </span>
              <input
                type="checkbox"
                checked={r.enabled}
                disabled={Boolean(r.is_locked_by_master)}
                onChange={async (e) => {
                  try {
                    await apiFetch(`/admin/workflow-rules/${r.id}?enabled=${e.target.checked}`, { method: 'PUT' });
                    setRules(rules.map((x) => (x.id === r.id ? { ...x, enabled: e.target.checked } : x)));
                    showToast('Workflow rule updated');
                  } catch (err: any) {
                    showToast(err.message || 'Locked by Administrator');
                  }
                }}
              />
            </div>
          ))}
        </div>
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Registration Action Buttons &amp; Role Restrictions</h2>
          <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 10 }}>
            Control which save/print buttons appear on the Registration Modal and restrict specific roles if needed.
          </div>
          {(['save_only', 'save_print_invoice', 'save_print_both', 'print_invoice_only'] as const).map((btnKey) => {
            const labels: Record<string, string> = {
              save_only: 'Save Only',
              save_print_invoice: 'Save & Print Invoice',
              save_print_both: 'Save, Print Invoice & Barcode',
              print_invoice_only: 'Print Invoice Only',
            };
            const raw = localStorage.getItem('reg_button_config');
            const cfg = raw ? JSON.parse(raw) : {};
            const entry = cfg[btnKey] || { enabled: true, restrictedRoles: [] };
            return (
              <div key={btnKey} className="between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)', gap: 10, flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={entry.enabled !== false}
                    onChange={(e) => {
                      const next = { ...cfg, [btnKey]: { ...entry, enabled: e.target.checked } };
                      localStorage.setItem('reg_button_config', JSON.stringify(next));
                      setRules([...rules]);
                      showToast(`Updated '${labels[btnKey]}' visibility`);
                    }}
                  />
                  {labels[btnKey]}
                </label>
                <div className="row" style={{ gap: 6, fontSize: 12 }}>
                  <span style={{ color: 'var(--muted)' }}>Restrict roles:</span>
                  {['reception', 'cashier', 'tech'].map((rc) => {
                    const isRestr = (entry.restrictedRoles || []).includes(rc);
                    return (
                      <label key={rc} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <input
                          type="checkbox"
                          checked={isRestr}
                          onChange={(e) => {
                            const prevR = entry.restrictedRoles || [];
                            const nextR = e.target.checked ? [...prevR, rc] : prevR.filter((x: string) => x !== rc);
                            const next = { ...cfg, [btnKey]: { ...entry, restrictedRoles: nextR } };
                            localStorage.setItem('reg_button_config', JSON.stringify(next));
                            setRules([...rules]);
                          }}
                        />
                        {rc}
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        {newRuleModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 460 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>New Workflow Rule</h2>
                <button type="button" className="small" onClick={() => setNewRuleModal(null)}>Close</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const label = newRuleModal.label.trim();
                  if (!label) return;
                  try {
                    const rule_key = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 60);
                    const created = await apiFetch<any>('/admin/workflow-rules', {
                      method: 'POST',
                      body: JSON.stringify({ rule_key, label, enabled: true }),
                    });
                    setRules([...rules, created]);
                    setNewRuleModal(null);
                    showToast('New workflow rule created');
                  } catch (err: any) {
                    showToast(err.message || 'Failed to create rule');
                  }
                }}
              >
                <label>
                  Rule Description *
                  <input
                    value={newRuleModal.label}
                    onChange={(e) => setNewRuleModal({ label: e.target.value })}
                    placeholder="e.g. Block report release if balance > 0"
                    required
                  />
                </label>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setNewRuleModal(null)}>Cancel</button>
                  <button type="submit" className="primary">Create Rule</button>
                </div>
              </form>
            </div>
          </div>
        )}


      </div>
    );
  }

  if (activeSub === 'numbering') {
    return (
      <div>
        <h1>MR, Lab, Invoice & Report Numbering</h1>
        <div className="sub">Edit prefixes, Daily/Monthly/Yearly reset frequency, and next sequence number</div>
        <div className="panel">
          <table>
            <thead><tr><th>Kind</th><th>Prefix</th><th>Frequency</th><th>Next Value</th><th>Action</th></tr></thead>
            <tbody>
              {numbering.map((n, idx) => (
                <tr key={n.id}>
                  <td><strong>{n.kind}</strong></td>
                  <td>
                    <input
                      value={n.prefix}
                      onChange={(e) => {
                        const copy = [...numbering];
                        copy[idx] = { ...n, prefix: e.target.value };
                        setNumbering(copy);
                      }}
                      style={{ width: 120 }}
                    />
                  </td>
                  <td>
                    <select
                      value={n.frequency}
                      onChange={(e) => {
                        const copy = [...numbering];
                        copy[idx] = { ...n, frequency: e.target.value };
                        setNumbering(copy);
                      }}
                    >
                      <option>Daily</option>
                      <option>Monthly</option>
                      <option>Yearly</option>
                    </select>
                  </td>
                  <td>
                    <input
                      type="number"
                      value={n.next_value}
                      onChange={(e) => {
                        const copy = [...numbering];
                        copy[idx] = { ...n, next_value: Number(e.target.value) };
                        setNumbering(copy);
                      }}
                      style={{ width: 120 }}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="small primary"
                      onClick={async () => {
                        await apiFetch(`/admin/numbering/${n.id}`, {
                          method: 'PUT',
                          body: JSON.stringify({
                            prefix: n.prefix,
                            frequency: n.frequency,
                            next_value: Number(n.next_value),
                          }),
                        });
                        showToast(`${n.kind} numbering saved (${n.prefix}${n.next_value})`);
                      }}
                    >
                      Save
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="panel" style={{ marginTop: 14 }}>
          <div className="between" style={{ marginBottom: 10 }}>
            <div>
              <h2 style={{ margin: 0 }}>Collection Center-Wise Numbering (MR / Lab / Invoice / Report)</h2>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>Assign custom prefixes and counters per Collection Center (overrides lab default)</div>
            </div>
            <button
              type="button"
              className="primary"
              onClick={() =>
                setNewCCNumModal({
                  scope: 'lab',
                  location_id: String(locations[0]?.id || ''),
                  kind: 'LAB',
                  prefix: 'CC-LAB-',
                  frequency: 'Daily',
                  next_value: '1001',
                })
              }
            >
              + Set CC Numbering
            </button>
          </div>
          <table>
            <thead><tr><th>Collection Center</th><th>Kind</th><th>Prefix</th><th>Frequency</th><th>Next Value</th></tr></thead>
            <tbody>
              {ccNumbering.length === 0 ? (
                <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--muted)' }}>No CC-specific numbering overrides set yet. Using lab defaults above.</td></tr>
              ) : (
                ccNumbering.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.location_name}</strong> <code>({c.location_code})</code></td>
                    <td><strong>{c.kind}</strong></td>
                    <td><code>{c.prefix}</code></td>
                    <td>{c.frequency}</td>
                    <td>{c.next_value}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {renderRoleAndCCModals()}
      </div>
    );
  }

  if (activeSub === 'reg-fields') {
    const saveOrder = async (nextList: any[]) => {
      setRegFields(nextList);
      await apiFetch('/admin/registration-fields/reorder', {
        method: 'PUT',
        body: JSON.stringify({ ordered_ids: nextList.map((x) => x.id) }),
      });
      showToast('Field order saved');
    };
    return (
      <div>
        <h1>Registration Fields</h1>
        <div className="sub">Drag and drop rows (or use ↑/↓) to adjust field order on Registration, and set Shown / Hidden / Compulsory</div>
        <div className="panel">
          <table>
            <thead><tr><th style={{ width: 70 }}>Order</th><th>Field</th><th>Visibility</th></tr></thead>
            <tbody>
              {regFields.map((f, idx) => (
                <tr
                  key={f.id}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIdx === null || dragIdx === idx) return;
                    const copy = [...regFields];
                    const [moved] = copy.splice(dragIdx, 1);
                    copy.splice(idx, 0, moved);
                    setDragIdx(null);
                    saveOrder(copy);
                  }}
                  style={{ cursor: 'grab' }}
                >
                  <td>
                    <div className="row" style={{ gap: 4 }}>
                      <span style={{ color: 'var(--muted)' }}>⋮⋮</span>
                      <button
                        type="button"
                        className="small"
                        disabled={idx === 0}
                        onClick={() => {
                          const copy = [...regFields];
                          [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                          saveOrder(copy);
                        }}
                      >↑</button>
                      <button
                        type="button"
                        className="small"
                        disabled={idx === regFields.length - 1}
                        onClick={() => {
                          const copy = [...regFields];
                          [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
                          saveOrder(copy);
                        }}
                      >↓</button>
                    </div>
                  </td>
                  <td><strong>{f.label}</strong></td>
                  <td>
                    <div className="seg">
                      {['Shown', 'Hidden', 'Compulsory'].map((v) => (
                        <button
                          key={v}
                          type="button"
                          className={f.visibility === v ? 'active' : ''}
                          onClick={async () => {
                            await apiFetch(`/admin/registration-fields/${f.id}?visibility=${v}`, { method: 'PUT' });
                            setRegFields(regFields.map((x) => (x.id === f.id ? { ...x, visibility: v } : x)));
                            showToast(`${f.label} set to ${v}`);
                          }}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (activeSub === 'audit') {
    const roleUsers = users.filter((u) => !auditRole || u.role_name === auditRole);
    const filteredAudit = auditLogs.filter((a) => {
      if (appliedAuditRole && a.role_name !== appliedAuditRole) return false;
      if (appliedAuditUser && a.username !== appliedAuditUser) return false;
      return true;
    });
    return (
      <div>
        <h1>Activity &amp; Audit Log</h1>
        <div className="panel row" style={{ gap: 10, flexWrap: 'wrap', padding: 12 }}>
          <select
            value={auditRole}
            onChange={(e) => {
              setAuditRole(e.target.value);
              setAuditUser('');
            }}
            style={{ minWidth: 180 }}
          >
            <option value="">All Roles</option>
            {(rolesData.roles || []).map((r: any) => (
              <option key={r.id} value={r.name}>{r.name}</option>
            ))}
          </select>
          <select value={auditUser} onChange={(e) => setAuditUser(e.target.value)} style={{ minWidth: 200 }}>
            <option value="">All Employees / Users</option>
            {roleUsers.map((u) => (
              <option key={u.id} value={u.username}>{u.full_name} ({u.username})</option>
            ))}
          </select>
          <button
            type="button"
            className="primary"
            onClick={() => {
              setAppliedAuditRole(auditRole);
              setAppliedAuditUser(auditUser);
            }}
          >
            Apply
          </button>
          <button
            type="button"
            onClick={() => {
              setAuditRole('');
              setAuditUser('');
              setAppliedAuditRole('');
              setAppliedAuditUser('');
            }}
          >
            Reset
          </button>
        </div>
        <div className="panel">
          <table>
            <thead><tr><th>Time</th><th>User</th><th>Role</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
            <tbody>
              {filteredAudit.map((a) => (
                <tr key={a.id}>
                  <td>{formatDateTime(a.at)}</td>
                  <td><strong>{a.username}</strong></td>
                  <td>{a.role_name}</td>
                  <td><span className="tag blue">{a.action}</span></td>
                  <td>{a.entity} #{a.entity_id}</td>
                  <td>{a.new_value || a.old_value || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (activeSub === 'tadmin' || activeSub.startsWith('master-')) {
    const reloadLabs = () => apiFetch<any[]>('/admin/platform/laboratories').then(setLabs);
    const openManageLab = async (lab: any, initialTab: 'plan' | 'rules' | 'users' | 'roles' | 'audit' = 'plan') => {
      setManageLab({ ...lab });
      setManageTab(initialTab);
      setSelectedPlatformUser(null);
      setPlatformUserEdit(null);
      setLabAuditUserId('');
      const [ctrls, udata, rdata, alogs] = await Promise.all([
        apiFetch<any>(`/admin/platform/laboratories/${lab.id}/controls`),
        apiFetch<any>(`/admin/platform/laboratories/${lab.id}/users`),
        apiFetch<any>(`/admin/platform/laboratories/${lab.id}/roles`),
        apiFetch<any[]>(`/admin/platform/audit-logs?lab_id=${lab.id}`),
      ]);
      setLabControls(ctrls);
      setLabUsersData(udata);
      setLabRolesData(rdata);
      const firstRole = rdata.roles?.[0] || null;
      setLabSelectedRole(firstRole);
      if (firstRole) {
        const firstUser = (udata.users || []).find((u: any) => u.role_id === firstRole.id) || null;
        setSelectedPlatformUser(firstUser);
        if (firstUser) {
          setPlatformUserEdit({
            full_name: firstUser.full_name,
            role_id: String(firstUser.role_id),
            location_id: firstUser.location_id ? String(firstUser.location_id) : '0',
            is_active: Boolean(firstUser.is_active),
          });
        }
      }
      setLabAuditLogs(alogs);
    };

    const filteredLabs = labs.filter((l) => {
      const q = labCodeQuery.trim().toLowerCase();
      if (!q) return true;
      return (l.code || '').toLowerCase().includes(q) || (l.name || '').toLowerCase().includes(q);
    });
    const quickLab = filteredLabs.find((l) => String(l.id) === selectedQuickLabId) || filteredLabs[0] || null;

    const totalSamples = labs.reduce((s, l) => s + (l.samples_total || 0), 0);
    const activeLabs = labs.filter((l) => l.status === 'active').length;
    const totalLogins = labs.reduce((s, l) => s + (l.users_active || 0), 0);
    const isOverview = activeSub === 'tadmin' || activeSub === 'master-overview';
    const isLabs = activeSub === 'master-labs';

    return (
      <div>
        {isOverview && (
          <div>
            <div className="between" style={{ marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h1 style={{ margin: 0 }}>Platform Overview — Live Fleet Command Center</h1>
                <div className="sub" style={{ marginBottom: 0 }}>
                  Live fleet telemetry across all client laboratories, critical alerts, OS hardware agents &amp; expiring subscriptions
                </div>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="primary" onClick={() => navigate('admin', 'master-labs')}>
                  Manage Labs &amp; Logins
                </button>
                <button type="button" onClick={() => navigate('admin', 'master-agents')}>
                  OS Hardware Agents
                </button>
              </div>
            </div>
            <div className="kpis">
              <div className="kpi-card shade-1"><div><div className="kpi-lbl">Total Labs (Active)</div><div className="kpi-num">{labs.length} ({activeLabs})</div></div></div>
              <div className="kpi-card shade-2"><div><div className="kpi-lbl">Patients Today (All Labs)</div><div className="kpi-num">{platformOverview?.total_patients_today ?? 0}</div></div></div>
              <div className="kpi-card shade-3"><div><div className="kpi-lbl">Samples (Today / Total)</div><div className="kpi-num">{platformOverview?.total_samples_today ?? 0} / {totalSamples}</div></div></div>
              <div className="kpi-card shade-4"><div><div className="kpi-lbl">Combined Revenue</div><div className="kpi-num">Rs {Number(platformOverview?.combined_revenue || 0).toLocaleString()}</div></div></div>
            </div>
            <div className="grid2" style={{ gap: 14, marginBottom: 14 }}>
              <div className="panel">
                <h3 style={{ marginTop: 0 }}>Fleet Health &amp; Alerts</h3>
                <div className="between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <span>Pending Critical Result Alerts</span>
                  <span className="tag crit">{platformOverview?.pending_critical_alerts ?? 0}</span>
                </div>
                <div className="between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <span>Hardware OS Agents (Online / Offline)</span>
                  <span><strong style={{ color: '#059669' }}>{platformOverview?.online_agents ?? 0}</strong> / <strong style={{ color: '#dc2626' }}>{platformOverview?.offline_agents ?? 0}</strong></span>
                </div>
                <div className="between" style={{ padding: '8px 0' }}>
                  <span>Active Employee Logins</span>
                  <strong>{totalLogins}</strong>
                </div>
              </div>
              <div className="panel">
                <h3 style={{ marginTop: 0 }}>Expiring Lab Subscriptions (30d)</h3>
                {(!platformOverview?.expiring_labs || platformOverview.expiring_labs.length === 0) ? (
                  <div style={{ color: 'var(--muted)', fontSize: 13 }}>No labs expiring in the next 30 days.</div>
                ) : (
                  <table>
                    <thead><tr><th>Code</th><th>Lab</th><th>Expiry</th></tr></thead>
                    <tbody>
                      {platformOverview.expiring_labs.map((el: any) => (
                        <tr key={el.id}><td><code>{el.code}</code></td><td>{el.name}</td><td><span className="tag amber">{el.expiry}</span></td></tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
            <div className="panel">
              <h3 style={{ marginTop: 0 }}>All Client Laboratories Quick View</h3>
              <table>
                <thead><tr><th>Code</th><th>Laboratory</th><th>Plan</th><th>Samples</th><th>Status</th><th>Quick Actions</th></tr></thead>
                <tbody>
                  {labs.map((l) => (
                    <tr key={l.id}>
                      <td><code><strong>{l.code}</strong></code></td>
                      <td><strong>{l.name}</strong></td>
                      <td>{l.subscription_plan}</td>
                      <td>{l.samples_today ?? 0} / {l.samples_total ?? 0}</td>
                      <td><span className={`tag ${l.status === 'active' ? 'green' : 'crit'}`}>{l.status}</span></td>
                      <td>
                        <div className="row" style={{ gap: 6 }}>
                          <button type="button" className="small primary" onClick={() => openManageLab(l, 'roles')}>Controls</button>
                          <button
                            type="button"
                            className="small"
                            onClick={async () => {
                              const res = await apiFetch<any>(`/admin/platform/laboratories/${l.id}/impersonate`, { method: 'POST' });
                              await startImpersonation(res.access_token);
                              showToast(`Impersonating ${res.lab_name} (${res.as_username})`);
                            }}
                          >
                            Impersonate
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {isLabs && (
        <div>
        <div className="between" style={{ marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h1 style={{ margin: 0 }}>Labs &amp; Logins — Multi-Lab Directory</h1>
            <div className="sub" style={{ marginBottom: 0 }}>
              Search by Lab Code, create client labs, activate/deactivate, and control Role → Employee → Settings
            </div>
          </div>
          <button
            type="button"
            className="primary"
            onClick={() =>
              setNewLabModal({
                name: '',
                code: '',
                subscription_plan: 'enterprise',
                subscription_expiry: '',
                phone: '',
                email: '',
                admin_username: '',
                admin_full_name: '',
                admin_password: '',
                max_collection_centers: '10',
                max_employees: '25',
              })
            }
          >
            + New Client Lab
          </button>
        </div>

        <div className="kpis">
          <div className="kpi-card shade-1"><div><div className="kpi-lbl">Total Client Labs</div><div className="kpi-num">{labs.length}</div></div></div>
          <div className="kpi-card shade-2"><div><div className="kpi-lbl">Active Labs</div><div className="kpi-num">{activeLabs}</div></div></div>
          <div className="kpi-card shade-3"><div><div className="kpi-lbl">Samples Registered (All Labs)</div><div className="kpi-num">{totalSamples}</div></div></div>
          <div className="kpi-card shade-4"><div><div className="kpi-lbl">Active Employee Logins</div><div className="kpi-num">{totalLogins}</div></div></div>
        </div>

        <div className="panel" style={{ marginBottom: 12 }}>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <label style={{ flex: '1 1 220px', margin: 0 }}>
              Search Lab by Code or Name
              <input
                placeholder="Type lab code (e.g. LAB-001) or name..."
                value={labCodeQuery}
                onChange={(e) => setLabCodeQuery(e.target.value)}
              />
            </label>
            <label style={{ flex: '1.4 1 280px', margin: 0 }}>
              Select Laboratory ({filteredLabs.length})
              <select
                value={quickLab ? String(quickLab.id) : ''}
                onChange={(e) => setSelectedQuickLabId(e.target.value)}
              >
                {filteredLabs.length === 0 && <option value="">No matching labs</option>}
                {filteredLabs.map((l) => (
                  <option key={l.id} value={String(l.id)}>
                    {l.code} — {l.name} [{l.status.toUpperCase()}]
                  </option>
                ))}
              </select>
            </label>
            {quickLab && (
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="primary" onClick={() => openManageLab(quickLab, 'roles')}>
                  Select Role &amp; Employee
                </button>
                <button type="button" onClick={() => openManageLab(quickLab, 'plan')}>
                  Lab Controls
                </button>
                <button
                  type="button"
                  className={quickLab.status === 'active' ? 'danger' : 'primary'}
                  onClick={async () => {
                    const nextStatus = quickLab.status === 'active' ? 'suspended' : 'active';
                    await apiFetch(`/admin/platform/laboratories/${quickLab.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ status: nextStatus }),
                    });
                    showToast(`${quickLab.code} (${quickLab.name}) ${nextStatus}`);
                    reloadLabs();
                  }}
                >
                  {quickLab.status === 'active' ? 'Deactivate Lab' : 'Activate Lab'}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="panel">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Laboratory Name</th>
                <th>Plan / Expiry</th>
                <th className="num-col">Samples (Today / Total)</th>
                <th className="num-col">CCs</th>
                <th className="num-col">Logins</th>
                <th className="num-col">Revenue</th>
                <th>Status</th>
                <th>Controls</th>
              </tr>
            </thead>
            <tbody>
              {filteredLabs.map((l) => (
                <tr key={l.id}>
                  <td><code><strong>{l.code}</strong></code></td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{l.name}</div>
                    {l.email && <div style={{ fontSize: 11, color: 'var(--muted)' }}>{l.email}</div>}
                  </td>
                  <td>
                    <div><strong>{l.subscription_plan}</strong></div>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                      {l.subscription_expiry ? `Exp: ${l.subscription_expiry}` : 'No expiry'}
                    </div>
                  </td>
                  <td className="num-col"><strong>{l.samples_today ?? 0}</strong> / {l.samples_total ?? 0}</td>
                  <td className="num-col">{l.ccs_active ?? 0} / {l.ccs_total ?? 0}</td>
                  <td className="num-col">{l.users_active ?? 0} / {l.users_total ?? 0}</td>
                  <td className="num-col">Rs {Number(l.revenue_total || 0).toLocaleString()}</td>
                  <td>
                    <span className={`tag ${l.status === 'active' ? 'green' : 'crit'}`}>
                      {l.status}
                    </span>
                  </td>
                  <td>
                    <div className="row" style={{ gap: 6 }}>
                      <button type="button" className="small primary" onClick={() => openManageLab(l)}>
                        Manage Lab
                      </button>
                      <button
                        type="button"
                        className={`small ${l.status === 'active' ? 'danger' : 'primary'}`}
                        onClick={async () => {
                          const nextStatus = l.status === 'active' ? 'suspended' : 'active';
                          await apiFetch(`/admin/platform/laboratories/${l.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: nextStatus }),
                          });
                          showToast(`${l.name} ${nextStatus}`);
                          reloadLabs();
                        }}
                      >
                        {l.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </div>
        )}

        {activeSub === 'master-modules' && (() => {
          const selRole = moduleRolesData.roles.find((r) => String(r.id) === moduleRoleId) || moduleRolesData.roles[0] || null;
          const roleUsers = selRole ? moduleUsersData.users.filter((u) => u.role_id === selRole.id) : [];
          const selUser = roleUsers.find((u) => String(u.id) === moduleUserId) || null;
          return (
          <div>
            <h1>Menu Access &amp; Roles (Lab → Role → User)</h1>
            <div className="sub">Select Lab, enable/disable modules, create or rename Roles, and grant/remove menus per Employee</div>
            <div className="panel" style={{ marginBottom: 14 }}>
              <div className="grid3" style={{ gap: 12, alignItems: 'flex-end' }}>
                <label style={{ margin: 0 }}>
                  Step 1: Select Laboratory
                  <select value={moduleLabId} onChange={(e) => setModuleLabId(e.target.value)}>
                    {labs.map((l) => (
                      <option key={l.id} value={String(l.id)}>{l.code} — {l.name}</option>
                    ))}
                  </select>
                </label>
                <label style={{ margin: 0 }}>
                  Step 2: Select Role ({moduleRolesData.roles.length})
                  <select
                    value={selRole ? String(selRole.id) : ''}
                    onChange={(e) => {
                      setModuleRoleId(e.target.value);
                      setModuleUserId('');
                    }}
                  >
                    {moduleRolesData.roles.map((r) => (
                      <option key={r.id} value={String(r.id)}>{r.name} ({r.code})</option>
                    ))}
                  </select>
                </label>
                <div className="row" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className="small primary"
                    onClick={() => setRoleModal({ scope: 'platform', labId: Number(moduleLabId), mode: 'create', name: '' })}
                  >
                    + New Role
                  </button>
                  {selRole && (
                    <button
                      type="button"
                      className="small"
                      onClick={() => setRoleModal({ scope: 'platform', labId: Number(moduleLabId), mode: 'rename', roleId: selRole.id, name: selRole.name })}
                    >
                      Rename Role
                    </button>
                  )}
                </div>
              </div>
            </div>

            {selRole && (
              <div className="panel" style={{ marginBottom: 14 }}>
                <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <h3 style={{ margin: 0 }}>Step 3: User-Wise Menu Access in {selRole.name}</h3>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      Pick an employee in {selRole.name} to grant extra menus or remove role menus for that specific user
                    </div>
                  </div>
                  <select value={moduleUserId} onChange={(e) => setModuleUserId(e.target.value)} style={{ minWidth: 260 }}>
                    <option value="">-- Configure Role Default ({selRole.name}) --</option>
                    {roleUsers.map((u) => (
                      <option key={u.id} value={String(u.id)}>{u.full_name} ({u.username}) — {u.location_name}</option>
                    ))}
                  </select>
                </div>

                {!selUser ? (
                  <div>
                    <div className="grid3" style={{ gap: 10, marginBottom: 12 }}>
                      {moduleRolesData.catalog.map((m: any) => (
                        <div key={m.menu} style={{ padding: 10, border: '1px solid var(--border)', borderRadius: 6 }}>
                          <strong style={{ fontSize: 12.5 }}>{m.label}</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                            {m.submenus.filter((s: any) => s.key !== 'tadmin').map((s: any) => {
                              const checked = (selRole.permissions?.[m.menu] || []).includes(s.key);
                              return (
                                <label key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) => {
                                      const cur = selRole.permissions?.[m.menu] || [];
                                      const nextSubs = e.target.checked ? [...cur, s.key] : cur.filter((x: string) => x !== s.key);
                                      const nextRole = { ...selRole, permissions: { ...selRole.permissions, [m.menu]: nextSubs } };
                                      setModuleRolesData({
                                        ...moduleRolesData,
                                        roles: moduleRolesData.roles.map((r) => (r.id === nextRole.id ? nextRole : r)),
                                      });
                                    }}
                                  />
                                  {s.label}
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="primary"
                      onClick={async () => {
                        await apiFetch(`/admin/platform/laboratories/${moduleLabId}/roles/${selRole.id}/permissions`, {
                          method: 'PUT',
                          body: JSON.stringify({ permissions: selRole.permissions, actions: selRole.actions }),
                        });
                        showToast(`Saved menu permissions for role ${selRole.name}`);
                      }}
                    >
                      Save Role Menu Permissions
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="grid3" style={{ gap: 10, marginBottom: 12 }}>
                      {moduleRolesData.catalog.map((m: any) => (
                        <div key={m.menu} style={{ padding: 10, border: '1px solid var(--border)', borderRadius: 6 }}>
                          <strong style={{ fontSize: 12.5 }}>{m.label}</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                            {m.submenus.filter((s: any) => s.key !== 'tadmin').map((s: any) => {
                              const roleHas = (selRole.permissions?.[m.menu] || []).includes(s.key);
                              const isAllowed = (moduleUserCustom.allow?.[m.menu] || []).includes(s.key);
                              const isDenied = (moduleUserCustom.deny?.[m.menu] || []).includes(s.key);
                              const effective = (roleHas || isAllowed) && !isDenied;
                              return (
                                <label key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                                  <input
                                    type="checkbox"
                                    checked={effective}
                                    onChange={(e) => {
                                      const want = e.target.checked;
                                      const nextAllow = { ...moduleUserCustom.allow };
                                      const nextDeny = { ...moduleUserCustom.deny };
                                      nextAllow[m.menu] = (nextAllow[m.menu] || []).filter((x) => x !== s.key);
                                      nextDeny[m.menu] = (nextDeny[m.menu] || []).filter((x) => x !== s.key);
                                      if (want && !roleHas) nextAllow[m.menu].push(s.key);
                                      if (!want && roleHas) nextDeny[m.menu].push(s.key);
                                      setModuleUserCustom({ allow: nextAllow, deny: nextDeny });
                                    }}
                                  />
                                  {s.label}
                                  {isAllowed && <span className="tag green" style={{ fontSize: 9.5 }}>+Allow</span>}
                                  {isDenied && <span className="tag crit" style={{ fontSize: 9.5 }}>-Removed</span>}
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="primary"
                      onClick={async () => {
                        await apiFetch(`/admin/platform/users/${selUser.id}/permissions`, {
                          method: 'PUT',
                          body: JSON.stringify(moduleUserCustom),
                        });
                        showToast(`Saved per-user menu access for ${selUser.username}`);
                      }}
                    >
                      Save User Menu Access ({selUser.username})
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="panel">
              <h3 style={{ marginTop: 0 }}>Lab-Level Module Feature Flags</h3>
              <div className="grid3" style={{ gap: 10, marginBottom: 14 }}>
                {labModules.modules.map((m) => (
                  <label
                    key={m.menu}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: 12,
                      border: '1px solid var(--border)',
                      borderRadius: 6,
                    }}
                  >
                    <span><strong>{m.label}</strong> <code>({m.menu})</code></span>
                    <input
                      type="checkbox"
                      checked={m.enabled}
                      onChange={(e) => {
                        const enabled = e.target.checked;
                        const nextMods = labModules.modules.map((x) => (x.menu === m.menu ? { ...x, enabled } : x));
                        const nextDisabled = nextMods.filter((x) => !x.enabled).map((x) => x.menu);
                        setLabModules({ modules: nextMods, disabled_modules: nextDisabled });
                      }}
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                className="primary"
                onClick={async () => {
                  await apiFetch(`/admin/platform/laboratories/${moduleLabId}/modules`, {
                    method: 'PUT',
                    body: JSON.stringify({ disabled_modules: labModules.disabled_modules }),
                  });
                  showToast('Saved module flags for laboratory');
                }}
              >
                Save Module Flags
              </button>
            </div>
          </div>
          );
        })()}

        {activeSub === 'master-overrides' && (
          <div>
            <h1>Lab Settings Override &amp; Lock Engine</h1>
            <div className="sub">Edit any lab setting remotely and lock fields so Lab Admins cannot override them</div>
            <div className="panel" style={{ marginBottom: 14 }}>
              <label style={{ maxWidth: 360 }}>
                Select Laboratory
                <select value={overrideLabId} onChange={(e) => setOverrideLabId(e.target.value)}>
                  {labs.map((l) => (
                    <option key={l.id} value={String(l.id)}>{l.code} — {l.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="panel" style={{ marginBottom: 14 }}>
              <div className="between" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                <h3 style={{ margin: 0 }}>Workflow Rules (Lab / Role / CC / Payment Scoped + Lock by Master)</h3>
                <button
                  type="button"
                  className="small primary"
                  onClick={() => setNewScopedRuleModal({ rule_key: '', label: '', scope_type: 'role', role_id: String(overrideRolesData.roles?.[0]?.id || ''), location_id: String(overrideUsersData.locations?.[0]?.id || '') })}
                >
                  + Add Scoped Rule (Role / CC / Payment)
                </button>
              </div>
              {overrideControls.rules.map((r, idx) => (
                <div key={r.id} className="between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)', gap: 10 }}>
                  <div>
                    <strong>{r.label}</strong> <code style={{ fontSize: 11 }}>{r.rule_key}</code>
                    <span className="tag blue" style={{ marginLeft: 6, fontSize: 10.5 }}>{(r.scope_type || 'lab').toUpperCase()}</span>
                  </div>
                  <div className="row" style={{ gap: 14 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 5, margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={r.enabled}
                        onChange={(e) => {
                          const next = [...overrideControls.rules];
                          next[idx] = { ...r, enabled: e.target.checked };
                          setOverrideControls({ ...overrideControls, rules: next });
                        }}
                      />
                      Enabled
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 5, margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={Boolean(r.is_locked_by_master)}
                        onChange={(e) => {
                          const next = [...overrideControls.rules];
                          next[idx] = { ...r, is_locked_by_master: e.target.checked };
                          setOverrideControls({ ...overrideControls, rules: next });
                        }}
                      />
                      Lock from Lab Admin
                    </label>
                  </div>
                </div>
              ))}
              <h3 style={{ marginTop: 18 }}>Quotas (Patients / Samples / CCs / Staff) &amp; Doctor Portal Controls</h3>
              <div className="grid3" style={{ gap: 10, marginBottom: 12 }}>
                {overrideControls.settings.map((s, idx) => (
                  <label key={s.setting_key} style={{ margin: 0 }}>
                    {s.setting_key}
                    <input
                      value={s.setting_value || ''}
                      onChange={(e) => {
                        const next = [...overrideControls.settings];
                        next[idx] = { ...s, setting_value: e.target.value };
                        setOverrideControls({ ...overrideControls, settings: next });
                      }}
                    />
                  </label>
                ))}
              </div>
              <h3 style={{ marginTop: 18 }}>Numbering Prefixes (Prefix + Lock by Master)</h3>
              {overrideControls.numbering.map((n, idx) => (
                <div key={n.id} className="between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)', gap: 10 }}>
                  <strong>{n.kind}</strong>
                  <div className="row" style={{ gap: 10 }}>
                    <input
                      style={{ width: 120 }}
                      value={n.prefix}
                      onChange={(e) => {
                        const next = [...overrideControls.numbering];
                        next[idx] = { ...n, prefix: e.target.value };
                        setOverrideControls({ ...overrideControls, numbering: next });
                      }}
                    />
                    <label style={{ display: 'flex', alignItems: 'center', gap: 5, margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={Boolean(n.is_locked_by_master)}
                        onChange={(e) => {
                          const next = [...overrideControls.numbering];
                          next[idx] = { ...n, is_locked_by_master: e.target.checked };
                          setOverrideControls({ ...overrideControls, numbering: next });
                        }}
                      />
                      Lock
                    </label>
                  </div>
                </div>
              ))}
              <div className="row" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    await apiFetch(`/admin/platform/laboratories/${overrideLabId}/controls`, {
                      method: 'PUT',
                      body: JSON.stringify(overrideControls),
                    });
                    showToast('Saved & enforced Administrator overrides');
                  }}
                >
                  Save All Overrides &amp; Locks
                </button>
              </div>
            </div>

            <div className="panel" style={{ marginBottom: 14 }}>
              <div className="between" style={{ marginBottom: 10 }}>
                <div>
                  <h3 style={{ margin: 0 }}>CC-Wise Numbering Prefixes (MR / Lab / Invoice / Report)</h3>
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>Control per-Collection-Center prefixes for this lab</div>
                </div>
                <button
                  type="button"
                  className="small primary"
                  onClick={() =>
                    setNewCCNumModal({
                      scope: 'platform',
                      labId: Number(overrideLabId),
                      location_id: String(overrideUsersData.locations?.[0]?.id || ''),
                      kind: 'LAB',
                      prefix: 'CC-LAB-',
                      frequency: 'Daily',
                      next_value: '1001',
                    })
                  }
                >
                  + Set CC Numbering
                </button>
              </div>
              <table>
                <thead><tr><th>Collection Center</th><th>Kind</th><th>Prefix</th><th>Next Value</th></tr></thead>
                <tbody>
                  {platformCCNum.length === 0 ? (
                    <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--muted)' }}>No CC-wise numbering set for this lab yet.</td></tr>
                  ) : (
                    platformCCNum.map((c) => (
                      <tr key={c.id}>
                        <td><strong>{c.location_name}</strong> ({c.location_code})</td>
                        <td>{c.kind}</td>
                        <td><code>{c.prefix}</code></td>
                        <td>{c.next_value}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="panel">
              <h3 style={{ marginTop: 0 }}>Health Care Commission Compliance Control</h3>
              <table>
                <thead><tr><th>Code</th><th>Category</th><th>Requirement</th><th>Status</th></tr></thead>
                <tbody>
                  {platformPhcItems.map((it) => (
                    <tr key={it.id}>
                      <td><code>{it.standard_code}</code></td>
                      <td>{it.category}</td>
                      <td>{it.title}</td>
                      <td>
                        <select
                          value={it.status}
                          onChange={async (e) => {
                            const nextSt = e.target.value;
                            await apiFetch(`/admin/platform/laboratories/${overrideLabId}/phc-compliance/${it.id}`, {
                              method: 'PUT',
                              body: JSON.stringify({ status: nextSt, due_date: it.due_date, evidence_note: it.evidence_note }),
                            });
                            setPlatformPhcItems(platformPhcItems.map((x) => (x.id === it.id ? { ...x, status: nextSt } : x)));
                            showToast(`PHC ${it.standard_code} updated to ${nextSt}`);
                          }}
                        >
                          <option value="Compliant">Compliant</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Pending">Pending</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeSub === 'master-msds' && (
          <div>
            <div className="between" style={{ marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h1 style={{ margin: 0 }}>Global Test Settings Master Catalog</h1>
                <div className="sub" style={{ marginBottom: 0 }}>
                  {msdsMaster.length} standardized tests, parameters &amp; reference ranges — sync or push into any lab in 1 click
                </div>
              </div>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={msdsSearch}
                  onChange={(e) => setMsdsSearch(e.target.value)}
                  placeholder="Search test code, name, category..."
                  style={{ minWidth: 210 }}
                />
                <select value={moduleLabId} onChange={(e) => setModuleLabId(e.target.value)} style={{ minWidth: 200 }}>
                  {labs.map((l) => (
                    <option key={l.id} value={String(l.id)}>{l.code} — {l.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    const stats = await apiFetch<any>(`/admin/platform/sync-master-catalog?lab_id=1`, { method: 'POST' });
                    const updated = await apiFetch<any[]>('/admin/platform/msds-master');
                    setMsdsMaster(updated);
                    showToast(`Master synced: +${stats.tests_added} tests, +${stats.ranges_added} ranges`);
                  }}
                >
                  Sync Master Dataset
                </button>
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    const res = await apiFetch<any>(`/admin/platform/laboratories/${moduleLabId}/clone-msds`, { method: 'POST' });
                    showToast(`Cloned ${res.cloned_tests} starter tests into lab`);
                  }}
                >
                  Clone Master to Lab
                </button>
              </div>
            </div>
            <div className="panel">
              <table>
                <thead><tr><th>Code</th><th>Test Name</th><th>Category</th><th className="num-col">Base Price</th><th className="num-col">TAT (hrs)</th><th>Status</th></tr></thead>
                <tbody>
                  {msdsMaster
                    .filter((t) => {
                      const q = msdsSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        (t.code || '').toLowerCase().includes(q) ||
                        (t.name || '').toLowerCase().includes(q) ||
                        (t.category || '').toLowerCase().includes(q)
                      );
                    })
                    .slice(0, 250)
                    .map((t) => (
                      <tr key={t.id}>
                        <td><code>{t.code}</code></td>
                        <td><strong>{t.name}</strong></td>
                        <td>{t.category}</td>
                        <td className="num-col">Rs {Number(t.price).toLocaleString()}</td>
                        <td className="num-col">{t.tat_hours}h</td>
                        <td><span className={`tag ${t.is_active ? 'green' : 'crit'}`}>{t.is_active ? 'Active' : 'Inactive'}</span></td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeSub === 'master-quotas' && (
          <div>
            <div className="between" style={{ marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h1 style={{ margin: 0 }}>Billing, Client Payments &amp; Quotas</h1>
                <div className="sub" style={{ marginBottom: 0 }}>
                  Record client lab payments, extend subscriptions, and enforce Patient, Sample, CC &amp; Staff limits
                </div>
              </div>
              <button
                type="button"
                className="primary"
                onClick={() =>
                  setNewClientPayment({
                    lab_id: String(labs[0]?.id || '1'),
                    amount: '25000',
                    payment_method: 'Bank Transfer',
                    reference_no: '',
                    period_months: '1',
                    notes: '',
                  })
                }
              >
                + Record Client Payment
              </button>
            </div>
            <div className="panel" style={{ marginBottom: 14 }}>
              <h3 style={{ marginTop: 0 }}>Client Laboratories &amp; Quotas</h3>
              <table>
                <thead><tr><th>Code</th><th>Laboratory</th><th>Plan</th><th>Expiry</th><th className="num-col">Patients / Samples</th><th className="num-col">CCs</th><th className="num-col">Logins</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {labs.map((l) => (
                    <tr key={l.id}>
                      <td><code><strong>{l.code}</strong></code></td>
                      <td>{l.name}</td>
                      <td><strong>{l.subscription_plan}</strong></td>
                      <td>{l.subscription_expiry || 'No expiry'}</td>
                      <td className="num-col">{l.patients_total ?? 0} / {l.samples_total ?? 0}</td>
                      <td className="num-col">{l.ccs_active ?? 0} / {l.ccs_total ?? 0}</td>
                      <td className="num-col">{l.users_active ?? 0} / {l.users_total ?? 0}</td>
                      <td><span className={`tag ${l.status === 'active' ? 'green' : 'crit'}`}>{l.status}</span></td>
                      <td>
                        <div className="row" style={{ gap: 6 }}>
                          <button type="button" className="small primary" onClick={() => openManageLab(l, 'plan')}>Edit Quotas</button>
                          <button
                            type="button"
                            className="small"
                            onClick={() =>
                              setNewClientPayment({
                                lab_id: String(l.id),
                                amount: '25000',
                                payment_method: 'Bank Transfer',
                                reference_no: '',
                                period_months: '1',
                                notes: '',
                              })
                            }
                          >
                            + Pay
                          </button>
                          <button
                            type="button"
                            className={`small ${l.status === 'active' ? 'danger' : 'primary'}`}
                            onClick={async () => {
                              const nextStatus = l.status === 'active' ? 'suspended' : 'active';
                              await apiFetch(`/admin/platform/laboratories/${l.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ status: nextStatus }),
                              });
                              showToast(`${l.code} ${nextStatus}`);
                              reloadLabs();
                            }}
                          >
                            {l.status === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="panel">
              <h3 style={{ marginTop: 0 }}>Client Lab Payments Ledger ({clientPayments.length})</h3>
              <table>
                <thead><tr><th>Date</th><th>Lab</th><th className="num-col">Amount</th><th>Method</th><th>Ref No</th><th>Period</th><th>Notes</th><th>Action</th></tr></thead>
                <tbody>
                  {clientPayments.length === 0 ? (
                    <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--muted)' }}>No client lab payments recorded yet.</td></tr>
                  ) : (
                    clientPayments.map((cp) => (
                      <tr key={cp.id}>
                        <td>{formatDateTime(cp.paid_at)}</td>
                        <td><code>{cp.lab_code}</code> — {cp.lab_name}</td>
                        <td className="num-col"><strong>Rs {Number(cp.amount).toLocaleString()}</strong></td>
                        <td>{cp.payment_method}</td>
                        <td>{cp.reference_no || '—'}</td>
                        <td>{cp.period_months} mo</td>
                        <td>{cp.notes || '—'}</td>
                        <td>
                          <button
                            type="button"
                            className="small danger"
                            onClick={async () => {
                              await apiFetch(`/admin/platform/client-payments/${cp.id}`, { method: 'DELETE' });
                              setClientPayments(clientPayments.filter((x) => x.id !== cp.id));
                              showToast('Payment deleted');
                            }}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeSub === 'master-agents' && (
          <div>
            <div className="between" style={{ marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h1 style={{ margin: 0 }}>Hardware &amp; OS Agents (Windows / macOS / Linux)</h1>
                <div className="sub" style={{ marginBottom: 0 }}>
                  Monitor connected local print &amp; HL7/ASTM analyzer bridges across Windows (.exe), macOS (.dmg), and Linux (.AppImage)
                </div>
              </div>
              <button
                type="button"
                className="primary"
                onClick={() => setNewAgentModal({ lab_id: String(labs[0]?.id || '1'), name: '', os_type: 'Windows' })}
              >
                + Pair New OS Agent
              </button>
            </div>
            <div className="panel">
              <table>
                <thead><tr><th>Lab</th><th>Agent Name</th><th>OS</th><th>Hostname</th><th>Pairing Token</th><th>Printer</th><th>HL7/ASTM</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {platformAgents.length === 0 ? (
                    <tr><td colSpan={9} style={{ textAlign: 'center', color: 'var(--muted)' }}>No local OS agents paired yet. Click "+ Pair New OS Agent" to generate a pairing token.</td></tr>
                  ) : (
                    platformAgents.map((a) => (
                      <tr key={a.id}>
                        <td><code>{a.lab_code}</code></td>
                        <td><strong>{a.name}</strong></td>
                        <td><span className="tag blue">{a.os_type}</span></td>
                        <td>{a.hostname}</td>
                        <td><code>{a.pairing_token}</code></td>
                        <td>{a.printer_status}</td>
                        <td>{a.hl7_port_status}</td>
                        <td><span className={`tag ${a.status === 'Online' ? 'green' : 'crit'}`}>{a.status}</span></td>
                        <td>
                          <button
                            type="button"
                            className="small danger"
                            onClick={async () => {
                              await apiFetch(`/admin/platform/agents/${a.id}`, { method: 'DELETE' });
                              setPlatformAgents(platformAgents.filter((x) => x.id !== a.id));
                              showToast('Agent removed');
                            }}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeSub === 'master-support' && (
          <div>
            <h1>Support, Impersonation &amp; Cross-Lab Audit</h1>
            <div className="sub">Impersonate any lab UI live (audited), export lab snapshots, and review cross-lab audit events</div>
            <div className="panel" style={{ marginBottom: 14 }}>
              <div className="row" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <label style={{ flex: '1 1 280px', margin: 0 }}>
                  Target Laboratory
                  <select value={supportLabId} onChange={(e) => setSupportLabId(e.target.value)}>
                    {labs.map((l) => (
                      <option key={l.id} value={String(l.id)}>{l.code} — {l.name}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    const res = await apiFetch<any>(`/admin/platform/laboratories/${supportLabId}/impersonate`, { method: 'POST' });
                    await startImpersonation(res.access_token);
                    showToast(`Impersonating ${res.lab_name}`);
                  }}
                >
                  Impersonate Selected Lab
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const snap = await apiFetch<any>(`/admin/platform/laboratories/${supportLabId}/snapshot`);
                    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `lab-${supportLabId}-snapshot.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    showToast('Downloaded lab snapshot');
                  }}
                >
                  Download Lab Snapshot (JSON)
                </button>
              </div>
            </div>
            <div className="panel">
              <h3 style={{ marginTop: 0 }}>Cross-Lab Audit Trail</h3>
              <table>
                <thead><tr><th>Time</th><th>Lab</th><th>User</th><th>Role</th><th>Action</th><th>Details</th></tr></thead>
                <tbody>
                  {platformAuditLogs.map((a) => (
                    <tr key={a.id}>
                      <td>{formatDateTime(a.at)}</td>
                      <td><code>Lab #{a.lab_id || 'Platform'}</code></td>
                      <td><strong>{a.username}</strong></td>
                      <td>{a.role_name}</td>
                      <td><span className="tag blue">{a.action}</span></td>
                      <td>{a.entity} #{a.entity_id} {a.new_value ? `→ ${a.new_value}` : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {newAgentModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 440 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Pair Local OS Hardware Agent</h2>
                <button type="button" className="small" onClick={() => setNewAgentModal(null)}>Close</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/admin/platform/agents', {
                    method: 'POST',
                    body: JSON.stringify({
                      lab_id: Number(newAgentModal.lab_id),
                      name: newAgentModal.name,
                      os_type: newAgentModal.os_type,
                    }),
                  });
                  const ags = await apiFetch<any[]>('/admin/platform/agents');
                  setPlatformAgents(ags);
                  setNewAgentModal(null);
                  showToast('Hardware agent paired');
                }}
              >
                <div className="form-grid" style={{ gridTemplateColumns: '1fr', gap: 10 }}>
                  <label>
                    Laboratory
                    <select value={newAgentModal.lab_id} onChange={(e) => setNewAgentModal({ ...newAgentModal, lab_id: e.target.value })}>
                      {labs.map((l) => (
                        <option key={l.id} value={String(l.id)}>{l.code} — {l.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Agent Name (e.g. Reception Desk 1)
                    <input required value={newAgentModal.name} onChange={(e) => setNewAgentModal({ ...newAgentModal, name: e.target.value })} />
                  </label>
                  <label>
                    Operating System
                    <select value={newAgentModal.os_type} onChange={(e) => setNewAgentModal({ ...newAgentModal, os_type: e.target.value })}>
                      <option value="Windows">Windows (.exe)</option>
                      <option value="macOS">macOS (.dmg)</option>
                      <option value="Linux">Linux (.AppImage / .deb)</option>
                    </select>
                  </label>
                </div>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setNewAgentModal(null)}>Cancel</button>
                  <button type="submit" className="primary">Generate Pairing Token</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {newClientPayment && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 460 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Record Client Lab Payment</h2>
                <button type="button" className="small" onClick={() => setNewClientPayment(null)}>✕ Close</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/admin/platform/client-payments', {
                    method: 'POST',
                    body: JSON.stringify({
                      lab_id: Number(newClientPayment.lab_id),
                      amount: Number(newClientPayment.amount),
                      payment_method: newClientPayment.payment_method,
                      reference_no: newClientPayment.reference_no || null,
                      period_months: Number(newClientPayment.period_months) || 1,
                      notes: newClientPayment.notes || null,
                      extend_subscription: true,
                    }),
                  });
                  const [cps, ls] = await Promise.all([
                    apiFetch<any[]>('/admin/platform/client-payments'),
                    apiFetch<any[]>('/admin/platform/laboratories'),
                  ]);
                  setClientPayments(cps);
                  setLabs(ls);
                  setNewClientPayment(null);
                  showToast('Client lab payment recorded & subscription extended');
                }}
              >
                <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label style={{ gridColumn: '1 / -1' }}>
                    Client Laboratory
                    <select value={newClientPayment.lab_id} onChange={(e) => setNewClientPayment({ ...newClientPayment, lab_id: e.target.value })}>
                      {labs.map((l) => (
                        <option key={l.id} value={String(l.id)}>{l.code} — {l.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Amount (Rs) *
                    <input type="number" min={1} required value={newClientPayment.amount} onChange={(e) => setNewClientPayment({ ...newClientPayment, amount: e.target.value })} />
                  </label>
                  <label>
                    Period (Months)
                    <input type="number" min={1} required value={newClientPayment.period_months} onChange={(e) => setNewClientPayment({ ...newClientPayment, period_months: e.target.value })} />
                  </label>
                  <label>
                    Payment Method
                    <select value={newClientPayment.payment_method} onChange={(e) => setNewClientPayment({ ...newClientPayment, payment_method: e.target.value })}>
                      <option>Bank Transfer</option>
                      <option>Cash</option>
                      <option>Card</option>
                      <option>JazzCash</option>
                      <option>Easypaisa</option>
                    </select>
                  </label>
                  <label>
                    Reference / Receipt No
                    <input value={newClientPayment.reference_no} onChange={(e) => setNewClientPayment({ ...newClientPayment, reference_no: e.target.value })} />
                  </label>
                  <label style={{ gridColumn: '1 / -1' }}>
                    Notes
                    <input value={newClientPayment.notes} onChange={(e) => setNewClientPayment({ ...newClientPayment, notes: e.target.value })} />
                  </label>
                </div>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setNewClientPayment(null)}>Cancel</button>
                  <button type="submit" className="primary">Save Payment &amp; Extend</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {newScopedRuleModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 480 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Add Scoped Workflow Rule</h2>
                <button type="button" className="small" onClick={() => setNewScopedRuleModal(null)}>✕ Close</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch(`/admin/platform/laboratories/${overrideLabId}/workflow-rules`, {
                    method: 'POST',
                    body: JSON.stringify({
                      rule_key: newScopedRuleModal.rule_key,
                      label: newScopedRuleModal.label,
                      enabled: true,
                      scope_type: newScopedRuleModal.scope_type,
                      role_id: newScopedRuleModal.scope_type === 'role' && newScopedRuleModal.role_id ? Number(newScopedRuleModal.role_id) : null,
                      location_id: newScopedRuleModal.scope_type === 'cc' && newScopedRuleModal.location_id ? Number(newScopedRuleModal.location_id) : null,
                    }),
                  });
                  const ctrls = await apiFetch<any>(`/admin/platform/laboratories/${overrideLabId}/controls`);
                  setOverrideControls(ctrls);
                  setNewScopedRuleModal(null);
                  showToast('Added scoped workflow rule');
                }}
              >
                <div className="form-grid" style={{ gridTemplateColumns: '1fr', gap: 10 }}>
                  <label>
                    Rule Scope
                    <select value={newScopedRuleModal.scope_type} onChange={(e) => setNewScopedRuleModal({ ...newScopedRuleModal, scope_type: e.target.value })}>
                      <option value="role">Role-wise Restriction</option>
                      <option value="cc">Collection Center-wise Rule</option>
                      <option value="payment">Payment-wise Control</option>
                      <option value="lab">Lab-wide Rule</option>
                    </select>
                  </label>
                  {newScopedRuleModal.scope_type === 'role' && (
                    <label>
                      Target Role
                      <select value={newScopedRuleModal.role_id} onChange={(e) => setNewScopedRuleModal({ ...newScopedRuleModal, role_id: e.target.value })}>
                        {overrideRolesData.roles.map((r) => (
                          <option key={r.id} value={String(r.id)}>{r.name}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  {newScopedRuleModal.scope_type === 'cc' && (
                    <label>
                      Target Collection Center
                      <select value={newScopedRuleModal.location_id} onChange={(e) => setNewScopedRuleModal({ ...newScopedRuleModal, location_id: e.target.value })}>
                        {overrideUsersData.locations.map((loc) => (
                          <option key={loc.id} value={String(loc.id)}>{loc.name}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    Rule Key * (e.g. block_cashier_discount)
                    <input required value={newScopedRuleModal.rule_key} onChange={(e) => setNewScopedRuleModal({ ...newScopedRuleModal, rule_key: e.target.value })} />
                  </label>
                  <label>
                    Rule Description *
                    <input required value={newScopedRuleModal.label} onChange={(e) => setNewScopedRuleModal({ ...newScopedRuleModal, label: e.target.value })} />
                  </label>
                </div>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setNewScopedRuleModal(null)}>Cancel</button>
                  <button type="submit" className="primary">Create &amp; Lock Rule</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Create New Client Lab Modal */}
        {newLabModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 640 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Create New Client Laboratory &amp; Main Admin Login</h2>
                <button type="button" className="small" onClick={() => setNewLabModal(null)}>Close</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const res = await apiFetch<any>('/admin/platform/laboratories', {
                      method: 'POST',
                      body: JSON.stringify(newLabModal),
                    });
                    showToast(`Created lab '${res.code}' with admin '${res.admin_username}'`);
                    setNewLabModal(null);
                    reloadLabs();
                  } catch (err: any) {
                    showToast(err.message || 'Failed to create lab');
                  }
                }}
              >
                <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label>
                    Laboratory Name *
                    <input value={newLabModal.name} onChange={(e) => setNewLabModal({ ...newLabModal, name: e.target.value })} placeholder="e.g. City Diagnostics Lab" required />
                  </label>
                  <label>
                    Lab Code *
                    <input value={newLabModal.code} onChange={(e) => setNewLabModal({ ...newLabModal, code: e.target.value.toUpperCase() })} placeholder="e.g. CITYLAB" required />
                  </label>
                  <label>
                    Subscription Plan
                    <select value={newLabModal.subscription_plan} onChange={(e) => setNewLabModal({ ...newLabModal, subscription_plan: e.target.value })}>
                      <option value="starter">Starter</option>
                      <option value="pro">Pro</option>
                      <option value="enterprise">Enterprise</option>
                    </select>
                  </label>
                  <label>
                    Subscription Expiry (optional)
                    <input type="date" value={newLabModal.subscription_expiry} onChange={(e) => setNewLabModal({ ...newLabModal, subscription_expiry: e.target.value })} />
                  </label>
                  <label>
                    Max Collection Centers
                    <input type="number" min={1} value={newLabModal.max_collection_centers} onChange={(e) => setNewLabModal({ ...newLabModal, max_collection_centers: e.target.value })} />
                  </label>
                  <label>
                    Max Employee Logins
                    <input type="number" min={1} value={newLabModal.max_employees} onChange={(e) => setNewLabModal({ ...newLabModal, max_employees: e.target.value })} />
                  </label>
                  <label>
                    Phone
                    <input value={newLabModal.phone} onChange={(e) => setNewLabModal({ ...newLabModal, phone: e.target.value })} />
                  </label>
                  <label>
                    Email
                    <input type="email" value={newLabModal.email} onChange={(e) => setNewLabModal({ ...newLabModal, email: e.target.value })} />
                  </label>
                  <div style={{ gridColumn: '1 / -1', borderTop: '1px solid var(--border)', paddingTop: 10, marginTop: 4, fontWeight: 600, fontSize: 13 }}>
                    Client Main Lab Admin Login (Super Admin for this Lab)
                  </div>
                  <label>
                    Admin Username *
                    <input value={newLabModal.admin_username} onChange={(e) => setNewLabModal({ ...newLabModal, admin_username: e.target.value })} placeholder="e.g. cityadmin" required />
                  </label>
                  <label>
                    Admin Full Name *
                    <input value={newLabModal.admin_full_name} onChange={(e) => setNewLabModal({ ...newLabModal, admin_full_name: e.target.value })} placeholder="e.g. Dr. Ali" required />
                  </label>
                  <label style={{ gridColumn: '1 / -1' }}>
                    Admin Password *
                    <input type="password" value={newLabModal.admin_password} onChange={(e) => setNewLabModal({ ...newLabModal, admin_password: e.target.value })} required />
                  </label>
                </div>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setNewLabModal(null)}>Cancel</button>
                  <button type="submit" className="primary">Provision Lab &amp; Admin Login</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Manage Lab Control Center Modal */}
        {manageLab && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 1020 }}>
              <div style={{ marginBottom: 12, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
                <div className="between" style={{ marginBottom: 10 }}>
                  <div>
                    <h2 style={{ margin: 0 }}>{manageLab.name} ({manageLab.code}) — Platform Controls</h2>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      Samples: {manageLab.samples_total ?? 0} · Patients: {manageLab.patients_total ?? 0} · CCs: {manageLab.ccs_total ?? 0} · Logins: {manageLab.users_total ?? 0}
                    </div>
                  </div>
                  <button type="button" className="small" onClick={() => setManageLab(null)}>✕ Close</button>
                </div>
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  {([
                    { k: 'plan', lbl: 'Plan & Quotas' },
                    { k: 'rules', lbl: 'Workflow Rules' },
                    { k: 'roles', lbl: 'Role → Employee' },
                    { k: 'users', lbl: `All Logins (${labUsersData.users.length})` },
                    { k: 'audit', lbl: 'Activity Log' },
                  ] as const).map((t) => (
                    <button key={t.k} type="button" className={manageTab === t.k ? 'small primary' : 'small'} onClick={() => setManageTab(t.k)}>
                      {t.lbl}
                    </button>
                  ))}
                </div>
              </div>

              {manageTab === 'plan' && (
                <div>
                  <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 14 }}>
                    <label>
                      Lab Name
                      <input value={manageLab.name} onChange={(e) => setManageLab({ ...manageLab, name: e.target.value })} />
                    </label>
                    <label>
                      Status
                      <select value={manageLab.status} onChange={(e) => setManageLab({ ...manageLab, status: e.target.value })}>
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </label>
                    <label>
                      Subscription Plan
                      <select value={manageLab.subscription_plan} onChange={(e) => setManageLab({ ...manageLab, subscription_plan: e.target.value })}>
                        <option value="starter">Starter</option>
                        <option value="pro">Pro</option>
                        <option value="enterprise">Enterprise</option>
                      </select>
                    </label>
                    <label>
                      Subscription Expiry
                      <input type="date" value={manageLab.subscription_expiry || ''} onChange={(e) => setManageLab({ ...manageLab, subscription_expiry: e.target.value })} />
                    </label>
                    <label>
                      Phone
                      <input value={manageLab.phone || ''} onChange={(e) => setManageLab({ ...manageLab, phone: e.target.value })} />
                    </label>
                    <label>
                      Email
                      <input value={manageLab.email || ''} onChange={(e) => setManageLab({ ...manageLab, email: e.target.value })} />
                    </label>
                  </div>
                  <h3 style={{ marginBottom: 8 }}>Locked Platform Quotas &amp; Settings</h3>
                  <table>
                    <thead><tr><th>Setting Key</th><th>Value</th><th>Locked from Lab Admin</th></tr></thead>
                    <tbody>
                      {labControls.settings.map((st, idx) => (
                        <tr key={st.setting_key}>
                          <td><code>{st.setting_key}</code></td>
                          <td>
                            <input
                              value={st.setting_value || ''}
                              onChange={(e) => {
                                const next = [...labControls.settings];
                                next[idx] = { ...st, setting_value: e.target.value };
                                setLabControls({ ...labControls, settings: next });
                              }}
                              style={{ width: 160 }}
                            />
                          </td>
                          <td>
                            <input
                              type="checkbox"
                              checked={st.is_locked}
                              onChange={(e) => {
                                const next = [...labControls.settings];
                                next[idx] = { ...st, is_locked: e.target.checked };
                                setLabControls({ ...labControls, settings: next });
                              }}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="row" style={{ justifyContent: 'flex-end', marginTop: 12 }}>
                    <button
                      type="button"
                      className="primary"
                      onClick={async () => {
                        await apiFetch(`/admin/platform/laboratories/${manageLab.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({
                            name: manageLab.name,
                            status: manageLab.status,
                            subscription_plan: manageLab.subscription_plan,
                            subscription_expiry: manageLab.subscription_expiry || '',
                            phone: manageLab.phone,
                            email: manageLab.email,
                          }),
                        });
                        await apiFetch(`/admin/platform/laboratories/${manageLab.id}/controls`, {
                          method: 'PUT',
                          body: JSON.stringify({ settings: labControls.settings }),
                        });
                        showToast('Updated lab plan & locked settings');
                        reloadLabs();
                      }}
                    >
                      Save Plan &amp; Quotas
                    </button>
                  </div>
                </div>
              )}

              {manageTab === 'rules' && (
                <div>
                  {labControls.rules.map((r, idx) => (
                    <div key={r.id} className="between" style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                      <div>
                        <strong>{r.label}</strong>
                        <div style={{ fontSize: 11, color: 'var(--muted)' }}><code>{r.rule_key}</code></div>
                      </div>
                      <input
                        type="checkbox"
                        checked={r.enabled}
                        onChange={(e) => {
                          const next = [...labControls.rules];
                          next[idx] = { ...r, enabled: e.target.checked };
                          setLabControls({ ...labControls, rules: next });
                        }}
                      />
                    </div>
                  ))}
                  <div className="row" style={{ justifyContent: 'flex-end', marginTop: 12 }}>
                    <button
                      type="button"
                      className="primary"
                      onClick={async () => {
                        await apiFetch(`/admin/platform/laboratories/${manageLab.id}/controls`, {
                          method: 'PUT',
                          body: JSON.stringify({ rules: labControls.rules }),
                        });
                        showToast('Saved workflow rules for lab');
                      }}
                    >
                      Save Workflow Rules
                    </button>
                  </div>
                </div>
              )}

              {manageTab === 'users' && (
                <div>
                  <div className="between" style={{ marginBottom: 10 }}>
                    <strong>All Employee &amp; Admin Logins ({labUsersData.users.length})</strong>
                    <button
                      type="button"
                      className="small primary"
                      onClick={() =>
                        setPlatformNewUser({
                          username: '',
                          full_name: '',
                          password: '',
                          role_id: String(labRolesData.roles?.[0]?.id || ''),
                          location_id: '',
                        })
                      }
                    >
                      + Add Lab Login
                    </button>
                  </div>
                  <table>
                    <thead><tr><th>Username</th><th>Full Name</th><th>Role</th><th>CC Scope</th><th>Status</th><th>Last Login</th><th>Actions</th></tr></thead>
                    <tbody>
                      {labUsersData.users.map((u) => (
                        <tr key={u.id}>
                          <td><code>{u.username}</code></td>
                          <td><strong>{u.full_name}</strong></td>
                          <td>{u.role_name}</td>
                          <td>{u.location_name}</td>
                          <td><span className={`tag ${u.is_active ? 'green' : 'crit'}`}>{u.is_active ? 'Active' : 'Locked'}</span></td>
                          <td>{formatDateTime(u.last_login_at)}</td>
                          <td>
                            <div className="row" style={{ gap: 6 }}>
                              <button
                                type="button"
                                className="small primary"
                                onClick={() => {
                                  const matchedRole = labRolesData.roles.find((r) => r.id === u.role_id) || labRolesData.roles[0] || null;
                                  setLabSelectedRole(matchedRole);
                                  setSelectedPlatformUser(u);
                                  setPlatformUserEdit({
                                    full_name: u.full_name,
                                    role_id: String(u.role_id),
                                    location_id: u.location_id ? String(u.location_id) : '0',
                                    is_active: Boolean(u.is_active),
                                  });
                                  setManageTab('roles');
                                }}
                              >
                                Settings
                              </button>
                              <button type="button" className="small" onClick={() => setPlatformResetPass({ id: u.id, username: u.username, password: '' })}>
                                Reset Pass
                              </button>
                              <button
                                type="button"
                                className={`small ${u.is_active ? 'danger' : 'primary'}`}
                                onClick={async () => {
                                  await apiFetch(`/admin/platform/users/${u.id}/toggle-active`, { method: 'POST' });
                                  const udata = await apiFetch<any>(`/admin/platform/laboratories/${manageLab.id}/users`);
                                  setLabUsersData(udata);
                                  showToast(`Updated ${u.username}`);
                                }}
                              >
                                {u.is_active ? 'Lock' : 'Unlock'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {manageTab === 'roles' && (
                <div>
                  <div className="panel" style={{ marginBottom: 14, background: 'var(--bg-subtle, #f8fafc)' }}>
                    <div className="between" style={{ marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                      <strong>Step 1: Select Role in {manageLab.code}</strong>
                      {labSelectedRole && (
                        <button
                          type="button"
                          className="small primary"
                          onClick={() =>
                            setPlatformNewUser({
                              username: '',
                              full_name: '',
                              password: '',
                              role_id: String(labSelectedRole.id),
                              location_id: '',
                            })
                          }
                        >
                          + Add Login for {labSelectedRole.name}
                        </button>
                      )}
                    </div>
                    <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                      {labRolesData.roles.map((r) => {
                        const count = labUsersData.users.filter((u) => u.role_id === r.id).length;
                        return (
                          <button
                            key={r.id}
                            type="button"
                            className={labSelectedRole?.id === r.id ? 'small primary' : 'small'}
                            onClick={() => {
                              setLabSelectedRole(r);
                              const roleUsers = labUsersData.users.filter((u) => u.role_id === r.id);
                              const firstUser = roleUsers[0] || null;
                              setSelectedPlatformUser(firstUser);
                              setPlatformUserEdit(
                                firstUser
                                  ? {
                                      full_name: firstUser.full_name,
                                      role_id: String(firstUser.role_id),
                                      location_id: firstUser.location_id ? String(firstUser.location_id) : '0',
                                      is_active: Boolean(firstUser.is_active),
                                    }
                                  : null,
                              );
                            }}
                          >
                            {r.name} ({count})
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {labSelectedRole && (() => {
                    const roleEmployees = labUsersData.users.filter((u) => u.role_id === labSelectedRole.id);
                    return (
                      <div>
                        <div className="grid2" style={{ gap: 14, marginBottom: 16 }}>
                          <div className="panel">
                            <strong style={{ display: 'block', marginBottom: 8 }}>
                              Step 2: Select Employee / User ({roleEmployees.length} in {labSelectedRole.name})
                            </strong>
                            {roleEmployees.length === 0 ? (
                              <div style={{ fontSize: 12.5, color: 'var(--muted)', padding: '12px 0' }}>
                                No employees assigned to {labSelectedRole.name} yet.
                              </div>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                {roleEmployees.map((u) => {
                                  const isSel = selectedPlatformUser?.id === u.id;
                                  return (
                                    <button
                                      key={u.id}
                                      type="button"
                                      className={isSel ? 'primary' : ''}
                                      style={{ justifyContent: 'space-between', textAlign: 'left', padding: '8px 10px' }}
                                      onClick={() => {
                                        setSelectedPlatformUser(u);
                                        setPlatformUserEdit({
                                          full_name: u.full_name,
                                          role_id: String(u.role_id),
                                          location_id: u.location_id ? String(u.location_id) : '0',
                                          is_active: Boolean(u.is_active),
                                        });
                                      }}
                                    >
                                      <span>
                                        <strong>{u.full_name}</strong> <code>({u.username})</code>
                                        <span style={{ display: 'block', fontSize: 11, opacity: 0.85 }}>
                                          CC: {u.location_name || 'All CCs'}
                                        </span>
                                      </span>
                                      <span className={`tag ${u.is_active ? 'green' : 'crit'}`}>
                                        {u.is_active ? 'Active' : 'Locked'}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          <div className="panel">
                            <strong style={{ display: 'block', marginBottom: 8 }}>
                              Step 3: Employee Settings {selectedPlatformUser ? `— ${selectedPlatformUser.username}` : ''}
                            </strong>
                            {!selectedPlatformUser || !platformUserEdit ? (
                              <div style={{ fontSize: 12.5, color: 'var(--muted)', padding: '12px 0' }}>
                                Select an employee on the left to manage their settings, role, collection center scope, status, or password.
                              </div>
                            ) : (
                              <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                                <label style={{ gridColumn: 'span 2' }}>
                                  Full Name
                                  <input
                                    value={platformUserEdit.full_name}
                                    onChange={(e) => setPlatformUserEdit({ ...platformUserEdit, full_name: e.target.value })}
                                  />
                                </label>
                                <label>
                                  Assigned Role
                                  <select
                                    value={platformUserEdit.role_id}
                                    onChange={(e) => setPlatformUserEdit({ ...platformUserEdit, role_id: e.target.value })}
                                  >
                                    {labRolesData.roles.map((r) => (
                                      <option key={r.id} value={String(r.id)}>{r.name}</option>
                                    ))}
                                  </select>
                                </label>
                                <label>
                                  Collection Center Scope
                                  <select
                                    value={platformUserEdit.location_id}
                                    onChange={(e) => setPlatformUserEdit({ ...platformUserEdit, location_id: e.target.value })}
                                  >
                                    <option value="0">All Collection Centers</option>
                                    {labUsersData.locations.map((loc) => (
                                      <option key={loc.id} value={String(loc.id)}>{loc.name}</option>
                                    ))}
                                  </select>
                                </label>
                                <label>
                                  Account Status
                                  <select
                                    value={platformUserEdit.is_active ? '1' : '0'}
                                    onChange={(e) => setPlatformUserEdit({ ...platformUserEdit, is_active: e.target.value === '1' })}
                                  >
                                    <option value="1">Active (Allowed to Login)</option>
                                    <option value="0">Locked (Blocked)</option>
                                  </select>
                                </label>
                                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
                                  <button
                                    type="button"
                                    className="small"
                                    onClick={() => setPlatformResetPass({ id: selectedPlatformUser.id, username: selectedPlatformUser.username, password: '' })}
                                  >
                                    Reset Password
                                  </button>
                                  <button
                                    type="button"
                                    className="small"
                                    onClick={async () => {
                                      setLabAuditUserId(String(selectedPlatformUser.id));
                                      const alogs = await apiFetch<any[]>(`/admin/platform/audit-logs?lab_id=${manageLab.id}&user_id=${selectedPlatformUser.id}`);
                                      setLabAuditLogs(alogs);
                                      setManageTab('audit');
                                    }}
                                  >
                                    Activity
                                  </button>
                                </div>
                                <div className="row" style={{ gridColumn: 'span 2', justifyContent: 'flex-end', marginTop: 4 }}>
                                  <button
                                    type="button"
                                    className="primary"
                                    onClick={async () => {
                                      await apiFetch(`/admin/platform/users/${selectedPlatformUser.id}`, {
                                        method: 'PATCH',
                                        body: JSON.stringify({
                                          full_name: platformUserEdit.full_name,
                                          role_id: Number(platformUserEdit.role_id),
                                          location_id: Number(platformUserEdit.location_id),
                                          is_active: platformUserEdit.is_active,
                                        }),
                                      });
                                      const udata = await apiFetch<any>(`/admin/platform/laboratories/${manageLab.id}/users`);
                                      setLabUsersData(udata);
                                      const refreshed = udata.users.find((x: any) => x.id === selectedPlatformUser.id) || null;
                                      setSelectedPlatformUser(refreshed);
                                      if (refreshed) {
                                        const matchedRole = labRolesData.roles.find((r) => r.id === refreshed.role_id);
                                        if (matchedRole) setLabSelectedRole(matchedRole);
                                      }
                                      showToast(`Saved settings for ${selectedPlatformUser.username}`);
                                    }}
                                  >
                                    Save Employee Settings
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="between" style={{ marginBottom: 10 }}>
                          <strong>{labSelectedRole.name} — Menu &amp; Action Privileges</strong>
                          <button
                            type="button"
                            className="primary"
                            onClick={async () => {
                              await apiFetch(`/admin/platform/laboratories/${manageLab.id}/roles/${labSelectedRole.id}/permissions`, {
                                method: 'PUT',
                                body: JSON.stringify({ permissions: labSelectedRole.permissions, actions: labSelectedRole.actions }),
                              });
                              showToast(`Updated ${labSelectedRole.name} permissions`);
                            }}
                          >
                            Save Role Permissions
                          </button>
                        </div>
                        <div className="grid3">
                          {labRolesData.catalog.map((m: any) => (
                            <div key={m.menu} style={{ padding: 10, border: '1px solid var(--border)', borderRadius: 8 }}>
                              <strong style={{ fontSize: 12.5 }}>{m.label}</strong>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                                {m.submenus.filter((s: any) => s.key !== 'tadmin').map((s: any) => {
                                  const checked = (labSelectedRole.permissions?.[m.menu] || []).includes(s.key);
                                  return (
                                    <label key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={(e) => {
                                          const cur = labSelectedRole.permissions?.[m.menu] || [];
                                          const nextSubs = e.target.checked ? [...cur, s.key] : cur.filter((x: string) => x !== s.key);
                                          const nextRole = { ...labSelectedRole, permissions: { ...labSelectedRole.permissions, [m.menu]: nextSubs } };
                                          setLabSelectedRole(nextRole);
                                          setLabRolesData({ ...labRolesData, roles: labRolesData.roles.map((r) => (r.id === nextRole.id ? nextRole : r)) });
                                        }}
                                      />
                                      {s.label}
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                        <div style={{ marginTop: 12, padding: 12, border: '1px solid var(--border)', borderRadius: 10 }}>
                          <strong style={{ fontSize: 12.5, display: 'block', marginBottom: 8 }}>Action &amp; Feature Controls ({labSelectedRole.name})</strong>
                          <div className="row" style={{ gap: 14, flexWrap: 'wrap' }}>
                            {[
                              { key: 'change_cc', label: 'Change CC on Registration' },
                              { key: 'add_payment', label: 'Add Payment' },
                              { key: 'edit_payment', label: 'Edit Payment' },
                              { key: 'delete_payment', label: 'Delete Payment' },
                              { key: 'edit_result', label: 'Edit Results' },
                              { key: 'verify_result', label: 'Verify Results' },
                              { key: 'approve_report', label: 'Approve Reports' },
                              { key: 'print_report', label: 'Print Reports' },
                              { key: 'export_excel', label: 'Export Excel' },
                            ].map((act) => (
                              <label key={act.key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                                <input
                                  type="checkbox"
                                  checked={Boolean(labSelectedRole.actions?.[act.key])}
                                  onChange={(e) => {
                                    const nextRole = {
                                      ...labSelectedRole,
                                      actions: { ...(labSelectedRole.actions || {}), [act.key]: e.target.checked },
                                    };
                                    setLabSelectedRole(nextRole);
                                    setLabRolesData({ ...labRolesData, roles: labRolesData.roles.map((r) => (r.id === nextRole.id ? nextRole : r)) });
                                  }}
                                />
                                {act.label}
                              </label>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {manageTab === 'audit' && (
                <div>
                  <div className="row" style={{ gap: 8, marginBottom: 10, alignItems: 'flex-end' }}>
                    <label style={{ margin: 0, minWidth: 240 }}>
                      Filter by Employee
                      <select
                        value={labAuditUserId}
                        onChange={async (e) => {
                          const uid = e.target.value;
                          setLabAuditUserId(uid);
                          const url = uid
                            ? `/admin/platform/audit-logs?lab_id=${manageLab.id}&user_id=${uid}`
                            : `/admin/platform/audit-logs?lab_id=${manageLab.id}`;
                          const alogs = await apiFetch<any[]>(url);
                          setLabAuditLogs(alogs);
                        }}
                      >
                        <option value="">All Employees in {manageLab.code}</option>
                        {labUsersData.users.map((u) => (
                          <option key={u.id} value={String(u.id)}>
                            {u.full_name} ({u.username}) — {u.role_name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <table>
                    <thead><tr><th>Time</th><th>User</th><th>Role</th><th>Action</th><th>Detail</th></tr></thead>
                    <tbody>
                      {labAuditLogs.map((a) => (
                        <tr key={a.id}>
                          <td>{formatDateTime(a.at)}</td>
                          <td><strong>{a.username}</strong></td>
                          <td>{a.role_name}</td>
                          <td><span className="tag blue">{a.action}</span></td>
                          <td>{a.entity} #{a.entity_id} {a.new_value ? `→ ${a.new_value}` : ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Platform Create Lab User Modal */}
        {platformNewUser && manageLab && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 440 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Create Login for {manageLab.code}</h2>
                <button type="button" className="small" onClick={() => setPlatformNewUser(null)}>Close</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await apiFetch(`/admin/platform/laboratories/${manageLab.id}/users`, {
                      method: 'POST',
                      body: JSON.stringify({
                        username: platformNewUser.username,
                        full_name: platformNewUser.full_name,
                        password: platformNewUser.password,
                        role_id: Number(platformNewUser.role_id),
                        location_id: platformNewUser.location_id ? Number(platformNewUser.location_id) : null,
                      }),
                    });
                    const udata = await apiFetch<any>(`/admin/platform/laboratories/${manageLab.id}/users`);
                    setLabUsersData(udata);
                    setPlatformNewUser(null);
                    showToast('Lab login created');
                  } catch (err: any) {
                    showToast(err.message || 'Failed to create login');
                  }
                }}
              >
                <div className="form-grid" style={{ gridTemplateColumns: '1fr', gap: 10 }}>
                  <label>Username *<input value={platformNewUser.username} onChange={(e) => setPlatformNewUser({ ...platformNewUser, username: e.target.value })} required /></label>
                  <label>Full Name *<input value={platformNewUser.full_name} onChange={(e) => setPlatformNewUser({ ...platformNewUser, full_name: e.target.value })} required /></label>
                  <label>Password *<input type="password" value={platformNewUser.password} onChange={(e) => setPlatformNewUser({ ...platformNewUser, password: e.target.value })} required /></label>
                  <label>
                    Role
                    <select value={platformNewUser.role_id} onChange={(e) => setPlatformNewUser({ ...platformNewUser, role_id: e.target.value })}>
                      {labRolesData.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                  </label>
                  <label>
                    Collection Center Scope
                    <select value={platformNewUser.location_id} onChange={(e) => setPlatformNewUser({ ...platformNewUser, location_id: e.target.value })}>
                      <option value="">All Collection Centers</option>
                      {labUsersData.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                    </select>
                  </label>
                </div>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setPlatformNewUser(null)}>Cancel</button>
                  <button type="submit" className="primary">Create Login</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Platform Reset Password Modal */}
        {platformResetPass && manageLab && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 420 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Reset Password — {platformResetPass.username}</h2>
                <button type="button" className="small" onClick={() => setPlatformResetPass(null)}>Close</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch(`/admin/platform/users/${platformResetPass.id}/reset-password`, {
                    method: 'POST',
                    body: JSON.stringify({ new_password: platformResetPass.password }),
                  });
                  showToast(`Password reset for ${platformResetPass.username}`);
                  setPlatformResetPass(null);
                }}
              >
                <label>New Password *<input type="password" value={platformResetPass.password} onChange={(e) => setPlatformResetPass({ ...platformResetPass, password: e.target.value })} required /></label>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setPlatformResetPass(null)}>Cancel</button>
                  <button type="submit" className="primary">Reset Password</button>
                </div>
              </form>
            </div>
          </div>
        )}
        {renderRoleAndCCModals()}
      </div>
    );
  }

  if (activeSub === 'print') {
    const defaultPrinters = {
      report_a4: 'HP LaserJet Pro (A4)',
      report_half: 'Canon LBP (A4 Half)',
      invoice_receipt: 'Epson TM-T88 (Thermal 80mm)',
      specimen_label: 'Zebra ZD220 (Barcode Label)',
    };
    const loadPrintersForRole = (roleName: string) => {
      try {
        const saved = localStorage.getItem(`lab_printers_${roleName}`);
        if (saved) return { ...defaultPrinters, ...JSON.parse(saved) };
        const fallback = localStorage.getItem('lab_printers_All Roles');
        if (fallback) return { ...defaultPrinters, ...JSON.parse(fallback) };
      } catch {}
      return defaultPrinters;
    };
    const roleOptions: string[] = ['All Roles', ...Array.from(new Set<string>((rolesData.roles || []).map((r: any) => String(r.name))))];
    return (
      <div>
        <h1>Print &amp; Printer Settings (Role / Document Wise)</h1>
        <div className="sub">Assign consistent printer names across All Roles or customize per Role, Invoice, Report, and Specimen Label</div>
        <div className="panel">
          <div className="between" style={{ marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <div className="row" style={{ gap: 8 }}>
              <label style={{ fontSize: 12.5, fontWeight: 600 }}>Role Profile:</label>
              <select
                value={printerRole}
                onChange={(e) => {
                  const nextRole = e.target.value;
                  setPrinterRole(nextRole);
                  setPrinterMap(loadPrintersForRole(nextRole));
                }}
              >
                {roleOptions.map((rn) => (
                  <option key={rn} value={rn}>{rn}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="small"
              onClick={() => {
                const allCfg = loadPrintersForRole('All Roles');
                setPrinterMap(allCfg);
                localStorage.setItem(`lab_printers_${printerRole}`, JSON.stringify(allCfg));
                showToast(`Synced printer names from All Roles to ${printerRole}`);
              }}
            >
              Use Same Printers as All Roles
            </button>
          </div>
          <div className="grid2">
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Report (A4) Printer</label>
              <input value={printerMap.report_a4} onChange={(e) => setPrinterMap({ ...printerMap, report_a4: e.target.value })} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Report (A4 Half) Printer</label>
              <input value={printerMap.report_half} onChange={(e) => setPrinterMap({ ...printerMap, report_half: e.target.value })} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Invoice / Receipt Printer</label>
              <input value={printerMap.invoice_receipt} onChange={(e) => setPrinterMap({ ...printerMap, invoice_receipt: e.target.value })} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Specimen Label Printer</label>
              <input value={printerMap.specimen_label} onChange={(e) => setPrinterMap({ ...printerMap, specimen_label: e.target.value })} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Label Printing Mode</label>
              <select
                defaultValue={localStorage.getItem('label_print_mode') || 'specimen'}
                onChange={(e) => {
                  localStorage.setItem('label_print_mode', e.target.value);
                  showToast(`Label printing set to ${e.target.value}-wise`);
                }}
                style={{ width: '100%' }}
              >
                <option value="specimen">Specimen-wise (Separate barcode per specimen)</option>
                <option value="sample">Sample-wise (One barcode per sample tube)</option>
              </select>
            </div>
          </div>
          <div className="row" style={{ marginTop: 14, gap: 8 }}>
            <button
              type="button"
              className="primary"
              onClick={() => {
                localStorage.setItem(`lab_printers_${printerRole}`, JSON.stringify(printerMap));
                showToast(`Printer settings saved for ${printerRole}`);
              }}
            >
              Save Printer Settings
            </button>
            <button
              type="button"
              onClick={() => {
                localStorage.setItem('lab_printers_All Roles', JSON.stringify(printerMap));
                (rolesData.roles || []).forEach((r: any) => {
                  localStorage.setItem(`lab_printers_${r.name}`, JSON.stringify(printerMap));
                });
                showToast('Same printer names applied across All Roles');
              }}
            >
              Apply Same Printers to All Roles
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (activeSub === 'test-settings') {
    const toggleBool = (k: string) =>
      setTestSettings((prev: any) => ({ ...prev, [k]: !prev[k] }));
    return (
      <div>
        <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h1 style={{ margin: 0 }}>Test Settings &amp; Lab Clinical Controls</h1>
            <div className="sub" style={{ marginBottom: 0 }}>
              Comprehensive, flexible configuration for result entry, flagging, history columns, reporting, TAT, and stock automation
            </div>
          </div>
          <button
            type="button"
            className="primary"
            onClick={async () => {
              const saved = await apiFetch<any>('/admin/test-settings', {
                method: 'PUT',
                body: JSON.stringify(testSettings),
              });
              setTestSettings(saved);
              showToast('Test Settings saved for your laboratory');
            }}
          >
            Save All Test Settings
          </button>
        </div>

        {/* Single Unified Test Catalog & Parameters Card (no Normal Values Matrix clutter) */}
        <div
          className="panel"
          style={{ marginBottom: 16, cursor: 'pointer', border: '1px solid var(--border2)', borderTop: '4px solid var(--accent)' }}
          onClick={() => navigate('msds', 'tests')}
        >
          <div className="between" style={{ marginBottom: 6 }}>
            <strong style={{ fontSize: 15 }}>Test Catalog, Parameters, Reference Ranges &amp; Interpretations</strong>
            <span className="tag blue">Open Catalog →</span>
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
            Manage all lab tests, departments, parameters, Male/Female/Child/Infant ranges, parameter-wise interpretations, multiple selectable notes, TAT &amp; rates in one place.
          </div>
        </div>

        <div className="grid3" style={{ gap: 14, marginBottom: 14 }}>
          <div className="panel" style={{ marginBottom: 0 }}>
            <h3 style={{ marginTop: 0 }}>1. Result Entry &amp; Validation</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
              <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={!!testSettings.auto_calculate_formulas} onChange={() => toggleBool('auto_calculate_formulas')} />
                Auto-calculate derived test formulas
              </label>
              <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={!!testSettings.critical_alert_confirm} onChange={() => toggleBool('critical_alert_confirm')} />
                Require critical value acknowledgement
              </label>
              <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={!!testSettings.auto_approve_normal} onChange={() => toggleBool('auto_approve_normal')} />
                Auto-approve normal-range results
              </label>
              <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={!!testSettings.allow_partial_approval} onChange={() => toggleBool('allow_partial_approval')} />
                Allow partial test approval per registration
              </label>
              <label>
                Numeric Decimal Precision
                <select
                  value={String(testSettings.decimal_precision ?? 2)}
                  onChange={(e) => setTestSettings({ ...testSettings, decimal_precision: Number(e.target.value) })}
                  style={{ width: '100%' }}
                >
                  <option value="0">0 decimals (e.g. 120)</option>
                  <option value="1">1 decimal (e.g. 12.4)</option>
                  <option value="2">2 decimals (e.g. 12.45)</option>
                  <option value="3">3 decimals (e.g. 12.450)</option>
                </select>
              </label>
              <div className="grid3" style={{ gap: 6 }}>
                <label>High Flag<input value={testSettings.flag_high_label || 'H'} onChange={(e) => setTestSettings({ ...testSettings, flag_high_label: e.target.value })} style={{ width: '100%' }} /></label>
                <label>Low Flag<input value={testSettings.flag_low_label || 'L'} onChange={(e) => setTestSettings({ ...testSettings, flag_low_label: e.target.value })} style={{ width: '100%' }} /></label>
                <label>Critical<input value={testSettings.flag_critical_label || 'C'} onChange={(e) => setTestSettings({ ...testSettings, flag_critical_label: e.target.value })} style={{ width: '100%' }} /></label>
              </div>
            </div>
          </div>

          <div className="panel" style={{ marginBottom: 0 }}>
            <h3 style={{ marginTop: 0 }}>2. Report Layout &amp; History</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
              <label>
                Previous History Results Shown on Report
                <select
                  value={String(testSettings.prev_history_count ?? 2)}
                  onChange={(e) => setTestSettings({ ...testSettings, prev_history_count: Number(e.target.value) })}
                  style={{ width: '100%' }}
                >
                  <option value="0">None (Current only)</option>
                  <option value="1">Up to 1 Previous Result</option>
                  <option value="2">Up to 2 Previous Results (Recommended)</option>
                </select>
              </label>
              <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={!!testSettings.show_ranges} onChange={() => toggleBool('show_ranges')} />
                Show Reference Ranges on reports
              </label>
              <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={!!testSettings.show_method_units} onChange={() => toggleBool('show_method_units')} />
                Show Test Method &amp; Units
              </label>
              <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={!!testSettings.show_interpretations} onChange={() => toggleBool('show_interpretations')} />
                Show Clinical Interpretations &amp; Notes
              </label>
              <label>
                Default Report Template
                <select
                  value={testSettings.default_report_template || 'Standard laboratory A4'}
                  onChange={(e) => setTestSettings({ ...testSettings, default_report_template: e.target.value })}
                  style={{ width: '100%' }}
                >
                  <option value="Standard laboratory A4">Standard laboratory A4</option>
                  <option value="Classic Blue">Classic Blue</option>
                  <option value="Modern Minimal">Modern Minimal</option>
                </select>
              </label>
              <label>
                Default Report Body Style
                <select
                  value={testSettings.default_body_style || 'Standard Table'}
                  onChange={(e) => setTestSettings({ ...testSettings, default_body_style: e.target.value })}
                  style={{ width: '100%' }}
                >
                  <option value="Standard Table">Standard Table</option>
                  <option value="Range Bars">Range Bars (Graphical)</option>
                  <option value="Trend Sparklines">Trend Sparklines (Graphical)</option>
                  <option value="Summary Cards">Summary Cards</option>
                </select>
              </label>
            </div>
          </div>

          <div className="panel" style={{ marginBottom: 0 }}>
            <h3 style={{ marginTop: 0 }}>3. TAT, Barcodes &amp; Stock Links</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
              <label>
                Default Test TAT (Hours)
                <input
                  type="number"
                  min="1"
                  max="720"
                  value={testSettings.default_tat_hours ?? 6}
                  onChange={(e) => setTestSettings({ ...testSettings, default_tat_hours: Number(e.target.value) })}
                  style={{ width: '100%' }}
                />
              </label>
              <label>
                Sample Barcode Format
                <select
                  value={testSettings.barcode_format || 'Code128'}
                  onChange={(e) => setTestSettings({ ...testSettings, barcode_format: e.target.value })}
                  style={{ width: '100%' }}
                >
                  <option value="Code128">Code128 Linear</option>
                  <option value="QR + Code128">QR + Code128 Combined</option>
                </select>
              </label>
              <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={!!testSettings.auto_deduct_stock_on_approve} onChange={() => toggleBool('auto_deduct_stock_on_approve')} />
                Auto-deduct linked reagent stock on Approve
              </label>
              <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={!!testSettings.warn_low_stock_reg} onChange={() => toggleBool('warn_low_stock_reg')} />
                Warn if reagent stock is low at Registration
              </label>
            </div>
          </div>
        </div>

        <div className="panel">
          <h3 style={{ marginTop: 0 }}>4. Test-Wise Stock Consumption Link</h3>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => navigate('stock', 'test-wise')}>Open Test-Wise Stock Consumption Mapping →</button>
          </div>
        </div>
      </div>
    );
  }

  if (activeSub === 'workspace') {
    const ALL_DASH_CARDS = [
      { key: 'total_patients', label: 'Total Patients' },
      { key: 'todays_registrations', label: 'Registrations' },
      { key: 'pending_results', label: 'Pending Results' },
      { key: 'revenue_today', label: 'Revenue Collected' },
      { key: 'pending_samples', label: 'Pending Samples' },
      { key: 'critical_results', label: 'Critical Results' },
      { key: 'outstanding_payments', label: 'Outstanding Dues' },
      { key: 'stock_alerts', label: 'Stock Alerts' },
    ];
    return (
      <div>
        <h1>Main Collection Center Settings</h1>
        <div className="sub">Configure laboratory name, currency, dashboard cards &amp; WhatsApp message templates</div>
        <div className="panel">
          <h3>Appearance &amp; Theme Variant (Saved Per User)</h3>
          <div className="sub" style={{ marginBottom: 10 }}>
            Default is Liquid Glass Blue. Choice applies instantly across all screens without reload.
          </div>
          <div className="seg" style={{ flexWrap: 'wrap' }}>
            {([
              { id: 'liquid-glass-blue', label: 'Liquid Glass Blue (Default)' },
              { id: 'professional', label: 'Professional' },
              { id: 'liquid-glass-light', label: 'Liquid Glass Light' },
              { id: 'liquid-glass-dark', label: 'Liquid Glass Dark' },
            ] as const).map((tv) => (
              <button
                key={tv.id}
                type="button"
                className={theme === tv.id ? 'active' : ''}
                onClick={() => {
                  setTheme(tv.id as ThemeVariant);
                  showToast(`Theme switched to ${tv.label}`);
                }}
              >
                {tv.label}
              </button>
            ))}
          </div>
        </div>

        <div className="panel">
          <h3>Laboratory Profile &amp; Currency</h3>
          <div className="grid3">
            <div><label>Lab / Software Name</label><input defaultValue={localStorage.getItem('lab_display_name') || 'Lab Software'} onChange={(e) => localStorage.setItem('lab_display_name', e.target.value)} style={{ width: '100%' }} /></div>
            <div>
              <label>Currency</label>
              <select
                defaultValue={localStorage.getItem('lab_currency') || 'PKR (Rs)'}
                onChange={(e) => localStorage.setItem('lab_currency', e.target.value)}
                style={{ width: '100%' }}
              >
                <option>PKR (Rs)</option>
                <option>USD ($)</option>
                <option>AED (د.إ)</option>
                <option>SAR (﷼)</option>
                <option>GBP (£)</option>
              </select>
            </div>
            <div>
              <label>Dashboard Graphs</label>
              <select
                defaultValue={localStorage.getItem('dash_show_graphs') || 'show'}
                onChange={(e) => localStorage.setItem('dash_show_graphs', e.target.value)}
                style={{ width: '100%' }}
              >
                <option value="show">Show Revenue &amp; Flow Graphs</option>
                <option value="hide">Hide Graphs (KPIs only)</option>
              </select>
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <button type="button" className="primary" onClick={() => showToast('Main Center settings saved')}>Save Center Settings</button>
          </div>
        </div>

        <div className="panel">
          <h3>Dashboard KPI Card Settings (Drag &amp; Drop Order)</h3>
          <div className="sub" style={{ marginBottom: 10 }}>Choose how many KPI cards appear on the Dashboard, toggle visibility, and drag to reorder</div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 6 }}>Number of Cards on Dashboard</label>
            <div className="seg">
              {[4, 6, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={dashCardLimit === n ? 'active' : ''}
                  onClick={() => {
                    setDashCardLimit(n);
                    localStorage.setItem('dash_card_limit', String(n));
                    showToast(`Dashboard set to show ${n} KPI cards`);
                  }}
                >
                  {n} Cards
                </button>
              ))}
            </div>
          </div>
          <div className="grid4" style={{ gap: 8 }}>
            {ALL_DASH_CARDS.map((c) => {
              const checked = dashVisibleCards.includes(c.key);
              return (
                <label
                  key={c.key}
                  className="between"
                  style={{ padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8, cursor: 'pointer' }}
                >
                  <span style={{ fontSize: 13 }}>{c.label}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      const next = checked
                        ? dashVisibleCards.filter((x) => x !== c.key)
                        : [...dashVisibleCards, c.key];
                      if (next.length === 0) return;
                      setDashVisibleCards(next);
                      localStorage.setItem('dash_visible_cards', JSON.stringify(next));
                      showToast('Dashboard card visibility updated');
                    }}
                  />
                </label>
              );
            })}
          </div>
        </div>

        <div className="panel">
          <h3>WhatsApp Message Templates</h3>
          <div className="sub" style={{ marginBottom: 10 }}>Customize automated WhatsApp messages for Invoice, Sample Received, Report Complete &amp; Critical Alerts</div>
          <div className="grid2" style={{ gap: 12 }}>
            {[
              { key: 'invoice', label: 'Invoice / Registration' },
              { key: 'sample_received', label: 'Sample Received' },
              { key: 'report_complete', label: 'Report Complete' },
              { key: 'critical_alert', label: 'Critical Result Alert' },
            ].map((tpl) => (
              <div key={tpl.key} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12 }}>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>{tpl.label}</div>
                <textarea
                  rows={2}
                  defaultValue={localStorage.getItem(`wa_tpl_${tpl.key}`) || `Dear {patient_name}, update for {lab_number}: ${tpl.label}.`}
                  onBlur={async (e) => {
                    localStorage.setItem(`wa_tpl_${tpl.key}`, e.target.value);
                    await apiFetch(`/admin/whatsapp-templates/${tpl.key}`, {
                      method: 'PUT',
                      body: JSON.stringify({ message_text: e.target.value, is_active: true }),
                    }).catch(() => {});
                    showToast(`${tpl.label} WhatsApp template saved`);
                  }}
                  style={{ width: '100%', fontSize: 12.5 }}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="panel">
          <h3>Health Care Commission Mandatory Compliance Standards</h3>
          <div className="sub" style={{ marginBottom: 10 }}>Track mandatory Health Care Commission diagnostic licensing, EQAS, biohazard waste, calibration, temperature &amp; SOP requirements</div>
          <table>
            <thead><tr><th>Standard</th><th>Category</th><th>Health Care Commission Requirement</th><th>Status</th><th>Evidence / Remarks</th></tr></thead>
            <tbody>
              {phcItems.map((it) => (
                <tr key={it.id}>
                  <td><code>{it.standard_code}</code></td>
                  <td>{it.category}</td>
                  <td>{it.title}</td>
                  <td>
                    <select
                      value={it.status}
                      onChange={async (e) => {
                        const st = e.target.value;
                        await apiFetch(`/admin/phc-compliance/${it.id}`, {
                          method: 'PUT',
                          body: JSON.stringify({ status: st, due_date: it.due_date, evidence_note: it.evidence_note }),
                        });
                        setPhcItems(phcItems.map((x) => (x.id === it.id ? { ...x, status: st } : x)));
                        showToast(`PHC ${it.standard_code} marked ${st}`);
                      }}
                    >
                      <option value="Compliant">Compliant</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Pending">Pending</option>
                    </select>
                  </td>
                  <td>
                    <input
                      defaultValue={it.evidence_note || ''}
                      placeholder="Add cert/log reference..."
                      onBlur={async (e) => {
                        await apiFetch(`/admin/phc-compliance/${it.id}`, {
                          method: 'PUT',
                          body: JSON.stringify({ status: it.status, due_date: it.due_date, evidence_note: e.target.value }),
                        });
                        showToast('Saved PHC compliance evidence');
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Default: Centers, Employees & CC Logins
  return (
    <div>
      <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h1 style={{ margin: 0 }}>Collection Centers, Employees &amp; CC Logins</h1>
          <div className="sub" style={{ marginBottom: 0 }}>Manage CCs, assign employees to CCs, create CC/employee logins &amp; control access</div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" onClick={() => navigate('admin', 'users')}>
            Roles &amp; Permissions Matrix →
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => {
              const ccRole = rolesData.roles.find((r: any) => r.code === 'cc_admin') || rolesData.roles.find((r: any) => r.code === 'cc_reception') || rolesData.roles[0];
              if (ccRole) setURoleId(String(ccRole.id));
              setLockedUserCC(null);
              setULocId(locations[0]?.id ? String(locations[0].id) : '');
              setShowNewUser(true);
            }}
          >
            + Add Employee / CC Login
          </button>
        </div>
      </div>

      {/* Collection Centers Card Grid */}
      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="between" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ margin: 0 }}>Collection Centers &amp; Security Limits ({locations.length})</h2>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>
            Leave Security blank for unlimited. Payable exceeding Security auto-disables the CC.
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 12 }}>
          {locations.map((l) => {
            const staffCount = users.filter((u) => u.location_id === l.id).length;
            return (
              <div
                key={l.id}
                style={{
                  border: '1px solid var(--border2)',
                  borderRadius: 10,
                  padding: 14,
                  background: 'var(--surface2)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div className="between">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14.5 }}>{l.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Code: <code>{l.code}</code> · {staffCount} assigned login(s)</div>
                  </div>
                  <span className={`tag ${l.is_active ? 'green' : 'crit'}`}>{l.is_active ? 'Active' : 'Disabled'}</span>
                </div>
                <div className="grid2" style={{ gap: 8, fontSize: 12 }}>
                  <div>
                    <span style={{ color: 'var(--muted)', display: 'block', fontSize: 11 }}>Payable</span>
                    <strong>{formatMoney(l.outstanding ?? 0)}</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--muted)', display: 'block', fontSize: 11 }}>Security Limit</span>
                    <strong>{l.security_amount !== null && l.security_amount !== undefined ? formatMoney(l.security_amount) : 'Unlimited'}</strong>
                  </div>
                </div>
                <select
                  value={l.payment_type}
                  onChange={async (e) => {
                    await apiFetch(`/admin/locations/${l.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ payment_type: e.target.value, security_amount: l.security_amount, is_active: l.is_active }),
                    });
                    showToast(`Payment type updated for ${l.name}`);
                    loadCentersAndUsers();
                  }}
                  style={{ minHeight: 30, fontSize: 12, width: '100%' }}
                >
                  <option>Main Lab</option>
                  <option>Lab Owned (With Bill)</option>
                  <option>Lab Owned (Without Bill)</option>
                  <option>Cash</option>
                  <option>Credit</option>
                </select>
                <label className="row" style={{ gap: 6, fontSize: 12, cursor: 'pointer', margin: 0 }}>
                  <input
                    type="checkbox"
                    disabled={user?.role_code !== 'super' || Boolean(user?.location_id)}
                    checked={Boolean(l.allow_cc_change)}
                    onChange={async (e) => {
                      await apiFetch(`/admin/locations/${l.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ allow_cc_change: e.target.checked }),
                      });
                      showToast(`CC Change at Registration ${e.target.checked ? 'enabled' : 'locked'} for ${l.name}`);
                      await useAppStore.getState().loadMe();
                      loadCentersAndUsers();
                    }}
                  />
                  <span>Allow CC Change at Registration (CC-wise)</span>
                </label>
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="small primary"
                    onClick={() => {
                      const ccRole = rolesData.roles.find((r: any) => r.code === 'cc_admin') || rolesData.roles.find((r: any) => r.code === 'cc_reception') || rolesData.roles[0];
                      if (ccRole) setURoleId(String(ccRole.id));
                      setLockedUserCC({ id: l.id, name: l.name });
                      setULocId(String(l.id));
                      setShowNewUser(true);
                    }}
                  >
                    + Create CC Login
                  </button>
                  {user?.role_code === 'super' && !user?.location_id && (
                    <button
                      type="button"
                      className="small"
                      onClick={() =>
                        setCcControlsModal({
                          id: l.id,
                          name: l.name,
                          controls: {
                            can_receive_payments: true,
                            can_give_discount: true,
                            can_refund: false,
                            can_edit_patient: true,
                            can_view_reports: true,
                            can_print_reports: true,
                            max_discount_pct: 100,
                            ...(l.controls || {}),
                          },
                        })
                      }
                    >
                      CC Controls
                    </button>
                  )}
                  {!l.is_main && (
                    <button
                      type="button"
                      className="small"
                      onClick={() =>
                        setSecurityModal({
                          id: l.id,
                          name: l.name,
                          amount: l.security_amount !== null && l.security_amount !== undefined ? String(l.security_amount) : '',
                        })
                      }
                    >
                      Set Security
                    </button>
                  )}
                  {!l.is_main && (
                    <button
                      type="button"
                      className={`small ${l.is_active ? 'danger' : 'primary'}`}
                      onClick={async () => {
                        await apiFetch(`/admin/locations/${l.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ security_amount: l.security_amount, is_active: !l.is_active }),
                        });
                        showToast(`${l.name} ${l.is_active ? 'disabled' : 'activated'}`);
                        loadCentersAndUsers();
                      }}
                    >
                      {l.is_active ? 'Disable' : 'Activate'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Employees & CC Logins Cards Grid */}
      <div className="panel">
        <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 style={{ margin: 0 }}>Employees, Work CC Assignment &amp; Access ({users.length})</h2>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>Assign each employee to a Collection Center and control their Role or custom menu access</div>
          </div>
          <button
            type="button"
            className="small primary"
            onClick={() => {
              const ccRole = rolesData.roles.find((r: any) => r.code === 'cc_reception') || rolesData.roles.find((r: any) => r.code === 'cc_admin') || rolesData.roles[0];
              if (ccRole) setURoleId(String(ccRole.id));
              setLockedUserCC(null);
              setULocId(locations[0]?.id ? String(locations[0].id) : '');
              setShowNewUser(true);
            }}
          >
            + Add Employee &amp; Assign CC
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 12 }}>
          {users.map((u) => (
            <div
              key={u.id}
              style={{
                border: '1px solid var(--border2)',
                borderRadius: 10,
                padding: 14,
                background: 'var(--surface2)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div className="between">
                <div className="row" style={{ gap: 10 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: '50%',
                      background: 'var(--accent)',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700,
                      fontSize: 13,
                    }}
                  >
                    {(u.full_name || u.username || 'U').slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {u.full_name}
                      {u.is_current_user ? (
                        <span className="tag blue" style={{ fontSize: 11 }}>● Logged In (You)</span>
                      ) : u.is_online ? (
                        <span className="tag green" style={{ fontSize: 11 }}>● Online</span>
                      ) : null}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                      <code>@{u.username}</code> · {u.last_login_at ? `Last seen ${formatDateTime(u.last_login_at)}` : 'Never logged in'}
                    </div>
                  </div>
                </div>
                <span className={`tag ${u.is_active ? 'green' : 'crit'}`}>{u.is_active ? 'Active' : 'Inactive'}</span>
              </div>

              <div className="grid2" style={{ gap: 8 }}>
                <div>
                  <label style={{ fontSize: 11, color: 'var(--muted)' }}>Role</label>
                  <select
                    value={String(u.role_id || '')}
                    onChange={async (e) => {
                      await apiFetch(`/admin/users/${u.id}`, {
                        method: 'PUT',
                        body: JSON.stringify({ role_id: Number(e.target.value) }),
                      });
                      showToast(`Updated role for ${u.full_name}`);
                      loadCentersAndUsers();
                    }}
                    style={{ width: '100%', minHeight: 30, fontSize: 12 }}
                  >
                    {rolesData.roles.map((r: any) => (
                      <option key={r.id} value={String(r.id)}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 11, color: 'var(--muted)' }}>Assigned Work CC</label>
                  <select
                    disabled={user?.role_code !== 'super' || Boolean(user?.location_id)}
                    value={u.location_id ? String(u.location_id) : '0'}
                    onChange={async (e) => {
                      await apiFetch(`/admin/users/${u.id}`, {
                        method: 'PUT',
                        body: JSON.stringify({ location_id: Number(e.target.value) }),
                      });
                      showToast(`Assigned ${u.full_name} to new CC`);
                      loadCentersAndUsers();
                    }}
                    style={{ width: '100%', minHeight: 30, fontSize: 12 }}
                  >
                    <option value="0">All Centers (Lab-Wide)</option>
                    {locations.map((l) => (
                      <option key={l.id} value={String(l.id)}>{l.name} ({l.code})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                <button
                  type="button"
                  className="small"
                  onClick={() => {
                    const roleObj = rolesData.roles.find((r: any) => r.id === u.role_id);
                    if (roleObj) setSelectedRole(roleObj);
                    setLabUserOverrideId(String(u.id));
                    navigate('admin', 'users');
                  }}
                >
                  Control Access
                </button>
                <button
                  type="button"
                  className="small"
                  onClick={() => setResetPassModal({ id: u.id, username: u.username, password: '' })}
                >
                  Reset Password
                </button>
                <button
                  type="button"
                  className={`small ${u.is_active ? 'danger' : 'primary'}`}
                  onClick={async () => {
                    try {
                      await apiFetch(`/admin/users/${u.id}/toggle-active`, { method: 'POST' });
                      showToast(`Updated ${u.username} status`);
                      loadCentersAndUsers();
                    } catch (err: any) {
                      showToast(err.message);
                    }
                  }}
                >
                  {u.is_active ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {showNewUser && (() => {
        const effectiveLockedCC = lockedUserCC || (user?.location_id ? { id: user.location_id, name: user.location_name || 'Assigned CC' } : null);
        const assignableRoles = effectiveLockedCC
          ? rolesData.roles.filter((r: any) => r.code !== 'super' && r.code !== 'tadmin')
          : rolesData.roles;
        const resolvedLocId = effectiveLockedCC ? String(effectiveLockedCC.id) : uLocId;
        return (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 480 }}>
            <h2 style={{ marginTop: 0 }}>
              {effectiveLockedCC ? `Create Login — ${effectiveLockedCC.name}` : 'Create User / Collection Center Login'}
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input placeholder="Username (e.g. modeltown)" value={uName} onChange={(e) => setUName(e.target.value)} />
              <input placeholder="Full Name (e.g. Model Town Desk)" value={uFull} onChange={(e) => setUFull(e.target.value)} />
              <input type="password" placeholder="Password" value={uPass} onChange={(e) => setUPass(e.target.value)} />
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>
                Role
                <select value={uRoleId} onChange={(e) => setURoleId(e.target.value)} style={{ width: '100%', marginTop: 4 }}>
                  {assignableRoles.map((r: any) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </label>
              {effectiveLockedCC ? (
                <div style={{ padding: '8px 12px', borderRadius: 6, background: 'var(--accent-bg)', border: '1px solid var(--border2)', fontSize: 13 }}>
                  <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 2 }}>Collection Center (Fixed)</div>
                  <strong style={{ color: 'var(--accent)' }}>{effectiveLockedCC.name}</strong>
                </div>
              ) : (
                <label style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Collection Center
                  <select value={uLocId} onChange={(e) => setULocId(e.target.value)} style={{ width: '100%', marginTop: 4 }}>
                    <option value="">All Collection Centers (Super Admin only)</option>
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>{l.name}</option>
                    ))}
                  </select>
                </label>
              )}
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => { setShowNewUser(false); setLockedUserCC(null); }}>Cancel</button>
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    if (!uName || !uPass || !uFull) {
                      showToast('Username, full name and password are required');
                      return;
                    }
                    try {
                      await apiFetch('/admin/users', {
                        method: 'POST',
                        body: JSON.stringify({
                          username: uName,
                          password: uPass,
                          full_name: uFull,
                          role_id: Number(uRoleId || assignableRoles[0]?.id),
                          location_id: resolvedLocId ? Number(resolvedLocId) : null,
                        }),
                      });
                      setShowNewUser(false);
                      setLockedUserCC(null);
                      setUName('');
                      setUFull('');
                      setUPass('');
                      showToast('User login created');
                      loadCentersAndUsers();
                    } catch (err: any) {
                      showToast(err.message);
                    }
                  }}
                >
                  Create Login
                </button>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {securityModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 440 }}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Set CC Security Deposit</h2>
              <button type="button" className="small" onClick={() => setSecurityModal(null)}>Close</button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const val = securityModal.amount.trim();
                  await apiFetch(`/admin/locations/${securityModal.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ security_amount: val === '' ? null : Math.max(0, Number(val)), is_active: true }),
                  });
                  showToast(`Updated security for ${securityModal.name}`);
                  setSecurityModal(null);
                  loadCentersAndUsers();
                } catch (err: any) {
                  showToast(err.message || 'Failed to update security');
                }
              }}
            >
              <label>
                Security Amount for {securityModal.name} (leave blank for Unlimited)
                <input
                  type="number"
                  min={0}
                  value={securityModal.amount}
                  onChange={(e) => setSecurityModal({ ...securityModal, amount: e.target.value })}
                  placeholder="Unlimited"
                />
              </label>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setSecurityModal(null)}>Cancel</button>
                <button type="submit" className="primary">Save Security</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {ccControlsModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 480 }}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>CC Controls — {ccControlsModal.name}</h2>
              <button type="button" className="small" onClick={() => setCcControlsModal(null)}>Close</button>
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--muted)', marginBottom: 12 }}>
              Control payment permissions, discounts, refunds, patient record edits, and report access for this Collection Center.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                { key: 'can_receive_payments', label: 'Allow Receiving Patient Payments at this CC' },
                { key: 'can_give_discount', label: 'Allow Giving Discounts at Registration' },
                { key: 'can_refund', label: 'Allow Refunds & Payment Deletions' },
                { key: 'can_edit_patient', label: 'Allow Editing Own CC Patient Records' },
                { key: 'can_view_reports', label: 'Allow Viewing Own CC Reports' },
                { key: 'can_print_reports', label: 'Allow Printing Own CC Reports' },
              ].map((item) => (
                <label key={item.key} className="row" style={{ gap: 8, fontSize: 13, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(ccControlsModal.controls?.[item.key])}
                    onChange={(e) =>
                      setCcControlsModal({
                        ...ccControlsModal,
                        controls: { ...ccControlsModal.controls, [item.key]: e.target.checked },
                      })
                    }
                  />
                  <span>{item.label}</span>
                </label>
              ))}
              <label style={{ fontSize: 12.5, marginTop: 4 }}>
                Max Discount % Allowed for this CC
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={ccControlsModal.controls?.max_discount_pct ?? 100}
                  onChange={(e) =>
                    setCcControlsModal({
                      ...ccControlsModal,
                      controls: { ...ccControlsModal.controls, max_discount_pct: Math.min(100, Math.max(0, Number(e.target.value) || 0)) },
                    })
                  }
                  style={{ width: '100%', marginTop: 4 }}
                />
              </label>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button type="button" onClick={() => setCcControlsModal(null)}>Cancel</button>
              <button
                type="button"
                className="primary"
                onClick={async () => {
                  await apiFetch(`/admin/locations/${ccControlsModal.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ controls: ccControlsModal.controls }),
                  });
                  showToast(`Saved payment & record controls for ${ccControlsModal.name}`);
                  setCcControlsModal(null);
                  loadCentersAndUsers();
                }}
              >
                Save CC Controls
              </button>
            </div>
          </div>
        </div>
      )}

      {resetPassModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 420 }}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Reset Password</h2>
              <button type="button" className="small" onClick={() => setResetPassModal(null)}>Close</button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!resetPassModal.password.trim()) return;
                try {
                  await apiFetch(`/admin/users/${resetPassModal.id}/reset-password`, {
                    method: 'POST',
                    body: JSON.stringify({ new_password: resetPassModal.password }),
                  });
                  showToast(`Password reset for ${resetPassModal.username}`);
                  setResetPassModal(null);
                } catch (err: any) {
                  showToast(err.message || 'Failed to reset password');
                }
              }}
            >
              <label>
                New Password for <strong>{resetPassModal.username}</strong> *
                <input
                  type="password"
                  value={resetPassModal.password}
                  onChange={(e) => setResetPassModal({ ...resetPassModal, password: e.target.value })}
                  placeholder="Enter new password"
                  required
                />
              </label>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setResetPassModal(null)}>Cancel</button>
                <button type="submit" className="primary">Reset Password</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
