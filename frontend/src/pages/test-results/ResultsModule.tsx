import React, { useEffect, useState } from 'react';
import { Search, Download } from 'lucide-react';
import { apiFetch, apiDownload } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import { DatePresetFilter } from '../../components/ui/DatePresetFilter';
import { FlagBadge } from '../../components/ui/FlagBadge';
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
  const [criticals, setCriticals] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [doctorFilter, setDoctorFilter] = useState<string>('');
  const [configuredInterps, setConfiguredInterps] = useState<any[]>([]);
  const [pickedInterp, setPickedInterp] = useState<Record<number, string>>({});
  const [critTab, setCritTab] = useState<'awaiting' | 'recorded' | 'all'>('awaiting');
  const [pendingFilter, setPendingFilter] = useState<string>('All');
  const [reportSearch, setReportSearch] = useState('');
  const [wbTab, setWbTab] = useState<'result' | 'notes' | 'report' | 'history'>('result');
  const [reportFormat, setReportFormat] = useState<'A4' | 'Half' | 'Thermal'>('A4');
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
    res.tests.forEach((t: any) => {
      t.parameters.forEach((p: any) => {
        const key = `${t.registration_test_id}_${p.parameter_id}`;
        vmap[key] = p.value_text || '';
        imap[key] = p.interpretation || '';
      });
    });
    setValues(vmap);
    setInterps(imap);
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
        <div className="sub">Pending results, pending verification, pending approval, and urgent queue</div>
        <div className="kpis">
          <div className="kpi-card shade-1" style={{ cursor: 'pointer' }} onClick={() => setPendingFilter('Pending')}>
            <div><div className="kpi-lbl">Pending Results</div><div className="kpi-num">{cntPending}</div></div>
          </div>
          <div className="kpi-card shade-2" style={{ cursor: 'pointer' }} onClick={() => setPendingFilter('Saved')}>
            <div><div className="kpi-lbl">Pending Verification</div><div className="kpi-num">{cntSaved}</div></div>
          </div>
          <div className="kpi-card shade-3" style={{ cursor: 'pointer' }} onClick={() => setPendingFilter('Verified')}>
            <div><div className="kpi-lbl">Pending Approval</div><div className="kpi-num">{cntVerified}</div></div>
          </div>
          <div className="kpi-card shade-4" style={{ cursor: 'pointer' }} onClick={() => setPendingFilter('Urgent')}>
            <div><div className="kpi-lbl">Urgent Pending</div><div className="kpi-num">{cntUrgent}</div></div>
          </div>
        </div>
        <div className="panel">
          <div className="between" style={{ marginBottom: 12 }}>
            <strong>Pending Items ({filtered.length})</strong>
            <div className="seg">
              {['All', 'Pending', 'Saved', 'Verified', 'Returned', 'Urgent'].map((f) => (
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

  // Critical Values Register matching reference screenshot
  if (activeSub === 'critical') {
    const awaiting = criticals.filter((c) => !c.notified_at);
    const recorded = criticals.filter((c) => Boolean(c.notified_at));
    const shown = critTab === 'awaiting' ? awaiting : critTab === 'recorded' ? recorded : criticals;
    return (
      <div>
        <div className="between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Critical values register</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Configured critical limits, communication records and follow-up history.</div>
          </div>
          <div className="row">
            <button type="button" onClick={() => exportToXlsx(shown, 'critical-values-register.xlsx', 'CriticalValues')}>
              Export register (.xlsx)
            </button>
            <button type="button" onClick={() => printSection('printable-critical-register')}>
              Print register
            </button>
          </div>
        </div>
        <div id="printable-critical-register" className="panel" style={{ padding: 0 }}>
          <div className="row" style={{ gap: 20, padding: '10px 16px 0', borderBottom: '1px solid var(--border)' }}>
            {[
              { key: 'awaiting', label: `Awaiting communication (${awaiting.length})` },
              { key: 'recorded', label: `Communication recorded (${recorded.length})` },
              { key: 'all', label: `All records (${criticals.length})` },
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
            {shown.length === 0 ? (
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
                    <button
                      type="button"
                      className="small primary"
                      onClick={() => apiDownload(`/reports/${r.id}/pdf`, `${r.report_number}.pdf`)}
                    >
                      <Download size={13} /> Download Report PDF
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
        <DatePresetFilter
          onApply={(df, dt) => {
            setDateFrom(df);
            setDateTo(dt);
            loadWorklist(df, dt, statusBtn, search);
          }}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 16, alignItems: 'start' }}>
        {/* Left Scrollable Worklist matching reference screenshot */}
        <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
            <div className="between" style={{ marginBottom: 8 }}>
              <strong style={{ fontSize: 13.5 }}>Registrations</strong>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>{worklist.length} {statusBtn.toLowerCase()}</span>
            </div>
            <select
              value={statusBtn}
              onChange={(e) => setStatusBtn(e.target.value)}
              style={{ width: '100%', marginBottom: 8 }}
            >
              <option value="Pending">All pending</option>
              <option value="All">All registrations</option>
              <option value="Saved">Saved</option>
              <option value="Verified">Verified</option>
              <option value="Approved">Approved</option>
            </select>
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
                <div>
                  <div className="between" style={{ marginBottom: 14 }}>
                    <div className="row">
                      <span style={{ fontSize: 12, color: 'var(--muted)' }}>Format:</span>
                      <div className="seg">
                        {(['A4', 'Half', 'Thermal'] as const).map((f) => (
                          <button key={f} type="button" className={reportFormat === f ? 'active' : ''} onClick={() => setReportFormat(f)}>
                            {f === 'Half' ? 'A4 Half' : f}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="row">
                      <button type="button" className="small" onClick={() => printSection('printable-report')}>Print Report</button>
                      <button
                        type="button"
                        className="small"
                        onClick={() => {
                          const msg = encodeURIComponent(`Lab Report Ready: ${detail.patient_name} (${detail.lab_number}) — Report No: ${detail.report_number}`);
                          window.open(`https://wa.me/?text=${msg}`, '_blank');
                        }}
                      >
                        WhatsApp Report
                      </button>
                      {detail.report_id && (
                        <button type="button" className="small primary" onClick={() => apiDownload(`/reports/${detail.report_id}/pdf`, `${detail.report_number}.pdf`)}>
                          <Download size={13} /> Download PDF
                        </button>
                      )}
                    </div>
                  </div>
                  <div style={{ background: 'var(--surface2)', padding: 20, borderRadius: 8 }}>
                    <div
                      id="printable-report"
                      style={{
                        background: '#fff',
                        color: '#111',
                        border: '1px solid #d4d9df',
                        borderRadius: 4,
                        boxShadow: '0 4px 18px rgba(0,0,0,0.08)',
                        padding: reportFormat === 'Thermal' ? 14 : 32,
                        maxWidth: reportFormat === 'Thermal' ? 340 : reportFormat === 'Half' ? 620 : 760,
                        margin: '0 auto',
                      }}
                    >
                      <div className="between" style={{ borderBottom: '1.5px solid #cbd5e1', paddingBottom: 10, marginBottom: 12 }}>
                        <div>
                          <div style={{ fontSize: reportFormat === 'Thermal' ? 14 : 18, fontWeight: 700, color: '#1f2430' }}>Lab Software Diagnostics</div>
                          <div style={{ fontSize: 11, color: '#6b7280' }}>Main Boulevard, Lahore · Tel: 042-3577-0000</div>
                        </div>
                        <div style={{ width: 34, height: 34, borderRadius: 6, background: '#1f2430', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
                          L
                        </div>
                      </div>

                      <div style={{ textAlign: 'center', fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', color: '#374151', marginBottom: 12 }}>
                        LABORATORY INVESTIGATION REPORT
                      </div>

                      <div style={{ background: '#f3f4f6', borderRadius: 6, padding: '10px 14px', marginBottom: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 16px', fontSize: 11.5 }}>
                        <div><span style={{ color: '#6b7280' }}>Patient:</span> <strong>{detail.patient_name}</strong></div>
                        <div><span style={{ color: '#6b7280' }}>Lab No:</span> <strong>{detail.lab_number}</strong></div>
                        <div><span style={{ color: '#6b7280' }}>Age / Sex:</span> {detail.age_years || '—'} years / {detail.gender}</div>
                        <div><span style={{ color: '#6b7280' }}>MR Number:</span> {detail.mr_number}</div>
                        <div><span style={{ color: '#6b7280' }}>Referring Doctor:</span> {detail.doctor_name}</div>
                        <div><span style={{ color: '#6b7280' }}>Registered:</span> {formatDateTime(detail.registered_at)}</div>
                        <div><span style={{ color: '#6b7280' }}>Report No:</span> {detail.report_number}</div>
                        <div><span style={{ color: '#6b7280' }}>Status:</span> <strong>{detail.report_status}</strong></div>
                      </div>

                      {detail.tests.map((rt: any) => (
                        <div key={rt.registration_test_id} style={{ marginBottom: 16 }}>
                          <div style={{ background: '#e5e7eb', padding: '5px 10px', fontSize: 12, fontWeight: 700, color: '#1f2430', borderRadius: 3 }}>
                            {rt.test_name} ({rt.test_code})
                          </div>
                          <table style={{ marginTop: 4, fontSize: reportFormat === 'Thermal' ? 10.5 : 12, tableLayout: 'fixed', width: '100%' }}>
                            <thead>
                              <tr>
                                <th style={{ background: '#fff', fontSize: reportFormat === 'Thermal' ? 9.5 : 10.5, width: reportFormat === 'Thermal' ? '34%' : undefined }}>INVESTIGATION</th>
                                <th style={{ background: '#fff', fontSize: reportFormat === 'Thermal' ? 9.5 : 10.5, width: reportFormat === 'Thermal' ? '20%' : undefined }}>RESULT</th>
                                {reportFormat !== 'Thermal' && (
                                  <th style={{ background: '#fff', fontSize: 10.5 }}>FLAG</th>
                                )}
                                <th style={{ background: '#fff', fontSize: reportFormat === 'Thermal' ? 9.5 : 10.5, width: reportFormat === 'Thermal' ? '16%' : undefined }}>UNIT</th>
                                <th style={{ background: '#fff', fontSize: reportFormat === 'Thermal' ? 9.5 : 10.5, width: reportFormat === 'Thermal' ? '30%' : undefined }}>REFERENCE INTERVAL</th>
                              </tr>
                            </thead>
                            <tbody>
                              {rt.parameters.map((p: any) => {
                                const k = `${rt.registration_test_id}_${p.parameter_id}`;
                                const liveFlag = computeLiveFlag(p, values[k] ?? '') ?? p.flag;
                                return (
                                  <tr key={p.parameter_id}>
                                    <td style={{ wordBreak: 'break-word' }}>{p.name}</td>
                                    <td><strong>{values[k] || '—'}</strong></td>
                                    {reportFormat !== 'Thermal' && (
                                      <td>{liveFlag ? <FlagBadge flag={liveFlag} /> : ''}</td>
                                    )}
                                    <td style={{ color: '#6b7280', wordBreak: 'break-word' }}>{p.unit}</td>
                                    <td style={{ color: '#6b7280', wordBreak: 'break-word' }}>{p.normal_range_text}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                          {rt.parameters.some((p: any) => interps[`${rt.registration_test_id}_${p.parameter_id}`]) && (
                            <div style={{ marginTop: 6, fontSize: 11.5, color: '#374151', paddingLeft: 6 }}>
                              <strong>Interpretation:</strong>{' '}
                              {rt.parameters.map((p: any) => interps[`${rt.registration_test_id}_${p.parameter_id}`]).filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </div>
                      ))}

                      <div className="between" style={{ borderTop: '1px solid #d4d9df', paddingTop: 12, marginTop: 16, fontSize: 11, color: '#4b5563' }}>
                        <div>
                          <div><strong>Technical verification</strong></div>
                          <div>{detail.tests.some((t: any) => t.verified_at) ? 'Verified' : 'Pending'}</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div><strong>Consultant Pathologist</strong></div>
                          <div>Dr. Sana Tariq</div>
                        </div>
                      </div>

                      <div style={{ textAlign: 'center', marginTop: 14 }}>
                        <div style={{ height: 26, width: 150, margin: '0 auto 3px', background: 'repeating-linear-gradient(90deg,#111 0 2px,transparent 2px 4px,#111 4px 7px,transparent 7px 9px,#111 9px 10px,transparent 10px 13px)' }} />
                        <div style={{ fontFamily: 'monospace', fontSize: 10.5, letterSpacing: 1 }}>{detail.lab_number}</div>
                      </div>

                      <div style={{ textAlign: 'center', fontSize: 10, color: '#6b7280', marginTop: 10, borderTop: '1px solid #e5e7eb', paddingTop: 6 }}>
                        Result Entry Time: {detail.tests.map((t: any) => t.entered_at ? `${t.test_code}: ${formatDateTime(t.entered_at)}` : '').filter(Boolean).join(', ') || 'Pending'} · Report results must be correlated with clinical history.
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {wbTab === 'notes' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  {detail.tests.map((rt: any) => {
                    const firstParam = rt.parameters[0];
                    const k = firstParam ? `${rt.registration_test_id}_${firstParam.parameter_id}` : '';
                    const allOptions = [
                      ...configuredInterps.map((ci) => ci.text),
                      ...STANDARD_NOTES,
                    ];
                    return (
                      <div key={rt.registration_test_id} style={{ paddingBottom: 16, borderBottom: '1px solid var(--border)' }}>
                        <div className="between" style={{ marginBottom: 8 }}>
                          <strong style={{ fontSize: 14 }}>{rt.test_name}</strong>
                          {actions.edit_result && (
                            <button type="button" className="small primary" onClick={() => saveTest(rt)}>
                              Save {rt.test_code}
                            </button>
                          )}
                        </div>
                        <div className="row" style={{ marginBottom: 10 }}>
                          <select
                            value={pickedInterp[rt.registration_test_id] ?? ''}
                            onChange={(e) => setPickedInterp({ ...pickedInterp, [rt.registration_test_id]: e.target.value })}
                            style={{ flex: 1 }}
                          >
                            <option value="">Choose a configured interpretation</option>
                            {allOptions.map((txt, idx) => (
                              <option key={idx} value={txt}>{txt}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              const chosen = pickedInterp[rt.registration_test_id] || allOptions[0];
                              if (k && chosen) {
                                const prev = interps[k] ? `${interps[k]}\n` : '';
                                setInterps({ ...interps, [k]: `${prev}${chosen}` });
                                showToast('Interpretation template inserted');
                              }
                            }}
                          >
                            Insert template
                          </button>
                        </div>
                        <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>
                          Interpretation printed with this test
                        </label>
                        {firstParam && (
                          <textarea
                            rows={3}
                            value={interps[k] || ''}
                            onChange={(e) => setInterps({ ...interps, [k]: e.target.value })}
                            placeholder="Enter or insert the pathologist-approved text"
                            style={{ width: '100%' }}
                          />
                        )}
                        <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4 }}>
                          Add reusable interpretation text in MSDS → Interpretations.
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
                                    doTestAction(rt.registration_test_id, 'verify');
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
