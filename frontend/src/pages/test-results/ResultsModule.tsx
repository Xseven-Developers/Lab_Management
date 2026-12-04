import React, { useEffect, useState } from 'react';
import { Search, Download } from 'lucide-react';
import { apiFetch, apiDownload } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import { DatePresetFilter } from '../../components/ui/DatePresetFilter';
import { FlagBadge } from '../../components/ui/FlagBadge';
import { ReportRenderer } from '../../components/ui/ReportRenderer';
import { formatDateTime, printSection, exportToXlsx } from '../../utils/lab';

export function computeLiveFlag(param: any, raw: string): string | null {
  if (!raw || !raw.trim()) return null;
  if (param.result_type === 'blood_group' || param.result_type === 'pos_neg' || param.result_type === 'reactive') {
    return null;
  }
  const m = raw.trim().match(/^(<=|>=|<|>|±)?\s*(-?\d+(?:\.\d+)?)$/);
  if (!m) return null;
  const num = parseFloat(m[2]);
  if (Number.isNaN(num)) return null;
  if (param.critical_high != null && num >= param.critical_high) return 'CH';
  if (param.critical_low != null && num <= param.critical_low) return 'CL';
  if (param.normal_high != null && num > param.normal_high) return 'H';
  if (param.normal_low != null && num < param.normal_low) return 'L';
  return null;
}

export const ResultsModule: React.FC = () => {
  const { activeSub, user, selectedRegistrationId, setSelectedRegistrationId, showToast } = useAppStore();
  const [worklist, setWorklist] = useState<any[]>([]);
  const [statusBtn, setStatusBtn] = useState<string>('Pending');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [detail, setDetail] = useState<any>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [interps, setInterps] = useState<Record<string, string>>({});
  const [testInterps, setTestInterps] = useState<Record<number, string>>({});
  const [selectedNotes, setSelectedNotes] = useState<Record<number, string[]>>({});
  const [criticals, setCriticals] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [doctorFilter, setDoctorFilter] = useState<string>('');
  const [configuredInterps, setConfiguredInterps] = useState<any[]>([]);
  const [pickedInterp, setPickedInterp] = useState<Record<number, string>>({});
  const [critTab, setCritTab] = useState<'awaiting' | 'recorded' | 'all' | 'feed'>('feed');
  const [notifCenter, setNotifCenter] = useState<{ counts: any; items: any[] }>({ counts: {}, items: [] });
  const [notifFeedFilter, setNotifFeedFilter] = useState<string>('all');
  const [pendingFilter, setPendingFilter] = useState<string>('All');
  const [reportSearch, setReportSearch] = useState('');
  const [wbTab, setWbTab] = useState<'result' | 'notes' | 'report' | 'history'>('result');
  const [previewReportModal, setPreviewReportModal] = useState<any>(null);
  const [returnModal, setReturnModal] = useState<{ rtId: number; comment: string } | null>(null);
  const [commModal, setCommModal] = useState<{ id: number; notified_to: string; method: string; notes: string; rtId?: number } | null>(null);
  const [critRecordedRt, setCritRecordedRt] = useState<Record<number, boolean>>({});

  const STANDARD_NOTES = [
    'Correlate clinically with patient history and previous results.',
    'Repeat sample recommended if clinically indicated.',
    'Critical value communicated to referring physician.',
    'Mildly elevated; follow-up advised.',
    'Within normal biological reference interval.',
  ];

  const actions = user?.actions || {};

  const loadWorklist = async (df = dateFrom, dt = dateTo, st = statusBtn, q = search, docId = doctorFilter) => {
    const params = new URLSearchParams();
    params.set('status', st);
    if (q) params.set('search', q);
    if (docId) params.set('doctor_id', docId);
    if (df) params.set('date_from', df);
    if (dt) params.set('date_to', dt);
    const res = await apiFetch<any[]>(`/worklist?${params.toString()}`);
    setWorklist(res);
    if (res.length > 0) {
      const stillInList = selectedRegistrationId && res.some((w) => w.registration_id === selectedRegistrationId);
      if (stillInList) {
        loadDetail(selectedRegistrationId!);
      } else {
        loadDetail(res[0].registration_id);
      }
    } else {
      setDetail(null);
    }
  };

  const loadDetail = async (regId: number) => {
    setSelectedRegistrationId(regId);
    const res = await apiFetch<any>(`/results/${regId}`);
    setDetail(res);
    const vmap: Record<string, string> = {};
    const imap: Record<string, string> = {};
    const timap: Record<number, string> = {};
    const snmap: Record<number, string[]> = {};
    res.tests.forEach((t: any) => {
      timap[t.registration_test_id] = t.test_interpretation || '';
      snmap[t.registration_test_id] = Array.isArray(t.selected_notes) ? t.selected_notes : [];
      t.parameters.forEach((p: any) => {
        const key = `${t.registration_test_id}_${p.parameter_id}`;
        vmap[key] = p.value_text || '';
        imap[key] = p.interpretation || '';
      });
    });
    setValues(vmap);
    setInterps(imap);
    setTestInterps(timap);
    setSelectedNotes(snmap);
  };

  useEffect(() => {
    apiFetch<any[]>('/doctors').then(setDoctors).catch(() => {});
    apiFetch<any[]>('/msds/interpretations').then(setConfiguredInterps).catch(() => {});
    if (activeSub === 'entry') {
      loadWorklist(dateFrom, dateTo, statusBtn, search, doctorFilter);
    } else if (activeSub === 'verification') {
      loadWorklist('', '', 'All', '', '');
    } else if (activeSub === 'pending') {
      loadWorklist('', '', 'All', '', '');
    } else if (activeSub === 'critical') {
      apiFetch<any[]>('/critical-results').then(setCriticals);
      apiFetch<{ counts: any; items: any[] }>('/dashboard/notifications').then(setNotifCenter).catch(() => {});
    } else if (activeSub === 'patient-reports') {
      apiFetch<any[]>('/reports').then(setReports);
    }
  }, [activeSub, statusBtn]);

  const saveTest = async (rt: any) => {
    const payload = {
      parameters: rt.parameters.map((p: any) => ({
        parameter_id: p.parameter_id,
        value_text: values[`${rt.registration_test_id}_${p.parameter_id}`] || '',
        interpretation: interps[`${rt.registration_test_id}_${p.parameter_id}`] || '',
      })),
      test_interpretation: testInterps[rt.registration_test_id] ?? '',
      selected_notes: selectedNotes[rt.registration_test_id] ?? [],
    };
    try {
      await apiFetch(`/results/${rt.registration_test_id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showToast(`${rt.test_code} saved`);
      loadDetail(detail.registration_id);
      loadWorklist();
    } catch (e: any) {
      showToast(e.message);
    }
  };

  const doTestAction = async (rtId: number, action: 'verify' | 'approve' | 'return-for-correction') => {
    if (action === 'return-for-correction') {
      setReturnModal({ rtId, comment: '' });
      return;
    }
    try {
      await apiFetch(`/results/${rtId}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ comment: '' }),
      });
      showToast(`Action '${action}' completed`);
      if (detail?.registration_id) {
        await loadDetail(detail.registration_id);
      }
      if (activeSub === 'verification' || activeSub === 'pending') {
        await loadWorklist('', '', 'All', '', '');
      } else {
        await loadWorklist();
      }
    } catch (e: any) {
      showToast(e.message);
    }
  };

  // Dedicated Pending Reports Page (Scope §8.8)
  if (activeSub === 'pending') {
    const allPendingTests = worklist.flatMap((w) =>
      w.tests
        .filter((t: any) => t.status !== 'Approved' && t.status !== 'Released')
        .map((t: any) => ({ ...t, w }))
    );
    const cntPending = allPendingTests.filter((x) => x.status === 'Pending').length;
    const cntSaved = allPendingTests.filter((x) => x.status === 'Saved').length;
    const cntVerified = allPendingTests.filter((x) => x.status === 'Verified').length;
    const cntUrgent = allPendingTests.filter((x) => x.w.priority === 'Urgent').length;

    const filtered = allPendingTests.filter((x) => {
      if (pendingFilter === 'All') return true;
      if (pendingFilter === 'Urgent') return x.w.priority === 'Urgent';
      return x.status === pendingFilter;
    });

    return (
      <div>
        <h1>Pending Reports</h1>
        <div className="sub">Pending results, saved results awaiting approval, and urgent queue</div>
        <div className="kpis">
          <div className="kpi-card shade-1" style={{ cursor: 'pointer' }} onClick={() => setPendingFilter('Pending')}>
            <div><div className="kpi-lbl">Pending Results</div><div className="kpi-num">{cntPending}</div></div>
          </div>
          <div className="kpi-card shade-2" style={{ cursor: 'pointer' }} onClick={() => setPendingFilter('Saved')}>
            <div><div className="kpi-lbl">Pending Approval</div><div className="kpi-num">{cntSaved}</div></div>
          </div>
          <div className="kpi-card shade-3" style={{ cursor: 'pointer' }} onClick={() => setPendingFilter('Returned')}>
            <div><div className="kpi-lbl">Returned</div><div className="kpi-num">{allPendingTests.filter((x) => x.status === 'Returned').length}</div></div>
          </div>
          <div className="kpi-card shade-4" style={{ cursor: 'pointer' }} onClick={() => setPendingFilter('Urgent')}>
            <div><div className="kpi-lbl">Urgent Pending</div><div className="kpi-num">{cntUrgent}</div></div>
          </div>
        </div>
        <div className="panel">
          <div className="between" style={{ marginBottom: 12 }}>
            <strong>Pending Items ({filtered.length})</strong>
            <div className="seg">
              {['All', 'Pending', 'Saved', 'Returned', 'Urgent'].map((f) => (
                <button key={f} type="button" className={pendingFilter === f ? 'active' : ''} onClick={() => setPendingFilter(f)}>
                  {f}
                </button>
              ))}
            </div>
          </div>
          <table>
            <thead>
              <tr><th>Lab No</th><th>Patient</th><th>Priority</th><th>TAT SLA</th><th>Test</th><th>Status</th><th>Center</th><th>Action</th></tr>
            </thead>
            <tbody>
              {filtered.map((x) => (
                <tr key={x.registration_test_id}>
                  <td><strong>{x.w.lab_number}</strong></td>
                  <td>{x.w.patient_name} ({x.w.mr_number})</td>
                  <td><span className={`tag ${x.w.priority === 'Urgent' ? 'red' : 'blue'}`}>{x.w.priority}</span></td>
                  <td>
                    <span className={`tag ${x.w.sla_status === 'Overdue' ? 'crit' : x.w.sla_status === 'Due Soon' ? 'amber' : 'green'}`}>
                      {x.w.sla_status || 'On Time'} ({x.w.elapsed_hours ?? 0}h/{x.w.tat_hours ?? 4}h)
                    </span>
                  </td>
                  <td><strong>{x.test_name}</strong> ({x.test_code})</td>
                  <td><span className="tag amber">{x.status}</span></td>
                  <td>{x.w.location_name}</td>
                  <td>
                    <button
                      type="button"
                      className="small primary"
                      onClick={() => {
                        setSelectedRegistrationId(x.w.registration_id);
                        useAppStore.getState().navigate('results', 'entry');
                      }}
                    >
                      Open Result Entry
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

  // Notification Center & Critical Values Register
  if (activeSub === 'critical') {
    const awaiting = criticals.filter((c) => !c.notified_at);
    const recorded = criticals.filter((c) => Boolean(c.notified_at));
    const shown = critTab === 'awaiting' ? awaiting : critTab === 'recorded' ? recorded : criticals;
    const nCounts = notifCenter.counts || {};
    const shownFeed = (notifCenter.items || []).filter((n) => notifFeedFilter === 'all' || n.category === notifFeedFilter);
    return (
      <div>
        <div className="between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Notification Center &amp; Critical Alerts</h1>
            <div className="sub" style={{ marginBottom: 0 }}>All critical values, pending approvals, stock alerts, QC warnings &amp; overdue TAT notifications.</div>
          </div>
          <div className="row">
            <button type="button" onClick={() => exportToXlsx(critTab === 'feed' ? shownFeed : shown, 'notifications-register.xlsx', 'Notifications')}>
              Export (.xlsx)
            </button>
            <button type="button" onClick={() => printSection('printable-critical-register')}>
              Print register
            </button>
          </div>
        </div>
        <div className="kpis" style={{ marginBottom: 14 }}>
          <div className="kpi-card shade-1" onClick={() => { setCritTab('feed'); setNotifFeedFilter('critical'); }} style={{ cursor: 'pointer' }}>
            <div><div className="kpi-lbl">Critical Results</div><div className="kpi-num">{nCounts.critical ?? criticals.length}</div><div className="kpi-trend">{awaiting.length} awaiting call</div></div>
          </div>
          <div className="kpi-card shade-2" onClick={() => { setCritTab('feed'); setNotifFeedFilter('approval'); }} style={{ cursor: 'pointer' }}>
            <div><div className="kpi-lbl">Pending Approvals</div><div className="kpi-num">{nCounts.approval ?? 0}</div><div className="kpi-trend">Awaiting pathologist</div></div>
          </div>
          <div className="kpi-card shade-3" onClick={() => { setCritTab('feed'); setNotifFeedFilter('stock'); }} style={{ cursor: 'pointer' }}>
            <div><div className="kpi-lbl">Stock &amp; Expiry</div><div className="kpi-num">{nCounts.stock ?? 0}</div><div className="kpi-trend">Low qty / near expiry</div></div>
          </div>
          <div className="kpi-card shade-4" onClick={() => { setCritTab('feed'); setNotifFeedFilter('tat'); }} style={{ cursor: 'pointer' }}>
            <div><div className="kpi-lbl">QC &amp; Overdue TAT</div><div className="kpi-num">{(nCounts.qc ?? 0) + (nCounts.tat ?? 0)}</div><div className="kpi-trend">{nCounts.qc ?? 0} QC · {nCounts.tat ?? 0} TAT</div></div>
          </div>
        </div>
        <div id="printable-critical-register" className="panel" style={{ padding: 0 }}>
          <div className="row" style={{ gap: 20, padding: '10px 16px 0', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
            {[
              { key: 'feed', label: `All Notifications (${nCounts.total ?? (notifCenter.items || []).length})` },
              { key: 'awaiting', label: `Awaiting call (${awaiting.length})` },
              { key: 'recorded', label: `Call recorded (${recorded.length})` },
              { key: 'all', label: `Critical register (${criticals.length})` },
            ].map((t) => {
              const active = critTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setCritTab(t.key as any)}
                  style={{
                    border: 'none',
                    borderRadius: 0,
                    background: 'transparent',
                    padding: '8px 2px',
                    minHeight: 36,
                    fontWeight: active ? 600 : 500,
                    color: active ? 'var(--text)' : 'var(--muted)',
                    borderBottom: active ? '2px solid var(--accent)' : '2px solid transparent',
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
          <div style={{ padding: 16 }}>
            {critTab === 'feed' ? (
              <div>
                <div className="row" style={{ gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
                  {[
                    { k: 'all', l: `All (${nCounts.total ?? 0})` },
                    { k: 'critical', l: `Critical (${nCounts.critical ?? 0})` },
                    { k: 'approval', l: `Pending Approval (${nCounts.approval ?? 0})` },
                    { k: 'stock', l: `Stock (${nCounts.stock ?? 0})` },
                    { k: 'qc', l: `QC (${nCounts.qc ?? 0})` },
                    { k: 'tat', l: `Overdue TAT (${nCounts.tat ?? 0})` },
                  ].map((f) => (
                    <button
                      key={f.k}
                      type="button"
                      className={`small ${notifFeedFilter === f.k ? 'primary' : ''}`}
                      onClick={() => setNotifFeedFilter(f.k)}
                    >
                      {f.l}
                    </button>
                  ))}
                </div>
                {shownFeed.length === 0 ? (
                  <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>
                    No notifications match this filter.
                  </div>
                ) : (
                  <table>
                    <thead>
                      <tr><th>CATEGORY</th><th>NOTIFICATION</th><th>DETAILS</th><th>STATUS</th><th>ACTION</th></tr>
                    </thead>
                    <tbody>
                      {shownFeed.map((n) => (
                        <tr key={n.id}>
                          <td style={{ textTransform: 'capitalize' }}><strong>{n.category}</strong></td>
                          <td><strong>{n.title}</strong></td>
                          <td style={{ color: 'var(--muted)' }}>{n.subtitle}</td>
                          <td><span className={`tag ${n.severity}`}>{n.status_label}</span></td>
                          <td>
                            <button
                              type="button"
                              className="small primary"
                              onClick={() => {
                                if (n.registration_id) setSelectedRegistrationId(n.registration_id);
                                useAppStore.getState().navigate(n.target_menu || 'results', n.target_sub || 'entry');
                              }}
                            >
                              Open
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ) : shown.length === 0 ? (
              <div style={{ padding: '28px 12px', textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>
                No records match this filter. Critical events appear when saved numeric results reach the configured limits.
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>PATIENT / LAB NO</th>
                    <th>PARAMETER</th>
                    <th>VALUE</th>
                    <th>FLAG</th>
                    <th>COMMUNICATION</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.patient_name}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{c.lab_number} · {c.mr_number}</div>
                      </td>
                      <td>
                        <strong>{c.parameter_name}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{c.test_name}</div>
                      </td>
                      <td><strong>{c.value} {c.unit}</strong></td>
                      <td><FlagBadge flag={c.flag} /></td>
                      <td>
                        {c.notified_at ? (
                          <span className="tag green">
                            {c.method} → {c.notified_to} ({formatDateTime(c.notified_at)})
                          </span>
                        ) : (
                          <span className="tag crit">Awaiting Call</span>
                        )}
                      </td>
                      <td>
                        <div className="row">
                          <button
                            type="button"
                            className="small"
                            onClick={() => {
                              setSelectedRegistrationId(c.registration_id);
                              useAppStore.getState().navigate('results', 'entry');
                            }}
                          >
                            Worksheet
                          </button>
                          {!c.notified_at && (
                            <button
                              type="button"
                              className="small primary"
                              onClick={() => setCommModal({ id: c.id, notified_to: 'Dr. Sana Tariq', method: 'Call', notes: 'Informed by phone' })}
                            >
                              Record communication
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
        {commModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 440 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Record Critical Communication</h2>
                <button type="button" className="small" onClick={() => setCommModal(null)}>Close</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!commModal.notified_to.trim()) return;
                  try {
                    await apiFetch(`/critical-results/${commModal.id}/communication`, {
                      method: 'POST',
                      body: JSON.stringify({
                        notified_to: commModal.notified_to.trim(),
                        method: commModal.method,
                        notes: commModal.notes.trim(),
                      }),
                    });
                    showToast('Critical communication recorded');
                    setCommModal(null);
                    apiFetch<any[]>('/critical-results').then(setCriticals);
                  } catch (err: any) {
                    showToast(err.message || 'Failed to record communication');
                  }
                }}
              >
                <div className="form-grid" style={{ gridTemplateColumns: '1fr', gap: 10 }}>
                  <label>
                    Who was informed (Doctor / Patient) *
                    <input value={commModal.notified_to} onChange={(e) => setCommModal({ ...commModal, notified_to: e.target.value })} required />
                  </label>
                  <label>
                    Method
                    <select value={commModal.method} onChange={(e) => setCommModal({ ...commModal, method: e.target.value })}>
                      <option value="Call">Call</option>
                      <option value="WhatsApp">WhatsApp</option>
                      <option value="In Person">In Person</option>
                    </select>
                  </label>
                  <label>
                    Notes
                    <input value={commModal.notes} onChange={(e) => setCommModal({ ...commModal, notes: e.target.value })} />
                  </label>
                </div>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setCommModal(null)}>Cancel</button>
                  <button type="submit" className="primary">Save Record</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Patient Reports (with big search bar, NO Draft PDF)
  if (activeSub === 'patient-reports') {
    const filteredReports = reports.filter((r) => {
      if (!reportSearch.trim()) return true;
      const q = reportSearch.trim().toLowerCase();
      return (
        r.report_number.toLowerCase().includes(q) ||
        r.lab_number.toLowerCase().includes(q) ||
        r.mr_number.toLowerCase().includes(q) ||
        r.patient_name.toLowerCase().includes(q)
      );
    });
    return (
      <div>
        <h1>Patient Reports</h1>
        <div className="sub">Search and download released laboratory reports</div>
        <div className="panel" style={{ padding: 14 }}>
          <div className="row" style={{ marginBottom: 10 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={16} style={{ position: 'absolute', left: 12, top: 11, color: 'var(--muted)' }} />
              <input
                type="text"
                value={reportSearch}
                onChange={(e) => setReportSearch(e.target.value)}
                placeholder="Search by Patient Name, MR No, Report No, or Lab No..."
                style={{ width: '100%', paddingLeft: 36, minHeight: 40, fontSize: 14 }}
              />
            </div>
            {reportSearch && (
              <button
                type="button"
                style={{ minHeight: 40 }}
                onClick={() => {
                  setReportSearch('');
                  apiFetch<any[]>('/reports').then(setReports);
                }}
              >
                Clear
              </button>
            )}
          </div>
          <DatePresetFilter onApply={() => apiFetch<any[]>(`/reports?search=${encodeURIComponent(reportSearch)}`).then(setReports)} />
        </div>
        <div className="panel">
          <table>
            <thead>
              <tr>
                <th>Report No</th>
                <th>Lab No</th>
                <th>Patient</th>
                <th>Tests</th>
                <th>Status</th>
                <th>Version</th>
                <th>Download</th>
              </tr>
            </thead>
            <tbody>
              {filteredReports.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.report_number}</strong></td>
                  <td>{r.lab_number}</td>
                  <td>{r.patient_name} ({r.mr_number})</td>
                  <td>{r.tests}</td>
                  <td><span className={`tag ${r.status === 'Released' ? 'green' : 'amber'}`}>{r.status}</span></td>
                  <td>v{r.version_no}</td>
                  <td>
                    <div className="row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="small"
                        onClick={async () => {
                          const det = await apiFetch<any>(`/reports/${r.id}/preview`);
                          setPreviewReportModal(det);
                        }}
                      >
                        View Report
                      </button>
                      {user?.actions?.print_report !== false && (
                        <button
                          type="button"
                          className="small primary"
                          onClick={() => apiDownload(`/reports/${r.id}/pdf`, `${r.report_number}.pdf`)}
                        >
                          <Download size={13} /> Download PDF
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {previewReportModal && (
          <div className="modal-backdrop" onClick={() => setPreviewReportModal(null)}>
            <div className="modal-card" style={{ maxWidth: 920 }} onClick={(e) => e.stopPropagation()}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Report Viewer — {previewReportModal.report_number || previewReportModal.lab_number}</h2>
                <button type="button" className="small" onClick={() => setPreviewReportModal(null)}>✕ Close</button>
              </div>
              <ReportRenderer detail={previewReportModal} printId="patient-report-modal-print" />
            </div>
          </div>
        )}
      </div>
    );
  }

  // Big Top Search Bar + Date Presets + Result Entry Workbench
  return (
    <div>
      {/* Big Top Search Bar + Date Filter (Scope §8.1) */}
      <div className="panel" style={{ padding: 14 }}>
        <div className="row" style={{ marginBottom: 10 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: 11, color: 'var(--muted)' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadWorklist()}
              placeholder="Find Patient by MR No, Lab No, Patient Name, CNIC, Mobile, or Scan Barcode..."
              style={{ width: '100%', paddingLeft: 36, minHeight: 40, fontSize: 14 }}
            />
          </div>
          <select
            value={doctorFilter}
            onChange={(e) => {
              setDoctorFilter(e.target.value);
              loadWorklist(dateFrom, dateTo, statusBtn, search, e.target.value);
            }}
            style={{ minHeight: 40 }}
          >
            <option value="">All Referring Doctors</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <button type="button" className="primary" style={{ minHeight: 40 }} onClick={() => loadWorklist()}>
            Search
          </button>
        </div>
        <div className="between" style={{ marginTop: 10, gap: 10, flexWrap: 'wrap' }}>
          <div className="seg">
            {[
              { k: 'All', lbl: 'All' },
              { k: 'Pending', lbl: 'Pending' },
              { k: 'Saved', lbl: 'Saved' },
              { k: 'Approved', lbl: 'Approved' },
            ].map((b) => (
              <button
                key={b.k}
                type="button"
                className={statusBtn === b.k ? 'active' : ''}
                onClick={() => {
                  setStatusBtn(b.k);
                  loadWorklist(dateFrom, dateTo, b.k, search, doctorFilter);
                }}
              >
                {b.lbl}
              </button>
            ))}
          </div>
          <DatePresetFilter
            onApply={(df, dt) => {
              setDateFrom(df);
              setDateTo(dt);
              loadWorklist(df, dt, statusBtn, search, doctorFilter);
            }}
          />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 16, alignItems: 'start' }}>
        {/* Left Scrollable Worklist matching reference screenshot */}
        <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
            <div className="between" style={{ marginBottom: 8 }}>
              <strong style={{ fontSize: 13.5 }}>Registrations ({statusBtn})</strong>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>{worklist.length} found</span>
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                loadWorklist(dateFrom, dateTo, statusBtn, e.target.value, doctorFilter);
              }}
              placeholder="Name or Lab No..."
              style={{ width: '100%' }}
            />
          </div>
          <div style={{ maxHeight: 560, overflowY: 'auto' }}>
            {worklist.map((w) => {
              const isSelected = detail?.registration_id === w.registration_id;
              return (
                <div
                  key={w.registration_id}
                  onClick={() => loadDetail(w.registration_id)}
                  style={{
                    padding: '12px 14px',
                    borderBottom: '1px solid var(--border)',
                    borderLeft: isSelected ? '3px solid var(--accent)' : '3px solid transparent',
                    background: isSelected ? 'var(--surface2)' : 'var(--surface)',
                    cursor: 'pointer',
                  }}
                >
                  <div className="between">
                    <strong style={{ fontSize: 13.5 }}>{w.patient_name}</strong>
                    {w.has_critical && <span className="tag crit">CRIT</span>}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                    {w.lab_number} · {w.tests.map((t: any) => t.test_code).join(', ')}
                  </div>
                  <div className="between" style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4 }}>
                    <span>{w.tests[0]?.status || 'Pending'}</span>
                    <span>{w.doctor_name}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Worksheet */}
        <div>
          {!detail ? (
            <div className="panel">Select a patient from the worklist to enter or verify results.</div>
          ) : (
            <div className="panel" style={{ padding: 20 }}>
              {/* Clean Patient Header Card matching reference screenshot */}
              <div className="between" style={{ marginBottom: 12 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 19, fontWeight: 600 }}>{detail.patient_name}</h2>
                  <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>
                    {detail.lab_number} · {detail.mr_number} · {detail.age_years || '—'} years / {detail.gender}
                  </div>
                </div>
                <div className="row">
                  <span className="tag blue">{detail.report_status}</span>
                </div>
              </div>

              {/* 4-column Metadata Strip */}
              <div
                className="grid4"
                style={{
                  borderTop: '1px solid var(--border)',
                  borderBottom: '1px solid var(--border)',
                  padding: '10px 0',
                  marginBottom: 12,
                  fontSize: 12.5,
                }}
              >
                <div>
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>Referring doctor</div>
                  <strong>{detail.doctor_name}</strong>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>Laboratory</div>
                  <strong>Main laboratory</strong>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>Registered</div>
                  <strong>{formatDateTime(detail.registered_at)}</strong>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>Report version</div>
                  <strong>v1 · {detail.report_status}</strong>
                </div>
              </div>

              {/* Clean Underline Tabs */}
              <div
                className="between"
                style={{ borderBottom: '1px solid var(--border)', marginBottom: 16 }}
              >
                <div className="row" style={{ gap: 20 }}>
                  {[
                    { key: 'result', label: 'Result' },
                    { key: 'notes', label: 'Interpretation & Notes' },
                    { key: 'report', label: 'Report' },
                    { key: 'history', label: 'History' },
                  ].map((tab) => {
                    const active = wbTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setWbTab(tab.key as any)}
                        style={{
                          border: 'none',
                          borderRadius: 0,
                          background: 'transparent',
                          padding: '8px 2px',
                          minHeight: 36,
                          fontWeight: active ? 600 : 500,
                          color: active ? 'var(--text)' : 'var(--muted)',
                          borderBottom: active ? '2px solid var(--accent)' : '2px solid transparent',
                        }}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {detail.tests.some((t: any) => t.entered_at)
                    ? `Saved ${formatDateTime(detail.tests.find((t: any) => t.entered_at)?.entered_at)}`
                    : 'Not saved yet'}
                </span>
              </div>

              {wbTab === 'report' && (
                <ReportRenderer
                  detail={{
                    ...detail,
                    tests: detail.tests.map((rt: any) => ({
                      ...rt,
                      test_interpretation: testInterps[rt.registration_test_id] ?? rt.test_interpretation,
                      selected_notes: selectedNotes[rt.registration_test_id] ?? rt.selected_notes,
                      parameters: (rt.parameters || []).map((p: any) => {
                        const k = `${rt.registration_test_id}_${p.parameter_id}`;
                        const liveVal = values[k] ?? p.value_text ?? '';
                        const liveFlag = computeLiveFlag(p, liveVal) ?? p.flag;
                        return {
                          ...p,
                          value_text: liveVal,
                          flag: liveFlag,
                          interpretation: interps[k] ?? p.interpretation,
                        };
                      }),
                    })),
                  }}
                />
              )}

              {wbTab === 'notes' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  {detail.tests.map((rt: any) => {
                    const paramNotePool = rt.parameters.flatMap((p: any) => p.saved_notes || []);
                    const noteOptions = Array.from(new Set([
                      ...(rt.available_notes || []),
                      ...paramNotePool,
                      ...STANDARD_NOTES,
                    ].filter(Boolean)));
                    const curSelNotes = selectedNotes[rt.registration_test_id] || [];
                    const testInterpOpts = [
                      ...(rt.test_interp_options || []).map((x: any) => x.text),
                      ...configuredInterps.map((ci) => ci.text),
                    ];
                    return (
                      <div key={rt.registration_test_id} style={{ paddingBottom: 16, borderBottom: '1px solid var(--border)' }}>
                        <div className="between" style={{ marginBottom: 8 }}>
                          <strong style={{ fontSize: 14 }}>{rt.test_name} ({rt.test_code})</strong>
                          {actions.edit_result && (
                            <button type="button" className="small primary" onClick={() => saveTest(rt)}>
                              Save {rt.test_code}
                            </button>
                          )}
                        </div>

                        {/* 1. Parameter-Wise Interpretations */}
                        <div style={{ marginBottom: 12 }}>
                          <strong style={{ fontSize: 12.5, display: 'block', marginBottom: 6 }}>1. Parameter-Wise Interpretations / Notes</strong>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {rt.parameters.map((p: any) => {
                              const pk = `${rt.registration_test_id}_${p.parameter_id}`;
                              const pOpts = (p.interp_options || []).map((x: any) => x.text);
                              return (
                                <div key={p.parameter_id} style={{ padding: 8, borderRadius: 8, background: 'var(--surface2)', border: '1px solid var(--border)' }}>
                                  <div className="between" style={{ marginBottom: 4 }}>
                                    <span style={{ fontSize: 12.5, fontWeight: 600 }}>{p.name}</span>
                                    {pOpts.length > 0 && (
                                      <select
                                        value=""
                                        onChange={(e) => {
                                          if (e.target.value) setInterps({ ...interps, [pk]: e.target.value });
                                        }}
                                        style={{ minHeight: 28, fontSize: 11.5 }}
                                      >
                                        <option value="">Insert parameter interpretation...</option>
                                        {pOpts.map((opt: string, oi: number) => (
                                          <option key={oi} value={opt}>{opt}</option>
                                        ))}
                                      </select>
                                    )}
                                  </div>
                                  <input
                                    value={interps[pk] || ''}
                                    onChange={(e) => setInterps({ ...interps, [pk]: e.target.value })}
                                    placeholder={`Optional parameter interpretation for ${p.name}...`}
                                    style={{ width: '100%', minHeight: 32, fontSize: 12 }}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* 2. Multiple Selectable Notes + Test Interpretation AT LAST */}
                        <div style={{ marginBottom: 10, padding: 10, borderRadius: 8, background: 'var(--surface2)', border: '1px solid var(--border)' }}>
                          <strong style={{ fontSize: 12.5, display: 'block', marginBottom: 6 }}>2. Select Multiple Notes (Printed After Parameters)</strong>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 6 }}>
                            {noteOptions.map((nTxt, ni) => {
                              const checked = curSelNotes.includes(nTxt);
                              return (
                                <label key={ni} className="row" style={{ gap: 6, fontSize: 12, cursor: 'pointer', alignItems: 'flex-start' }}>
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) => {
                                      const next = e.target.checked
                                        ? [...curSelNotes, nTxt]
                                        : curSelNotes.filter((x) => x !== nTxt);
                                      setSelectedNotes({ ...selectedNotes, [rt.registration_test_id]: next });
                                    }}
                                  />
                                  <span>{nTxt}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <div className="between" style={{ marginBottom: 4 }}>
                            <label style={{ fontSize: 12.5, fontWeight: 600 }}>3. Test Interpretation (Printed Last — Below Results)</label>
                            {testInterpOpts.length > 0 && (
                              <div className="row" style={{ gap: 6 }}>
                                <select
                                  value={pickedInterp[rt.registration_test_id] ?? ''}
                                  onChange={(e) => setPickedInterp({ ...pickedInterp, [rt.registration_test_id]: e.target.value })}
                                  style={{ minHeight: 30, fontSize: 12, maxWidth: 280 }}
                                >
                                  <option value="">Choose test interpretation template...</option>
                                  {testInterpOpts.slice(0, 80).map((txt, idx) => (
                                    <option key={idx} value={txt}>{txt}</option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  className="small"
                                  onClick={() => {
                                    const chosen = pickedInterp[rt.registration_test_id] || testInterpOpts[0];
                                    if (chosen) {
                                      const cur = testInterps[rt.registration_test_id] || '';
                                      setTestInterps({ ...testInterps, [rt.registration_test_id]: cur ? `${cur}\n${chosen}` : chosen });
                                      showToast('Test interpretation inserted');
                                    }
                                  }}
                                >
                                  Insert
                                </button>
                              </div>
                            )}
                          </div>
                          <textarea
                            rows={3}
                            value={testInterps[rt.registration_test_id] || ''}
                            onChange={(e) => setTestInterps({ ...testInterps, [rt.registration_test_id]: e.target.value })}
                            placeholder="Final clinical interpretation printed after all parameters..."
                            style={{ width: '100%' }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {wbTab === 'history' && (
                <div style={{ borderLeft: '1.5px solid var(--border)', paddingLeft: 16, marginLeft: 6, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>Registered</div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      {detail.lab_number} · {formatDateTime(detail.registered_at)}
                    </div>
                  </div>
                  {detail.tests.flatMap((rt: any) =>
                    (rt.history || []).map((h: any, idx: number) => (
                      <div key={`${rt.registration_test_id}-${idx}`}>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>
                          {rt.test_code} — {h.action}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                          {formatDateTime(h.at)} {h.comment ? `· ${h.comment}` : ''}
                        </div>
                      </div>
                    ))
                  )}
                  {detail.tests.every((rt: any) => (rt.history || []).length === 0) && (
                    <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                      Awaiting sample processing and result entry.
                    </div>
                  )}
                </div>
              )}

              {wbTab === 'result' && detail.tests.map((rt: any) => (
                <div
                  key={rt.registration_test_id}
                  style={{
                    marginBottom: 22,
                    paddingBottom: 14,
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  <div className="between" style={{ marginBottom: 10 }}>
                    <div>
                      <strong style={{ fontSize: 14.5 }}>{rt.test_name}</strong>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {rt.test_code} · <span className={`tag ${rt.status === 'Approved' ? 'green' : rt.status === 'Returned' ? 'crit' : 'blue'}`}>{rt.status}</span>
                      </div>
                    </div>
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      {rt.parameters.some((p: any) => {
                        const fl = computeLiveFlag(p, values[`${rt.registration_test_id}_${p.parameter_id}`] ?? '') ?? p.flag;
                        return fl === 'CH' || fl === 'CL';
                      }) && (
                        critRecordedRt[rt.registration_test_id] ? (
                          <span className="tag green">Critical Communicated</span>
                        ) : (
                          <button
                            type="button"
                            className="small danger"
                            onClick={() =>
                              setCommModal({
                                id: rt.registration_test_id,
                                rtId: rt.registration_test_id,
                                notified_to: detail?.doctor_name || 'Referring Doctor',
                                method: 'Call',
                                notes: `Critical result communicated for ${rt.test_code}`,
                              })
                            }
                          >
                            Record Critical Comm
                          </button>
                        )
                      )}
                      {actions.edit_result && (
                        <button type="button" className="small primary" onClick={() => saveTest(rt)}>
                          Save
                        </button>
                      )}
                      {actions.return_result && (
                        <button
                          type="button"
                          className="small danger"
                          onClick={() => doTestAction(rt.registration_test_id, 'return-for-correction')}
                        >
                          Return for Correction
                        </button>
                      )}
                      {actions.approve_report && (
                        <button type="button" className="small primary" onClick={() => doTestAction(rt.registration_test_id, 'approve')}>
                          Approve
                        </button>
                      )}
                    </div>
                  </div>

                  <table>
                    <thead>
                      <tr>
                        <th>PARAMETER</th>
                        <th style={{ width: 150 }}>RESULT</th>
                        <th>UNIT</th>
                        <th>REFERENCE INTERVAL</th>
                        <th>FLAG</th>
                        <th style={{ width: 70 }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {rt.parameters.map((p: any, pIdx: number) => {
                        const key = `${rt.registration_test_id}_${p.parameter_id}`;
                        const liveFlag = computeLiveFlag(p, values[key] ?? '') ?? p.flag;
                        const prevHeader = pIdx > 0 ? rt.parameters[pIdx - 1]?.group_header : '';
                        const showHeader = Boolean(p.group_header && p.group_header !== prevHeader);
                        return (
                          <React.Fragment key={p.parameter_id}>
                          {showHeader && (
                            <tr>
                              <td colSpan={6} style={{ background: 'var(--surface2)', fontSize: 11.5, fontWeight: 700, color: 'var(--accent)', padding: '6px 10px' }}>
                                {p.group_header}
                              </td>
                            </tr>
                          )}
                          <tr>
                            <td>
                              <strong>{p.name}</strong>
                              {p.method && <div style={{ fontSize: 11, color: 'var(--muted)' }}>Method: {p.method}</div>}
                            </td>
                            <td>
                              {/* Plain typing box — no spinner arrows, scroll never changes value, Enter advances to next input */}
                              <input
                                type="text"
                                list={`dl-${p.parameter_id}`}
                                data-result-input="true"
                                value={values[key] ?? ''}
                                onWheel={(e) => (e.target as HTMLElement).blur()}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && !e.ctrlKey) {
                                    e.preventDefault();
                                    const all = Array.from(document.querySelectorAll<HTMLInputElement>('input[data-result-input="true"]'));
                                    const idx = all.indexOf(e.currentTarget);
                                    if (idx >= 0 && idx + 1 < all.length) all[idx + 1].focus();
                                  } else if (e.ctrlKey && e.key.toLowerCase() === 's') {
                                    e.preventDefault();
                                    saveTest(rt);
                                  } else if (e.ctrlKey && e.key === 'Enter') {
                                    e.preventDefault();
                                    doTestAction(rt.registration_test_id, 'approve');
                                  }
                                }}
                                onChange={(e) => {
                                  const nextVals: Record<string, string> = { ...values, [key]: e.target.value };
                                  // Auto-evaluate DB or local formula expressions across this test's parameters
                                  try {
                                    const formulas: Record<string, string> = JSON.parse(localStorage.getItem('param_formulas') || '{}');
                                    const byName: Record<string, number> = {};
                                    rt.parameters.forEach((pp: any) => {
                                      const pk = `${rt.registration_test_id}_${pp.parameter_id}`;
                                      const num = parseFloat(nextVals[pk] ?? '');
                                      if (!Number.isNaN(num)) byName[pp.name.toLowerCase()] = num;
                                    });
                                    rt.parameters.forEach((pp: any) => {
                                      const fKey = `${rt.test_code}::${pp.name}`.toLowerCase();
                                      const expr = (pp.formula_expression || formulas[fKey] || '').trim();
                                      if (!expr) return;
                                      let evalExpr = expr;
                                      Object.entries(byName).forEach(([pn, val]) => {
                                        const esc = pn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                                        evalExpr = evalExpr.replace(new RegExp(esc, 'gi'), String(val));
                                      });
                                      if (/^[0-9+\-*/().\s]+$/.test(evalExpr)) {
                                        const resNum = Function(`"use strict"; return (${evalExpr});`)();
                                        if (typeof resNum === 'number' && Number.isFinite(resNum)) {
                                          nextVals[`${rt.registration_test_id}_${pp.parameter_id}`] = resNum.toFixed(pp.decimals ?? 2);
                                        }
                                      }
                                    });
                                  } catch {}
                                  setValues(nextVals);
                                }}
                                placeholder={p.result_type === 'blood_group' ? 'O Negative' : 'Value'}
                                style={{ width: 125 }}
                              />
                              <datalist id={`dl-${p.parameter_id}`}>
                                {(() => {
                                  let customOpts: string[] = [];
                                  if (p.dropdown_options) {
                                    customOpts = String(p.dropdown_options).split(/[|,]/).map((s: string) => s.trim()).filter(Boolean);
                                  }
                                  try {
                                    const map = JSON.parse(localStorage.getItem('param_options_map') || '{}');
                                    const raw = map[p.name.toLowerCase()] || '';
                                    if (raw) customOpts = [...customOpts, ...raw.split(/[|,]/).map((s: string) => s.trim()).filter(Boolean)];
                                  } catch {}
                                  const defaults = p.result_type === 'blood_group'
                                    ? ['A Positive', 'A Negative', 'B Positive', 'B Negative', 'O Positive', 'O Negative', 'AB Positive', 'AB Negative']
                                    : ['Positive', 'Negative', 'Weakly Positive', 'Reactive', 'Non-Reactive', 'Borderline', 'Trace', 'Normal', 'Abnormal'];
                                  return Array.from(new Set([...customOpts, ...defaults])).map((opt) => (
                                    <option key={opt} value={opt} />
                                  ));
                                })()}
                              </datalist>
                            </td>
                            <td style={{ color: 'var(--muted)' }}>{p.unit}</td>
                            <td style={{ color: 'var(--muted)' }}>{p.normal_range_text}</td>
                            <td>
                              <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                                {liveFlag ? <FlagBadge flag={liveFlag} /> : <span style={{ color: 'var(--muted)' }}>—</span>}
                                {p.prev_value && (
                                  <span
                                    className={`tag ${p.delta_flag ? 'amber' : ''}`}
                                    title={`Previous MR result: ${p.prev_value}`}
                                    style={{ fontSize: 10.5 }}
                                  >
                                    Prev: {p.prev_value}{p.delta_pct !== null && p.delta_pct !== undefined ? ` (Δ ${p.delta_pct > 0 ? '+' : ''}${p.delta_pct}%)` : ''}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td>
                              <button
                                type="button"
                                onClick={() => setWbTab('notes')}
                                style={{ border: 'none', background: 'transparent', color: 'var(--accent)', fontSize: 12, padding: 0, minHeight: 24 }}
                              >
                                {interps[key] ? 'Edit note' : 'Notes'}
                              </button>
                            </td>
                          </tr>
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                  {/* Multi-Select Notes + Test Interpretation AT LAST right on Result Entry */}
                  {(() => {
                    const paramNotePool = rt.parameters.flatMap((p: any) => p.saved_notes || []);
                    const quickNotes = Array.from(new Set([...(rt.available_notes || []), ...paramNotePool, ...STANDARD_NOTES].filter(Boolean)));
                    const curNotes = selectedNotes[rt.registration_test_id] || [];
                    return (
                      <div style={{ marginTop: 10, padding: '10px 12px', borderRadius: 8, background: 'var(--surface2)', border: '1px solid var(--border)' }}>
                        <div className="between" style={{ marginBottom: 6 }}>
                          <strong style={{ fontSize: 12 }}>Select Multiple Notes ({curNotes.length} selected)</strong>
                          <button type="button" className="small" onClick={() => setWbTab('notes')}>All Options →</button>
                        </div>
                        <div className="row" style={{ gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
                          {quickNotes.slice(0, 8).map((nt, ni) => {
                            const chk = curNotes.includes(nt);
                            return (
                              <label key={ni} className="row" style={{ gap: 4, fontSize: 11.5, cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={chk}
                                  onChange={(e) => {
                                    const next = e.target.checked ? [...curNotes, nt] : curNotes.filter((x) => x !== nt);
                                    setSelectedNotes({ ...selectedNotes, [rt.registration_test_id]: next });
                                  }}
                                />
                                <span>{nt}</span>
                              </label>
                            );
                          })}
                        </div>
                        <label style={{ fontSize: 11.5, color: 'var(--muted)', display: 'block', marginBottom: 2 }}>
                          Test Interpretation (Printed Last Below All Parameters)
                        </label>
                        <textarea
                          rows={2}
                          value={testInterps[rt.registration_test_id] || ''}
                          onChange={(e) => setTestInterps({ ...testInterps, [rt.registration_test_id]: e.target.value })}
                          placeholder="Final test interpretation printed at the bottom of the report..."
                          style={{ width: '100%', fontSize: 12 }}
                        />
                      </div>
                    );
                  })()}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {commModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 440 }}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Record Critical Communication</h2>
              <button type="button" className="small" onClick={() => setCommModal(null)}>Close</button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!commModal.notified_to.trim()) return;
                try {
                  if (commModal.rtId) {
                    setCritRecordedRt({ ...critRecordedRt, [commModal.rtId]: true });
                  } else {
                    await apiFetch(`/critical-results/${commModal.id}/communication`, {
                      method: 'POST',
                      body: JSON.stringify({
                        notified_to: commModal.notified_to.trim(),
                        method: commModal.method,
                        notes: commModal.notes.trim(),
                      }),
                    });
                  }
                  showToast('Critical communication recorded');
                  setCommModal(null);
                } catch (err: any) {
                  showToast(err.message || 'Failed to record communication');
                }
              }}
            >
              <div className="form-grid" style={{ gridTemplateColumns: '1fr', gap: 10 }}>
                <label>
                  Who was informed (Doctor / Patient) *
                  <input value={commModal.notified_to} onChange={(e) => setCommModal({ ...commModal, notified_to: e.target.value })} required />
                </label>
                <label>
                  Method
                  <select value={commModal.method} onChange={(e) => setCommModal({ ...commModal, method: e.target.value })}>
                    <option value="Call">Call</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="In Person">In Person</option>
                  </select>
                </label>
                <label>
                  Notes
                  <input value={commModal.notes} onChange={(e) => setCommModal({ ...commModal, notes: e.target.value })} />
                </label>
              </div>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setCommModal(null)}>Cancel</button>
                <button type="submit" className="primary">Save Record</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {returnModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 440 }}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Return for Correction</h2>
              <button type="button" className="small" onClick={() => setReturnModal(null)}>Close</button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!returnModal.comment.trim()) return;
                try {
                  await apiFetch(`/results/${returnModal.rtId}/return-for-correction`, {
                    method: 'POST',
                    body: JSON.stringify({ comment: returnModal.comment.trim() }),
                  });
                  showToast("Action 'return-for-correction' completed");
                  setReturnModal(null);
                  if (detail?.registration_id) await loadDetail(detail.registration_id);
                  if (activeSub === 'verification' || activeSub === 'pending') {
                    await loadWorklist('', '', 'All', '', '');
                  } else {
                    await loadWorklist();
                  }
                } catch (err: any) {
                  showToast(err.message);
                }
              }}
            >
              <label>
                Reason for returning for correction *
                <input
                  value={returnModal.comment}
                  onChange={(e) => setReturnModal({ ...returnModal, comment: e.target.value })}
                  placeholder="Enter correction reason"
                  required
                />
              </label>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setReturnModal(null)}>Cancel</button>
                <button type="submit" className="danger">Return Test</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
