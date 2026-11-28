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
  const [showPopup, setShowPopup] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  const [patientDetail, setPatientDetail] = useState<any>(null);
  const [docSearch, setDocSearch] = useState('');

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

  const loadPatients = async (q = search) => {
    const res = await apiFetch<any[]>(`/patients${q ? `?search=${encodeURIComponent(q)}` : ''}`);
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
  }, [activeSub]);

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
            onClick={async () => {
              const name = prompt('Doctor Name (e.g. Dr. Kamran Ali):');
              if (!name) return;
              const specialization = prompt('Specialization (e.g. Medicine):', 'General Physician') || '';
              const clinic = prompt('Clinic / Hospital:', '') || '';
              const contact = prompt('Contact / Phone:', '') || '';
              const share_pct = Number(prompt('Share %:', '10') || '10');
              await apiFetch('/doctors', {
                method: 'POST',
                body: JSON.stringify({ name, specialization, clinic, contact, share_pct }),
              });
              showToast(`Doctor '${name}' added`);
              loadDoctors();
            }}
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
                        onClick={async () => {
                          const name = prompt('Doctor Name:', d.name);
                          if (!name) return;
                          const specialization = prompt('Specialization:', d.specialization || '') || '';
                          const share_pct = Number(prompt('Share %:', String(d.share_pct)) || d.share_pct);
                          await apiFetch(`/doctors/${d.id}`, {
                            method: 'PUT',
                            body: JSON.stringify({ name, specialization, clinic: d.clinic, contact: d.contact, share_pct }),
                          });
                          showToast('Doctor updated');
                          loadDoctors();
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="small danger"
                        onClick={async () => {
                          if (!confirm(`Delete ${d.name}?`)) return;
                          await apiFetch(`/doctors/${d.id}`, { method: 'DELETE' });
                          showToast('Doctor deleted');
                          loadDoctors();
                        }}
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
        <div className="row" style={{ marginBottom: 12 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--muted)' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                loadPatients(e.target.value);
              }}
              placeholder="Search by MR No, Name, CNIC, or Mobile..."
              style={{ width: '100%', paddingLeft: 32 }}
            />
          </div>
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
              <th>Center</th>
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
                        const name = prompt('Patient Name:', p.name);
                        if (!name) return;
                        const mobile = prompt('Mobile:', p.mobile || '') || p.mobile;
                        await apiFetch(`/patients/${p.id}`, {
                          method: 'PUT',
                          body: JSON.stringify({ name, mobile }),
                        });
                        showToast('Patient updated');
                        loadPatients();
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="small danger"
                      onClick={async () => {
                        if (!confirm(`Delete patient ${p.name}?`)) return;
                        await apiFetch(`/patients/${p.id}`, { method: 'DELETE' });
                        showToast('Patient deleted');
                        if (selectedPatient?.id === p.id) setSelectedPatient(null);
                        loadPatients();
                      }}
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
                    onClick={async () => {
                      const smpId = patientDetail.registrations[0].samples[0].id;
                      const reason = prompt('Reject specimen reason (e.g. Hemolyzed, Insufficient Sample):', 'Hemolyzed');
                      if (!reason) return;
                      await apiFetch(`/samples/${smpId}/reject`, {
                        method: 'POST',
                        body: JSON.stringify({ reason }),
                      });
                      showToast('Specimen rejected');
                      openPatientProfile(selectedPatient);
                    }}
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
              <h2 style={{ margin: 0 }}>New Registration</h2>
              <button type="button" className="small" onClick={() => setShowPopup(false)}>Close</button>
            </div>
            <RegistrationForm
              onSuccess={(res) => {
                setShowPopup(false);
                setHighlightedPatientId(res.patient_id);
                showToast(`Registered ${res.lab_number}`);
                loadPatients();
              }}
              onCancel={() => setShowPopup(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
};
