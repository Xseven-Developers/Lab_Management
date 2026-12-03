import React, { useEffect, useState } from 'react';
import { apiFetch, apiDownload } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import { TestSearchAdd, TestOption } from '../../components/ui/TestSearchAdd';
import { exportToXlsx, formatMoney, formatDateTime, printSection } from '../../utils/lab';

export const SamplesModule: React.FC = () => {
  const { activeSub, showToast } = useAppStore();
  const [samples, setSamples] = useState<any[]>([]);
  const [homeVisits, setHomeVisits] = useState<any[]>([]);
  const [camps, setCamps] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [boardView, setBoardView] = useState(false);
  const [campTestQuery, setCampTestQuery] = useState('');
  const [deleteCampModal, setDeleteCampModal] = useState<{ id: number; name: string } | null>(null);

  // Home collection modal
  const [showHC, setShowHC] = useState(false);
  const [hcName, setHcName] = useState('');
  const [hcMobile, setHcMobile] = useState('');
  const [hcAddress, setHcAddress] = useState('');
  const [hcCollector, setHcCollector] = useState('Bilal Ahmed');
  const [billers, setBillers] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('hc_billers');
      return saved ? JSON.parse(saved) : ['Bilal Ahmed', 'Usman Tariq', 'Hamza Khan'];
    } catch {
      return ['Bilal Ahmed', 'Usman Tariq', 'Hamza Khan'];
    }
  });
  const [hcTests, setHcTests] = useState('CBC, RBS');
  const [hcAmount, setHcAmount] = useState('850');
  const [allTests, setAllTests] = useState<TestOption[]>([]);
  const [hcSelectedTests, setHcSelectedTests] = useState<TestOption[]>([]);
  const [selectedCamp, setSelectedCamp] = useState<any>(null);

  // New / Edit Camp modal
  const [showCamp, setShowCamp] = useState(false);
  const [editCampId, setEditCampId] = useState<number | null>(null);
  const [campName, setCampName] = useState('');
  const [campDate, setCampDate] = useState(new Date().toISOString().slice(0, 10));
  const [campVenue, setCampVenue] = useState('');
  const [campStaff, setCampStaff] = useState('');
  const [campExpenses, setCampExpenses] = useState('0');
  const [campStatus, setCampStatus] = useState('Active');
  const [campTests, setCampTests] = useState<{ test_id: number; code: string; name: string; base_rate: number; rate: number }[]>([]);
  const [campDiscPct, setCampDiscPct] = useState('20');

  const loadSamples = async (overrideStatus?: string) => {
    const st = overrideStatus ?? statusFilter;
    const res = await apiFetch<any[]>(
      `/samples?status=${encodeURIComponent(st)}${search ? `&search=${encodeURIComponent(search)}` : ''}`
    );
    setSamples(res);
  };

  useEffect(() => {
    if (activeSub === 'tracking' || activeSub === 'labels') loadSamples();
    if (activeSub === 'home') {
      apiFetch<any[]>('/samples/home-collections').then(setHomeVisits);
      apiFetch<TestOption[]>('/msds/tests').then(setAllTests);
    }
    if (activeSub === 'camps') {
      apiFetch<any[]>('/samples/camps').then(setCamps);
      apiFetch<TestOption[]>('/msds/tests').then(setAllTests);
    }
  }, [activeSub, statusFilter]);

  const updateStatus = async (id: number, st: string) => {
    await apiFetch(`/samples/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: st }),
    });
    showToast(`Sample updated to ${st}`);
    loadSamples();
  };

  const [rejectTargetId, setRejectTargetId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('Hemolyzed');
  const [showBillerModal, setShowBillerModal] = useState(false);
  const [newBillerName, setNewBillerName] = useState('');

  const rejectSample = (id: number) => {
    setRejectTargetId(id);
    setRejectReason('Hemolyzed');
  };

  if (activeSub === 'home') {
    return (
      <div>
        <div className="between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Home Collection (Lab-Managed)</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Assign collector, record collected samples and cash</div>
          </div>
          <div className="row">
            <button type="button" onClick={() => exportToXlsx(homeVisits, 'home-collections.xlsx', 'HomeCollection')}>
              Export Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={() => {
                setNewBillerName('');
                setShowBillerModal(true);
              }}
            >
              + Add Biller
            </button>
            <button type="button" className="primary" onClick={() => setShowHC(true)}>
              + Book Home Visit
            </button>
          </div>
        </div>
        <div className="panel">
          <table>
            <thead>
              <tr>
                <th>Patient</th>
                <th>Mobile</th>
                <th>Address</th>
                <th>Collector</th>
                <th>Tests</th>
                <th className="num-col">Amount</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {homeVisits.map((h) => (
                <tr key={h.id}>
                  <td><strong>{h.patient_name}</strong></td>
                  <td>{h.mobile}</td>
                  <td>{h.address}</td>
                  <td>{h.collector_name || 'Unassigned'}</td>
                  <td>{h.tests_summary || '—'}</td>
                  <td className="num-col">{formatMoney(h.amount_collected)}</td>
                  <td><span className={`tag ${h.status === 'Collected' ? 'green' : 'blue'}`}>{h.status}</span></td>
                  <td>
                    <div className="row" style={{ gap: 6 }}>
                      {h.status !== 'Collected' && (
                        <button
                          type="button"
                          className="small primary"
                          onClick={async () => {
                            await apiFetch(`/samples/home-collections/${h.id}?status=Collected`, { method: 'PATCH' });
                            showToast('Visit marked Collected');
                            apiFetch<any[]>('/samples/home-collections').then(setHomeVisits);
                          }}
                        >
                          Mark Collected
                        </button>
                      )}
                      <button
                        type="button"
                        className="small danger"
                        onClick={async () => {
                          await apiFetch(`/samples/home-collections/${h.id}`, { method: 'DELETE' });
                          showToast('Visit deleted');
                          apiFetch<any[]>('/samples/home-collections').then(setHomeVisits);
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

        {showHC && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 680 }}>
              <div className="between" style={{ marginBottom: 10 }}>
                <h2 style={{ margin: 0 }}>Book Home Collection (Lab-Managed)</h2>
                <button type="button" className="small" onClick={() => setShowHC(false)}>Close</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="grid2">
                  <input placeholder="Patient Name *" value={hcName} onChange={(e) => setHcName(e.target.value)} />
                  <input placeholder="Mobile *" value={hcMobile} onChange={(e) => setHcMobile(e.target.value)} />
                </div>
                <input placeholder="Address *" value={hcAddress} onChange={(e) => setHcAddress(e.target.value)} />
                <div className="grid2">
                  <div>
                    <label style={{ fontSize: 12, color: 'var(--muted)' }}>Biller / Collector</label>
                    <select value={hcCollector} onChange={(e) => setHcCollector(e.target.value)} style={{ width: '100%' }}>
                      {billers.map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: 12, color: 'var(--muted)' }}>Amount Collected (Rs)</label>
                    <input type="number" placeholder="Amount Collected (Rs)" value={hcAmount} onChange={(e) => setHcAmount(e.target.value)} style={{ width: '100%' }} />
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Search & Select Tests (↑↓ + Enter or click)</label>
                  <TestSearchAdd
                    allTests={allTests}
                    selectedTests={hcSelectedTests}
                    onAdd={(t) => {
                      const next = [...hcSelectedTests, t];
                      setHcSelectedTests(next);
                      setHcTests(next.map((x) => x.code).join(', '));
                      setHcAmount(String(next.reduce((s, x) => s + Number(x.base_rate), 0)));
                    }}
                    onRemove={(id) => {
                      const next = hcSelectedTests.filter((x) => x.id !== id);
                      setHcSelectedTests(next);
                      setHcTests(next.map((x) => x.code).join(', '));
                      setHcAmount(String(next.reduce((s, x) => s + Number(x.base_rate), 0)));
                    }}
                  />
                </div>
                <div className="row" style={{ justifyContent: 'flex-end' }}>
                  <button type="button" onClick={() => setShowHC(false)}>Cancel</button>
                  <button
                    type="button"
                    className="primary"
                    onClick={async () => {
                      await apiFetch('/samples/home-collections', {
                        method: 'POST',
                        body: JSON.stringify({
                          patient_name: hcName,
                          mobile: hcMobile,
                          address: hcAddress,
                          collector_name: hcCollector,
                          tests_summary: hcTests,
                          amount_collected: Number(hcAmount) || 0,
                        }),
                      });
                      setShowHC(false);
                      setHcSelectedTests([]);
                      showToast('Home visit saved');
                      apiFetch<any[]>('/samples/home-collections').then(setHomeVisits);
                    }}
                  >
                    Save Visit
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {showBillerModal && (
          <div className="modal-backdrop" onClick={() => setShowBillerModal(false)}>
            <div className="modal-card" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ margin: '0 0 10px' }}>Add Biller / Collector</h3>
              <input
                value={newBillerName}
                onChange={(e) => setNewBillerName(e.target.value)}
                placeholder="Enter Biller / Collector Name *"
                style={{ width: '100%' }}
                autoFocus
              />
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setShowBillerModal(false)}>Cancel</button>
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    if (!newBillerName.trim()) { showToast('Name is required'); return; }
                    const next = [...new Set([...billers, newBillerName.trim()])];
                    setBillers(next);
                    setHcCollector(newBillerName.trim());
                    localStorage.setItem('hc_billers', JSON.stringify(next));
                    setShowBillerModal(false);
                    showToast(`Biller '${newBillerName.trim()}' added`);
                  }}
                >
                  Save Biller
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeSub === 'camps') {
    return (
      <div>
        <div className="between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Camps</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Camp entries, camp rate lists and one-click Excel (.xlsx) exports</div>
          </div>
          <button
            type="button"
            className="primary"
            onClick={() => {
              setEditCampId(null);
              setCampName('');
              setCampDate(new Date().toISOString().slice(0, 10));
              setCampVenue('');
              setCampStaff('');
              setCampExpenses('0');
              setCampStatus('Active');
              setCampTests([]);
              setShowCamp(true);
            }}
          >
            + New Camp
          </button>
        </div>
        <div className="panel">
          <table>
            <thead>
              <tr>
                <th>Camp Name</th>
                <th>Date</th>
                <th>Venue</th>
                <th>Staff</th>
                <th>Camp Tests</th>
                <th className="num-col">Expenses</th>
                <th>Status</th>
                <th>Actions &amp; Export</th>
              </tr>
            </thead>
            <tbody>
              {camps.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.name}</strong></td>
                  <td>{c.camp_date}</td>
                  <td>{c.venue || '—'}</td>
                  <td>{c.staff_assigned || '—'}</td>
                  <td><span className="tag blue">{(c.rates || []).length} tests</span></td>
                  <td className="num-col">{formatMoney(c.expenses)}</td>
                  <td><span className={`tag ${c.status === 'Active' ? 'green' : c.status === 'Completed' ? 'blue' : 'amber'}`}>{c.status}</span></td>
                  <td>
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      <button type="button" className="small primary" onClick={() => setSelectedCamp(c)}>
                        Rates &amp; Details
                      </button>
                      {c.status !== 'Completed' && (
                        <button
                          type="button"
                          className="small"
                          onClick={() => {
                          setEditCampId(c.id);
                          setCampName(c.name);
                          setCampDate(c.camp_date);
                          setCampVenue(c.venue || '');
                          setCampStaff(c.staff_assigned || '');
                          setCampExpenses(String(c.expenses || 0));
                          setCampStatus(c.status || 'Active');
                          setCampTests(
                            (c.rates || []).map((r: any) => ({
                              test_id: r.test_id,
                              code: r.test_code,
                              name: r.test_name,
                              base_rate: r.base_rate || r.rate,
                              rate: r.rate,
                            }))
                          );
                          setShowCamp(true);
                        }}
                      >
                        Edit
                      </button>
                      )}
                      <button type="button" className="small" onClick={() => apiDownload(`/samples/camps/${c.id}/export?kind=tests`, `camp-${c.id}-tests.xlsx`)}>
                        Tests (.xlsx)
                      </button>
                      <button type="button" className="small" onClick={() => apiDownload(`/samples/camps/${c.id}/export?kind=records`, `camp-${c.id}-records.xlsx`)}>
                        Records (.xlsx)
                      </button>
                      <button
                        type="button"
                        className="small danger"
                        onClick={() => setDeleteCampModal({ id: c.id, name: c.name })}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {camps.length === 0 && (
                <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--muted)', padding: 18 }}>No camps created yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {deleteCampModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 420 }}>
              <h2 style={{ marginTop: 0 }}>Delete Camp</h2>
              <p>Are you sure you want to delete camp <strong>{deleteCampModal.name}</strong>?</p>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" onClick={() => setDeleteCampModal(null)}>Cancel</button>
                <button
                  type="button"
                  className="danger"
                  onClick={async () => {
                    try {
                      await apiFetch(`/samples/camps/${deleteCampModal.id}`, { method: 'DELETE' });
                      showToast('Camp deleted');
                      setDeleteCampModal(null);
                      apiFetch<any[]>('/samples/camps').then(setCamps);
                    } catch (err: any) {
                      showToast(err.message || 'Failed to delete camp');
                    }
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
        {selectedCamp && (
          <div className="panel" style={{ borderLeft: '4px solid var(--accent)' }}>
            <div className="between" style={{ marginBottom: 10 }}>
              <h2 style={{ margin: 0 }}>{selectedCamp.name} — Camp Rate List &amp; Summary</h2>
              <button type="button" className="small" onClick={() => setSelectedCamp(null)}>Close</button>
            </div>
            <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 10 }}>
              Date: {selectedCamp.camp_date} · Venue: {selectedCamp.venue || '—'} · Staff: {selectedCamp.staff_assigned || '—'} · Status: <strong>{selectedCamp.status}</strong> · Expenses: <strong>{formatMoney(selectedCamp.expenses)}</strong>
            </div>
            <table>
              <thead><tr><th>Test Code</th><th>Test Name</th><th className="num-col">Standard Rate</th><th className="num-col">Camp Rate</th></tr></thead>
              <tbody>
                {(selectedCamp.rates || []).length === 0 ? (
                  <tr><td colSpan={4} style={{ color: 'var(--muted)' }}>Using standard lab rates for this camp.</td></tr>
                ) : (
                  selectedCamp.rates.map((r: any, idx: number) => (
                    <tr key={idx}>
                      <td><strong>{r.test_code}</strong></td>
                      <td>{r.test_name}</td>
                      <td className="num-col">{formatMoney(r.base_rate || r.rate)}</td>
                      <td className="num-col"><strong>{formatMoney(r.rate)}</strong></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {showCamp && (
          <div className="modal-backdrop" onClick={() => setShowCamp(false)}>
            <div className="modal-card" style={{ maxWidth: 740 }} onClick={(e) => e.stopPropagation()}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>{editCampId ? 'Edit Camp & Tests' : 'Create New Camp'}</h2>
                <button type="button" className="small" onClick={() => setShowCamp(false)}>×</button>
              </div>
              <div className="grid2" style={{ gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, color: 'var(--muted)' }}>Camp Name *</label>
                  <input placeholder="e.g. Model Town Health Camp" value={campName} onChange={(e) => setCampName(e.target.value)} style={{ width: '100%' }} autoFocus />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: 'var(--muted)' }}>Camp Date *</label>
                  <input type="date" value={campDate} onChange={(e) => setCampDate(e.target.value)} style={{ width: '100%' }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: 'var(--muted)' }}>Venue / Address</label>
                  <input placeholder="Venue / Location" value={campVenue} onChange={(e) => setCampVenue(e.target.value)} style={{ width: '100%' }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: 'var(--muted)' }}>Assigned Staff</label>
                  <input placeholder="e.g. Bilal Ahmed, Fatima Noor" value={campStaff} onChange={(e) => setCampStaff(e.target.value)} style={{ width: '100%' }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: 'var(--muted)' }}>Estimated Expenses (Rs)</label>
                  <input type="number" value={campExpenses} onChange={(e) => setCampExpenses(e.target.value)} style={{ width: '100%' }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: 'var(--muted)' }}>Status</label>
                  <select value={campStatus} onChange={(e) => setCampStatus(e.target.value)} style={{ width: '100%' }}>
                    <option>Active</option>
                    <option>Planned</option>
                    <option>Completed</option>
                  </select>
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, marginBottom: 12 }}>
                <div className="between" style={{ marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                  <strong>Camp Tests &amp; Special Rates ({campTests.length})</strong>
                  <div className="row" style={{ gap: 6, flexWrap: 'wrap', position: 'relative' }}>
                    <div style={{ position: 'relative' }}>
                      <input
                        value={campTestQuery}
                        onChange={(e) => setCampTestQuery(e.target.value)}
                        placeholder="Type test name or code to add..."
                        style={{ minWidth: 210 }}
                      />
                      {campTestQuery.trim().length > 0 && (
                        <div
                          style={{
                            position: 'absolute',
                            top: '100%',
                            left: 0,
                            right: 0,
                            background: 'var(--surface)',
                            border: '1px solid var(--border2)',
                            borderRadius: 6,
                            maxHeight: 200,
                            overflowY: 'auto',
                            zIndex: 30,
                            boxShadow: '0 8px 20px rgba(0,0,0,0.12)',
                          }}
                        >
                          {allTests
                            .filter((t) => {
                              const q = campTestQuery.trim().toLowerCase();
                              return (
                                !campTests.some((ct) => ct.test_id === t.id) &&
                                (t.name.toLowerCase().includes(q) || t.code.toLowerCase().includes(q))
                              );
                            })
                            .slice(0, 10)
                            .map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => {
                                  const disc = Math.max(0, Number(campDiscPct) || 0);
                                  const cr = Math.round(Number(t.base_rate) * Math.max(0, 1 - disc / 100));
                                  setCampTests([...campTests, { test_id: t.id, code: t.code, name: t.name, base_rate: Number(t.base_rate), rate: cr }]);
                                  setCampTestQuery('');
                                }}
                                style={{
                                  width: '100%',
                                  justifyContent: 'space-between',
                                  border: 'none',
                                  borderBottom: '1px solid var(--border)',
                                  borderRadius: 0,
                                  fontSize: 12,
                                }}
                              >
                                <span><strong>{t.code}</strong> — {t.name}</span>
                                <span style={{ color: 'var(--muted)' }}>Rs {t.base_rate}</span>
                              </button>
                            ))}
                        </div>
                      )}
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      onKeyDown={(e) => { if (e.key === '-' || e.key === 'e') e.preventDefault(); }}
                      value={campDiscPct}
                      onChange={(e) => setCampDiscPct(String(Math.max(0, Number(e.target.value) || 0)))}
                      style={{ width: 64 }}
                      title="Camp discount %"
                    />
                    <button
                      type="button"
                      className="small"
                      onClick={() => {
                        const disc = Math.max(0, Number(campDiscPct) || 0);
                        setCampTests(campTests.map((ct) => ({ ...ct, rate: Math.round(ct.base_rate * Math.max(0, 1 - disc / 100)) })));
                        showToast(`Applied ${disc}% camp discount to selected tests`);
                      }}
                    >
                      Apply % Off
                    </button>
                  </div>
                </div>

                {campTests.length > 0 && (
                  <table>
                    <thead>
                      <tr><th>Code</th><th>Test Name</th><th className="num-col">Standard Rate</th><th className="num-col">Camp Rate (Rs)</th><th></th></tr>
                    </thead>
                    <tbody>
                      {campTests.map((ct) => (
                        <tr key={ct.test_id}>
                          <td><strong>{ct.code}</strong></td>
                          <td>{ct.name}</td>
                          <td className="num-col">{formatMoney(ct.base_rate)}</td>
                          <td className="num-col">
                            <input
                              type="number"
                              value={ct.rate}
                              onChange={(e) =>
                                setCampTests(campTests.map((x) => (x.test_id === ct.test_id ? { ...x, rate: Number(e.target.value) || 0 } : x)))
                              }
                              style={{ width: 90, textAlign: 'right' }}
                            />
                          </td>
                          <td>
                            <button type="button" className="small danger" onClick={() => setCampTests(campTests.filter((x) => x.test_id !== ct.test_id))}>
                              ×
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" onClick={() => setShowCamp(false)}>Cancel</button>
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    if (!campName.trim()) {
                      showToast('Camp name is required');
                      return;
                    }
                    const payload = {
                      name: campName.trim(),
                      camp_date: campDate,
                      venue: campVenue,
                      staff_assigned: campStaff,
                      expenses: Number(campExpenses) || 0,
                      status: campStatus,
                      rates: campTests.map((ct) => ({ test_id: ct.test_id, rate: ct.rate })),
                    };
                    if (editCampId) {
                      await apiFetch(`/samples/camps/${editCampId}`, { method: 'PUT', body: JSON.stringify(payload) });
                      showToast('Camp updated');
                    } else {
                      await apiFetch('/samples/camps', { method: 'POST', body: JSON.stringify(payload) });
                      showToast('New camp created');
                    }
                    setShowCamp(false);
                    apiFetch<any[]>('/samples/camps').then(setCamps);
                  }}
                >
                  {editCampId ? 'Update Camp' : 'Save Camp'}
                </button>
              </div>
            </div>
          </div>
        )}

        {showBillerModal && (
          <div className="modal-backdrop" onClick={() => setShowBillerModal(false)}>
            <div className="modal-card" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ margin: '0 0 10px' }}>Add Biller / Collector</h3>
              <input
                value={newBillerName}
                onChange={(e) => setNewBillerName(e.target.value)}
                placeholder="Enter Biller / Collector Name *"
                style={{ width: '100%' }}
                autoFocus
              />
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setShowBillerModal(false)}>Cancel</button>
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    if (!newBillerName.trim()) { showToast('Name is required'); return; }
                    const next = [...new Set([...billers, newBillerName.trim()])];
                    setBillers(next);
                    setHcCollector(newBillerName.trim());
                    localStorage.setItem('hc_billers', JSON.stringify(next));
                    setShowBillerModal(false);
                    showToast(`Biller '${newBillerName.trim()}' added`);
                  }}
                >
                  Save Biller
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeSub === 'labels') {
    return (
      <div>
        <div className="between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Labels &amp; Barcodes (Code 128)</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Clean specimen labels — multiple labels print together on one sheet without page waste</div>
          </div>
          <button type="button" className="primary" onClick={() => printSection('printable-all-labels')}>
            Print All Visible Labels
          </button>
        </div>
        <div
          id="printable-all-labels"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'flex-start',
          }}
        >
          {samples.slice(0, 9).map((s) => (
            <div
              key={s.id}
              id={`label-${s.id}`}
              className="panel"
              style={{
                border: '1.5px solid #111',
                background: '#fff',
                color: '#111',
                width: 280,
                padding: 12,
                margin: 0,
                pageBreakInside: 'avoid',
                breakInside: 'avoid',
              }}
            >
              <div className="between" style={{ borderBottom: '1px solid #111', paddingBottom: 4, marginBottom: 6 }}>
                <strong style={{ fontSize: 12 }}>LAB SOFTWARE</strong>
                <span style={{ fontSize: 10, fontWeight: 700 }}>{s.priority.toUpperCase()}</span>
              </div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{s.patient_name}</div>
              <div style={{ fontSize: 11.5 }}>
                Lab: <strong>{s.lab_number}</strong> · MR: {s.mr_number}
              </div>
              <div style={{ fontSize: 11.5, fontWeight: 600, marginTop: 2 }}>
                {s.sample_type} · {s.container}
              </div>
              <svg viewBox="0 0 220 34" style={{ width: '100%', height: 34, margin: '6px 0 2px', display: 'block' }}>
                {[0,4,9,13,18,22,27,31,37,42,46,51,56,60,65,70,74,79,84,89,93,98,103,108,112,117,122,127,131,136,141,146,150,155,160,165,169,174,179,184,188,193,198,203,207,212].map((x, idx) => (
                  <rect key={idx} x={x} y={0} width={idx % 3 === 0 ? 3 : idx % 2 === 0 ? 2 : 1.5} height={34} fill="#111" />
                ))}
              </svg>
              <div style={{ textAlign: 'center', fontFamily: 'monospace', fontSize: 11.5, letterSpacing: 2, fontWeight: 700 }}>
                {s.barcode}
              </div>
              <div className="between" style={{ fontSize: 10, borderTop: '1px solid #111', paddingTop: 4, marginTop: 6 }}>
                <span>{s.location_name}</span>
                <button type="button" className="small" onClick={() => printSection(`label-${s.id}`)}>Print Label</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="between" style={{ marginBottom: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>Sample Tracking</h1>
          <div className="sub" style={{ marginBottom: 0 }}>Pending → Collected → Received → Processing → Completed</div>
        </div>
        <div className="row">
          <div className="seg">
            <button type="button" className={!boardView ? 'active' : ''} onClick={() => setBoardView(false)}>Table</button>
            <button type="button" className={boardView ? 'active' : ''} onClick={() => setBoardView(true)}>Pipeline Board</button>
          </div>
          <div className="seg">
            {['All', 'Pending', 'Collected', 'Received', 'Processing', 'Completed', 'Rejected'].map((st) => (
              <button
                key={st}
                type="button"
                className={statusFilter === st ? 'active' : ''}
                onClick={() => {
                  setStatusFilter(st);
                  loadSamples(st);
                }}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>
      {boardView ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              statusFilter === 'All'
                ? 'repeat(auto-fit, minmax(220px, 1fr))'
                : 'minmax(280px, 460px)',
            gap: 12,
          }}
        >
          {(statusFilter === 'All'
            ? (['Pending', 'Collected', 'Received', 'Processing', 'Completed', 'Rejected'] as const).filter((col) =>
                samples.some((s) => s.status === col)
              )
            : ([statusFilter] as const)
          ).map((col) => {
            const colItems = samples.filter((s) => s.status === col);
            const nextStatus = col === 'Pending' ? 'Collected' : col === 'Collected' ? 'Received' : col === 'Received' ? 'Processing' : null;
            return (
              <div key={col} className="panel" style={{ padding: 12 }}>
                <div className="between" style={{ marginBottom: 10 }}>
                  <strong>{col}</strong>
                  <span className="tag blue">{colItems.length}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {colItems.length === 0 ? (
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>No samples in {col}.</div>
                  ) : (
                    colItems.map((s) => (
                      <div key={s.id} style={{ border: '1px solid var(--border)', borderRadius: 6, padding: 10 }}>
                        <div className="between">
                          <strong style={{ fontSize: 12.5 }}>{s.patient_name}</strong>
                          <span className="tag">{s.priority}</span>
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--muted)', margin: '2px 0 6px' }}>
                          <code>{s.barcode}</code> · {s.sample_type}
                        </div>
                        {nextStatus && col !== 'Completed' && col !== 'Rejected' ? (
                          <button type="button" className="small primary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => updateStatus(s.id, nextStatus)}>
                            Move → {nextStatus}
                          </button>
                        ) : col === 'Processing' ? (
                          <div style={{ fontSize: 11, color: 'var(--muted)', textAlign: 'center' }}>Completes automatically on Result Entry</div>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
      <div className="panel">
        <div className="row" style={{ marginBottom: 12 }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadSamples()}
            placeholder="Scan barcode or search Lab No / Patient..."
            style={{ flex: 1 }}
          />
          <button type="button" className="primary" onClick={() => loadSamples()}>Search</button>
        </div>
        <table>
          <thead>
            <tr>
              <th>Barcode</th>
              <th>Lab No</th>
              <th>Patient</th>
              <th>Sample / Container</th>
              <th>CC</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {samples.map((s) => (
              <tr key={s.id}>
                <td><code>{s.barcode}</code></td>
                <td><strong>{s.lab_number}</strong></td>
                <td>{s.patient_name}</td>
                <td>{s.sample_type} <span style={{ color: 'var(--muted)' }}>({s.container})</span></td>
                <td>{s.location_name}</td>
                <td>
                  <span className={`tag ${s.status === 'Rejected' ? 'crit' : s.status === 'Completed' ? 'green' : 'blue'}`}>
                    {s.status}
                  </span>
                </td>
                <td>
                  <div className="row">
                    {s.status === 'Pending' && (
                      <button type="button" className="small primary" onClick={() => updateStatus(s.id, 'Collected')}>Collect</button>
                    )}
                    {s.status === 'Collected' && (
                      <button type="button" className="small primary" onClick={() => updateStatus(s.id, 'Received')}>Receive</button>
                    )}
                    {s.status === 'Received' && (
                      <button type="button" className="small primary" onClick={() => updateStatus(s.id, 'Processing')}>Process</button>
                    )}
                    {s.status === 'Processing' && (
                      <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>Completes on Result Entry</span>
                    )}
                    {s.status !== 'Rejected' && s.status !== 'Completed' && (
                      <button type="button" className="small danger" onClick={() => rejectSample(s.id)}>Reject</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
      {rejectTargetId !== null && (
        <div className="modal-backdrop" onClick={() => setRejectTargetId(null)}>
          <div className="modal-card" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 8px' }}>Reject Sample</h3>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 10 }}>
              Select or enter the rejection reason (recorded in sample timeline &amp; audit log):
            </div>
            <select value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} style={{ width: '100%', marginBottom: 8 }}>
              <option>Hemolyzed</option>
              <option>Insufficient Sample</option>
              <option>Clotted</option>
              <option>Wrong Container / Tube</option>
              <option>Unlabeled Specimen</option>
            </select>
            <input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} style={{ width: '100%' }} />
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button type="button" onClick={() => setRejectTargetId(null)}>Cancel</button>
              <button
                type="button"
                className="danger"
                onClick={async () => {
                  await apiFetch(`/samples/${rejectTargetId}/reject`, {
                    method: 'POST',
                    body: JSON.stringify({ reason: rejectReason }),
                  });
                  showToast('Sample rejected');
                  setRejectTargetId(null);
                  loadSamples();
                }}
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
