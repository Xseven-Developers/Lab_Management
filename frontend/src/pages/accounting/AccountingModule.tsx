import React, { useEffect, useState } from 'react';
import { apiFetch, apiDownload, apiUpload } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import { DatePresetFilter } from '../../components/ui/DatePresetFilter';
import { formatMoney, formatDateTime, exportToXlsx } from '../../utils/lab';

export const AccountingModule: React.FC = () => {
  const { activeSub, user, navigate, showToast } = useAppStore();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [rateLists, setRateLists] = useState<any[]>([]);
  const [selectedRL, setSelectedRL] = useState<any>(null);
  const [rlRates, setRlRates] = useState<any[]>([]);
  const [rateSearch, setRateSearch] = useState('');
  const [doctors, setDoctors] = useState<any[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<any>(null);
  const [docCatPct, setDocCatPct] = useState('15');
  const [docCat, setDocCat] = useState('Haematology');
  const [docDiscBearer, setDocDiscBearer] = useState('Lab');
  const [centerCatFilter, setCenterCatFilter] = useState('All');
  const [panels, setPanels] = useState<any[]>([]);
  const [selectedPanel, setSelectedPanel] = useState<any>(null);
  const [panelRates, setPanelRates] = useState<any[]>([]);
  const [showNewPanel, setShowNewPanel] = useState(false);
  const [newPanelName, setNewPanelName] = useState('');
  const [newPanelCode, setNewPanelCode] = useState('');
  const [newPanelContact, setNewPanelContact] = useState('');
  const [packages, setPackages] = useState<any[]>([]);
  const [docProfit, setDocProfit] = useState<any[]>([]);
  const [corporate, setCorporate] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [invSearch, setInvSearch] = useState('');
  const [reportKey, setReportKey] = useState('daily_collection');

  // Discount bearer settings
  const [labPct, setLabPct] = useState('100');
  const [ctrPct, setCtrPct] = useState('0');
  const [mainPct, setMainPct] = useState('100');

  const actions = user?.actions || {};

  const loadInvoices = () => apiFetch<any[]>('/invoices').then(setInvoices);
  const loadPayments = () => apiFetch<any[]>('/payments').then(setPayments);

  useEffect(() => {
    if (activeSub === 'invoices') loadInvoices();
    if (activeSub === 'payments') loadPayments();
    if (activeSub === 'center-rates') {
      apiFetch<any[]>('/rate-lists').then((rls) => {
        setRateLists(rls);
        if (rls.length > 0) selectRateList(rls[0]);
      });
    }
    if (activeSub === 'doctor-rates') {
      apiFetch<any[]>('/doctors').then((d) => {
        setDoctors(d);
        if (d.length > 0) {
          setSelectedDoc(d[0]);
          setDocCatPct(String(d[0].share_pct ?? 15));
        }
      });
      apiFetch<any[]>('/rate-lists').then((rls) => {
        if (rls.length > 0) selectRateList(rls[0]);
      });
    }
    if (activeSub === 'panel-rates') {
      apiFetch<any[]>('/panels').then((ps) => {
        setPanels(ps);
        if (ps.length > 0) {
          setSelectedPanel(ps[0]);
          apiFetch<any[]>(`/panels/${ps[0].id}/rates`).then(setPanelRates);
        }
      });
    }
    if (activeSub === 'packages') apiFetch<any[]>('/packages').then(setPackages);
    if (activeSub === 'doctor-profit') apiFetch<any[]>('/doctor-profit').then(setDocProfit);
    if (activeSub === 'corporate') apiFetch<any[]>('/corporate-clients').then(setCorporate);
    if (activeSub === 'summary') apiFetch<any>('/accounting/summary').then(setSummary);
  }, [activeSub]);

  const selectRateList = async (rl: any) => {
    setSelectedRL(rl);
    setLabPct(String(rl.discount_beared_by_lab_pct));
    setCtrPct(String(rl.discount_beared_by_center_pct));
    setMainPct(String(rl.payment_pct_to_main_lab));
    const rows = await apiFetch<any[]>(`/rate-lists/${rl.id}/rates`);
    setRlRates(rows);
  };

  // Scope §9: Rates landing — 3 sections (Rate Settings removed per owner update)
  if (activeSub === 'rates') {
    const sections = [
      { key: 'center-rates', title: 'Collection Center Rate List', desc: 'Select CC from dropdown, category-wise rates & TAT, bulk % apply, duplicate & CC Share %.' },
      { key: 'doctor-rates', title: 'Doctor Rate List', desc: 'Doctor Share %, Discount Beared By, and test-wise doctor rate overrides.' },
      { key: 'panel-rates', title: 'Panel Rate List', desc: 'Add panels, manage panel test rates, and configure Test Inclusion / Exclusion.' },
    ];
    return (
      <div>
        <h1>Rate Lists</h1>
        <div className="sub">Select a rate section to configure pricing, shares, and panel coverage</div>
        <div className="grid3">
          {sections.map((s) => (
            <div
              key={s.key}
              className="panel"
              onClick={() => navigate('accounting', s.key)}
              style={{ cursor: 'pointer', borderLeft: '4px solid var(--accent)' }}
            >
              <h2 style={{ margin: '0 0 6px', color: 'var(--accent)' }}>{s.title}</h2>
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>{s.desc}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeSub === 'doctor-rates') {
    const pct = Number(docCatPct) || 0;
    return (
      <div>
        <div className="between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Doctor Rate List</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Doctor Share % applies after you save share for the doctor</div>
          </div>
          <button type="button" onClick={() => navigate('accounting', 'rates')}>← Back to Rate Lists</button>
        </div>
        <div className="panel">
          <div className="grid4" style={{ alignItems: 'end' }}>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Doctor</label>
              <select
                value={selectedDoc?.id || ''}
                onChange={(e) => {
                  const doc = doctors.find((d) => d.id === Number(e.target.value));
                  setSelectedDoc(doc);
                  if (doc) setDocCatPct(String(doc.share_pct ?? 15));
                }}
                style={{ width: '100%' }}
              >
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Test Category</label>
              <select value={docCat} onChange={(e) => setDocCat(e.target.value)} style={{ width: '100%' }}>
                <option>Haematology</option>
                <option>Biochemistry</option>
                <option>Hormones</option>
                <option>Pathology</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Doctor Share %</label>
              <input type="number" value={docCatPct} onChange={(e) => setDocCatPct(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Discount Beared By</label>
              <select value={docDiscBearer} onChange={(e) => setDocDiscBearer(e.target.value)} style={{ width: '100%' }}>
                <option value="Lab">Lab (100%)</option>
                <option value="Doctor">Doctor (100%)</option>
                <option value="Shared 50/50">Shared (50% Lab / 50% Doctor)</option>
              </select>
            </div>
          </div>
          <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="primary"
              onClick={async () => {
                if (!selectedDoc) return;
                await apiFetch(`/doctor-rates/${selectedDoc.id}/save-share`, {
                  method: 'POST',
                  body: JSON.stringify({
                    category_name: docCat,
                    share_pct: pct,
                    discount_beared_by: docDiscBearer,
                  }),
                });
                showToast(`Saved ${docCat} Doctor Share ${pct}% (Discount beared by: ${docDiscBearer})`);
              }}
            >
              Save Doctor Share
            </button>
          </div>
        </div>
        <div className="panel">
          <table>
            <thead>
              <tr><th>Code</th><th>Test</th><th>Category</th><th className="num-col">Standard Rate</th><th className="num-col">Doctor Share ({pct}%)</th></tr>
            </thead>
            <tbody>
              {rlRates.map((r) => {
                const shareAmt = r.category === docCat ? Math.round((r.base_rate * pct) / 100) : 0;
                return (
                  <tr key={r.test_id}>
                    <td><strong>{r.code}</strong></td>
                    <td>{r.name}</td>
                    <td>{r.category}</td>
                    <td className="num-col">{formatMoney(r.base_rate)}</td>
                    <td className="num-col"><strong>{formatMoney(shareAmt)}</strong></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (activeSub === 'payments') {
    return (
      <div>
        <h1>Payments</h1>
        <div className="sub">All recorded payments (Edit/Delete buttons appear only if role has authority)</div>
        <div className="panel">
          <table>
            <thead>
              <tr>
                <th>Date / Time</th>
                <th>Invoice</th>
                <th>Patient</th>
                <th>Method</th>
                <th>Center</th>
                <th>Received By</th>
                <th className="num-col">Amount</th>
                <th>Status</th>
                {(actions.edit_payment || actions.delete_payment) && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td>{formatDateTime(p.paid_at)}</td>
                  <td><strong>{p.invoice_number}</strong></td>
                  <td>{p.patient_name}</td>
                  <td>{p.method}</td>
                  <td>{p.location_name}</td>
                  <td>{p.received_by}</td>
                  <td className="num-col"><strong>{formatMoney(p.amount)}</strong></td>
                  <td><span className={`tag ${p.approval_status === 'Approved' ? 'green' : 'blue'}`}>{p.approval_status}</span></td>
                  {(actions.edit_payment || actions.delete_payment) && (
                    <td>
                      <div className="row">
                        {actions.edit_payment && (
                          <button
                            type="button"
                            className="small"
                            onClick={async () => {
                              const amt = prompt(`Edit payment amount for ${p.invoice_number}:`, String(p.amount));
                              if (!amt) return;
                              await apiFetch(`/payments/${p.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ amount: Number(amt), method: p.method }),
                              });
                              showToast('Payment updated & audit-logged');
                              loadPayments();
                            }}
                          >
                            Edit
                          </button>
                        )}
                        {actions.delete_payment && (
                          <button
                            type="button"
                            className="small danger"
                            onClick={async () => {
                              if (!confirm('Delete this payment?')) return;
                              await apiFetch(`/payments/${p.id}`, { method: 'DELETE' });
                              showToast('Payment deleted & audit-logged');
                              loadPayments();
                            }}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (activeSub === 'center-rates') {
    const isMain = selectedRL?.is_default || (selectedRL?.location_name || '').toLowerCase().includes('main');
    const categories = ['All', ...Array.from(new Set(rlRates.map((r) => r.category || 'General')))];
    return (
      <div>
        <div className="between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Center Rates & CC Share</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Select Collection Center from dropdown, edit category-wise rates & TAT</div>
          </div>
          <select
            value={selectedRL?.id || ''}
            onChange={(e) => {
              const found = rateLists.find((x) => x.id === Number(e.target.value));
              if (found) selectRateList(found);
            }}
            style={{ minWidth: 260 }}
          >
            {rateLists.map((rl) => (
              <option key={rl.id} value={rl.id}>{rl.name}</option>
            ))}
          </select>
        </div>

        {selectedRL && (
          <>
            <div className="panel">
              <h3>Rate List Settings — {selectedRL.name}</h3>
              <div className="grid4" style={{ alignItems: 'end' }}>
                <div>
                  <label style={{ fontSize: 12, color: 'var(--muted)' }}>Discount beared by Lab %</label>
                  <input type="number" value={labPct} onChange={(e) => setLabPct(e.target.value)} style={{ width: '100%' }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: 'var(--muted)' }}>Discount beared by Collection Center %</label>
                  <input type="number" value={ctrPct} onChange={(e) => setCtrPct(e.target.value)} style={{ width: '100%' }} />
                </div>
                {!isMain && (
                  <div>
                    <label style={{ fontSize: 12, color: 'var(--muted)' }}>CC Share %</label>
                    <input type="number" value={mainPct} onChange={(e) => setMainPct(e.target.value)} style={{ width: '100%' }} />
                  </div>
                )}
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    try {
                      const newMainPct = isMain ? 100 : Number(mainPct);
                      await apiFetch(`/rate-lists/${selectedRL.id}/settings`, {
                        method: 'PUT',
                        body: JSON.stringify({
                          discount_beared_by_lab_pct: Number(labPct),
                          discount_beared_by_center_pct: Number(ctrPct),
                          payment_pct_to_main_lab: newMainPct,
                        }),
                      });
                      const updatedRL = {
                        ...selectedRL,
                        discount_beared_by_lab_pct: Number(labPct),
                        discount_beared_by_center_pct: Number(ctrPct),
                        payment_pct_to_main_lab: newMainPct,
                      };
                      setSelectedRL(updatedRL);
                      setRateLists(rateLists.map((x) => (x.id === selectedRL.id ? updatedRL : x)));
                      setRlRates(rlRates.map((r) => ({ ...r, cc_share_pct: newMainPct })));
                      showToast('CC Share & Rate settings applied to list');
                    } catch (e: any) {
                      showToast(e.message);
                    }
                  }}
                >
                  Save &amp; Apply to List
                </button>
              </div>
            </div>

            <div className="panel">
              <div className="between" style={{ marginBottom: 10 }}>
                <div className="row">
                  <h3 style={{ margin: 0 }}>Test Rates & TAT ({rlRates.length})</h3>
                  <select value={centerCatFilter} onChange={(e) => setCenterCatFilter(e.target.value)}>
                    {categories.map((c) => <option key={c} value={c}>{c === 'All' ? 'All Categories' : c}</option>)}
                  </select>
                </div>
                <div className="row">
                  <input
                    value={rateSearch}
                    onChange={(e) => setRateSearch(e.target.value)}
                    placeholder="Search test code/name..."
                    style={{ width: 180 }}
                  />
                  <button
                    type="button"
                    className="small"
                    onClick={async () => {
                      const pct = prompt('Apply % change across all tests (e.g. 10 for +10%, -10 for -10%):', '10');
                      if (!pct) return;
                      await apiFetch(`/rate-lists/${selectedRL.id}/apply-percentage`, {
                        method: 'POST',
                        body: JSON.stringify({ percent_change: Number(pct) }),
                      });
                      showToast(`Applied ${pct}% change`);
                      selectRateList(selectedRL);
                    }}
                  >
                    Bulk % Apply
                  </button>
                  <button
                    type="button"
                    className="small"
                    onClick={async () => {
                      const others = rateLists.filter((x) => x.id !== selectedRL.id);
                      if (others.length === 0) return;
                      const tgtName = prompt(`Copy ${selectedRL.name} to which center? (${others.map((o) => `${o.id}:${o.name}`).join(', ')})`, String(others[0].id));
                      if (!tgtName) return;
                      await apiFetch(`/rate-lists/${selectedRL.id}/duplicate`, {
                        method: 'POST',
                        body: JSON.stringify({ target_rate_list_id: Number(tgtName) }),
                      });
                      showToast('Rate list duplicated');
                    }}
                  >
                    Duplicate List
                  </button>
                  <button
                    type="button"
                    className="small"
                    onClick={() => apiDownload(`/rate-lists/${selectedRL.id}/import-template`, `rate-list-${selectedRL.id}-template.xlsx`)}
                  >
                    Template (.xlsx)
                  </button>
                  <label
                    style={{
                      minHeight: 30,
                      padding: '0 10px',
                      borderRadius: 6,
                      border: '1px solid var(--border2)',
                      background: 'var(--surface)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      cursor: 'pointer',
                      fontSize: 12,
                      fontWeight: 500,
                    }}
                  >
                    Import (.xlsx)
                    <input
                      type="file"
                      accept=".xlsx"
                      style={{ display: 'none' }}
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          const res = await apiUpload(`/rate-lists/${selectedRL.id}/import`, f);
                          showToast(`Updated ${res.imported_count} rate(s)`);
                          selectRateList(selectedRL);
                        } catch (err: any) {
                          showToast(err.message);
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    className="small"
                    onClick={() => exportToXlsx(rlRates, `${selectedRL.name}.xlsx`, 'Rates')}
                  >
                    Export (.xlsx)
                  </button>
                  <button
                    type="button"
                    className="primary small"
                    onClick={async () => {
                      await apiFetch(`/rate-lists/${selectedRL.id}/rates`, {
                        method: 'PUT',
                        body: JSON.stringify({
                          rates: rlRates.map((r) => ({
                            test_id: r.test_id,
                            rate: Number(r.rate),
                            tat_hours: Number(r.tat_hours),
                            cc_share_pct: Number(r.cc_share_pct ?? (isMain ? 100 : mainPct)),
                            discount_beared_by: r.discount_beared_by || 'Inherit',
                          })),
                        }),
                      });
                      showToast('Rates, TAT, CC Share & Discount Beared By saved');
                    }}
                  >
                    Save All Rates
                  </button>
                </div>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Test Name</th>
                    <th>Category</th>
                    <th style={{ width: 90 }}>TAT (hrs)</th>
                    <th className="num-col">Base Rate</th>
                    <th style={{ width: 120 }}>Center Rate (Rs)</th>
                    {!isMain && <th style={{ width: 125 }}>CC Share %</th>}
                    {!isMain && <th className="num-col">CC Share (Rs)</th>}
                    <th style={{ width: 145 }}>Discount Beared By</th>
                  </tr>
                </thead>
                <tbody>
                  {rlRates
                    .filter((r) => (centerCatFilter === 'All' || r.category === centerCatFilter) && (!rateSearch || r.code.toLowerCase().includes(rateSearch.toLowerCase()) || r.name.toLowerCase().includes(rateSearch.toLowerCase())))
                    .map((r) => {
                      const idx = rlRates.findIndex((x) => x.test_id === r.test_id);
                      const ccPct = Number(r.cc_share_pct ?? mainPct ?? 0);
                      const ccAmt = Math.round((Number(r.rate || 0) * ccPct) / 100);
                      return (
                    <tr key={r.test_id}>
                      <td><strong>{r.code}</strong></td>
                      <td>{r.name}</td>
                      <td>{r.category}</td>
                      <td>
                        <input
                          type="number"
                          value={r.tat_hours ?? 6}
                          onChange={(e) => {
                            const copy = [...rlRates];
                            copy[idx] = { ...r, tat_hours: e.target.value };
                            setRlRates(copy);
                          }}
                          style={{ width: '100%' }}
                        />
                      </td>
                      <td className="num-col">{formatMoney(r.base_rate)}</td>
                      <td>
                        <input
                          type="number"
                          value={r.rate}
                          onChange={(e) => {
                            const copy = [...rlRates];
                            copy[idx] = { ...r, rate: e.target.value };
                            setRlRates(copy);
                          }}
                          style={{ width: '100%' }}
                        />
                      </td>
                      {!isMain && (
                        <td>
                          <input
                            type="number"
                            value={r.cc_share_pct ?? mainPct}
                            onChange={(e) => {
                              const copy = [...rlRates];
                              copy[idx] = { ...r, cc_share_pct: e.target.value };
                              setRlRates(copy);
                            }}
                            style={{ width: '100%' }}
                          />
                        </td>
                      )}
                      {!isMain && (
                        <td className="num-col"><strong>{formatMoney(ccAmt)}</strong></td>
                      )}
                      <td>
                        <select
                          value={r.discount_beared_by || 'Inherit'}
                          onChange={(e) => {
                            const copy = [...rlRates];
                            copy[idx] = { ...r, discount_beared_by: e.target.value };
                            setRlRates(copy);
                          }}
                          style={{ width: '100%' }}
                        >
                          <option value="Inherit">Inherit ({labPct}/{ctrPct}%)</option>
                          <option value="Lab 100%">Lab 100%</option>
                          <option value="CC 100%">CC 100%</option>
                          <option value="50/50">50 / 50</option>
                        </select>
                      </td>
                    </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    );
  }

  if (activeSub === 'panel-rates') {
    return (
      <div>
        <div className="between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Panel Rate List & Test Inclusion / Exclusion</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Add new insurance/corporate panels and control included/excluded tests</div>
          </div>
          <button type="button" className="primary" onClick={() => setShowNewPanel(true)}>+ New Panel</button>
        </div>
        <div className="row" style={{ marginBottom: 12 }}>
          <select
            value={selectedPanel?.id || ''}
            onChange={(e) => {
              const p = panels.find((x) => x.id === Number(e.target.value));
              setSelectedPanel(p);
              if (p) apiFetch<any[]>(`/panels/${p.id}/rates`).then(setPanelRates);
            }}
            style={{ minWidth: 260 }}
          >
            {panels.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.code})</option>)}
          </select>
          {selectedPanel && (
            <button
              type="button"
              className="primary"
              onClick={async () => {
                await apiFetch(`/panels/${selectedPanel.id}/rates`, {
                  method: 'PUT',
                  body: JSON.stringify({
                    rates: panelRates.map((pr) => ({ test_id: pr.test_id, rate: Number(pr.rate), is_included: pr.is_included })),
                  }),
                });
                showToast(`Saved ${selectedPanel.name} rates & exclusions`);
              }}
            >
              Save Panel Rates
            </button>
          )}
        </div>
        <div className="panel">
          <table>
            <thead>
              <tr><th>Included</th><th>Code</th><th>Test Name</th><th>Category</th><th className="num-col">Base Rate</th><th style={{ width: 140 }}>Panel Rate (Rs)</th></tr>
            </thead>
            <tbody>
              {panelRates.map((pr, idx) => (
                <tr key={pr.test_id} style={{ opacity: pr.is_included ? 1 : 0.55 }}>
                  <td>
                    <input
                      type="checkbox"
                      checked={pr.is_included}
                      onChange={(e) => {
                        const copy = [...panelRates];
                        copy[idx] = { ...pr, is_included: e.target.checked };
                        setPanelRates(copy);
                      }}
                    />
                    <span style={{ fontSize: 11.5, marginLeft: 6 }}>{pr.is_included ? 'Included' : 'Excluded'}</span>
                  </td>
                  <td><strong>{pr.code}</strong></td>
                  <td>{pr.name}</td>
                  <td>{pr.category}</td>
                  <td className="num-col">{formatMoney(pr.base_rate)}</td>
                  <td>
                    <input
                      type="number"
                      value={pr.rate}
                      disabled={!pr.is_included}
                      onChange={(e) => {
                        const copy = [...panelRates];
                        copy[idx] = { ...pr, rate: e.target.value };
                        setPanelRates(copy);
                      }}
                      style={{ width: '100%' }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {showNewPanel && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 440 }}>
              <h2>Add New Insurance / Corporate Panel</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <input placeholder="Panel Name *" value={newPanelName} onChange={(e) => setNewPanelName(e.target.value)} />
                <input placeholder="Panel Code (e.g. PNL-EFU) *" value={newPanelCode} onChange={(e) => setNewPanelCode(e.target.value)} />
                <input placeholder="Contact / Email" value={newPanelContact} onChange={(e) => setNewPanelContact(e.target.value)} />
                <div className="row" style={{ justifyContent: 'flex-end' }}>
                  <button type="button" onClick={() => setShowNewPanel(false)}>Cancel</button>
                  <button
                    type="button"
                    className="primary"
                    onClick={async () => {
                      const created = await apiFetch<any>('/panels', {
                        method: 'POST',
                        body: JSON.stringify({ name: newPanelName, code: newPanelCode, contact: newPanelContact }),
                      });
                      setShowNewPanel(false);
                      setNewPanelName('');
                      setNewPanelCode('');
                      setNewPanelContact('');
                      showToast(`Panel ${created.name} created`);
                      const ps = await apiFetch<any[]>('/panels');
                      setPanels(ps);
                      setSelectedPanel(created);
                      apiFetch<any[]>(`/panels/${created.id}/rates`).then(setPanelRates);
                    }}
                  >
                    Create Panel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeSub === 'packages') {
    return (
      <div>
        <div className="between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Packages &amp; Discounts</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Manage health packages, package discounts, and available vs given counts</div>
          </div>
          <button
            type="button"
            className="primary"
            onClick={async () => {
              const name = prompt('New Package Name (e.g. Executive Health Check):');
              if (!name) return;
              const code = prompt('Package Code (e.g. EXEC):', name.slice(0, 5).toUpperCase());
              if (!code) return;
              const disc = Number(prompt('Package Discount % (e.g. 15):', '15') || '0');
              const testsList = await apiFetch<any[]>('/msds/tests');
              const testIds = testsList.slice(0, 3).map((t) => t.id);
              await apiFetch('/packages', {
                method: 'POST',
                body: JSON.stringify({ name, code, test_ids: testIds, discount_pct: disc }),
              });
              showToast(`Package '${name}' created with ${disc}% discount`);
              apiFetch<any[]>('/packages').then(setPackages);
            }}
          >
            + New Package
          </button>
        </div>
        <div className="panel">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Package Name</th>
                <th>Tests</th>
                <th className="num-col">Tests Total</th>
                <th className="num-col">Discount %</th>
                <th className="num-col">Package Price (Rs)</th>
                <th className="num-col">Available</th>
                <th className="num-col">Given</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {packages.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.code}</strong></td>
                  <td>{p.name}</td>
                  <td>{p.tests.join(', ')}</td>
                  <td className="num-col">{formatMoney(p.base_total || p.price)}</td>
                  <td className="num-col">
                    <input
                      type="number"
                      step="0.5"
                      value={p.discount_pct ?? 0}
                      onChange={(e) => {
                        const disc = Number(e.target.value) || 0;
                        const base = Number(p.base_total || p.price);
                        const newPrice = Math.round(base * Math.max(0, 1 - disc / 100));
                        setPackages(packages.map((x) => (x.id === p.id ? { ...x, discount_pct: disc, price: newPrice } : x)));
                      }}
                      style={{ width: 72, textAlign: 'right' }}
                    />
                  </td>
                  <td className="num-col">
                    <input
                      type="number"
                      value={p.price}
                      onChange={(e) => {
                        const np = Number(e.target.value) || 0;
                        const base = Number(p.base_total || np);
                        const disc = base > 0 ? Math.max(0, Math.round(((base - np) / base) * 1000) / 10) : 0;
                        setPackages(packages.map((x) => (x.id === p.id ? { ...x, price: np, discount_pct: disc } : x)));
                      }}
                      style={{ width: 92, textAlign: 'right', fontWeight: 700 }}
                    />
                  </td>
                  <td className="num-col">{p.available_count}</td>
                  <td className="num-col"><span className="tag blue">{p.given_count}</span></td>
                  <td>
                    <button
                      type="button"
                      className="small primary"
                      onClick={async () => {
                        await apiFetch(`/packages/${p.id}`, {
                          method: 'PUT',
                          body: JSON.stringify({ price: Number(p.price), discount_pct: Number(p.discount_pct) }),
                        });
                        showToast(`${p.name} updated (Rs ${p.price})`);
                        apiFetch<any[]>('/packages').then(setPackages);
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

  if (activeSub === 'doctor-profit') {
    return (
      <div>
        <h1>Doctor Bills &amp; Profit Ledger</h1>
        <div className="sub">Commission calculation, bills generated, payments made and remaining balance</div>
        <div className="panel">
          <table>
            <thead>
              <tr><th>Doctor</th><th>Specialization</th><th className="num-col">Share %</th><th className="num-col">Bills</th><th className="num-col">Total Profit</th><th className="num-col">Paid</th><th className="num-col">Pending</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {docProfit.map((d) => (
                <tr key={d.doctor_id}>
                  <td><strong>{d.name}</strong></td>
                  <td>{d.specialization || '—'}</td>
                  <td className="num-col">{d.share_pct}%</td>
                  <td className="num-col">{d.bills_count}</td>
                  <td className="num-col">{formatMoney(d.total_profit)}</td>
                  <td className="num-col">{formatMoney(d.paid_amount)}</td>
                  <td className="num-col"><strong>{formatMoney(d.remaining)}</strong></td>
                  <td>
                    <div className="row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="small primary"
                        onClick={async () => {
                          const amt = prompt(`Pay Doctor Bill for ${d.name} (Pending: Rs ${d.remaining}):`, String(d.remaining || 0));
                          if (!amt || Number(amt) <= 0) return;
                          await apiFetch(`/doctor-profit/${d.doctor_id}/pay`, {
                            method: 'POST',
                            body: JSON.stringify({ amount: Number(amt) }),
                          });
                          showToast(`Recorded Rs ${amt} payment to ${d.name}`);
                          apiFetch<any[]>('/doctor-profit').then(setDocProfit);
                        }}
                      >
                        Pay Bill
                      </button>
                      <button type="button" className="small" onClick={() => window.print()}>
                        Print Bill
                      </button>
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

  if (activeSub === 'corporate') {
    return (
      <div>
        <h1>Corporate Clients</h1>
        <div className="sub">Monthly credit corporate accounts, payments and balances</div>
        <div className="panel">
          <table>
            <thead>
              <tr><th>Organization</th><th>Contact</th><th>Phone</th><th className="num-col">Billed</th><th className="num-col">Paid</th><th className="num-col">Balance</th><th>Action</th></tr>
            </thead>
            <tbody>
              {corporate.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.name}</strong></td>
                  <td>{c.contact_person}</td>
                  <td>{c.phone}</td>
                  <td className="num-col">{formatMoney(c.billed)}</td>
                  <td className="num-col">{formatMoney(c.paid)}</td>
                  <td className="num-col"><strong>{formatMoney(c.balance)}</strong></td>
                  <td>
                    <button
                      type="button"
                      className="small primary"
                      onClick={async () => {
                        const amt = prompt(`Record corporate payment for ${c.name} (Balance: Rs ${c.balance}):`, String(c.balance || 0));
                        if (!amt || Number(amt) <= 0) return;
                        await apiFetch(`/corporate-clients/${c.id}/pay`, {
                          method: 'POST',
                          body: JSON.stringify({ amount: Number(amt) }),
                        });
                        showToast(`Payment recorded for ${c.name}`);
                        apiFetch<any[]>('/corporate-clients').then(setCorporate);
                      }}
                    >
                      + Add Payment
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

  if (activeSub === 'summary') {
    const t = summary?.totals || {};
    const REPORT_TYPES = [
      { key: 'daily_collection', label: 'Daily Collection Report' },
      { key: 'cash_book', label: 'Cash Book / Day Book' },
      { key: 'payment_received', label: 'Payment Received (Method-wise)' },
      { key: 'outstanding', label: 'Outstanding / Dues Report' },
      { key: 'discounts', label: 'Discount & Refund Report' },
      { key: 'test_revenue', label: 'Test-wise Revenue Report' },
      { key: 'location_collection', label: 'Location-wise Collection Report' },
      { key: 'collector_collection', label: 'Collector-wise Collection Report' },
      { key: 'camp_collection', label: 'Camp-wise Collection Report' },
      { key: 'doctor_profit', label: 'Doctor Profit / Ledger Report' },
      { key: 'corporate_ledger', label: 'Corporate Ledger Report' },
      { key: 'expenses', label: 'Expense Report' },
      { key: 'profit_loss', label: 'Profit & Loss Summary' },
    ];
    return (
      <div>
        <div className="between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Summary Reports</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Compact accounting summary, report selector & Excel (.xlsx) export</div>
          </div>
          <div className="row">
            <select
              value={reportKey}
              onChange={(e) => {
                const k = e.target.value;
                setReportKey(k);
                apiFetch<any>(`/accounting/summary?report_key=${k}`).then(setSummary);
              }}
            >
              {REPORT_TYPES.map((rt) => (
                <option key={rt.key} value={rt.key}>{rt.label}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => window.print()}
            >
              Print Summary
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => apiDownload(`/accounting/summary?report_key=${reportKey}&format=xlsx`, `accounting-${reportKey}.xlsx`)}
            >
              Export Excel (.xlsx)
            </button>
          </div>
        </div>
        <div className="panel" style={{ padding: 12 }}>
          <DatePresetFilter onApply={() => apiFetch<any>(`/accounting/summary?report_key=${reportKey}`).then(setSummary)} />
        </div>
        <div className="kpis">
          <div className="kpi-card shade-1"><div><div className="kpi-lbl">Total Collected</div><div className="kpi-num">{formatMoney(t.collected)}</div></div></div>
          <div className="kpi-card shade-2"><div><div className="kpi-lbl">Outstanding</div><div className="kpi-num">{formatMoney(t.outstanding)}</div></div></div>
          <div className="kpi-card shade-3"><div><div className="kpi-lbl">Discounts</div><div className="kpi-num">{formatMoney(t.discounts)}</div></div></div>
          <div className="kpi-card shade-4"><div><div className="kpi-lbl">Expenses</div><div className="kpi-num">{formatMoney(t.expenses)}</div></div></div>
        </div>
        <div className="panel">
          <h3>{REPORT_TYPES.find((r) => r.key === reportKey)?.label || 'Report Details'}</h3>
          <table>
            <thead>
              <tr>
                {(summary?.columns || ['Item', 'Detail', 'Amount']).map((col: string, i: number) => (
                  <th key={i}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(summary?.rows || []).map((row: any, rIdx: number) => (
                <tr key={rIdx}>
                  {Object.keys(row).map((k) => (
                    <td key={k}>{typeof row[k] === 'number' && !k.endsWith('2') ? row[k].toLocaleString() : row[k]}</td>
                  ))}
                </tr>
              ))}
              {(summary?.rows || []).length === 0 && (
                <tr><td colSpan={(summary?.columns || [1, 2, 3]).length} style={{ textAlign: 'center', color: 'var(--muted)', padding: 16 }}>No records for this report period.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="panel">
          <h2>Recent Expenses</h2>
          <table>
            <thead><tr><th>Date</th><th>Category</th><th>Description</th><th className="num-col">Amount</th></tr></thead>
            <tbody>
              {(summary?.expenses || []).map((e: any) => (
                <tr key={e.id}>
                  <td>{e.expense_date}</td>
                  <td>{e.category}</td>
                  <td>{e.description}</td>
                  <td className="num-col">{formatMoney(e.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Default: Invoices
  return (
    <div>
      <div className="between" style={{ marginBottom: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>Invoices</h1>
          <div className="sub" style={{ marginBottom: 0 }}>All invoices with read-only discount bearer split (Lab % / Collection Center %)</div>
        </div>
        <button type="button" onClick={() => exportToXlsx(invoices, 'invoices.xlsx', 'Invoices')}>
          Export Excel (.xlsx)
        </button>
      </div>
      <div className="panel">
        <div className="between" style={{ marginBottom: 12 }}>
          <input
            value={invSearch}
            onChange={(e) => {
              setInvSearch(e.target.value);
              apiFetch<any[]>(`/invoices${e.target.value ? `?search=${encodeURIComponent(e.target.value)}` : ''}`).then(setInvoices);
            }}
            placeholder="Search invoice no, patient, MR No, or Lab No..."
            style={{ flex: 1, minWidth: 240 }}
          />
          <DatePresetFilter onApply={() => loadInvoices()} />
        </div>
        <table>
          <thead>
            <tr>
              <th>Invoice No</th>
              <th>Date / Time</th>
              <th>Patient / Lab No</th>
              <th>Tests</th>
              <th>Center</th>
              <th className="num-col">Total</th>
              <th className="num-col">Paid</th>
              <th className="num-col">Balance</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((i) => (
              <tr key={i.id}>
                <td><strong>{i.invoice_number}</strong></td>
                <td>{formatDateTime(i.issued_at)}</td>
                <td>
                  <strong>{i.patient_name}</strong>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                    {i.lab_number} · {i.mr_number}
                    {i.panel_name && <span className="tag blue" style={{ marginLeft: 6 }}>{i.panel_name}</span>}
                  </div>
                  {i.discount_amount > 0 && (
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                      Discount beared by Lab {i.discount_beared_by_lab_pct}% ({formatMoney(i.discount_lab_amount)}) / Collection Center {i.discount_beared_by_center_pct}% ({formatMoney(i.discount_center_amount)})
                    </div>
                  )}
                </td>
                <td>{i.tests}</td>
                <td>{i.location_name}</td>
                <td className="num-col"><strong>{formatMoney(i.total)}</strong></td>
                <td className="num-col">{formatMoney(i.paid)}</td>
                <td className="num-col">
                  <span className={`tag ${i.balance > 0 ? 'amber' : 'green'}`}>
                    {formatMoney(i.balance)}
                  </span>
                </td>
                <td>
                  <div className="row">
                    {i.balance > 0 && actions.add_payment && (
                      <button
                        type="button"
                        className="small primary"
                        onClick={async () => {
                          const amt = prompt(`Receive payment for ${i.invoice_number} (Balance: ${i.balance}):`, String(i.balance));
                          if (!amt) return;
                          await apiFetch(`/invoices/${i.id}/payments`, {
                            method: 'POST',
                            body: JSON.stringify({ amount: Number(amt), method: 'Cash' }),
                          });
                          showToast('Payment recorded');
                          loadInvoices();
                        }}
                      >
                        Receive
                      </button>
                    )}
                    <button type="button" className="small" onClick={() => window.print()}>
                      Print Invoice
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
