import React, { useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { apiFetch, apiDownload, apiUpload } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import { RegistrationForm } from './RegistrationForm';
import { DatePresetFilter } from '../../components/ui/DatePresetFilter';
import { formatDateTime, formatMoney, printSection, exportToXlsx } from '../../utils/lab';

export const PatientModule: React.FC = () => {
  const { activeSub, navigate, highlightedPatientId, setHighlightedPatientId, showToast } = useAppStore();
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [docPatients, setDocPatients] = useState<any[] | null>(null);
  const [selectedDocName, setSelectedDocName] = useState('');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showPopup, setShowPopup] = useState(false);
  const [editRegData, setEditRegData] = useState<any>(null);
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  const [patientDetail, setPatientDetail] = useState<any>(null);
  const [docSearch, setDocSearch] = useState('');
  const [docModal, setDocModal] = useState<{ mode: 'add' | 'edit'; id?: number; name: string; specialization: string; clinic: string; contact: string; share_pct: string } | null>(null);
  const [deleteDocModal, setDeleteDocModal] = useState<{ id: number; name: string } | null>(null);
  const [editPatientModal, setEditPatientModal] = useState<{
    id: number; name: string; father_name: string; mobile: string; age_years: string;
    gender: string; cnic: string; address: string; blood_group: string; ghcc_number: string;
    invoices?: any[];
  } | null>(null);
  const [deletePatientModal, setDeletePatientModal] = useState<{ id: number; name: string; mr_number: string; error?: string } | null>(null);
  const [rejectSampleModal, setRejectSampleModal] = useState<{ sampleId: number; reason: string } | null>(null);
  const [doctorPortal, setDoctorPortal] = useState<any>(null);
  const [docPortalTab, setDocPortalTab] = useState<'samples' | 'profit'>('samples');

  const openPatientProfile = async (p: any) => {
    setSelectedPatient(p);
    try {
      const det = await apiFetch<any>(`/patients/${p.id}`);
      setPatientDetail(det);
    } catch {
      setPatientDetail(null);
    }
  };

  const STEPS = [
    'Registered',
    'Sample Collected',
    'Received at Lab',
    'Results Entered',
    'Report Released',
  ];

  const loadPatients = async (q = search, df = dateFrom, dt = dateTo) => {
    const qs = new URLSearchParams();
    if (q) qs.set('search', q);
    if (df) qs.set('date_from', df);
    if (dt) qs.set('date_to', dt);
    const s = qs.toString();
    const res = await apiFetch<any[]>(`/patients${s ? `?${s}` : ''}`);
    setPatients(res);
    if (highlightedPatientId) {
      const found = res.find((p) => p.id === highlightedPatientId);
      if (found) openPatientProfile(found);
    }
  };

  const loadDoctors = async () => {
    const res = await apiFetch<any[]>('/doctors');
    setDoctors(res);
  };

  useEffect(() => {
    if (activeSub === 'list') loadPatients();
    if (activeSub === 'doctors') loadDoctors();
    if (activeSub === 'doctor-portal') apiFetch<any>('/doctor/portal').then(setDoctorPortal).catch(() => {});
  }, [activeSub]);

  if (activeSub === 'doctor-portal') {
    const vis = doctorPortal?.visibility || { show_profit: true, show_payments: true, show_samples: true };
    const sum = doctorPortal?.summary || {};
    return (
      <div>
        <h1>Doctor Portal {doctorPortal?.doctor ? `— ${doctorPortal.doctor.name}` : ''}</h1>
        <div className="sub">
          Referred samples tracking, profit commission &amp; payment balance (visibility controlled by Lab Admin)
        </div>
        <div className="kpis">
          <div className="kpi-card shade-1"><div><div className="kpi-lbl">Total Referred Patients</div><div className="kpi-num">{sum.total_referrals ?? 0}</div></div></div>
          {vis.show_profit && (
            <div className="kpi-card shade-2"><div><div className="kpi-lbl">Total Profit Earned</div><div className="kpi-num">{formatMoney(sum.total_earned || 0)}</div></div></div>
          )}
          {vis.show_profit && vis.show_payments && (
            <>
              <div className="kpi-card shade-3"><div><div className="kpi-lbl">Paid Commission</div><div className="kpi-num">{formatMoney(sum.total_paid || 0)}</div></div></div>
              <div className="kpi-card shade-4"><div><div className="kpi-lbl">Remaining Balance</div><div className="kpi-num">{formatMoney(sum.remaining_balance || 0)}</div></div></div>
            </>
          )}
        </div>

        <div className="row" style={{ gap: 8, marginBottom: 12 }}>
          {vis.show_samples && (
            <button type="button" className={docPortalTab === 'samples' ? 'primary' : ''} onClick={() => setDocPortalTab('samples')}>
              My Referred Samples ({(doctorPortal?.samples || []).length})
            </button>
          )}
          {vis.show_profit && (
            <button type="button" className={docPortalTab === 'profit' ? 'primary' : ''} onClick={() => setDocPortalTab('profit')}>
              Profit &amp; Payment Ledger ({(doctorPortal?.profit_ledger || []).length})
            </button>
          )}
        </div>

        {docPortalTab === 'samples' && vis.show_samples && (
          <div className="panel">
            <table>
              <thead>
                <tr>
                  <th>Lab No</th>
                  <th>Patient</th>
                  <th>Tests</th>
                  <th>Sample Status</th>
                  <th>Result Status</th>
                  {vis.show_payments && <th className="num-col">Net / Paid / Bal</th>}
                </tr>
              </thead>
              <tbody>
                {(doctorPortal?.samples || []).map((s: any) => (
                  <tr key={s.registration_id}>
                    <td><code><strong>{s.lab_number}</strong></code></td>
                    <td>{s.patient_name} ({s.mr_number})</td>
                    <td>{s.tests}</td>
                    <td><span className="tag blue">{s.sample_status}</span></td>
                    <td><span className="tag amber">{s.result_status}</span></td>
                    {vis.show_payments && (
                      <td className="num-col">
                        {formatMoney(s.total_amount || 0)} / {formatMoney(s.paid_amount || 0)} / <strong>{formatMoney(s.balance || 0)}</strong>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {docPortalTab === 'profit' && vis.show_profit && (
          <div className="panel">
            <table>
              <thead><tr><th>Date</th><th>Reg #</th><th className="num-col">Gross</th><th className="num-col">Share %</th><th className="num-col">Profit</th><th>Status</th></tr></thead>
              <tbody>
                {(doctorPortal?.profit_ledger || []).map((lg: any) => (
                  <tr key={lg.id}>
                    <td>{formatDateTime(lg.created_at)}</td>
                    <td>#{lg.registration_id}</td>
                    <td className="num-col">{formatMoney(lg.gross_amount)}</td>
                    <td className="num-col">{lg.share_pct}%</td>
                    <td className="num-col"><strong>{formatMoney(lg.profit_amount)}</strong></td>
                    <td><span className={`tag ${lg.status === 'Paid' ? 'green' : 'amber'}`}>{lg.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  if (activeSub === 'new') {
    return (
      <div>
        <h1>New Registration</h1>
        <div className="sub">Single-view registration — patient, referral, tests and payment</div>
        <RegistrationForm
          onSuccess={(res) => {
            setHighlightedPatientId(res.patient_id);
            showToast(`Registered ${res.lab_number}`);
            navigate('patient', 'list');
          }}
        />
      </div>
    );
  }

  if (activeSub === 'doctors') {
    const filteredDocs = doctors.filter(
      (d) =>
        !docSearch ||
        d.name.toLowerCase().includes(docSearch.toLowerCase()) ||
        (d.specialization || '').toLowerCase().includes(docSearch.toLowerCase()) ||
        (d.clinic || '').toLowerCase().includes(docSearch.toLowerCase())
    );
    return (
      <div>
        <div className="between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Doctors</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Referring doctors, specializations and doctor-wise patient list</div>
          </div>
          <button
            type="button"
            className="primary"
            onClick={() => setDocModal({ mode: 'add', name: '', specialization: 'General Physician', clinic: '', contact: '', share_pct: '10' })}
          >
            + Add Doctor
          </button>
        </div>
        <div className="panel">
          <div className="between" style={{ marginBottom: 12 }}>
            <input
              value={docSearch}
              onChange={(e) => setDocSearch(e.target.value)}
              placeholder="Search doctor by name, specialization, or clinic..."
              style={{ flex: 1, minWidth: 220 }}
            />
            <DatePresetFilter onApply={() => loadDoctors()} />
          </div>
          <table>
            <thead>
              <tr>
                <th>Doctor Name</th>
                <th>Specialization</th>
                <th>Clinic</th>
                <th>Contact</th>
                <th className="num-col">Share %</th>
                <th className="num-col">Patients</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredDocs.map((d) => (
                <tr key={d.id}>
                  <td><strong>{d.name}</strong></td>
                  <td>{d.specialization || '—'}</td>
                  <td>{d.clinic || '—'}</td>
                  <td>{d.contact || '—'}</td>
                  <td className="num-col">{d.share_pct}%</td>
                  <td className="num-col">{d.patient_count}</td>
                  <td>
                    <div className="row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="small primary"
                        onClick={async () => {
                          const rows = await apiFetch<any[]>(`/doctors/${d.id}/patients`);
                          setSelectedDocName(d.name);
                          setDocPatients(rows);
                        }}
                      >
                        View Patients
                      </button>
                      <button
                        type="button"
                        className="small"
                        onClick={() =>
                          setDocModal({
                            mode: 'edit',
                            id: d.id,
                            name: d.name || '',
                            specialization: d.specialization || '',
                            clinic: d.clinic || '',
                            contact: d.contact || '',
                            share_pct: String(d.share_pct ?? 10),
                          })
                        }
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="small danger"
                        onClick={() => setDeleteDocModal({ id: d.id, name: d.name })}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {docPatients && (
          <div className="panel">
            <div className="between" style={{ marginBottom: 10 }}>
              <h2 style={{ margin: 0 }}>Patients Referred by {selectedDocName}</h2>
              <button type="button" className="small" onClick={() => setDocPatients(null)}>Close</button>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Lab No</th>
                  <th>MR No</th>
                  <th>Patient</th>
                  <th>Tests</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {docPatients.map((r) => (
                  <tr key={r.registration_id}>
                    <td><strong>{r.lab_number}</strong></td>
                    <td>{r.mr_number}</td>
                    <td>{r.patient_name}</td>
                    <td>{r.tests.join(', ')}</td>
                    <td><span className="tag blue">{r.status}</span></td>
                    <td>{formatDateTime(r.registered_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {docModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 480 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>{docModal.mode === 'add' ? 'Add Referring Doctor' : 'Edit Doctor'}</h2>
                <button type="button" className="small" onClick={() => setDocModal(null)}>Close</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!docModal.name.trim()) return;
                  try {
                    const body = {
                      name: docModal.name.trim(),
                      specialization: docModal.specialization.trim(),
                      clinic: docModal.clinic.trim(),
                      contact: docModal.contact.trim(),
                      share_pct: Math.max(0, Number(docModal.share_pct) || 0),
                    };
                    if (docModal.mode === 'add') {
                      await apiFetch('/doctors', { method: 'POST', body: JSON.stringify(body) });
                      showToast(`Doctor '${body.name}' added`);
                    } else {
                      await apiFetch(`/doctors/${docModal.id}`, { method: 'PUT', body: JSON.stringify(body) });
                      showToast('Doctor updated');
                    }
                    setDocModal(null);
                    loadDoctors();
                  } catch (err: any) {
                    showToast(err.message || 'Failed to save doctor');
                  }
                }}
              >
                <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label style={{ gridColumn: '1 / -1' }}>
                    Doctor Name *
                    <input value={docModal.name} onChange={(e) => setDocModal({ ...docModal, name: e.target.value })} placeholder="Dr. Kamran Ali" required />
                  </label>
                  <label>
                    Specialization
                    <input value={docModal.specialization} onChange={(e) => setDocModal({ ...docModal, specialization: e.target.value })} placeholder="General Physician" />
                  </label>
                  <label>
                    Share %
                    <input type="number" min={0} max={100} step="0.5" value={docModal.share_pct} onChange={(e) => setDocModal({ ...docModal, share_pct: e.target.value })} />
                  </label>
                  <label>
                    Clinic / Hospital
                    <input value={docModal.clinic} onChange={(e) => setDocModal({ ...docModal, clinic: e.target.value })} />
                  </label>
                  <label>
                    Contact / Phone
                    <input value={docModal.contact} onChange={(e) => setDocModal({ ...docModal, contact: e.target.value })} />
                  </label>
                </div>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setDocModal(null)}>Cancel</button>
                  <button type="submit" className="primary">{docModal.mode === 'add' ? 'Add Doctor' : 'Save Changes'}</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {deleteDocModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 420 }}>
              <h2 style={{ marginTop: 0 }}>Confirm Delete Doctor</h2>
              <p>Are you sure you want to delete <strong>{deleteDocModal.name}</strong>?</p>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" onClick={() => setDeleteDocModal(null)}>Cancel</button>
                <button
                  type="button"
                  className="danger"
                  onClick={async () => {
                    try {
                      await apiFetch(`/doctors/${deleteDocModal.id}`, { method: 'DELETE' });
                      showToast('Doctor deleted');
                      setDeleteDocModal(null);
                      loadDoctors();
                    } catch (err: any) {
                      showToast(err.message || 'Cannot delete doctor');
                    }
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Default: Patient List
  return (
    <div>
      <div className="between" style={{ marginBottom: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>Patient List</h1>
          <div className="sub" style={{ marginBottom: 0 }}>All registered patients scoped to your center</div>
        </div>
        <div className="row">
          <button type="button" onClick={() => apiDownload('/patients/import-template', 'patients-import-template.xlsx')}>
            Template (.xlsx)
          </button>
          <label
            style={{
              minHeight: 36,
              padding: '0 14px',
              borderRadius: 6,
              border: '1px solid var(--border2)',
              background: 'var(--surface)',
              display: 'inline-flex',
              alignItems: 'center',
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: 500,
            }}
          >
            Bulk Upload (.xlsx)
            <input
              type="file"
              accept=".xlsx"
              style={{ display: 'none' }}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const res = await apiUpload('/patients/import', f);
                  showToast(`Imported ${res.imported_count} patient(s)${res.failed_rows.length ? `, ${res.failed_rows.length} failed` : ''}`);
                  loadPatients();
                } catch (err: any) {
                  showToast(err.message);
                }
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => exportToXlsx(patients, 'patients-list.xlsx', 'Patients')}
          >
            Export Excel (.xlsx)
          </button>
          <button type="button" className="primary" onClick={() => setShowPopup(true)}>
            <Plus size={15} /> New Registration
          </button>
        </div>
      </div>

      <div className="panel">
        <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
          <div style={{ position: 'relative', flex: '1 1 260px' }}>
            <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--muted)' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                loadPatients(e.target.value, dateFrom, dateTo);
              }}
              placeholder="Search by Patient Name, MR No, CNIC, or Mobile..."
              style={{ width: '100%', paddingLeft: 32 }}
            />
          </div>
          <DatePresetFilter
            onApply={(from, to) => {
              setDateFrom(from);
              setDateTo(to);
              loadPatients(search, from, to);
            }}
          />
        </div>

        <table>
          <thead>
            <tr>
              <th>MR No</th>
              <th>Latest Lab No</th>
              <th>Patient Name</th>
              <th>Age / Gender</th>
              <th>Mobile</th>
              <th>Doctor / Panel</th>
              <th>CC</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {patients.map((p) => (
              <tr
                key={p.id}
                onClick={() => openPatientProfile(p)}
                style={{
                  cursor: 'pointer',
                  background:
                    selectedPatient?.id === p.id || highlightedPatientId === p.id
                      ? 'var(--accent-bg)'
                      : undefined,
                }}
              >
                <td><strong>{p.mr_number}</strong></td>
                <td>{p.lab_number || '—'}</td>
                <td><strong>{p.name}</strong></td>
                <td>{p.age_years || '—'} / {p.gender}</td>
                <td>{p.mobile}</td>
                <td>
                  {p.doctor_name}
                  {p.panel_name && <span className="tag blue" style={{ marginLeft: 6 }}>{p.panel_name}</span>}
                </td>
                <td>{p.location_name}</td>
                <td><span className="tag blue">{p.status}</span></td>
                <td onClick={(e) => e.stopPropagation()}>
                  <div className="row" style={{ gap: 6 }}>
                    <button type="button" className="small" onClick={() => openPatientProfile(p)}>Open</button>
                    <button
                      type="button"
                      className="small"
                      onClick={async () => {
                        try {
                          const det = await apiFetch<any>(`/patients/${p.id}`);
                          setEditRegData(det);
                          setShowPopup(true);
                        } catch (err: any) {
                          showToast(err.message || 'Failed to load registration details');
                        }
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="small danger"
                      onClick={() => setDeletePatientModal({ id: p.id, name: p.name, mr_number: p.mr_number })}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Slide-Over Details Drawer (matching reference screenshot) */}
      {selectedPatient && (
        <div
          className="modal-backdrop"
          style={{ justifyContent: 'flex-end', padding: 0 }}
          onClick={() => { setSelectedPatient(null); setPatientDetail(null); }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--surface)',
              width: 540,
              maxWidth: '100vw',
              height: '100vh',
              overflowY: 'auto',
              padding: 22,
              boxShadow: '-12px 0 36px rgba(0,0,0,0.18)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div className="between" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 17 }}>Registration details</h2>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>{selectedPatient.lab_number || selectedPatient.mr_number}</div>
              </div>
              <button type="button" className="small" onClick={() => { setSelectedPatient(null); setPatientDetail(null); }}>
                ✕
              </button>
            </div>

            <div className="between">
              <div className="row" style={{ gap: 10 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 8,
                    background: 'var(--surface2)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    color: 'var(--text)',
                  }}
                >
                  {selectedPatient.name.split(' ').map((x: string) => x[0]).join('').slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{selectedPatient.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                    {selectedPatient.mr_number} · {selectedPatient.age_years || '—'} years · {selectedPatient.gender}
                  </div>
                </div>
              </div>
              <span className="tag blue">{selectedPatient.status}</span>
            </div>

            {patientDetail && (
              <div style={{ background: 'var(--surface2)', borderRadius: 8, padding: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 12.5 }}>
                <div><span style={{ color: 'var(--muted)', display: 'block', fontSize: 11 }}>Registration / Lab No</span><strong>{selectedPatient.lab_number || '—'}</strong></div>
                <div><span style={{ color: 'var(--muted)', display: 'block', fontSize: 11 }}>Location</span><strong>{selectedPatient.location_name}</strong></div>
                <div><span style={{ color: 'var(--muted)', display: 'block', fontSize: 11 }}>Referring doctor</span><strong>{patientDetail.doctor_name || 'Walk-in'}</strong></div>
                <div><span style={{ color: 'var(--muted)', display: 'block', fontSize: 11 }}>Priority</span><strong>{patientDetail.registrations?.[0]?.priority || 'Routine'}</strong></div>
                <div><span style={{ color: 'var(--muted)', display: 'block', fontSize: 11 }}>Mobile / CNIC</span><strong>{patientDetail.mobile} {patientDetail.cnic ? `· ${patientDetail.cnic}` : ''}</strong></div>
                <div><span style={{ color: 'var(--muted)', display: 'block', fontSize: 11 }}>Panel / Blood Group</span><strong>{patientDetail.panel_name || 'Self'} · {patientDetail.blood_group || '—'}</strong></div>
              </div>
            )}

            {patientDetail?.registrations?.[0] && (
              <div>
                <div className="between" style={{ marginBottom: 6 }}>
                  <strong style={{ fontSize: 13 }}>Registered tests</strong>
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                    {(patientDetail.registrations[0].test_items || []).length} tests
                  </span>
                </div>
                <div style={{ borderTop: '1px solid var(--border)' }}>
                  {(patientDetail.registrations[0].test_items || []).map((ti: any, i: number) => (
                    <div key={i} className="between" style={{ padding: '7px 0', borderBottom: '1px solid var(--border)', fontSize: 12.5 }}>
                      <span>{ti.name}</span>
                      <span>{formatMoney(ti.rate)}</span>
                    </div>
                  ))}
                  {patientDetail.registrations[0].invoice && (
                    <div style={{ paddingTop: 8, fontSize: 13 }}>
                      <div className="between">
                        <strong>Invoice total</strong>
                        <strong>{formatMoney(patientDetail.registrations[0].invoice.total)}</strong>
                      </div>
                      <div className="between" style={{ fontSize: 12, color: 'var(--muted)' }}>
                        <span>Paid · Balance: {formatMoney(patientDetail.registrations[0].invoice.balance)}</span>
                        <span>{formatMoney(patientDetail.registrations[0].invoice.paid)}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
              <div className="between" style={{ marginBottom: 10 }}>
                <h3 style={{ margin: 0 }}>Specimen journey</h3>
                <button type="button" className="small" onClick={() => printSection('printable-patient-label')}>
                  Print specimen label
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingLeft: 6 }}>
                {STEPS.map((label, idx) => {
                  const stepNum = idx + 1;
                  const currentStage = selectedPatient.stage || 1;
                  const isDone = currentStage > stepNum || (stepNum === 5 && currentStage === 5);
                  const isCurrent = currentStage === stepNum && stepNum < 5;
                  return (
                    <div key={label} className="row" style={{ gap: 10 }}>
                      <span
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: '50%',
                          background: isDone ? 'var(--green)' : isCurrent ? 'var(--accent)' : 'var(--border2)',
                          boxShadow: isCurrent ? '0 0 0 4px var(--accent-bg)' : undefined,
                          flexShrink: 0,
                        }}
                      />
                      <div style={{ flex: 1 }}>
                        <strong style={{ fontSize: 13, color: isDone || isCurrent ? 'var(--text)' : 'var(--muted)' }}>{label}</strong>
                      </div>
                      <span style={{ fontSize: 11.5, color: isDone ? 'var(--green)' : isCurrent ? 'var(--accent)' : 'var(--muted)' }}>
                        {isDone ? 'Completed' : isCurrent ? 'In Progress' : 'Pending'}
                      </span>
                    </div>
                  );
                })}
              </div>
              {patientDetail?.registrations?.[0]?.samples?.[0] && (
                <div style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="small danger"
                    onClick={() =>
                      setRejectSampleModal({
                        sampleId: patientDetail.registrations[0].samples[0].id,
                        reason: 'Hemolyzed',
                      })
                    }
                  >
                    Reject specimen
                  </button>
                </div>
              )}
            </div>

            {/* Dedicated Clean Printable Receipt & Specimen Labels (hidden on screen, shown on print) */}
            <div style={{ position: 'fixed', left: -9999, top: -9999, pointerEvents: 'none' }}>
              <div id="printable-patient-receipt" style={{ width: 420, padding: 20, background: '#fff', color: '#111', fontFamily: 'Inter, Arial, sans-serif' }}>
                <div style={{ borderBottom: '2px solid #111', paddingBottom: 8, marginBottom: 10 }}>
                  <strong style={{ fontSize: 16 }}>LAB SOFTWARE DIAGNOSTICS</strong>
                  <div style={{ fontSize: 11 }}>PATIENT RECEIPT / INVOICE · {selectedPatient.location_name}</div>
                </div>
                <div style={{ fontSize: 12, lineHeight: 1.6, marginBottom: 10 }}>
                  <div>Patient: <strong>{selectedPatient.name}</strong> ({selectedPatient.age_years || '—'}y / {selectedPatient.gender})</div>
                  <div>MR No: <strong>{selectedPatient.mr_number}</strong> · Lab No: <strong>{selectedPatient.lab_number || '—'}</strong></div>
                  <div>Doctor: {patientDetail?.doctor_name || 'Walk-in'} · Mobile: {selectedPatient.mobile}</div>
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, marginBottom: 10 }}>
                  <thead><tr><th style={{ textAlign: 'left', borderBottom: '1px solid #111', padding: 4 }}>Tests</th><th style={{ textAlign: 'right', borderBottom: '1px solid #111', padding: 4 }}>Status</th></tr></thead>
                  <tbody>
                    {(patientDetail?.registrations || []).slice(0, 1).map((r: any) => (
                      <tr key={r.id}><td style={{ padding: 4 }}>{(r.tests || []).join(', ')}</td><td style={{ textAlign: 'right', padding: 4 }}>{r.status}</td></tr>
                    ))}
                  </tbody>
                </table>
                <svg viewBox="0 0 220 28" style={{ width: 180, height: 28, display: 'block', margin: '8px auto 2px' }}>
                  {[0,4,9,13,18,22,27,31,37,42,46,51,56,60,65,70,74,79,84,89,93,98,103,108,112,117,122,127,131,136,141,146,150,155,160,165,169,174,179,184,188,193,198,203,207,212].map((x, idx) => (
                    <rect key={idx} x={x} y={0} width={idx % 3 === 0 ? 3 : idx % 2 === 0 ? 2 : 1.5} height={28} fill="#111" />
                  ))}
                </svg>
                <div style={{ textAlign: 'center', fontFamily: 'monospace', fontSize: 11 }}>{selectedPatient.lab_number || selectedPatient.mr_number}</div>
              </div>

              <div
                id="printable-patient-label"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '250px 250px',
                  gap: 12,
                  background: '#fff',
                  padding: 12,
                  alignItems: 'start',
                }}
              >
                {(patientDetail?.registrations?.[0]?.samples?.length
                  ? patientDetail.registrations[0].samples
                  : [{ id: 0, sample_type: 'Serum', container: 'Standard', barcode: selectedPatient.lab_number || selectedPatient.mr_number }]
                ).map((smp: any) => (
                  <div
                    key={smp.id}
                    style={{
                      width: 250,
                      padding: 10,
                      border: '1px solid #cbd5e1',
                      borderRadius: 4,
                      background: '#fff',
                      color: '#111',
                      fontFamily: 'Inter, Arial, sans-serif',
                      breakInside: 'avoid',
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 700 }}>
                      {selectedPatient.name} · {selectedPatient.age_years || '—'}y
                    </div>
                    <div style={{ fontSize: 11, color: '#4b5563', marginBottom: 4 }}>
                      {smp.sample_type} · {smp.container}
                    </div>
                    <svg viewBox="0 0 220 34" style={{ width: '100%', height: 34, display: 'block', margin: '4px 0' }}>
                      {[0,4,9,13,18,22,27,31,37,42,46,51,56,60,65,70,74,79,84,89,93,98,103,108,112,117,122,127,131,136,141,146,150,155,160,165,169,174,179,184,188,193,198,203,207,212].map((x, idx) => (
                        <rect key={idx} x={x} y={0} width={idx % 3 === 0 ? 3 : idx % 2 === 0 ? 2 : 1.5} height={34} fill="#111" />
                      ))}
                    </svg>
                    <div style={{ textAlign: 'center', fontFamily: 'monospace', fontSize: 10.5, fontWeight: 600 }}>
                      {smp.barcode} · {selectedPatient.mr_number}
                    </div>
                    <div style={{ textAlign: 'center', fontSize: 9, color: '#6b7280', marginTop: 2, letterSpacing: '0.06em' }}>
                      SPECIMEN LABEL
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="row" style={{ marginTop: 'auto', borderTop: '1px solid var(--border)', paddingTop: 12, justifyContent: 'space-between' }}>
              <div className="row">
                <button type="button" className="small" onClick={() => printSection('printable-patient-label')}>
                  Print Specimen Label
                </button>
                <button type="button" className="small" onClick={() => printSection('printable-patient-receipt')}>
                  Print Receipt
                </button>
                <button
                  type="button"
                  className="small"
                  onClick={() => {
                    const msg = encodeURIComponent(`Lab Receipt / Status for ${selectedPatient.name} (${selectedPatient.mr_number}, Lab: ${selectedPatient.lab_number || '—'})`);
                    window.open(`https://wa.me/?text=${msg}`, '_blank');
                  }}
                >
                  WhatsApp
                </button>
              </div>
              {patientDetail?.registrations?.[0] && (
                <button
                  type="button"
                  className="primary small"
                  onClick={() => {
                    useAppStore.getState().setSelectedRegistrationId(patientDetail.registrations[0].id);
                    setSelectedPatient(null);
                    navigate('results', 'entry');
                  }}
                >
                  Enter Results
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {showPopup && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>{editRegData ? `Edit Registration — ${editRegData.name} (${editRegData.mr_number})` : 'New Registration'}</h2>
              <button type="button" className="small" onClick={() => { setShowPopup(false); setEditRegData(null); }}>Close</button>
            </div>
            <RegistrationForm
              inModal
              initialEditData={editRegData}
              onSuccess={(res) => {
                setShowPopup(false);
                setEditRegData(null);
                setHighlightedPatientId(res.patient_id);
                showToast(res.updated ? `Updated ${res.lab_number}` : `Registered ${res.lab_number}`);
                loadPatients();
              }}
              onCancel={() => { setShowPopup(false); setEditRegData(null); }}
            />
          </div>
        </div>
      )}

      {editPatientModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 560 }}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Edit Patient</h2>
              <button type="button" className="small" onClick={() => setEditPatientModal(null)}>Close</button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!editPatientModal.name.trim()) return;
                try {
                  await apiFetch(`/patients/${editPatientModal.id}`, {
                    method: 'PUT',
                    body: JSON.stringify({
                      name: editPatientModal.name.trim(),
                      father_name: editPatientModal.father_name.trim(),
                      mobile: editPatientModal.mobile.trim(),
                      age_years: editPatientModal.age_years ? Number(editPatientModal.age_years) : undefined,
                      gender: editPatientModal.gender,
                      cnic: editPatientModal.cnic.trim(),
                      address: editPatientModal.address.trim(),
                      blood_group: editPatientModal.blood_group.trim(),
                      ghcc_number: editPatientModal.ghcc_number.trim(),
                    }),
                  });
                  showToast('Patient updated');
                  setEditPatientModal(null);
                  loadPatients();
                  if (selectedPatient?.id === editPatientModal.id) {
                    openPatientProfile({ ...selectedPatient, name: editPatientModal.name.trim(), mobile: editPatientModal.mobile.trim() });
                  }
                } catch (err: any) {
                  showToast(err.message || 'Failed to update patient');
                }
              }}
            >
              <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label>
                  Patient Name *
                  <input value={editPatientModal.name} onChange={(e) => setEditPatientModal({ ...editPatientModal, name: e.target.value })} required />
                </label>
                <label>
                  Father / Husband Name
                  <input value={editPatientModal.father_name} onChange={(e) => setEditPatientModal({ ...editPatientModal, father_name: e.target.value })} />
                </label>
                <label>
                  Mobile
                  <input value={editPatientModal.mobile} onChange={(e) => setEditPatientModal({ ...editPatientModal, mobile: e.target.value })} />
                </label>
                <label>
                  Age (Years)
                  <input type="number" min={0} max={150} value={editPatientModal.age_years} onChange={(e) => setEditPatientModal({ ...editPatientModal, age_years: e.target.value })} />
                </label>
                <label>
                  Gender
                  <select value={editPatientModal.gender} onChange={(e) => setEditPatientModal({ ...editPatientModal, gender: e.target.value })}>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </label>
                <label>
                  CNIC
                  <input value={editPatientModal.cnic} onChange={(e) => setEditPatientModal({ ...editPatientModal, cnic: e.target.value })} />
                </label>
                <label>
                  Blood Group
                  <input value={editPatientModal.blood_group} onChange={(e) => setEditPatientModal({ ...editPatientModal, blood_group: e.target.value })} />
                </label>
                <label>
                  GHCC Number
                  <input value={editPatientModal.ghcc_number} onChange={(e) => setEditPatientModal({ ...editPatientModal, ghcc_number: e.target.value })} />
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  Address
                  <input value={editPatientModal.address} onChange={(e) => setEditPatientModal({ ...editPatientModal, address: e.target.value })} />
                </label>
              </div>
              {editPatientModal.invoices && editPatientModal.invoices.length > 0 && (
                <div style={{ marginTop: 14, padding: 12, background: 'var(--surface2)', borderRadius: 8, border: '1px solid var(--border)' }}>
                  <div style={{ fontWeight: 600, fontSize: 12.5, marginBottom: 8 }}>Billing &amp; Refund Status</div>
                  {editPatientModal.invoices.map((inv: any) => (
                    <div key={inv.invoice_id} className="between" style={{ fontSize: 12.5, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                      <div>
                        <strong>{inv.invoice_number}</strong> ({inv.lab_number}) · Total: <strong>{formatMoney(inv.total)}</strong> · Paid: <strong>{formatMoney(inv.paid)}</strong> · Bal: <strong>{formatMoney(inv.balance)}</strong>
                      </div>
                      {Number(inv.paid) > 0 ? (
                        <button
                          type="button"
                          className="small danger"
                          onClick={async () => {
                            try {
                              await apiFetch(`/invoices/${inv.invoice_id}/refund`, { method: 'POST' });
                              showToast(`Refunded ${inv.invoice_number}`);
                              setEditPatientModal({
                                ...editPatientModal,
                                invoices: editPatientModal.invoices?.map((x) =>
                                  x.invoice_id === inv.invoice_id ? { ...x, paid: 0, balance: 0 } : x
                                ),
                              });
                              loadPatients();
                            } catch (err: any) {
                              showToast(err.message || 'Refund failed');
                            }
                          }}
                        >
                          Refund Paid Amount
                        </button>
                      ) : (
                        <span className="tag green">Refunded / Zero Paid</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setEditPatientModal(null)}>Cancel</button>
                <button type="submit" className="primary">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletePatientModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 460 }}>
            <h2 style={{ marginTop: 0 }}>Delete Patient</h2>
            <p>
              Are you sure you want to delete <strong>{deletePatientModal.name}</strong> ({deletePatientModal.mr_number})?
            </p>
            {deletePatientModal.error && (
              <div
                style={{
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#b91c1c',
                  padding: '10px 12px',
                  borderRadius: 6,
                  marginBottom: 12,
                  fontSize: 13,
                  fontWeight: 500,
                }}
              >
                {deletePatientModal.error}
              </div>
            )}
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => setDeletePatientModal(null)}>Close</button>
              <button
                type="button"
                className="danger"
                onClick={async () => {
                  try {
                    await apiFetch(`/patients/${deletePatientModal.id}`, { method: 'DELETE' });
                    showToast('Patient deleted');
                    if (selectedPatient?.id === deletePatientModal.id) setSelectedPatient(null);
                    setDeletePatientModal(null);
                    loadPatients();
                  } catch (err: any) {
                    const msg = err.message || 'Cannot delete patient';
                    setDeletePatientModal({ ...deletePatientModal, error: msg });
                    showToast(msg);
                  }
                }}
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectSampleModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 440 }}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Reject Specimen</h2>
              <button type="button" className="small" onClick={() => setRejectSampleModal(null)}>Close</button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!rejectSampleModal.reason.trim()) return;
                try {
                  await apiFetch(`/samples/${rejectSampleModal.sampleId}/reject`, {
                    method: 'POST',
                    body: JSON.stringify({ reason: rejectSampleModal.reason.trim() }),
                  });
                  showToast('Specimen rejected');
                  setRejectSampleModal(null);
                  openPatientProfile(selectedPatient);
                } catch (err: any) {
                  showToast(err.message || 'Failed to reject specimen');
                }
              }}
            >
              <label>
                Rejection Reason *
                <input
                  value={rejectSampleModal.reason}
                  onChange={(e) => setRejectSampleModal({ ...rejectSampleModal, reason: e.target.value })}
                  placeholder="e.g. Hemolyzed, Insufficient Sample"
                  required
                />
              </label>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setRejectSampleModal(null)}>Cancel</button>
                <button type="submit" className="danger">Reject Specimen</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
