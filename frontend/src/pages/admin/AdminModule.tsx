import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import { formatDateTime } from '../../utils/lab';

export const AdminModule: React.FC = () => {
  const { activeSub, showToast } = useAppStore();
  const [locations, setLocations] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [rolesData, setRolesData] = useState<any>({ roles: [], catalog: [] });
  const [selectedRole, setSelectedRole] = useState<any>(null);
  const [rules, setRules] = useState<any[]>([]);
  const [numbering, setNumbering] = useState<any[]>([]);
  const [regFields, setRegFields] = useState<any[]>([]);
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
  const [newRuleModal, setNewRuleModal] = useState<{ label: string } | null>(null);
  const [securityModal, setSecurityModal] = useState<{ id: number; name: string; amount: string } | null>(null);
  const [resetPassModal, setResetPassModal] = useState<{ id: number; username: string; password: string } | null>(null);
  const [auditRole, setAuditRole] = useState('');
  const [auditUser, setAuditUser] = useState('');
  const [appliedAuditRole, setAppliedAuditRole] = useState('');
  const [appliedAuditUser, setAppliedAuditUser] = useState('');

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
    }
    if (activeSub === 'workflow') apiFetch<any[]>('/admin/workflow-rules').then(setRules);
    if (activeSub === 'numbering') apiFetch<any[]>('/admin/numbering').then(setNumbering);
    if (activeSub === 'reg-fields') apiFetch<any[]>('/admin/registration-fields').then(setRegFields);
    if (activeSub === 'audit') {
      apiFetch<any[]>('/admin/audit-logs').then(setAuditLogs);
      apiFetch<any[]>('/admin/users').then(setUsers).catch(() => {});
      apiFetch('/admin/roles').then(setRolesData).catch(() => {});
    }
    if (activeSub === 'tadmin') apiFetch<any[]>('/admin/platform/laboratories').then(setLabs);
  }, [activeSub]);

  if (activeSub === 'users') {
    return (
      <div>
        <h1>Users & Roles (Checkbox Matrix)</h1>
        <div className="sub">Only checked menus & sub-menus are visible to the role</div>
        <div className="row" style={{ marginBottom: 12 }}>
          {rolesData.roles.map((r: any) => (
            <button
              key={r.id}
              type="button"
              className={selectedRole?.id === r.id ? 'primary' : ''}
              onClick={() => setSelectedRole(r)}
            >
              {r.name}
            </button>
          ))}
        </div>

        {selectedRole && (
          <div className="panel">
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>{selectedRole.name}</h2>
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
                  showToast('Role permissions saved');
                }}
              >
                Save Permissions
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
                  { key: 'verify_result', label: 'Verify Results' },
                  { key: 'approve_report', label: 'Approve & Release Reports' },
                  { key: 'return_result', label: 'Return for Correction' },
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
              <span>{r.label}</span>
              <input
                type="checkbox"
                checked={r.enabled}
                onChange={async (e) => {
                  await apiFetch(`/admin/workflow-rules/${r.id}?enabled=${e.target.checked}`, { method: 'PUT' });
                  setRules(rules.map((x) => (x.id === r.id ? { ...x, enabled: e.target.checked } : x)));
                  showToast('Workflow rule updated');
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

  if (activeSub === 'tadmin') {
    return (
      <div>
        <h1>Technical Admin (Platform Owner)</h1>
        <div className="sub">Multi-tenant laboratories & locked platform settings</div>
        <div className="panel">
          <table>
            <thead><tr><th>Code</th><th>Laboratory Name</th><th>Plan</th><th>Status</th></tr></thead>
            <tbody>
              {labs.map((l) => (
                <tr key={l.id}>
                  <td><strong>{l.code}</strong></td>
                  <td>{l.name}</td>
                  <td>{l.subscription_plan}</td>
                  <td><span className="tag green">{l.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (activeSub === 'print') {
    return (
      <div>
        <h1>Print & Printer Settings (Role / Document Wise)</h1>
        <div className="sub">Assign printers per Role, Invoice, Report, and Specimen Label</div>
        <div className="panel">
          <div className="row" style={{ marginBottom: 14 }}>
            <label style={{ fontSize: 12.5, fontWeight: 600 }}>Role Profile:</label>
            <select value={printerRole} onChange={(e) => setPrinterRole(e.target.value)}>
              <option>All Roles</option>
              <option>Receptionist</option>
              <option>Cashier</option>
              <option>Technician</option>
              <option>Pathologist</option>
            </select>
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
          <div style={{ marginTop: 14 }}>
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
      </div>
    );
  }

  // Default: Centers & Logins
  return (
    <div>
      <h1>Collection Centers &amp; Logins</h1>
      <div className="sub">Unified locations with exclusive collection-center logins</div>
      <div className="panel">
        <h2>Locations & CC Security Deposit ({locations.length})</h2>
        <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>
          If a Collection Center's payable exceeds its Security Amount, the center is automatically disabled. Leave Security blank for unlimited.
        </div>
        <table>
          <thead><tr><th>Code</th><th>Center Name</th><th>Payment Type</th><th className="num-col">Payable</th><th className="num-col">Security (Blank = Unlimited)</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {locations.map((l) => (
              <tr key={l.id}>
                <td><strong>{l.code}</strong></td>
                <td>{l.name}</td>
                <td>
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
                    style={{ minHeight: 30, fontSize: 12 }}
                  >
                    <option>Main Lab</option>
                    <option>Lab Owned (With Bill)</option>
                    <option>Lab Owned (Without Bill)</option>
                    <option>Cash</option>
                    <option>Credit</option>
                    <option>Prepaid Security</option>
                  </select>
                </td>
                <td className="num-col">{l.outstanding ?? 0}</td>
                <td className="num-col">{l.security_amount !== null && l.security_amount !== undefined ? l.security_amount : 'Unlimited'}</td>
                <td><span className={`tag ${l.is_active ? 'green' : 'crit'}`}>{l.is_active ? 'Active' : 'Disabled'}</span></td>
                <td>
                  <div className="row">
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <div className="between" style={{ marginBottom: 10 }}>
          <h2 style={{ margin: 0 }}>Assigned Logins & User-wise Security ({users.length})</h2>
          <button type="button" className="small primary" onClick={() => setShowNewUser(true)}>
            + New User / Center Login
          </button>
        </div>
        <table>
          <thead><tr><th>Username</th><th>Full Name</th><th>Role</th><th>CC Scope</th><th>Status</th><th>Last Login</th><th>Security Controls</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td><code>{u.username}</code></td>
                <td><strong>{u.full_name}</strong></td>
                <td>{u.role_name}</td>
                <td><span className="tag blue">{u.location_name}</span></td>
                <td><span className={`tag ${u.is_active ? 'green' : 'crit'}`}>{u.is_active ? 'Active' : 'Inactive'}</span></td>
                <td>{formatDateTime(u.last_login_at)}</td>
                <td>
                  <div className="row">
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showNewUser && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 480 }}>
            <h2>Create User / Collection Center Login</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input placeholder="Username (e.g. modeltown)" value={uName} onChange={(e) => setUName(e.target.value)} />
              <input placeholder="Full Name (e.g. Model Town Desk)" value={uFull} onChange={(e) => setUFull(e.target.value)} />
              <input type="password" placeholder="Password" value={uPass} onChange={(e) => setUPass(e.target.value)} />
              <select value={uRoleId} onChange={(e) => setURoleId(e.target.value)}>
                {rolesData.roles.map((r: any) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
              <select value={uLocId} onChange={(e) => setULocId(e.target.value)}>
                <option value="">All Collection Centers (Super Admin only)</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setShowNewUser(false)}>Cancel</button>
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
                          role_id: Number(uRoleId),
                          location_id: uLocId ? Number(uLocId) : null,
                        }),
                      });
                      setShowNewUser(false);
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
      )}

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
