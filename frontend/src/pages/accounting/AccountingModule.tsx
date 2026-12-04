import React, { useEffect, useState } from 'react';
import { apiFetch, apiDownload, apiUpload } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import { DatePresetFilter } from '../../components/ui/DatePresetFilter';
import { SearchSelect } from '../../components/ui/SearchSelect';
import { TestSearchAdd, TestOption } from '../../components/ui/TestSearchAdd';
import { formatMoney, formatDateTime, exportToXlsx, printSection } from '../../utils/lab';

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
  const [docDiscBearer, setDocDiscBearer] = useState('Lab 100%');
  const [docRateSearch, setDocRateSearch] = useState('');
  const [docTestRates, setDocTestRates] = useState<Record<number, { rate: string; share_pct: string }>>({});
  const [panelRateSearch, setPanelRateSearch] = useState('');
  const [allPkgTests, setAllPkgTests] = useState<TestOption[]>([]);
  const [pkgSelectedTests, setPkgSelectedTests] = useState<TestOption[]>([]);
  const [centerCatFilter, setCenterCatFilter] = useState('All');
  const [panels, setPanels] = useState<any[]>([]);
  const [selectedPanel, setSelectedPanel] = useState<any>(null);
  const [panelRates, setPanelRates] = useState<any[]>([]);
  const [showNewPanel, setShowNewPanel] = useState(false);
  const [newPanelName, setNewPanelName] = useState('');
  const [newPanelCode, setNewPanelCode] = useState('');
  const [newPanelContact, setNewPanelContact] = useState('');
  const [newPanelDiscount, setNewPanelDiscount] = useState('0');
  const [panelDiscEdit, setPanelDiscEdit] = useState('0');
  const [selectedPanelRLId, setSelectedPanelRLId] = useState<string>('');
  const [showNewPanelRL, setShowNewPanelRL] = useState(false);
  const [newPanelRLName, setNewPanelRLName] = useState('');
  const [newPanelRLDisc, setNewPanelRLDisc] = useState('0');
  const [copyFromPanelRLId, setCopyFromPanelRLId] = useState('');
  const [copyFromPanelId, setCopyFromPanelId] = useState('');
  const [ccBills, setCcBills] = useState<any[]>([]);
  const [ccPayments, setCcPayments] = useState<any[]>([]);
  const [payCCModal, setPayCCModal] = useState<{ location_id: number; name: string; balance_due: number; amount: string } | null>(null);
  const [docPayments, setDocPayments] = useState<any[]>([]);
  const [billGenModal, setBillGenModal] = useState<{
    mode: 'doctor' | 'cc' | 'doctor_summary' | 'cc_summary';
    targetId: string;
    locationId: string;
    dateFrom: string;
    dateTo: string;
    dueDate: string;
    extraDisc: string;
    orientation: 'vertical' | 'horizontal';
    data: any | null;
  } | null>(null);
  const [packages, setPackages] = useState<any[]>([]);
  const [docProfit, setDocProfit] = useState<any[]>([]);
  const [corporate, setCorporate] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [invSearch, setInvSearch] = useState('');
  const [reportKey, setReportKey] = useState('daily_collection');
  const [summaryLocId, setSummaryLocId] = useState('');
  const [summaryFrom, setSummaryFrom] = useState('');
  const [summaryTo, setSummaryTo] = useState('');
  const [acctLocations, setAcctLocations] = useState<any[]>([]);
  const [printInvModal, setPrintInvModal] = useState<any>(null);

  // Discount bearer settings
  const [labPct, setLabPct] = useState('100');
  const [ctrPct, setCtrPct] = useState('0');
  const [mainPct, setMainPct] = useState('100');
  const [editPayModal, setEditPayModal] = useState<{ id: number; invoice_number: string; amount: string; method: string } | null>(null);
  const [deletePayModal, setDeletePayModal] = useState<{ id: number; invoice_number: string; amount: number } | null>(null);
  const [bulkPctModal, setBulkPctModal] = useState<{ pct: string } | null>(null);
  const [dupRateModal, setDupRateModal] = useState<{ targetId: string } | null>(null);
  const [newPkgModal, setNewPkgModal] = useState<{ name: string; code: string; discount_pct: string } | null>(null);
  const [payDocModal, setPayDocModal] = useState<{ doctor_id: number; name: string; remaining: number; amount: string } | null>(null);
  const [corpPayModal, setCorpPayModal] = useState<{ id: number; name: string; balance: number; amount: string } | null>(null);
  const [receiveInvModal, setReceiveInvModal] = useState<{ id: number; invoice_number: string; balance: number; amount: string; method: string } | null>(null);
  const [refundInvModal, setRefundInvModal] = useState<{ id: number; invoice_number: string; paid: number } | null>(null);
  const [generatedCCBills, setGeneratedCCBills] = useState<any[]>([]);
  const [generatedDocBills, setGeneratedDocBills] = useState<any[]>([]);
  const [billPatientsModal, setBillPatientsModal] = useState<any | null>(null);
  const [payGenBillModal, setPayGenBillModal] = useState<{ id: number; bill_number: string; target_name: string; balance_due: number; amount: string; method: string } | null>(null);

  const actions = user?.actions || {};

  const loadInvoices = () => apiFetch<any[]>('/invoices').then(setInvoices);
  const loadPayments = () => apiFetch<any[]>('/payments').then(setPayments);

  const loadCCBills = () =>
    apiFetch<{ bills: any[]; payments: any[] }>('/cc-bills').then((res) => {
      setCcBills(res.bills || []);
      setCcPayments(res.payments || []);
    }).catch(() => {});

  const loadDocPayments = () =>
    apiFetch<any[]>('/doctor-payments').then(setDocPayments).catch(() => {});

  const loadGeneratedBills = () => {
    apiFetch<any[]>('/generated-bills?bill_type=cc').then(setGeneratedCCBills).catch(() => {});
    apiFetch<any[]>('/generated-bills?bill_type=doctor').then(setGeneratedDocBills).catch(() => {});
  };

  const renderBillGenModal = () => {
    if (!billGenModal) return null;
    const isSummary = billGenModal.mode === 'doctor_summary' || billGenModal.mode === 'cc_summary';
    const isDoc = billGenModal.mode === 'doctor' || billGenModal.mode === 'doctor_summary';
    const selLoc = acctLocations.find((l) => String(l.id) === billGenModal.locationId);
    const extraDiscNum = Number(billGenModal.extraDisc) || 0;
    const fetchBill = async () => {
      if (isSummary) {
        setBillGenModal({
          ...billGenModal,
          data: { summaryRows: billGenModal.mode === 'doctor_summary' ? docProfit : ccBills },
        });
        return;
      }
      if (!billGenModal.targetId) {
        showToast(isDoc ? 'Select a doctor' : 'Select a collection center');
        return;
      }
      const qs = new URLSearchParams();
      if (billGenModal.dateFrom) qs.set('date_from', billGenModal.dateFrom);
      if (billGenModal.dateTo) qs.set('date_to', billGenModal.dateTo);
      if (isDoc && billGenModal.locationId) qs.set('location_id', billGenModal.locationId);
      const url = isDoc
        ? `/doctor-profit/${billGenModal.targetId}/bill?${qs.toString()}`
        : `/cc-bills/${billGenModal.targetId}/bill?${qs.toString()}`;
      const res = await apiFetch<any>(url);
      setBillGenModal({ ...billGenModal, data: res });
    };
    const printBillWithOrientation = () => {
      const styleId = 'dynamic-bill-page-style';
      let st = document.getElementById(styleId);
      if (!st) {
        st = document.createElement('style');
        st.id = styleId;
        document.head.appendChild(st);
      }
      st.textContent = `@media print { @page { size: ${billGenModal.orientation === 'horizontal' ? 'landscape' : 'portrait'}; margin: 10mm; } }`;
      printSection('bill-gen-print-sheet');
    };
    return (
      <div className="modal-backdrop">
        <div className="modal-card" style={{ maxWidth: billGenModal.orientation === 'horizontal' ? 1050 : 820, width: '96%' }}>
          <div className="between" style={{ marginBottom: 10 }}>
            <h2 style={{ margin: 0 }}>
              {billGenModal.mode === 'doctor'
                ? 'Generate & Print Doctor Bill'
                : billGenModal.mode === 'cc'
                  ? 'Generate & Print Collection Center Bill'
                  : billGenModal.mode === 'doctor_summary'
                    ? 'Summary Bill — All Doctors'
                    : 'Summary Bill — All Collection Centers'}
            </h2>
            <button type="button" className="small" onClick={() => setBillGenModal(null)}>Close</button>
          </div>

          <div className="grid4" style={{ gap: 8, marginBottom: 10, alignItems: 'end' }}>
            {!isSummary && (
              <div>
                <label style={{ fontSize: 12, color: 'var(--muted)' }}>{isDoc ? 'Doctor *' : 'Collection Center *'}</label>
                <SearchSelect
                  options={
                    isDoc
                      ? docProfit.map((d) => ({ value: String(d.doctor_id), label: d.name, sub: `${d.share_pct}%` }))
                      : ccBills.map((b) => ({ value: String(b.location_id), label: `${b.name} (${b.code})` }))
                  }
                  value={billGenModal.targetId}
                  onChange={(val) => setBillGenModal({ ...billGenModal, targetId: val, data: null })}
                  placeholder={isDoc ? 'Search doctor...' : 'Search CC...'}
                />
              </div>
            )}
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>CC Header &amp; Footer</label>
              <select
                value={billGenModal.locationId}
                onChange={(e) => setBillGenModal({ ...billGenModal, locationId: e.target.value })}
                style={{ width: '100%' }}
              >
                <option value="">Main Lab Header</option>
                {acctLocations.map((l) => (
                  <option key={l.id} value={String(l.id)}>{l.name} ({l.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Date From</label>
              <input type="date" value={billGenModal.dateFrom} onChange={(e) => setBillGenModal({ ...billGenModal, dateFrom: e.target.value })} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Date To</label>
              <input type="date" value={billGenModal.dateTo} onChange={(e) => setBillGenModal({ ...billGenModal, dateTo: e.target.value })} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Last / Due Date</label>
              <input type="date" value={billGenModal.dueDate} onChange={(e) => setBillGenModal({ ...billGenModal, dueDate: e.target.value })} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Extra Discount (Rs)</label>
              <input type="number" min="0" value={billGenModal.extraDisc} onChange={(e) => setBillGenModal({ ...billGenModal, extraDisc: e.target.value })} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Layout Orientation</label>
              <select
                value={billGenModal.orientation}
                onChange={(e) => setBillGenModal({ ...billGenModal, orientation: e.target.value as 'vertical' | 'horizontal' })}
                style={{ width: '100%' }}
              >
                <option value="vertical">Vertical (Portrait)</option>
                <option value="horizontal">Horizontal (Landscape)</option>
              </select>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="primary" onClick={fetchBill}>Fetch Bill</button>
              {billGenModal.data && (
                <>
                  <button type="button" onClick={printBillWithOrientation}>Print Bill</button>
                  {!isSummary && (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          const targetObj = isDoc
                            ? docProfit.find((d) => String(d.doctor_id) === billGenModal.targetId)
                            : ccBills.find((b) => String(b.location_id) === billGenModal.targetId);
                          await apiFetch('/generated-bills', {
                            method: 'POST',
                            body: JSON.stringify({
                              bill_type: isDoc ? 'doctor' : 'cc',
                              target_id: Number(billGenModal.targetId),
                              target_name: targetObj?.name || (isDoc ? 'Doctor' : 'Collection Center'),
                              date_from: billGenModal.dateFrom,
                              date_to: billGenModal.dateTo,
                              due_date: billGenModal.dueDate || null,
                              extra_discount: Number(billGenModal.extraDisc || 0),
                              send_now: false,
                              rows: billGenModal.data.rows || [],
                              totals: billGenModal.data.totals || {},
                            }),
                          });
                          loadGeneratedBills();
                          showToast('Generated bill saved to ledger');
                        }}
                      >
                        Save Bill
                      </button>
                      <button
                        type="button"
                        className="primary"
                        onClick={async () => {
                          const targetObj = isDoc
                            ? docProfit.find((d) => String(d.doctor_id) === billGenModal.targetId)
                            : ccBills.find((b) => String(b.location_id) === billGenModal.targetId);
                          await apiFetch('/generated-bills', {
                            method: 'POST',
                            body: JSON.stringify({
                              bill_type: isDoc ? 'doctor' : 'cc',
                              target_id: Number(billGenModal.targetId),
                              target_name: targetObj?.name || (isDoc ? 'Doctor' : 'Collection Center'),
                              date_from: billGenModal.dateFrom,
                              date_to: billGenModal.dateTo,
                              due_date: billGenModal.dueDate || null,
                              extra_discount: Number(billGenModal.extraDisc || 0),
                              send_now: true,
                              rows: billGenModal.data.rows || [],
                              totals: billGenModal.data.totals || {},
                            }),
                          });
                          loadGeneratedBills();
                          showToast(`Saved & sent bill to ${isDoc ? 'Doctor' : 'CC'}`);
                        }}
                      >
                        Save &amp; Send
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {billGenModal.data && (
            <div
              id="bill-gen-print-sheet"
              style={{
                border: '1px solid var(--border2)',
                borderRadius: 8,
                padding: 16,
                background: '#fff',
                color: '#111',
                maxHeight: 420,
                overflow: 'auto',
              }}
            >
              {/* CC Header */}
              <div style={{ borderBottom: '2px solid #0f172a', paddingBottom: 8, marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: 17, fontWeight: 700 }}>{billGenModal.data.header?.lab_name || 'Diagnostic Laboratory'}</div>
                  <div style={{ fontSize: 12, color: '#334155' }}>
                    Collection Center: <strong>{selLoc?.name || billGenModal.data.header?.cc_name || 'Main Lab'}</strong>
                    {(selLoc?.address || billGenModal.data.header?.address) ? ` · ${selLoc?.address || billGenModal.data.header?.address}` : ''}
                    {(selLoc?.phone || billGenModal.data.header?.phone) ? ` · Tel: ${selLoc?.phone || billGenModal.data.header?.phone}` : ''}
                  </div>
                </div>
                <div style={{ textAlign: 'right', fontSize: 12 }}>
                  <div><strong>{isSummary ? 'SUMMARY BILL' : isDoc ? 'DOCTOR COMMISSION BILL' : 'COLLECTION CENTER BILL'}</strong></div>
                  <div>Period: {billGenModal.dateFrom} to {billGenModal.dateTo}</div>
                  {billGenModal.dueDate && <div>Due / Last Date: <strong>{billGenModal.dueDate}</strong></div>}
                </div>
              </div>

              {isSummary ? (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9', textAlign: 'left' }}>
                      <th style={{ padding: 6 }}>{isDoc ? 'Doctor' : 'Collection Center'}</th>
                      <th style={{ padding: 6 }}>{isDoc ? 'Share %' : 'Invoices'}</th>
                      <th style={{ padding: 6 }}>{isDoc ? 'Total Profit' : 'Gross Billed'}</th>
                      <th style={{ padding: 6 }}>{isDoc ? 'Paid' : 'Collected'}</th>
                      <th style={{ padding: 6 }}>{isDoc ? 'Pending' : 'Balance Due'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(billGenModal.data.summaryRows || []).map((row: any, idx: number) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: 6 }}><strong>{row.name}</strong></td>
                        <td style={{ padding: 6 }}>{isDoc ? `${row.share_pct}%` : row.invoice_count}</td>
                        <td style={{ padding: 6 }}>{formatMoney(isDoc ? row.total_profit : row.gross_billed)}</td>
                        <td style={{ padding: 6 }}>{formatMoney(isDoc ? row.paid_amount : row.collected)}</td>
                        <td style={{ padding: 6 }}><strong>{formatMoney(isDoc ? row.remaining : row.balance_due)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <>
                  {isDoc && billGenModal.data.doctor && (
                    <div style={{ marginBottom: 8, fontSize: 12.5 }}>
                      Doctor: <strong>{billGenModal.data.doctor.name}</strong> ({billGenModal.data.doctor.specialization || 'Consultant'}) · Share: <strong>{billGenModal.data.doctor.share_pct}%</strong>
                    </div>
                  )}
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5 }}>
                    <thead>
                      <tr style={{ background: '#f1f5f9', textAlign: 'left' }}>
                        <th style={{ padding: 5 }}>Lab #</th>
                        <th style={{ padding: 5 }}>MR #</th>
                        <th style={{ padding: 5 }}>Patient Details</th>
                        {!isDoc && <th style={{ padding: 5 }}>Doctor / Type</th>}
                        <th style={{ padding: 5 }}>Tests</th>
                        <th style={{ padding: 5 }}>Gross</th>
                        <th style={{ padding: 5 }}>Disc</th>
                        <th style={{ padding: 5 }}>Net</th>
                        <th style={{ padding: 5 }}>{isDoc ? 'Doctor Share' : 'Paid / Bal'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(billGenModal.data.rows || []).map((r: any, i: number) => (
                        <tr key={i} style={{ borderBottom: '1px solid #e2e8f0' }}>
                          <td style={{ padding: 5 }}>{r.lab_number}</td>
                          <td style={{ padding: 5 }}>{r.mr_number}</td>
                          <td style={{ padding: 5 }}>
                            <strong>{r.patient_name}</strong>
                            {(r.patient_age_gender || r.patient_mobile) && (
                              <div style={{ fontSize: 10.5, color: '#475569' }}>
                                {r.patient_age_gender}{r.patient_mobile ? ` · ${r.patient_mobile}` : ''}
                              </div>
                            )}
                          </td>
                          {!isDoc && (
                            <td style={{ padding: 5, fontSize: 11 }}>
                              <div>{r.doctor_name || 'Self'}</div>
                              <div style={{ color: '#475569', fontSize: 10.5 }}>{r.patient_type || 'Self'}</div>
                            </td>
                          )}
                          <td style={{ padding: 5 }}>{r.tests}</td>
                          <td style={{ padding: 5 }}>{formatMoney(r.gross)}</td>
                          <td style={{ padding: 5 }}>{formatMoney(r.discount)}</td>
                          <td style={{ padding: 5 }}>{formatMoney(r.net)}</td>
                          <td style={{ padding: 5 }}>
                            <strong>{isDoc ? formatMoney(r.doctor_share) : `${formatMoney(r.paid)} / ${formatMoney(r.balance)}`}</strong>
                          </td>
                        </tr>
                      ))}
                      {(billGenModal.data.rows || []).length === 0 && (
                        <tr><td colSpan={8} style={{ padding: 12, textAlign: 'center', color: '#64748b' }}>No samples found in this date range.</td></tr>
                      )}
                    </tbody>
                  </table>
                  <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end', gap: 18, fontSize: 12.5 }}>
                    <span>Gross: <strong>{formatMoney(billGenModal.data.totals?.gross)}</strong></span>
                    <span>Discounts: <strong>{formatMoney((billGenModal.data.totals?.discount || 0) + extraDiscNum)}</strong></span>
                    <span>
                      {isDoc ? 'Net Doctor Share Payable: ' : 'Net Balance Due: '}
                      <strong>
                        {formatMoney(
                          Math.max(
                            0,
                            (isDoc ? billGenModal.data.totals?.doctor_share : billGenModal.data.totals?.balance) - extraDiscNum
                          )
                        )}
                      </strong>
                    </span>
                  </div>
                </>
              )}

              {/* CC Footer */}
              <div style={{ borderTop: '1px solid #cbd5e1', marginTop: 14, paddingTop: 6, display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: '#475569' }}>
                <span>{selLoc?.name || billGenModal.data.header?.cc_name || 'Main Lab'} — Accounts &amp; Billing Department</span>
                <span>Printed: {new Date().toLocaleString()}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  useEffect(() => {
    if (activeSub === 'invoices') loadInvoices();
    if (activeSub === 'payments') loadPayments();
    if (activeSub === 'center-rates' || activeSub === 'cc-bills') {
      if (activeSub === 'center-rates') {
        apiFetch<any[]>('/rate-lists').then((rls) => {
          setRateLists(rls);
          if (rls.length > 0) selectRateList(rls[0]);
        });
      }
      apiFetch<any[]>('/admin/locations').then(setAcctLocations).catch(() => {});
      loadCCBills();
      loadGeneratedBills();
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
          setPanelDiscEdit(String(ps[0].discount_pct ?? 0));
          setSelectedPanelRLId('');
          apiFetch<any[]>(`/panels/${ps[0].id}/rates`).then(setPanelRates);
        }
      });
    }
    if (activeSub === 'packages') {
      apiFetch<any[]>('/packages').then(setPackages);
      apiFetch<TestOption[]>('/msds/tests').then(setAllPkgTests).catch(() => {});
    }
    if (activeSub === 'doctor-profit') {
      apiFetch<any[]>('/doctor-profit').then(setDocProfit);
      apiFetch<any[]>('/admin/locations').then(setAcctLocations).catch(() => {});
      loadDocPayments();
      loadGeneratedBills();
    }
    if (activeSub === 'corporate') {
      apiFetch<any[]>('/corporate-clients').then(setCorporate);
      loadGeneratedBills();
    }
    if (activeSub === 'summary') {
      apiFetch<any[]>('/admin/locations').then(setAcctLocations).catch(() => {});
      apiFetch<any>('/accounting/summary').then(setSummary);
    }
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
    const filteredDocTests = rlRates.filter((r) => {
      if (!docRateSearch.trim()) return true;
      const q = docRateSearch.toLowerCase();
      return r.code.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || (r.category || '').toLowerCase().includes(q);
    });
    return (
      <div>
        <div className="between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Doctor Rate List</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Configure Doctor Share %, open Discount Beared By, and per-test custom rates</div>
          </div>
          <button type="button" onClick={() => navigate('accounting', 'rates')}>← Back to Rate Lists</button>
        </div>
        <div className="panel">
          <div className="grid4" style={{ alignItems: 'end' }}>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Doctor</label>
              <SearchSelect
                options={doctors.map((d) => ({ value: String(d.id), label: d.name, sub: `${d.share_pct ?? 15}%` }))}
                value={String(selectedDoc?.id || '')}
                onChange={(val) => {
                  const doc = doctors.find((d) => d.id === Number(val));
                  setSelectedDoc(doc);
                  if (doc) setDocCatPct(String(doc.share_pct ?? 15));
                }}
                placeholder="Search doctor..."
              />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Test Category</label>
              <select value={docCat} onChange={(e) => setDocCat(e.target.value)} style={{ width: '100%' }}>
                <option>All Categories</option>
                <option>Haematology</option>
                <option>Biochemistry</option>
                <option>Hormones</option>
                <option>Pathology</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Doctor Share %</label>
              <input type="number" step="0.5" value={docCatPct} onChange={(e) => setDocCatPct(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Discount Beared By (Open Field)</label>
              <input
                list="doc-disc-bearer-opts"
                value={docDiscBearer}
                onChange={(e) => setDocDiscBearer(e.target.value)}
                placeholder="e.g. Lab 70% / Doctor 30%"
                style={{ width: '100%' }}
              />
              <datalist id="doc-disc-bearer-opts">
                <option value="Lab 100%" />
                <option value="Doctor 100%" />
                <option value="Lab 50% / Doctor 50%" />
                <option value="Lab 70% / Doctor 30%" />
              </datalist>
            </div>
          </div>
          <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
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
          <div className="between" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <input
              value={docRateSearch}
              onChange={(e) => setDocRateSearch(e.target.value)}
              placeholder="Search test by code, name, or category..."
              style={{ minWidth: 280 }}
            />
            {selectedRL && (
              <button
                type="button"
                className="small primary"
                onClick={async () => {
                  await apiFetch(`/rate-lists/${selectedRL.id}/rates`, {
                    method: 'PUT',
                    body: JSON.stringify({
                      rates: rlRates.map((r) => {
                        const ov = docTestRates[r.test_id];
                        return {
                          test_id: r.test_id,
                          rate: Number(ov?.rate ?? r.rate ?? r.base_rate),
                          tat_hours: Number(r.tat_hours || 6),
                        };
                      }),
                    }),
                  });
                  showToast('Per-test rates saved');
                }}
              >
                Save Per-Test Rates
              </button>
            )}
          </div>
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Test</th>
                <th>Category</th>
                <th className="num-col">Standard Rate</th>
                <th style={{ width: 130 }}>Doctor Test Rate (Rs)</th>
                <th style={{ width: 110 }}>Share %</th>
                <th className="num-col">Doctor Share (Rs)</th>
              </tr>
            </thead>
            <tbody>
              {filteredDocTests.map((r) => {
                const ov = docTestRates[r.test_id];
                const testRate = Number(ov?.rate ?? r.rate ?? r.base_rate);
                const testPct = Number(ov?.share_pct ?? (docCat === 'All Categories' || r.category === docCat ? pct : 0));
                const shareAmt = Math.round((testRate * testPct) / 100);
                return (
                  <tr key={r.test_id}>
                    <td><strong>{r.code}</strong></td>
                    <td>{r.name}</td>
                    <td>{r.category}</td>
                    <td className="num-col">{formatMoney(r.base_rate)}</td>
                    <td>
                      <input
                        type="number"
                        value={ov?.rate ?? String(r.rate ?? r.base_rate)}
                        onChange={(e) =>
                          setDocTestRates((prev) => ({
                            ...prev,
                            [r.test_id]: { rate: e.target.value, share_pct: prev[r.test_id]?.share_pct ?? String(testPct) },
                          }))
                        }
                        style={{ width: '100%' }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        step="0.5"
                        value={ov?.share_pct ?? String(testPct)}
                        onChange={(e) =>
                          setDocTestRates((prev) => ({
                            ...prev,
                            [r.test_id]: { rate: prev[r.test_id]?.rate ?? String(testRate), share_pct: e.target.value },
                          }))
                        }
                        style={{ width: '100%' }}
                      />
                    </td>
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
                <th>CC</th>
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
                  <td>
                    <span className={`tag ${p.approval_status === 'Approved' ? 'green' : 'blue'}`}>{p.approval_status}</span>
                    {p.is_edited && <span className="tag amber" style={{ marginLeft: 6 }} title="This payment was edited">★ Edited</span>}
                  </td>
                  {(actions.edit_payment || actions.delete_payment) && (
                    <td>
                      <div className="row">
                        {actions.edit_payment && (
                          <button
                            type="button"
                            className="small"
                            onClick={() => setEditPayModal({ id: p.id, invoice_number: p.invoice_number, amount: String(p.amount), method: p.method || 'Cash' })}
                          >
                            Edit
                          </button>
                        )}
                        {actions.delete_payment && (
                          <button
                            type="button"
                            className="small danger"
                            onClick={() => setDeletePayModal({ id: p.id, invoice_number: p.invoice_number, amount: p.amount })}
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
        {editPayModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 420 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Edit Payment</h2>
                <button type="button" className="small" onClick={() => setEditPayModal(null)}>Close</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const amt = Number(editPayModal.amount);
                  if (!amt || amt <= 0) return;
                  try {
                    await apiFetch(`/payments/${editPayModal.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ amount: amt, method: editPayModal.method }),
                    });
                    showToast('Payment updated & audit-logged');
                    setEditPayModal(null);
                    loadPayments();
                  } catch (err: any) {
                    showToast(err.message || 'Failed to update payment');
                  }
                }}
              >
                <div className="form-grid" style={{ gridTemplateColumns: '1fr', gap: 10 }}>
                  <label>
                    Amount for {editPayModal.invoice_number} *
                    <input type="number" min={1} step="0.01" value={editPayModal.amount} onChange={(e) => setEditPayModal({ ...editPayModal, amount: e.target.value })} required />
                  </label>
                  <label>
                    Method
                    <select value={editPayModal.method} onChange={(e) => setEditPayModal({ ...editPayModal, method: e.target.value })}>
                      <option value="Cash">Cash</option>
                      <option value="Card">Card</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Online">Online</option>
                    </select>
                  </label>
                </div>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setEditPayModal(null)}>Cancel</button>
                  <button type="submit" className="primary">Save Payment</button>
                </div>
              </form>
            </div>
          </div>
        )}
        {deletePayModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 420 }}>
              <h2 style={{ marginTop: 0 }}>Delete Payment</h2>
              <p>Delete payment of <strong>{formatMoney(deletePayModal.amount)}</strong> for <strong>{deletePayModal.invoice_number}</strong>?</p>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" onClick={() => setDeletePayModal(null)}>Cancel</button>
                <button
                  type="button"
                  className="danger"
                  onClick={async () => {
                    try {
                      await apiFetch(`/payments/${deletePayModal.id}`, { method: 'DELETE' });
                      showToast('Payment deleted & audit-logged');
                      setDeletePayModal(null);
                      loadPayments();
                    } catch (err: any) {
                      showToast(err.message || 'Failed to delete payment');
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

  if (activeSub === 'center-rates' || activeSub === 'cc-bills') {
    const isMain = selectedRL?.is_default || (selectedRL?.location_name || '').toLowerCase().includes('main');
    const categories = ['All', ...Array.from(new Set(rlRates.map((r) => r.category || 'General')))];
    return (
      <div>
        {activeSub === 'cc-bills' ? (
          <div style={{ marginBottom: 12 }}>
            <h1 style={{ margin: 0 }}>Collection Center (CC) Bills &amp; Payments</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Generate date-filtered CC bills, send to collection centers, view registered patients, and record payments</div>
          </div>
        ) : (
        <div className="between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Collection Center Rates &amp; CC Share</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Select Collection Center from dropdown, edit category-wise rates & TAT</div>
          </div>
          <div style={{ minWidth: 280 }}>
            <SearchSelect
              options={rateLists.map((rl) => ({ value: String(rl.id), label: rl.name }))}
              value={String(selectedRL?.id || '')}
              onChange={(val) => {
                const found = rateLists.find((x) => x.id === Number(val));
                if (found) selectRateList(found);
              }}
              placeholder="Search Collection Center..."
            />
          </div>
        </div>
        )}

        {activeSub === 'center-rates' && selectedRL && (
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
                    onClick={() => setBulkPctModal({ pct: '10' })}
                  >
                    Bulk % Apply
                  </button>
                  <button
                    type="button"
                    className="small"
                    onClick={() => {
                      const others = rateLists.filter((x) => x.id !== selectedRL.id);
                      if (others.length === 0) return;
                      setDupRateModal({ targetId: String(others[0].id) });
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
                    <th style={{ width: 120 }}>CC Rate (Rs)</th>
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
                        <input
                          list="cc-disc-bearer-opts"
                          value={r.discount_beared_by || 'Inherit'}
                          onChange={(e) => {
                            const copy = [...rlRates];
                            copy[idx] = { ...r, discount_beared_by: e.target.value };
                            setRlRates(copy);
                          }}
                          placeholder="e.g. Lab 70% / CC 30%"
                          style={{ width: '100%' }}
                        />
                        <datalist id="cc-disc-bearer-opts">
                          <option value={`Inherit (${labPct}/${ctrPct}%)`} />
                          <option value="Lab 100%" />
                          <option value="CC 100%" />
                          <option value="50/50" />
                          <option value="Lab 70% / CC 30%" />
                        </datalist>
                      </td>
                    </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="panel" style={{ marginTop: 16 }}>
          <div className="between" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <div className="row" style={{ gap: 8 }}>
              <h3 style={{ margin: 0 }}>CC Bills &amp; Collection Center Ledger</h3>
              <span className="pill">{ccBills.length} centers</span>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <button
                type="button"
                className="small"
                onClick={() => {
                  const today = new Date().toISOString().slice(0, 10);
                  setBillGenModal({
                    mode: 'cc_summary',
                    targetId: '',
                    locationId: acctLocations[0]?.id ? String(acctLocations[0].id) : '',
                    dateFrom: today,
                    dateTo: today,
                    dueDate: '',
                    extraDisc: '0',
                    orientation: 'vertical',
                    data: { summaryRows: ccBills },
                  });
                }}
              >
                Print Summary CC Bill
              </button>
              <button
                type="button"
                className="small primary"
                onClick={() => {
                  const today = new Date().toISOString().slice(0, 10);
                  const firstId = ccBills[0]?.location_id ? String(ccBills[0].location_id) : '';
                  setBillGenModal({
                    mode: 'cc',
                    targetId: firstId,
                    locationId: firstId,
                    dateFrom: today,
                    dateTo: today,
                    dueDate: '',
                    extraDisc: '0',
                    orientation: 'vertical',
                    data: null,
                  });
                }}
              >
                Generate / Print CC Bill
              </button>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12, marginBottom: 14 }}>
            {ccBills.map((b) => (
              <div
                key={`card-${b.location_id}`}
                style={{
                  border: '1px solid var(--border2)',
                  borderRadius: 10,
                  padding: 12,
                  background: 'var(--surface2)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div className="between">
                  <strong style={{ fontSize: 13.5 }}>{b.name}</strong>
                  <span className="tag blue">{b.code}</span>
                </div>
                <div className="grid3" style={{ gap: 6, fontSize: 12 }}>
                  <div><span style={{ color: 'var(--muted)', display: 'block', fontSize: 10.5 }}>Invoices</span><strong>{b.invoice_count}</strong></div>
                  <div><span style={{ color: 'var(--muted)', display: 'block', fontSize: 10.5 }}>Collected</span><strong>{formatMoney(b.collected)}</strong></div>
                  <div><span style={{ color: 'var(--muted)', display: 'block', fontSize: 10.5 }}>Due</span><strong style={{ color: b.balance_due > 0 ? 'var(--red)' : 'var(--accent)' }}>{formatMoney(b.balance_due)}</strong></div>
                </div>
                <div className="row" style={{ gap: 6, marginTop: 4 }}>
                  <button
                    type="button"
                    className="small primary"
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => setPayCCModal({ location_id: b.location_id, name: b.name, balance_due: b.balance_due || 0, amount: String(Math.max(0, b.balance_due || 0)) })}
                  >
                    Pay CC Bill
                  </button>
                  <button
                    type="button"
                    className="small"
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => {
                      const today = new Date().toISOString().slice(0, 10);
                      setBillGenModal({
                        mode: 'cc',
                        targetId: String(b.location_id),
                        locationId: String(b.location_id),
                        dateFrom: today,
                        dateTo: today,
                        dueDate: '',
                        extraDisc: '0',
                        orientation: 'vertical',
                        data: null,
                      });
                    }}
                  >
                    Generate Bill
                  </button>
                </div>
              </div>
            ))}
          </div>
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Collection Center</th>
                <th className="num-col">Invoices</th>
                <th className="num-col">Gross Billed</th>
                <th className="num-col">Collected</th>
                <th className="num-col">CC Paid</th>
                <th className="num-col">Balance Due</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {ccBills.map((b) => (
                <tr key={b.location_id}>
                  <td><strong>{b.code}</strong></td>
                  <td>{b.name}</td>
                  <td className="num-col">{b.invoice_count}</td>
                  <td className="num-col">{formatMoney(b.gross_billed)}</td>
                  <td className="num-col">{formatMoney(b.collected)}</td>
                  <td className="num-col">{formatMoney(b.cc_paid)}</td>
                  <td className="num-col"><strong>{formatMoney(b.balance_due)}</strong></td>
                  <td>
                    <div className="row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="small primary"
                        onClick={() => setPayCCModal({ location_id: b.location_id, name: b.name, balance_due: b.balance_due || 0, amount: String(Math.max(0, b.balance_due || 0)) })}
                      >
                        Pay CC Bill
                      </button>
                      <button
                        type="button"
                        className="small"
                        onClick={() => {
                          const today = new Date().toISOString().slice(0, 10);
                          setBillGenModal({
                            mode: 'cc',
                            targetId: String(b.location_id),
                            locationId: String(b.location_id),
                            dateFrom: today,
                            dateTo: today,
                            dueDate: '',
                            extraDisc: '0',
                            orientation: 'vertical',
                            data: null,
                          });
                        }}
                      >
                        Bill
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <h4 style={{ marginTop: 16, marginBottom: 8 }}>CC Payment Records ({ccPayments.length})</h4>
          <table>
            <thead>
              <tr><th>ID</th><th>Description</th><th className="num-col">Amount</th><th>Paid At</th></tr>
            </thead>
            <tbody>
              {ccPayments.length === 0 ? (
                <tr><td colSpan={4} style={{ color: 'var(--muted)' }}>No CC payments recorded yet.</td></tr>
              ) : (
                ccPayments.map((p) => (
                  <tr key={p.id}>
                    <td>#{p.id}</td>
                    <td>{p.description}</td>
                    <td className="num-col"><strong>{formatMoney(p.amount)}</strong></td>
                    <td>{formatDateTime(p.paid_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <h4 style={{ marginTop: 18, marginBottom: 8 }}>Generated CC Bills History ({generatedCCBills.length} bills)</h4>
          <table>
            <thead>
              <tr>
                <th>Bill #</th>
                <th>Collection Center</th>
                <th>Period</th>
                <th className="num-col">Patients</th>
                <th className="num-col">Net Bill</th>
                <th className="num-col">Paid</th>
                <th className="num-col">Balance</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {generatedCCBills.length === 0 ? (
                <tr><td colSpan={9} style={{ color: 'var(--muted)' }}>No CC bills saved yet. Use "Generate / Print CC Bill" and click "Save Bill" or "Save &amp; Send".</td></tr>
              ) : (
                generatedCCBills.map((gb) => (
                  <tr key={gb.id}>
                    <td><strong>{gb.bill_number}</strong></td>
                    <td>{gb.target_name}</td>
                    <td style={{ fontSize: 12 }}>{gb.date_from} → {gb.date_to}</td>
                    <td className="num-col">
                      <button type="button" className="small" onClick={() => setBillPatientsModal(gb)}>
                        {gb.patient_count} Patients
                      </button>
                    </td>
                    <td className="num-col">{formatMoney(gb.net_amount)}</td>
                    <td className="num-col">{formatMoney(gb.paid_amount)}</td>
                    <td className="num-col"><strong>{formatMoney(gb.balance_due)}</strong></td>
                    <td>
                      <span className={`tag ${gb.status === 'Paid' ? 'green' : gb.status === 'Sent' ? 'blue' : gb.status === 'Partial' ? 'amber' : 'grey'}`}>
                        {gb.status}
                      </span>
                    </td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        {gb.status === 'Generated' && (
                          <button
                            type="button"
                            className="small"
                            onClick={async () => {
                              await apiFetch(`/generated-bills/${gb.id}/send`, { method: 'POST' });
                              loadGeneratedBills();
                              showToast(`Sent ${gb.bill_number} to ${gb.target_name}`);
                            }}
                          >
                            Send to CC
                          </button>
                        )}
                        {gb.balance_due > 0 && (
                          <button
                            type="button"
                            className="small primary"
                            onClick={() => setPayGenBillModal({ id: gb.id, bill_number: gb.bill_number, target_name: gb.target_name, balance_due: gb.balance_due, amount: String(gb.balance_due), method: 'Bank Transfer' })}
                          >
                            Record Pay
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {payCCModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 420 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Record CC Bill Payment</h2>
                <button type="button" className="small" onClick={() => setPayCCModal(null)}>Close</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const amt = Number(payCCModal.amount);
                  if (!amt || amt <= 0) return;
                  try {
                    await apiFetch(`/cc-bills/${payCCModal.location_id}/pay`, {
                      method: 'POST',
                      body: JSON.stringify({ amount: amt }),
                    });
                    showToast(`Recorded Rs ${amt} CC payment for ${payCCModal.name}`);
                    setPayCCModal(null);
                    loadCCBills();
                  } catch (err: any) {
                    showToast(err.message || 'Failed to record CC payment');
                  }
                }}
              >
                <p style={{ marginTop: 0, fontSize: 13 }}>Collection Center: <strong>{payCCModal.name}</strong> · Due: <strong>{formatMoney(payCCModal.balance_due)}</strong></p>
                <label>
                  Payment Amount *
                  <input type="number" min={1} step="0.01" value={payCCModal.amount} onChange={(e) => setPayCCModal({ ...payCCModal, amount: e.target.value })} required />
                </label>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setPayCCModal(null)}>Cancel</button>
                  <button type="submit" className="primary">Confirm CC Payment</button>
                </div>
              </form>
            </div>
          </div>
        )}
        {renderBillGenModal()}
        {bulkPctModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 420 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Bulk % Rate Adjustment</h2>
                <button type="button" className="small" onClick={() => setBulkPctModal(null)}>Close</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await apiFetch(`/rate-lists/${selectedRL.id}/apply-percentage`, {
                      method: 'POST',
                      body: JSON.stringify({ percent_change: Number(bulkPctModal.pct) }),
                    });
                    showToast(`Applied ${bulkPctModal.pct}% change`);
                    setBulkPctModal(null);
                    selectRateList(selectedRL);
                  } catch (err: any) {
                    showToast(err.message || 'Failed to apply percentage');
                  }
                }}
              >
                <label>
                  Percentage Change (e.g. 10 for +10%, -10 for -10%)
                  <input type="number" step="0.5" value={bulkPctModal.pct} onChange={(e) => setBulkPctModal({ pct: e.target.value })} required />
                </label>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setBulkPctModal(null)}>Cancel</button>
                  <button type="submit" className="primary">Apply % Change</button>
                </div>
              </form>
            </div>
          </div>
        )}
        {dupRateModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 440 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Duplicate Rate List</h2>
                <button type="button" className="small" onClick={() => setDupRateModal(null)}>Close</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await apiFetch(`/rate-lists/${selectedRL.id}/duplicate`, {
                      method: 'POST',
                      body: JSON.stringify({ target_rate_list_id: Number(dupRateModal.targetId) }),
                    });
                    showToast('Rate list duplicated');
                    setDupRateModal(null);
                  } catch (err: any) {
                    showToast(err.message || 'Failed to duplicate rate list');
                  }
                }}
              >
                <label>
                  Copy <strong>{selectedRL?.name}</strong> to Target Rate List
                  <select value={dupRateModal.targetId} onChange={(e) => setDupRateModal({ targetId: e.target.value })}>
                    {rateLists.filter((x) => x.id !== selectedRL?.id).map((o) => (
                      <option key={o.id} value={o.id}>{o.name}</option>
                    ))}
                  </select>
                </label>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setDupRateModal(null)}>Cancel</button>
                  <button type="submit" className="primary">Duplicate</button>
                </div>
              </form>
            </div>
          </div>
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
        <div className="row" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div style={{ minWidth: 260 }}>
            <SearchSelect
              options={panels.map((p) => ({ value: String(p.id), label: `${p.name} (${p.code}) — ${p.discount_pct || 0}% disc` }))}
              value={String(selectedPanel?.id || '')}
              onChange={(val) => {
                const p = panels.find((x) => x.id === Number(val));
                setSelectedPanel(p);
                setPanelDiscEdit(String(p?.discount_pct ?? 0));
                setSelectedPanelRLId('');
                if (p) apiFetch<any[]>(`/panels/${p.id}/rates`).then(setPanelRates);
              }}
              placeholder="Search Panel..."
            />
          </div>
          {selectedPanel && (
            <>
              <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                <label style={{ fontSize: 12, color: 'var(--muted)' }}>Panel Discount %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={panelDiscEdit}
                  onChange={(e) => setPanelDiscEdit(e.target.value)}
                  style={{ width: 76 }}
                />
                <button
                  type="button"
                  onClick={async () => {
                    const updated = await apiFetch<any>(`/panels/${selectedPanel.id}`, {
                      method: 'PUT',
                      body: JSON.stringify({ discount_pct: Number(panelDiscEdit || 0) }),
                    });
                    setPanels(panels.map((x) => (x.id === selectedPanel.id ? { ...x, discount_pct: updated.discount_pct } : x)));
                    setSelectedPanel({ ...selectedPanel, discount_pct: updated.discount_pct });
                    showToast(`Updated ${selectedPanel.name} discount to ${updated.discount_pct}%`);
                  }}
                >
                  Save Discount %
                </button>
              </div>
              <div style={{ minWidth: 220 }}>
                <SearchSelect
                  options={[
                    { value: '', label: `${selectedPanel.name} — Default Rate List` },
                    ...((selectedPanel.rate_lists || []).map((rl: any) => ({
                      value: String(rl.id),
                      label: `${rl.name} (${rl.discount_pct || 0}% disc)`,
                    }))),
                  ]}
                  value={selectedPanelRLId}
                  onChange={async (val) => {
                    setSelectedPanelRLId(val);
                    if (!val) {
                      apiFetch<any[]>(`/panels/${selectedPanel.id}/rates`).then(setPanelRates);
                    } else {
                      const rlRatesRes = await apiFetch<any[]>(`/rate-lists/${val}/rates`);
                      setPanelRates(
                        rlRatesRes.map((r) => ({
                          test_id: r.test_id,
                          code: r.code,
                          name: r.name,
                          category: r.category,
                          base_rate: r.base_rate,
                          rate: r.rate,
                          is_included: true,
                        }))
                      );
                    }
                  }}
                  placeholder="Select Panel Rate List..."
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewPanelRLName('');
                  setNewPanelRLDisc(String(selectedPanel.discount_pct ?? 0));
                  setCopyFromPanelRLId('');
                  setCopyFromPanelId(String(selectedPanel.id));
                  setShowNewPanelRL(true);
                }}
              >
                + New / Copy Rate List
              </button>
              <button
                type="button"
                className="primary"
                onClick={async () => {
                  if (selectedPanelRLId) {
                    await apiFetch(`/rate-lists/${selectedPanelRLId}/rates`, {
                      method: 'PUT',
                      body: JSON.stringify({
                        rates: panelRates.map((pr) => ({ test_id: pr.test_id, rate: Number(pr.rate), tat_hours: 6 })),
                      }),
                    });
                    showToast('Saved Panel Rate List rates');
                  } else {
                    await apiFetch(`/panels/${selectedPanel.id}/rates`, {
                      method: 'PUT',
                      body: JSON.stringify({
                        rates: panelRates.map((pr) => ({ test_id: pr.test_id, rate: Number(pr.rate), is_included: pr.is_included })),
                      }),
                    });
                    showToast(`Saved ${selectedPanel.name} rates & exclusions`);
                  }
                }}
              >
                Save Panel Rates
              </button>
            </>
          )}
        </div>
        <div className="panel">
          <div className="between" style={{ marginBottom: 10 }}>
            <input
              value={panelRateSearch}
              onChange={(e) => setPanelRateSearch(e.target.value)}
              placeholder="Search panel tests by code, name, or category..."
              style={{ minWidth: 280 }}
            />
          </div>
          <table>
            <thead>
              <tr><th>Included</th><th>Code</th><th>Test Name</th><th>Category</th><th className="num-col">Base Rate</th><th style={{ width: 140 }}>Panel Rate (Rs)</th></tr>
            </thead>
            <tbody>
              {panelRates
                .filter((pr) => {
                  if (!panelRateSearch.trim()) return true;
                  const q = panelRateSearch.toLowerCase();
                  return pr.code.toLowerCase().includes(q) || pr.name.toLowerCase().includes(q) || (pr.category || '').toLowerCase().includes(q);
                })
                .map((pr, idx) => (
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
                <input type="number" min={0} max={100} step="0.5" placeholder="Default Discount %" value={newPanelDiscount} onChange={(e) => setNewPanelDiscount(e.target.value)} />
                <div className="row" style={{ justifyContent: 'flex-end' }}>
                  <button type="button" onClick={() => setShowNewPanel(false)}>Cancel</button>
                  <button
                    type="button"
                    className="primary"
                    onClick={async () => {
                      const created = await apiFetch<any>('/panels', {
                        method: 'POST',
                        body: JSON.stringify({
                          name: newPanelName,
                          code: newPanelCode,
                          contact: newPanelContact,
                          discount_pct: Number(newPanelDiscount || 0),
                        }),
                      });
                      setShowNewPanel(false);
                      setNewPanelName('');
                      setNewPanelCode('');
                      setNewPanelContact('');
                      setNewPanelDiscount('0');
                      showToast(`Panel ${created.name} created`);
                      const ps = await apiFetch<any[]>('/panels');
                      setPanels(ps);
                      const found = ps.find((x) => x.id === created.id) || created;
                      setSelectedPanel(found);
                      setPanelDiscEdit(String(found.discount_pct ?? 0));
                      setSelectedPanelRLId('');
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
        {showNewPanelRL && selectedPanel && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 460 }}>
              <div className="between" style={{ marginBottom: 10 }}>
                <h2 style={{ margin: 0 }}>New / Copy Rate List for {selectedPanel.name}</h2>
                <button type="button" className="small" onClick={() => setShowNewPanelRL(false)}>Close</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <label>
                  Rate List Name *
                  <input placeholder="e.g. Executive Tier 2026" value={newPanelRLName} onChange={(e) => setNewPanelRLName(e.target.value)} />
                </label>
                <label>
                  Rate List Discount %
                  <input type="number" min={0} max={100} step="0.5" value={newPanelRLDisc} onChange={(e) => setNewPanelRLDisc(e.target.value)} />
                </label>
                <label>
                  Copy Rates From Panel (optional)
                  <select value={copyFromPanelId} onChange={(e) => setCopyFromPanelId(e.target.value)}>
                    <option value="">-- Don't copy from panel --</option>
                    {panels.map((p) => (
                      <option key={p.id} value={String(p.id)}>{p.name} ({p.code})</option>
                    ))}
                  </select>
                </label>
                <label>
                  Or Copy From Existing Panel Rate List (optional)
                  <select value={copyFromPanelRLId} onChange={(e) => setCopyFromPanelRLId(e.target.value)}>
                    <option value="">-- None --</option>
                    {panels.flatMap((p) =>
                      (p.rate_lists || []).map((rl: any) => (
                        <option key={rl.id} value={String(rl.id)}>{p.name} → {rl.name}</option>
                      ))
                    )}
                  </select>
                </label>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
                  <button type="button" onClick={() => setShowNewPanelRL(false)}>Cancel</button>
                  <button
                    type="button"
                    className="primary"
                    onClick={async () => {
                      if (!newPanelRLName.trim()) {
                        showToast('Rate list name is required');
                        return;
                      }
                      const createdRL = await apiFetch<any>(`/panels/${selectedPanel.id}/rate-lists`, {
                        method: 'POST',
                        body: JSON.stringify({
                          name: newPanelRLName.trim(),
                          discount_pct: Number(newPanelRLDisc || 0),
                          copy_from_rate_list_id: copyFromPanelRLId ? Number(copyFromPanelRLId) : null,
                          copy_from_panel_id: !copyFromPanelRLId && copyFromPanelId ? Number(copyFromPanelId) : null,
                        }),
                      });
                      setShowNewPanelRL(false);
                      showToast(`Created rate list "${createdRL.name}" under ${selectedPanel.name}`);
                      const ps = await apiFetch<any[]>('/panels');
                      setPanels(ps);
                      const updatedPanel = ps.find((x) => x.id === selectedPanel.id);
                      if (updatedPanel) setSelectedPanel(updatedPanel);
                      setSelectedPanelRLId(String(createdRL.id));
                      const rlRatesRes = await apiFetch<any[]>(`/rate-lists/${createdRL.id}/rates`);
                      setPanelRates(
                        rlRatesRes.map((r) => ({
                          test_id: r.test_id,
                          code: r.code,
                          name: r.name,
                          category: r.category,
                          base_rate: r.base_rate,
                          rate: r.rate,
                          is_included: true,
                        }))
                      );
                    }}
                  >
                    Create Rate List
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
            onClick={() => {
              setPkgSelectedTests([]);
              setNewPkgModal({ name: '', code: '', discount_pct: '15' });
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
        {newPkgModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 560 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>New Health Package</h2>
                <button type="button" className="small" onClick={() => setNewPkgModal(null)}>Close</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newPkgModal.name.trim() || !newPkgModal.code.trim()) return;
                  if (pkgSelectedTests.length === 0) {
                    showToast('Please search and add at least one test to the package');
                    return;
                  }
                  try {
                    const testIds = pkgSelectedTests.map((t) => t.id);
                    await apiFetch('/packages', {
                      method: 'POST',
                      body: JSON.stringify({
                        name: newPkgModal.name.trim(),
                        code: newPkgModal.code.trim().toUpperCase(),
                        test_ids: testIds,
                        discount_pct: Math.max(0, Number(newPkgModal.discount_pct) || 0),
                      }),
                    });
                    showToast(`Package '${newPkgModal.name.trim()}' created`);
                    setNewPkgModal(null);
                    setPkgSelectedTests([]);
                    apiFetch<any[]>('/packages').then(setPackages);
                  } catch (err: any) {
                    showToast(err.message || 'Failed to create package');
                  }
                }}
              >
                <div className="form-grid" style={{ gridTemplateColumns: '1fr', gap: 10 }}>
                  <label>
                    Package Name *
                    <input value={newPkgModal.name} onChange={(e) => setNewPkgModal({ ...newPkgModal, name: e.target.value })} placeholder="Executive Health Check" required />
                  </label>
                  <label>
                    Package Code *
                    <input value={newPkgModal.code} onChange={(e) => setNewPkgModal({ ...newPkgModal, code: e.target.value })} placeholder="EXEC" required />
                  </label>
                  <label>
                    Discount %
                    <input type="number" min={0} max={100} step="0.5" value={newPkgModal.discount_pct} onChange={(e) => setNewPkgModal({ ...newPkgModal, discount_pct: e.target.value })} />
                  </label>
                  <div>
                    <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Search &amp; Add Tests to Package *</label>
                    <TestSearchAdd
                      allTests={allPkgTests}
                      selectedTests={pkgSelectedTests}
                      onAdd={(t) => {
                        if (!pkgSelectedTests.some((x) => x.id === t.id)) {
                          setPkgSelectedTests([...pkgSelectedTests, t]);
                        }
                      }}
                      onRemove={(id) => setPkgSelectedTests(pkgSelectedTests.filter((x) => x.id !== id))}
                    />
                  </div>
                </div>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setNewPkgModal(null)}>Cancel</button>
                  <button type="submit" className="primary">Create Package</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeSub === 'doctor-profit') {
    return (
      <div>
        <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h1 style={{ margin: 0 }}>Doctor Bills &amp; Profit Ledger</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Commission calculation, payments made, itemized doctor bills &amp; summary</div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button
              type="button"
              onClick={() => {
                const today = new Date().toISOString().slice(0, 10);
                setBillGenModal({
                  mode: 'doctor_summary',
                  targetId: '',
                  locationId: acctLocations[0]?.id ? String(acctLocations[0].id) : '',
                  dateFrom: today,
                  dateTo: today,
                  dueDate: '',
                  extraDisc: '0',
                  orientation: 'vertical',
                  data: { summaryRows: docProfit },
                });
              }}
            >
              Print Summary Bill (All Doctors)
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                const today = new Date().toISOString().slice(0, 10);
                const firstDoc = docProfit[0]?.doctor_id ? String(docProfit[0].doctor_id) : '';
                setBillGenModal({
                  mode: 'doctor',
                  targetId: firstDoc,
                  locationId: acctLocations[0]?.id ? String(acctLocations[0].id) : '',
                  dateFrom: today,
                  dateTo: today,
                  dueDate: '',
                  extraDisc: '0',
                  orientation: 'vertical',
                  data: null,
                });
              }}
            >
              Generate / Print Doctor Bill
            </button>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12, marginBottom: 14 }}>
          {docProfit.map((d) => (
            <div
              key={`doc-card-${d.doctor_id}`}
              className="panel"
              style={{
                marginBottom: 0,
                padding: 14,
                border: '1px solid var(--border2)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div className="between">
                <div>
                  <strong style={{ fontSize: 14 }}>{d.name}</strong>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{d.specialization || 'Consultant'}</div>
                </div>
                <span className="tag blue">{d.share_pct}% Share</span>
              </div>
              <div className="grid3" style={{ gap: 6, fontSize: 12 }}>
                <div><span style={{ color: 'var(--muted)', display: 'block', fontSize: 10.5 }}>Profit</span><strong>{formatMoney(d.total_profit)}</strong></div>
                <div><span style={{ color: 'var(--muted)', display: 'block', fontSize: 10.5 }}>Paid</span><strong>{formatMoney(d.paid_amount)}</strong></div>
                <div><span style={{ color: 'var(--muted)', display: 'block', fontSize: 10.5 }}>Pending</span><strong style={{ color: d.remaining > 0 ? 'var(--red)' : 'var(--accent)' }}>{formatMoney(d.remaining)}</strong></div>
              </div>
              <div className="row" style={{ gap: 6, marginTop: 4 }}>
                <button
                  type="button"
                  className="small primary"
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => setPayDocModal({ doctor_id: d.doctor_id, name: d.name, remaining: d.remaining || 0, amount: String(d.remaining || 0) })}
                >
                  Pay Bill
                </button>
                <button
                  type="button"
                  className="small"
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => {
                    const today = new Date().toISOString().slice(0, 10);
                    setBillGenModal({
                      mode: 'doctor',
                      targetId: String(d.doctor_id),
                      locationId: acctLocations[0]?.id ? String(acctLocations[0].id) : '',
                      dateFrom: today,
                      dateTo: today,
                      dueDate: '',
                      extraDisc: '0',
                      orientation: 'vertical',
                      data: null,
                    });
                  }}
                >
                  Generate Bill
                </button>
              </div>
            </div>
          ))}
        </div>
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
                        onClick={() => setPayDocModal({ doctor_id: d.doctor_id, name: d.name, remaining: d.remaining || 0, amount: String(d.remaining || 0) })}
                      >
                        Pay Bill
                      </button>
                      <button
                        type="button"
                        className="small"
                        onClick={() => {
                          const today = new Date().toISOString().slice(0, 10);
                          setBillGenModal({
                            mode: 'doctor',
                            targetId: String(d.doctor_id),
                            locationId: acctLocations[0]?.id ? String(acctLocations[0].id) : '',
                            dateFrom: today,
                            dateTo: today,
                            dueDate: '',
                            extraDisc: '0',
                            orientation: 'vertical',
                            data: null,
                          });
                        }}
                      >
                        Print Bill
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="between" style={{ marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>Doctor Payment Records</h3>
            <span className="pill">{docPayments.length} records</span>
          </div>
          <table>
            <thead>
              <tr><th>ID</th><th>Description</th><th className="num-col">Amount</th><th>Paid At</th></tr>
            </thead>
            <tbody>
              {docPayments.length === 0 ? (
                <tr><td colSpan={4} style={{ color: 'var(--muted)' }}>No doctor payments recorded yet.</td></tr>
              ) : (
                docPayments.map((p) => (
                  <tr key={p.id}>
                    <td>#{p.id}</td>
                    <td>{p.description}</td>
                    <td className="num-col"><strong>{formatMoney(p.amount)}</strong></td>
                    <td>{formatDateTime(p.paid_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="between" style={{ marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>Generated Doctor Bills History</h3>
            <span className="pill">{generatedDocBills.length} bills</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>Bill #</th>
                <th>Doctor</th>
                <th>Period</th>
                <th className="num-col">Patients</th>
                <th className="num-col">Net Bill</th>
                <th className="num-col">Paid</th>
                <th className="num-col">Balance</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {generatedDocBills.length === 0 ? (
                <tr><td colSpan={9} style={{ color: 'var(--muted)' }}>No doctor bills saved yet. Use "Generate / Print Doctor Bill" and click "Save Bill" or "Save &amp; Send".</td></tr>
              ) : (
                generatedDocBills.map((gb) => (
                  <tr key={gb.id}>
                    <td><strong>{gb.bill_number}</strong></td>
                    <td>{gb.target_name}</td>
                    <td style={{ fontSize: 12 }}>{gb.date_from} → {gb.date_to}</td>
                    <td className="num-col">
                      <button type="button" className="small" onClick={() => setBillPatientsModal(gb)}>
                        {gb.patient_count} Patients
                      </button>
                    </td>
                    <td className="num-col">{formatMoney(gb.net_amount)}</td>
                    <td className="num-col">{formatMoney(gb.paid_amount)}</td>
                    <td className="num-col"><strong>{formatMoney(gb.balance_due)}</strong></td>
                    <td>
                      <span className={`tag ${gb.status === 'Paid' ? 'green' : gb.status === 'Sent' ? 'blue' : gb.status === 'Partial' ? 'amber' : 'grey'}`}>
                        {gb.status}
                      </span>
                    </td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        {gb.status === 'Generated' && (
                          <button
                            type="button"
                            className="small"
                            onClick={async () => {
                              await apiFetch(`/generated-bills/${gb.id}/send`, { method: 'POST' });
                              loadGeneratedBills();
                              showToast(`Sent ${gb.bill_number} to ${gb.target_name}`);
                            }}
                          >
                            Send
                          </button>
                        )}
                        {gb.balance_due > 0 && (
                          <button
                            type="button"
                            className="small primary"
                            onClick={() => setPayGenBillModal({ id: gb.id, bill_number: gb.bill_number, target_name: gb.target_name, balance_due: gb.balance_due, amount: String(gb.balance_due), method: 'Cash' })}
                          >
                            Record Pay
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {payDocModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 420 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Pay Doctor Bill</h2>
                <button type="button" className="small" onClick={() => setPayDocModal(null)}>Close</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const amt = Number(payDocModal.amount);
                  if (!amt || amt <= 0) return;
                  try {
                    await apiFetch(`/doctor-profit/${payDocModal.doctor_id}/pay`, {
                      method: 'POST',
                      body: JSON.stringify({ amount: amt }),
                    });
                    showToast(`Recorded Rs ${amt} payment to ${payDocModal.name}`);
                    setPayDocModal(null);
                    apiFetch<any[]>('/doctor-profit').then(setDocProfit);
                    loadDocPayments();
                  } catch (err: any) {
                    showToast(err.message || 'Failed to record payment');
                  }
                }}
              >
                <p style={{ marginTop: 0, fontSize: 13 }}>Doctor: <strong>{payDocModal.name}</strong> · Pending: <strong>{formatMoney(payDocModal.remaining)}</strong></p>
                <label>
                  Payment Amount *
                  <input type="number" min={1} step="0.01" value={payDocModal.amount} onChange={(e) => setPayDocModal({ ...payDocModal, amount: e.target.value })} required />
                </label>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setPayDocModal(null)}>Cancel</button>
                  <button type="submit" className="primary">Confirm Payment</button>
                </div>
              </form>
            </div>
          </div>
        )}
        {renderBillGenModal()}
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
                      onClick={() => setCorpPayModal({ id: c.id, name: c.name, balance: c.balance || 0, amount: String(c.balance || 0) })}
                    >
                      + Add Payment
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {corpPayModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 420 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Record Corporate Payment</h2>
                <button type="button" className="small" onClick={() => setCorpPayModal(null)}>Close</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const amt = Number(corpPayModal.amount);
                  if (!amt || amt <= 0) return;
                  try {
                    await apiFetch(`/corporate-clients/${corpPayModal.id}/pay`, {
                      method: 'POST',
                      body: JSON.stringify({ amount: amt }),
                    });
                    showToast(`Payment recorded for ${corpPayModal.name}`);
                    setCorpPayModal(null);
                    apiFetch<any[]>('/corporate-clients').then(setCorporate);
                  } catch (err: any) {
                    showToast(err.message || 'Failed to record corporate payment');
                  }
                }}
              >
                <p style={{ marginTop: 0, fontSize: 13 }}>Client: <strong>{corpPayModal.name}</strong> · Balance: <strong>{formatMoney(corpPayModal.balance)}</strong></p>
                <label>
                  Amount *
                  <input type="number" min={1} step="0.01" value={corpPayModal.amount} onChange={(e) => setCorpPayModal({ ...corpPayModal, amount: e.target.value })} required />
                </label>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setCorpPayModal(null)}>Cancel</button>
                  <button type="submit" className="primary">Record Payment</button>
                </div>
              </form>
            </div>
          </div>
        )}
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
      { key: 'location_collection', label: 'Collection Center-wise Collection Report' },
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
                const qs = new URLSearchParams({ report_key: k });
                if (summaryFrom) qs.set('date_from', summaryFrom);
                if (summaryTo) qs.set('date_to', summaryTo);
                if (summaryLocId) qs.set('location_id', summaryLocId);
                apiFetch<any>(`/accounting/summary?${qs.toString()}`).then(setSummary);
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
              onClick={() => {
                const qs = new URLSearchParams({ report_key: reportKey, format: 'xlsx' });
                if (summaryFrom) qs.set('date_from', summaryFrom);
                if (summaryTo) qs.set('date_to', summaryTo);
                if (summaryLocId) qs.set('location_id', summaryLocId);
                apiDownload(`/accounting/summary?${qs.toString()}`, `accounting-${reportKey}.xlsx`);
              }}
            >
              Export Excel (.xlsx)
            </button>
          </div>
        </div>
        <div className="panel between" style={{ padding: 12, flexWrap: 'wrap', gap: 10 }}>
          <div className="row" style={{ gap: 8 }}>
            <label style={{ fontSize: 12, color: 'var(--muted)' }}>Collection Center:</label>
            <select
              value={summaryLocId}
              onChange={(e) => {
                const lid = e.target.value;
                setSummaryLocId(lid);
                const qs = new URLSearchParams({ report_key: reportKey });
                if (summaryFrom) qs.set('date_from', summaryFrom);
                if (summaryTo) qs.set('date_to', summaryTo);
                if (lid) qs.set('location_id', lid);
                apiFetch<any>(`/accounting/summary?${qs.toString()}`).then(setSummary);
              }}
            >
              <option value="">All Collection Centers</option>
              {acctLocations.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </div>
          <DatePresetFilter
            onApply={(from, to) => {
              setSummaryFrom(from);
              setSummaryTo(to);
              const qs = new URLSearchParams({ report_key: reportKey });
              if (from) qs.set('date_from', from);
              if (to) qs.set('date_to', to);
              if (summaryLocId) qs.set('location_id', summaryLocId);
              apiFetch<any>(`/accounting/summary?${qs.toString()}`).then(setSummary);
            }}
          />
        </div>
        <div className="kpis">
          <div className="kpi-card shade-1"><div><div className="kpi-lbl">Total Collected</div><div className="kpi-num">{formatMoney(t.collected)}</div></div></div>
          <div className="kpi-card shade-2"><div><div className="kpi-lbl">Outstanding</div><div className="kpi-num">{formatMoney(t.outstanding)}</div></div></div>
          <div className="kpi-card shade-3"><div><div className="kpi-lbl">Discounts</div><div className="kpi-num">{formatMoney(t.discounts)}</div></div></div>
          <div className="kpi-card shade-4"><div><div className="kpi-lbl">Expenses</div><div className="kpi-num">{formatMoney(t.expenses)}</div></div></div>
        </div>
        {reportKey === 'discounts' ? (
          <>
            <div className="panel">
              <h3>Discounts Report</h3>
              <table>
                <thead>
                  <tr><th>Invoice No</th><th>Patient</th><th>Subtotal</th><th>Discount</th><th>Net Total</th><th>Date</th></tr>
                </thead>
                <tbody>
                  {(summary?.discount_rows || summary?.rows || []).map((row: any, rIdx: number) => (
                    <tr key={rIdx}>
                      <td><strong>{row.c1}</strong></td>
                      <td>{row.c2}</td>
                      <td>{formatMoney(row.c3)}</td>
                      <td>{formatMoney(row.c4)}</td>
                      <td>{formatMoney(row.c5)}</td>
                      <td>{row.c6}</td>
                    </tr>
                  ))}
                  {(summary?.discount_rows || summary?.rows || []).length === 0 && (
                    <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', padding: 16 }}>No discounts in this period.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="panel">
              <h3>Refunds Report</h3>
              <table>
                <thead>
                  <tr><th>Invoice No</th><th>Refund Detail</th><th>Date / Time</th></tr>
                </thead>
                <tbody>
                  {(summary?.refund_rows || []).map((row: any, rIdx: number) => (
                    <tr key={rIdx}>
                      <td><strong>{row.c1}</strong></td>
                      <td><span className="tag crit">{row.c2}</span></td>
                      <td>{row.c3}</td>
                    </tr>
                  ))}
                  {(summary?.refund_rows || []).length === 0 && (
                    <tr><td colSpan={3} style={{ textAlign: 'center', color: 'var(--muted)', padding: 16 }}>No refunds in this period.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : (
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
        )}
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
              <th>CC</th>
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
                        onClick={() => setReceiveInvModal({ id: i.id, invoice_number: i.invoice_number, balance: i.balance, amount: String(i.balance), method: 'Cash' })}
                      >
                        Receive
                      </button>
                    )}
                    {i.paid > 0 && i.status !== 'Refunded' && (
                      <button
                        type="button"
                        className="small danger"
                        onClick={() => setRefundInvModal({ id: i.id, invoice_number: i.invoice_number, paid: i.paid })}
                      >
                        Refund
                      </button>
                    )}
                    <button type="button" className="small" onClick={() => setPrintInvModal(i)}>
                      Print Invoice
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {receiveInvModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 420 }}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Receive Invoice Payment</h2>
              <button type="button" className="small" onClick={() => setReceiveInvModal(null)}>Close</button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const amt = Number(receiveInvModal.amount);
                if (!amt || amt <= 0) return;
                if (amt > Number(receiveInvModal.balance)) {
                  showToast(`Amount cannot exceed balance (${formatMoney(receiveInvModal.balance)})`);
                  return;
                }
                try {
                  await apiFetch(`/invoices/${receiveInvModal.id}/payments`, {
                    method: 'POST',
                    body: JSON.stringify({ amount: amt, method: receiveInvModal.method }),
                  });
                  showToast('Payment recorded');
                  setReceiveInvModal(null);
                  loadInvoices();
                } catch (err: any) {
                  showToast(err.message || 'Failed to record payment');
                }
              }}
            >
              <p style={{ marginTop: 0, fontSize: 13 }}>Invoice: <strong>{receiveInvModal.invoice_number}</strong> · Balance: <strong>{formatMoney(receiveInvModal.balance)}</strong></p>
              <div className="form-grid" style={{ gridTemplateColumns: '1fr', gap: 10 }}>
                <label>
                  Amount *
                  <input type="number" min={1} max={receiveInvModal.balance} step="0.01" value={receiveInvModal.amount} onChange={(e) => setReceiveInvModal({ ...receiveInvModal, amount: e.target.value })} required />
                </label>
                <label>
                  Payment Method
                  <select value={receiveInvModal.method} onChange={(e) => setReceiveInvModal({ ...receiveInvModal, method: e.target.value })}>
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Online">Online</option>
                  </select>
                </label>
              </div>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setReceiveInvModal(null)}>Cancel</button>
                <button type="submit" className="primary">Receive Payment</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {refundInvModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 420 }}>
            <h2 style={{ marginTop: 0 }}>Confirm Refund</h2>
            <p>
              Refund paid amount (<strong>{formatMoney(refundInvModal.paid)}</strong>) for invoice <strong>{refundInvModal.invoice_number}</strong>?
            </p>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => setRefundInvModal(null)}>Cancel</button>
              <button
                type="button"
                className="danger"
                onClick={async () => {
                  try {
                    await apiFetch(`/invoices/${refundInvModal.id}/refund`, { method: 'POST' });
                    showToast(`Refunded ${refundInvModal.invoice_number}`);
                    setRefundInvModal(null);
                    loadInvoices();
                  } catch (err: any) {
                    showToast(err.message || 'Failed to refund invoice');
                  }
                }}
              >
                Confirm Refund
              </button>
            </div>
          </div>
        </div>
      )}
      {billPatientsModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 820 }}>
            <div className="between" style={{ marginBottom: 12 }}>
              <div>
                <h2 style={{ margin: 0 }}>{billPatientsModal.bill_number} — {billPatientsModal.target_name}</h2>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Period: {billPatientsModal.date_from} to {billPatientsModal.date_to} · {billPatientsModal.patient_count} Patients Registered
                </div>
              </div>
              <button type="button" className="small" onClick={() => setBillPatientsModal(null)}>Close</button>
            </div>
            <div style={{ maxHeight: 400, overflow: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>Lab #</th>
                    <th>MR #</th>
                    <th>Patient</th>
                    <th>Tests</th>
                    <th className="num-col">Gross</th>
                    <th className="num-col">Discount</th>
                    <th className="num-col">Net / Share</th>
                    <th className="num-col">Paid</th>
                  </tr>
                </thead>
                <tbody>
                  {(billPatientsModal.items || []).map((r: any, idx: number) => (
                    <tr key={idx}>
                      <td>{r.lab_number}</td>
                      <td>{r.mr_number}</td>
                      <td><strong>{r.patient_name}</strong></td>
                      <td style={{ fontSize: 12 }}>{r.tests}</td>
                      <td className="num-col">{formatMoney(r.gross)}</td>
                      <td className="num-col">{formatMoney(r.discount)}</td>
                      <td className="num-col"><strong>{formatMoney(r.net ?? r.doctor_share ?? 0)}</strong></td>
                      <td className="num-col">{formatMoney(r.paid ?? 0)}</td>
                    </tr>
                  ))}
                  {(billPatientsModal.items || []).length === 0 && (
                    <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--muted)', padding: 16 }}>No patient rows stored in this bill.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      {payGenBillModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 420 }}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Record Payment — {payGenBillModal.bill_number}</h2>
              <button type="button" className="small" onClick={() => setPayGenBillModal(null)}>Close</button>
            </div>
            <p style={{ margin: '0 0 10px', fontSize: 13 }}>
              <strong>{payGenBillModal.target_name}</strong> · Balance Due: <strong>{formatMoney(payGenBillModal.balance_due)}</strong>
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/generated-bills/${payGenBillModal.id}/pay`, {
                  method: 'POST',
                  body: JSON.stringify({ amount: Number(payGenBillModal.amount), method: payGenBillModal.method }),
                });
                setPayGenBillModal(null);
                loadGeneratedBills();
                loadDocPayments();
                showToast('Bill payment recorded');
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <label style={{ fontSize: 12 }}>
                Amount (Rs)
                <input type="number" min="1" step="0.01" value={payGenBillModal.amount} onChange={(e) => setPayGenBillModal({ ...payGenBillModal, amount: e.target.value })} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: 12 }}>
                Method
                <select value={payGenBillModal.method} onChange={(e) => setPayGenBillModal({ ...payGenBillModal, method: e.target.value })} style={{ width: '100%' }}>
                  <option>Cash</option>
                  <option>Bank Transfer</option>
                  <option>Cheque</option>
                  <option>Online</option>
                </select>
              </label>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" onClick={() => setPayGenBillModal(null)}>Cancel</button>
                <button type="submit" className="primary">Save Payment</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {printInvModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 620 }}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Patient Invoice — {printInvModal.invoice_number}</h2>
              <button type="button" className="small" onClick={() => setPrintInvModal(null)}>Close</button>
            </div>
            <div id="printable-single-invoice" className="print-target" style={{ padding: 20, border: '1px solid #cbd5e1', borderRadius: 8, background: '#fff', color: '#111' }}>
              <div className="between" style={{ borderBottom: '2px solid #0f172a', paddingBottom: 10, marginBottom: 12 }}>
                <div>
                  <strong style={{ fontSize: 17 }}>LAB SOFTWARE DIAGNOSTICS</strong>
                  <div style={{ fontSize: 12, color: '#334155' }}>
                    CC: <strong>{printInvModal.location_name || 'Main Lab'}</strong> {printInvModal.location_code ? `(${printInvModal.location_code})` : ''} · CC Status: <strong>{printInvModal.location_type || 'Main Lab'}</strong>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700, fontSize: 13, color: printInvModal.status === 'Refunded' ? '#DC2626' : printInvModal.balance <= 0 ? '#15803D' : '#D97706' }}>
                    {printInvModal.status === 'Refunded' ? 'REFUNDED' : printInvModal.payment_status ? printInvModal.payment_status.toUpperCase() : (printInvModal.balance <= 0 ? 'PAID' : 'DUE')}
                  </div>
                  <div style={{ fontSize: 11, color: '#475569' }}>{formatDateTime(printInvModal.issued_at)}</div>
                </div>
              </div>
              <div className="grid2" style={{ gap: 8, fontSize: 12.5, lineHeight: 1.65, marginBottom: 12 }}>
                <div>
                  <div><strong>Invoice No:</strong> {printInvModal.invoice_number}</div>
                  <div><strong>Patient:</strong> {printInvModal.patient_name} ({printInvModal.patient_age || '—'}y / {printInvModal.patient_gender || '—'})</div>
                  <div><strong>Mobile:</strong> {printInvModal.patient_mobile || '—'}</div>
                </div>
                <div>
                  <div><strong>MR No:</strong> {printInvModal.mr_number} · <strong>Lab No:</strong> {printInvModal.lab_number}</div>
                  <div><strong>Doctor:</strong> {printInvModal.doctor_name || 'Self / Walk-in'}</div>
                  <div><strong>Category:</strong> {printInvModal.patient_type || 'Walk-in'}{printInvModal.panel_name ? ` · Panel: ${printInvModal.panel_name}` : ''}</div>
                </div>
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, marginBottom: 12 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #94a3b8', background: '#f8fafc' }}>
                    <th style={{ textAlign: 'left', padding: '6px 8px' }}>Test Code &amp; Name</th>
                    <th style={{ textAlign: 'right', padding: '6px 8px' }}>Rate (Rs)</th>
                  </tr>
                </thead>
                <tbody>
                  {(printInvModal.test_items && printInvModal.test_items.length > 0) ? (
                    printInvModal.test_items.map((ti: any, idx: number) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '6px 8px' }}><strong>{ti.code}</strong> — {ti.name}</td>
                        <td style={{ padding: '6px 8px', textAlign: 'right' }}>{formatMoney(ti.rate)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan={2} style={{ padding: '6px 8px' }}>{printInvModal.tests || '—'}</td></tr>
                  )}
                </tbody>
              </table>
              <div style={{ borderTop: '1px solid #cbd5e1', paddingTop: 10, fontSize: 13, lineHeight: 1.7 }}>
                <div className="between"><span>Gross Subtotal</span><span>{formatMoney(printInvModal.subtotal ?? printInvModal.total)}</span></div>
                <div className="between"><span>Sample Discount</span><span>- {formatMoney(printInvModal.discount_amount ?? 0)}</span></div>
                <div className="between" style={{ fontWeight: 700, fontSize: 14, borderTop: '1px solid #e2e8f0', paddingTop: 4, marginTop: 4 }}>
                  <span>Net Payable</span><span>{formatMoney(printInvModal.total)}</span>
                </div>
                <div className="between"><span>Paid ({printInvModal.payment_method || 'Cash'})</span><strong>{formatMoney(printInvModal.paid)}</strong></div>
                <div className="between" style={{ color: printInvModal.balance > 0 ? '#DC2626' : '#15803D' }}>
                  <span>Balance Due</span><strong>{formatMoney(printInvModal.balance)}</strong>
                </div>
              </div>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button type="button" onClick={() => setPrintInvModal(null)}>Close</button>
              <button type="button" className="primary" onClick={() => printSection('printable-single-invoice')}>Print Invoice</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
