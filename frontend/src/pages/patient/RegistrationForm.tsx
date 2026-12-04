import React, { useEffect, useState } from 'react';
import { apiFetch, apiUpload } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import { TestSearchAdd, TestOption } from '../../components/ui/TestSearchAdd';
import { SearchSelect } from '../../components/ui/SearchSelect';
import { formatMoney } from '../../utils/lab';

interface Props {
  onSuccess: (res: any) => void;
  onCancel?: () => void;
  initialEditData?: any;
  inModal?: boolean;
}

export const RegistrationForm: React.FC<Props> = ({ onSuccess, onCancel, initialEditData, inModal = false }) => {
  const { showToast, user, viewMode, previewRole } = useAppStore();
  const [stickyTop, setStickyTop] = useState<number>(inModal ? 0 : viewMode === 'navbar' ? 98 : 58);
  const [submitMode, setSubmitMode] = useState<'save' | 'save_invoice' | 'save_both'>('save_invoice');
  const [tests, setTests] = useState<TestOption[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [panels, setPanels] = useState<any[]>([]);
  const [fields, setFields] = useState<Record<string, string>>({});

  // Patient fields
  const [existingId, setExistingId] = useState<number | null>(null);
  const [patSearch, setPatSearch] = useState('');
  const [patMatches, setPatMatches] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [ageYears, setAgeYears] = useState('30');
  const [gender, setGender] = useState('Male');
  const [mobile, setMobile] = useState('');
  const [cnic, setCnic] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [address, setAddress] = useState('');
  const [ghccNumber, setGhccNumber] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [passportUrl, setPassportUrl] = useState('');
  const [ticketUrl, setTicketUrl] = useState('');
  const [fieldOrder, setFieldOrder] = useState<string[]>([]);

  // Referral & Priority (grouped section per Scope §3.1 & §6.2)
  const [patientType, setPatientType] = useState<'Self' | 'Panel' | 'Doctor Referral'>('Self');
  const [doctorId, setDoctorId] = useState<string>('');
  const [panelId, setPanelId] = useState<string>('');
  const [panelRateListId, setPanelRateListId] = useState<string>('');
  const [priority, setPriority] = useState<'Routine' | 'Urgent'>('Routine');
  const [collectionType, setCollectionType] = useState<'In Lab' | 'Home Collection'>('In Lab');
  const [sampleCollectedNow, setSampleCollectedNow] = useState<boolean>(false);
  const [collectionTime, setCollectionTime] = useState<string>(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });

  // Tests & Payment
  const [selectedTests, setSelectedTests] = useState<TestOption[]>([]);
  const [appliedPackage, setAppliedPackage] = useState<any | null>(null);
  const [discType, setDiscType] = useState<'percent' | 'amount'>('percent');
  const [discValue, setDiscValue] = useState('0');
  const [paidAmount, setPaidAmount] = useState('0');
  const [payMethod, setPayMethod] = useState('Cash');
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [splitMethod, setSplitMethod] = useState('Card');
  const [splitAmount, setSplitAmount] = useState('0');
  const [offlineQueue, setOfflineQueue] = useState<any[]>(() => {
    try { return JSON.parse(localStorage.getItem('offline_reg_queue') || '[]'); } catch { return []; }
  });
  const [saving, setSaving] = useState(false);
  const [nextMR, setNextMR] = useState('MR-Current');
  const [nextLab, setNextLab] = useState('LAB-Current');
  const [locations, setLocations] = useState<any[]>([]);
  const [regLocationId, setRegLocationId] = useState<string>(
    initialEditData?.registrations?.[0]?.location_id
      ? String(initialEditData.registrations[0].location_id)
      : (user?.location_id ? String(user.location_id) : '')
  );

  useEffect(() => {
    if (inModal) {
      setStickyTop(0);
      return;
    }
    const updateOffset = () => {
      if (window.innerWidth <= 640) {
        setStickyTop(4);
        return;
      }
      const hdr = document.querySelector('header.app-header')?.getBoundingClientRect().height || 54;
      const bar = document.querySelector('nav.menubar')?.getBoundingClientRect().height || 0;
      setStickyTop(Math.round(hdr + bar + 4));
    };
    updateOffset();
    window.addEventListener('resize', updateOffset);
    return () => window.removeEventListener('resize', updateOffset);
  }, [inModal, viewMode]);

  useEffect(() => {
    Promise.all([
      apiFetch<TestOption[]>('/msds/tests'),
      apiFetch<any[]>('/doctors'),
      apiFetch<any[]>('/panels'),
      apiFetch<any[]>('/admin/registration-fields'),
      apiFetch<any[]>('/packages').catch(() => []),
      apiFetch<any[]>('/admin/numbering').catch(() => []),
      apiFetch<any[]>('/admin/locations').catch(() => []),
    ]).then(([t, d, p, f, pkgs, nums, locs]) => {
      setTests(t);
      setDoctors(d);
      setPanels(p);
      setPackages(pkgs || []);
      setLocations(locs || []);
      if (initialEditData?.registrations?.[0]?.location_id) {
        setRegLocationId(String(initialEditData.registrations[0].location_id));
      } else if (user?.location_id && !user?.actions?.change_cc) {
        setRegLocationId(String(user.location_id));
      } else if (!regLocationId && locs && locs.length > 0) {
        const defLoc = locs.find((l: any) => l.is_main) || locs[0];
        if (defLoc) setRegLocationId(String(defLoc.id));
      }
      const fmap: Record<string, string> = {};
      f.forEach((x) => (fmap[x.field_key] = x.visibility));
      setFields(fmap);
      setFieldOrder(f.map((x) => x.field_key));
      const mrN = (nums || []).find((n: any) => n.kind === 'MR');
      const labN = (nums || []).find((n: any) => n.kind === 'LAB');
      if (mrN) setNextMR(`${mrN.prefix}${mrN.next_value}`);
      if (labN) setNextLab(`${labN.prefix}${labN.next_value}`);
      if (initialEditData) {
        const pt = initialEditData;
        const reg = pt.registrations?.[0];
        setExistingId(pt.id);
        setName(pt.name || '');
        setFatherName(pt.father_name || '');
        setAgeYears(String(pt.age_years ?? 30));
        setGender(pt.gender || 'Male');
        setMobile(pt.mobile || '');
        setCnic(pt.cnic || '');
        setBloodGroup(pt.blood_group || '');
        setAddress(pt.address || '');
        setGhccNumber(pt.ghcc_number || '');
        if (reg) {
          if (reg.lab_number) setNextLab(reg.lab_number);
          if (reg.doctor_id) setDoctorId(String(reg.doctor_id));
          if (reg.panel_id) setPanelId(String(reg.panel_id));
          if (reg.patient_type) setPatientType(reg.patient_type);
          if (reg.priority) setPriority(reg.priority);
          if (reg.collection_type) setCollectionType(reg.collection_type);
          const matchedTests = (reg.test_ids || []).map((tid: number) => t.find((x) => x.id === tid)).filter(Boolean) as TestOption[];
          setSelectedTests(matchedTests);
          if (reg.invoice) {
            setDiscType('amount');
            setDiscValue(String(reg.invoice.discount_amount ?? 0));
            setPaidAmount(String(reg.invoice.paid ?? 0));
          }
        }
        if (pt.mr_number) setNextMR(pt.mr_number);
      }
    });
  }, []);

  const searchExisting = async (q: string) => {
    setPatSearch(q);
    if (q.trim().length < 2) {
      setPatMatches([]);
      return;
    }
    const res = await apiFetch<any[]>(`/patients/find?q=${encodeURIComponent(q.trim())}`);
    setPatMatches(res);
  };

  const pickExisting = (p: any) => {
    setExistingId(p.id);
    setName(p.name);
    setAgeYears(String(p.age_years || 30));
    setGender(p.gender || 'Male');
    setMobile(p.mobile || '');
    setCnic(p.cnic || '');
    setBloodGroup(p.blood_group || '');
    setPatMatches([]);
    setPatSearch(`${p.mr_number} — ${p.name}`);
  };

  const subtotal = selectedTests.reduce((s, t) => s + Number(t.base_rate), 0);
  const pkgTestIds: number[] = appliedPackage?.test_ids || [];
  const pkgActive = Boolean(
    appliedPackage &&
      pkgTestIds.length > 0 &&
      pkgTestIds.every((id) => selectedTests.some((t) => t.id === id))
  );
  const packageDiscount = pkgActive
    ? Math.max(0, Number(appliedPackage.base_total || 0) - Number(appliedPackage.price || 0))
    : 0;
  const eligibleSubtotal = pkgActive
    ? selectedTests.filter((t) => !pkgTestIds.includes(t.id)).reduce((s, t) => s + Number(t.base_rate), 0)
    : subtotal;

  const calcTotalFor = (
    testsList: TestOption[],
    pkg: any | null,
    dType: 'percent' | 'amount',
    dVal: string
  ) => {
    const sub = testsList.reduce((s, t) => s + Number(t.base_rate), 0);
    const pIds: number[] = pkg?.test_ids || [];
    const isPkg = Boolean(pkg && pIds.length > 0 && pIds.every((id) => testsList.some((t) => t.id === id)));
    const pDisc = isPkg ? Math.max(0, Number(pkg.base_total || 0) - Number(pkg.price || 0)) : 0;
    const elig = isPkg
      ? testsList.filter((t) => !pIds.includes(t.id)).reduce((s, t) => s + Number(t.base_rate), 0)
      : sub;
    const num = Number(dVal) || 0;
    const eDisc = dType === 'percent' ? (elig * num) / 100 : Math.min(num, elig);
    return Math.max(0, sub - pDisc - eDisc);
  };

  const dv = Number(discValue) || 0;
  const extraDiscAmt =
    discType === 'percent' ? (eligibleSubtotal * dv) / 100 : Math.min(dv, eligibleSubtotal);
  const discAmt = packageDiscount + extraDiscAmt;
  const total = Math.max(0, subtotal - discAmt);
  const splitExtra = splitEnabled ? (Number(splitAmount) || 0) : 0;
  const paid = Math.min(total, (Number(paidAmount) || 0) + splitExtra);
  const balance = Math.max(0, total - paid);

  const syncOfflineQueue = async () => {
    const q: any[] = JSON.parse(localStorage.getItem('offline_reg_queue') || '[]');
    if (q.length === 0) return;
    const remaining: any[] = [];
    let synced = 0;
    for (const item of q) {
      try {
        await apiFetch('/registrations', { method: 'POST', body: JSON.stringify(item) });
        synced += 1;
      } catch {
        remaining.push(item);
      }
    }
    localStorage.setItem('offline_reg_queue', JSON.stringify(remaining));
    setOfflineQueue(remaining);
    if (synced > 0) showToast(`Synced ${synced} offline registration(s)`);
  };

  useEffect(() => {
    const onOnline = () => { syncOfflineQueue(); };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  const canChangeCC = Boolean(user?.actions?.change_cc) && !previewRole && locations.length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !mobile.trim()) {
      showToast('Patient name and mobile are required');
      return;
    }
    if (selectedTests.length === 0) {
      showToast('Please add at least one test');
      return;
    }
    setSaving(true);
    const payloadObj = {
      existing_patient_id: existingId,
      name,
      father_name: fatherName || null,
      age_years: Number(ageYears) || 30,
      gender,
      mobile,
      cnic: cnic || null,
      blood_group: bloodGroup || null,
      address: address || null,
      ghcc_number: ghccNumber || null,
      photo_url: photoUrl || null,
      passport_image_url: passportUrl || null,
      ticket_image_url: ticketUrl || null,
      doctor_id: doctorId ? Number(doctorId) : null,
      panel_id: patientType === 'Panel' && panelId ? Number(panelId) : null,
      panel_rate_list_id: patientType === 'Panel' && panelRateListId ? Number(panelRateListId) : null,
      patient_type: patientType,
      priority,
      collection_type: collectionType,
      sample_collected_now: sampleCollectedNow,
      collected_at: collectionTime || null,
      location_id: canChangeCC && regLocationId ? Number(regLocationId) : (user?.location_id || null),
      test_ids: selectedTests.map((t) => t.id),
      discount_type: 'amount',
      discount_value: discAmt,
      paid_amount: paid,
      payment_method: splitEnabled && splitExtra > 0 ? `${payMethod}+${splitMethod}` : payMethod,
    };
    try {
      const regId = initialEditData?.registrations?.[0]?.id;
      const endpoint = regId ? `/registrations/${regId}` : '/registrations';
      const method = regId ? 'PUT' : 'POST';
      const res = await apiFetch(endpoint, {
        method,
        body: JSON.stringify(payloadObj),
      });
      onSuccess(res);
      if (submitMode === 'save_invoice' || submitMode === 'save_both') {
        setTimeout(() => window.print(), 300);
      }
    } catch (err: any) {
      if (!navigator.onLine || String(err.message || '').toLowerCase().includes('fetch')) {
        const nextQ = [...offlineQueue, { ...payloadObj, queued_at: new Date().toISOString() }];
        localStorage.setItem('offline_reg_queue', JSON.stringify(nextQ));
        setOfflineQueue(nextQ);
        showToast('Network offline — registration queued locally for auto-sync');
      } else {
        showToast(err.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const isVisible = (key: string) => fields[key] !== 'Hidden';

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {offlineQueue.length > 0 && (
        <div className="between" style={{ background: '#fef3c7', border: '1px solid #f59e0b', borderRadius: 8, padding: '8px 12px', color: '#92400e', fontSize: 13 }}>
          <span><strong>{offlineQueue.length} offline registration(s)</strong> waiting to sync.</span>
          <button type="button" className="small primary" onClick={syncOfflineQueue}>Sync Offline Queue</button>
        </div>
      )}
      {/* Live Summary Strip — fixed/sticky directly beneath nav on scroll */}
      <div
        className="between"
        style={{
          position: 'sticky',
          top: stickyTop,
          zIndex: 45,
          background: 'color-mix(in srgb, var(--surface-solid) 94%, var(--accent-bg))',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          border: '1.5px solid var(--accent)',
          borderRadius: 12,
          padding: '10px 14px',
          boxShadow: '0 8px 24px rgba(29, 78, 216, 0.14)',
        }}
      >
        <div className="row" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <strong>{name || 'New Patient'}</strong> · {selectedTests.length} test(s) ·{' '}
          <span className={`tag ${priority === 'Urgent' ? 'red' : 'blue'}`}>{priority}</span>
          <span className="tag" style={{ background: 'var(--surface2)', color: 'var(--text)', border: '1px solid var(--border2)' }}>MR #: <strong>{nextMR}</strong></span>
          <span className="tag" style={{ background: 'var(--surface2)', color: 'var(--text)', border: '1px solid var(--border2)' }}>Lab #: <strong>{nextLab}</strong></span>
          {canChangeCC ? (
            <div style={{ minWidth: 210 }}>
              <SearchSelect
                options={locations.map((loc) => ({ value: String(loc.id), label: `CC: ${loc.name} (${loc.code})` }))}
                value={regLocationId}
                onChange={(val) => setRegLocationId(val)}
                placeholder="Select Collection Center..."
              />
            </div>
          ) : (
            <span className="tag blue" title="Collection Center is locked for your role">
              CC: {locations.find((l) => String(l.id) === String(user?.location_id || regLocationId))?.name || user?.location_name || 'Main Lab'}
            </span>
          )}
        </div>
        <div className="row" style={{ gap: 16 }}>
          <span>Subtotal: <strong>{formatMoney(subtotal)}</strong></span>
          <span>Total: <strong>{formatMoney(total)}</strong></span>
          <span>Paid: <strong>{formatMoney(paid)}</strong></span>
          <span>Balance: <strong>{formatMoney(balance)}</strong></span>
        </div>
      </div>

      {/* Section 1: Patient */}
      <div className="panel" style={{ marginBottom: 0 }}>
        <div className="between" style={{ marginBottom: 10 }}>
          <h3 style={{ margin: 0 }}>1. Patient Details</h3>
          <div style={{ position: 'relative', width: 280 }}>
            <input
              type="text"
              value={patSearch}
              onChange={(e) => searchExisting(e.target.value)}
              placeholder="Find existing (MR / Name / Mobile)..."
              style={{ width: '100%' }}
            />
            {patMatches.length > 0 && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  background: 'var(--surface)',
                  border: '1px solid var(--border2)',
                  borderRadius: 6,
                  zIndex: 40,
                }}
              >
                {patMatches.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => pickExisting(p)}
                    style={{ padding: '7px 10px', cursor: 'pointer', borderBottom: '1px solid var(--border)' }}
                  >
                    <strong>{p.name}</strong> ({p.mr_number})
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="grid3">
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)' }}>Patient Name *</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required style={{ width: '100%' }} />
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)' }}>Mobile Number *</label>
            <input type="text" value={mobile} onChange={(e) => setMobile(e.target.value)} required style={{ width: '100%' }} />
          </div>
          <div className="row">
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Age (Years)</label>
              <input type="number" value={ageYears} onChange={(e) => setAgeYears(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Gender *</label>
              <select value={gender} onChange={(e) => setGender(e.target.value)} style={{ width: '100%' }}>
                <option>Male</option>
                <option>Female</option>
                <option>Other</option>
              </select>
            </div>
          </div>
          {isVisible('father_name') && (
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Father / Husband Name</label>
              <input type="text" value={fatherName} onChange={(e) => setFatherName(e.target.value)} style={{ width: '100%' }} />
            </div>
          )}
          {isVisible('cnic') && (
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>CNIC</label>
              <input type="text" value={cnic} onChange={(e) => setCnic(e.target.value)} style={{ width: '100%' }} />
            </div>
          )}
          {isVisible('blood_group') && (
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>Blood Group</label>
              <select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} style={{ width: '100%' }}>
                <option value="">Select</option>
                <option>A Positive</option><option>A Negative</option>
                <option>B Positive</option><option>B Negative</option>
                <option>AB Positive</option><option>AB Negative</option>
                <option>O Positive</option><option>O Negative</option>
              </select>
            </div>
          )}
          {isVisible('ghcc_number') && (
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)' }}>GHCC Number (GAMCA)</label>
              <input type="text" value={ghccNumber} onChange={(e) => setGhccNumber(e.target.value)} placeholder="GAMCA GHCC #" style={{ width: '100%' }} />
            </div>
          )}
          {isVisible('photo_url') && (
            <div className="img-upload-card">
              <div style={{ fontSize: 12, fontWeight: 600 }}>Patient Image (General)</div>
              {photoUrl ? (
                <img src={photoUrl} alt="Patient" style={{ height: 56, width: 56, borderRadius: 10, objectFit: 'cover', border: '1px solid var(--border)' }} />
              ) : (
                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>PNG / JPG photo</div>
              )}
              <label className="small primary" style={{ cursor: 'pointer', padding: '5px 12px', borderRadius: 8, background: 'var(--accent)', color: '#fff', fontSize: 12, fontWeight: 500 }}>
                {photoUrl ? 'Replace Photo' : '+ Upload Photo'}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const res = await apiUpload('/patients/upload-doc', f);
                    setPhotoUrl(res.url);
                    showToast('Patient image uploaded');
                  }}
                />
              </label>
            </div>
          )}
          {isVisible('passport_image_url') && (
            <div className="img-upload-card">
              <div style={{ fontSize: 12, fontWeight: 600 }}>Passport Image (GAMCA)</div>
              {passportUrl ? (
                <img src={passportUrl} alt="Passport" style={{ height: 56, width: 84, borderRadius: 8, objectFit: 'cover', border: '1px solid var(--border)' }} />
              ) : (
                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Passport scan</div>
              )}
              <label className="small primary" style={{ cursor: 'pointer', padding: '5px 12px', borderRadius: 8, background: 'var(--accent)', color: '#fff', fontSize: 12, fontWeight: 500 }}>
                {passportUrl ? 'Replace Passport' : '+ Upload Passport'}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const res = await apiUpload('/patients/upload-doc', f);
                    setPassportUrl(res.url);
                    showToast('Passport image uploaded');
                  }}
                />
              </label>
            </div>
          )}
          {isVisible('ticket_image_url') && (
            <div className="img-upload-card">
              <div style={{ fontSize: 12, fontWeight: 600 }}>Ticket Image (GAMCA)</div>
              {ticketUrl ? (
                <img src={ticketUrl} alt="Ticket" style={{ height: 56, width: 84, borderRadius: 8, objectFit: 'cover', border: '1px solid var(--border)' }} />
              ) : (
                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Flight ticket scan</div>
              )}
              <label className="small primary" style={{ cursor: 'pointer', padding: '5px 12px', borderRadius: 8, background: 'var(--accent)', color: '#fff', fontSize: 12, fontWeight: 500 }}>
                {ticketUrl ? 'Replace Ticket' : '+ Upload Ticket'}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const res = await apiUpload('/patients/upload-doc', f);
                    setTicketUrl(res.url);
                    showToast('Ticket image uploaded');
                  }}
                />
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Section 2: Referral & Priority (grouped section) */}
      <div className="panel" style={{ marginBottom: 0 }}>
        <h3>2. Referral & Priority</h3>
        <div className="grid4">
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Patient Type</label>
            <div className="seg">
              {(['Self', 'Panel', 'Doctor Referral'] as const).map((pt) => (
                <button key={pt} type="button" className={patientType === pt ? 'active' : ''} onClick={() => setPatientType(pt)}>
                  {pt}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Referring Doctor</label>
            <SearchSelect
              value={doctorId}
              onChange={(v) => setDoctorId(v)}
              placeholder="Type doctor name..."
              emptyLabel="Walk-in / Self"
              options={doctors.map((d) => ({ value: String(d.id), label: d.name, sub: d.specialization || '' }))}
            />
          </div>
          {patientType === 'Panel' && (() => {
            const selPanel = panels.find((p) => String(p.id) === panelId);
            const pRateLists = selPanel?.rate_lists || [];
            return (
              <>
                <div>
                  <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Panel</label>
                  <SearchSelect
                    value={panelId}
                    onChange={(v) => {
                      setPanelId(v);
                      setPanelRateListId('');
                      const found = panels.find((p) => String(p.id) === v);
                      const pct = Number(found?.discount_pct || 0);
                      if (pct > 0) {
                        setDiscType('percent');
                        setDiscValue(String(pct));
                        setPaidAmount(String(calcTotalFor(selectedTests, appliedPackage, 'percent', String(pct))));
                      }
                    }}
                    placeholder="Type panel name..."
                    emptyLabel="Select Panel"
                    options={panels.map((p) => ({
                      value: String(p.id),
                      label: p.name,
                      sub: p.discount_pct ? `${p.discount_pct}% disc` : p.code,
                    }))}
                  />
                </div>
                {pRateLists.length > 0 && (
                  <div>
                    <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Panel Rate List</label>
                    <select
                      value={panelRateListId}
                      onChange={(e) => {
                        const rlid = e.target.value;
                        setPanelRateListId(rlid);
                        const rl = pRateLists.find((x: any) => String(x.id) === rlid);
                        const pct = Number(rl?.discount_pct || selPanel?.discount_pct || 0);
                        if (pct > 0) {
                          setDiscType('percent');
                          setDiscValue(String(pct));
                          setPaidAmount(String(calcTotalFor(selectedTests, appliedPackage, 'percent', String(pct))));
                        }
                      }}
                      style={{ width: '100%' }}
                    >
                      <option value="">Default Panel Rates</option>
                      {pRateLists.map((rl: any) => (
                        <option key={rl.id} value={String(rl.id)}>
                          {rl.name}{rl.discount_pct ? ` (${rl.discount_pct}% off)` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            );
          })()}
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Priority</label>
            <div className="seg">
              {(['Routine', 'Urgent'] as const).map((pr) => (
                <button key={pr} type="button" className={priority === pr ? 'active' : ''} onClick={() => setPriority(pr)}>
                  {pr}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Collection</label>
            <div className="seg">
              {(['In Lab', 'Home Collection'] as const).map((ct) => (
                <button key={ct} type="button" className={collectionType === ct ? 'active' : ''} onClick={() => setCollectionType(ct)}>
                  {ct}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Collection Date &amp; Time</label>
            <input
              type="datetime-local"
              value={collectionTime}
              onChange={(e) => setCollectionTime(e.target.value)}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Sample Collection</label>
            <div className="seg">
              <button type="button" className={!sampleCollectedNow ? 'active' : ''} onClick={() => setSampleCollectedNow(false)}>
                Collect Later
              </button>
              <button type="button" className={sampleCollectedNow ? 'active' : ''} onClick={() => setSampleCollectedNow(true)}>
                Collect Now
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Tests & Samples */}
      <div className="panel" style={{ marginBottom: 0 }}>
        <div className="between" style={{ marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
          <h3 style={{ margin: 0 }}>3. Tests &amp; Samples</h3>
          {packages.length > 0 && (
            <div className="row" style={{ gap: 6 }}>
              <select
                value={pkgActive ? String(appliedPackage.id) : ''}
                onChange={(e) => {
                  const pkg = packages.find((p) => String(p.id) === e.target.value);
                  if (!pkg) {
                    setAppliedPackage(null);
                    setPaidAmount(String(calcTotalFor(selectedTests, null, discType, discValue)));
                    return;
                  }
                  const pkgTests = tests.filter((t) => (pkg.test_ids || []).includes(t.id) || (pkg.tests || []).includes(t.code));
                  if (pkgTests.length === 0) return;
                  const merged = [...selectedTests];
                  pkgTests.forEach((pt) => {
                    if (!merged.some((m) => m.id === pt.id)) merged.push(pt);
                  });
                  setAppliedPackage(pkg);
                  setSelectedTests(merged);
                  setPaidAmount(String(calcTotalFor(merged, pkg, discType, discValue)));
                  const pkgDiscAmt = Math.max(0, Number(pkg.base_total || 0) - Number(pkg.price || 0));
                  showToast(`Applied package '${pkg.name}' (Rs ${pkgDiscAmt} package discount)`);
                }}
                style={{ minWidth: 240 }}
              >
                <option value="">+ Apply Health Package (with Discount)...</option>
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code}) — Rs {p.price} ({p.discount_pct ?? 0}% off)
                  </option>
                ))}
              </select>
              {pkgActive && (
                <button
                  type="button"
                  className="small"
                  onClick={() => {
                    setAppliedPackage(null);
                    setPaidAmount(String(calcTotalFor(selectedTests, null, discType, discValue)));
                  }}
                >
                  Clear Package
                </button>
              )}
            </div>
          )}
        </div>
        <TestSearchAdd
          allTests={tests}
          selectedTests={selectedTests}
          onAdd={(t) => {
            const next = [...selectedTests, t];
            setSelectedTests(next);
            setPaidAmount(String(calcTotalFor(next, appliedPackage, discType, discValue)));
          }}
          onRemove={(id) => {
            const next = selectedTests.filter((t) => t.id !== id);
            setSelectedTests(next);
            const stillPkg = appliedPackage && (appliedPackage.test_ids || []).every((pid: number) => next.some((x) => x.id === pid));
            if (!stillPkg) setAppliedPackage(null);
            setPaidAmount(String(calcTotalFor(next, stillPkg ? appliedPackage : null, discType, discValue)));
          }}
        />
      </div>

      {/* Section 4: Review & Payment (Inline Discount % / Rs) */}
      <div className="panel" style={{ marginBottom: 0 }}>
        <h3>4. Review & Payment</h3>
        <div className="grid3">
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>
              {pkgActive ? 'Extra Discount (Non-Package Tests Only)' : 'Discount (Inline)'}
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap' }}>
              <div className="seg" style={{ flexShrink: 0 }}>
                <button
                  type="button"
                  className={discType === 'percent' ? 'active' : ''}
                  onClick={() => {
                    setDiscType('percent');
                    setPaidAmount(String(calcTotalFor(selectedTests, appliedPackage, 'percent', discValue)));
                  }}
                >
                  %
                </button>
                <button
                  type="button"
                  className={discType === 'amount' ? 'active' : ''}
                  onClick={() => {
                    setDiscType('amount');
                    setPaidAmount(String(calcTotalFor(selectedTests, appliedPackage, 'amount', discValue)));
                  }}
                >
                  Rs
                </button>
              </div>
              <input
                type="number"
                min={0}
                disabled={pkgActive && eligibleSubtotal === 0}
                value={pkgActive && eligibleSubtotal === 0 ? '0' : discValue}
                onChange={(e) => {
                  const v = e.target.value;
                  setDiscValue(v);
                  setPaidAmount(String(calcTotalFor(selectedTests, appliedPackage, discType, v)));
                }}
                style={{ flex: 1, minWidth: 80 }}
              />
            </div>
            {pkgActive && (
              <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>
                Package discount: <strong>Rs {packageDiscount}</strong> · Eligible non-package tests: <strong>Rs {eligibleSubtotal}</strong>
              </div>
            )}
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)' }}>Paid Amount (Rs)</label>
            <input type="number" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} style={{ width: '100%' }} />
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)' }}>Payment Method</label>
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} style={{ width: '100%' }}>
              <option>Cash</option>
              <option>Card</option>
              <option>Wallet</option>
              <option>Online</option>
              <option>Credit</option>
            </select>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, marginTop: 6 }}>
              <input type="checkbox" checked={splitEnabled} onChange={(e) => setSplitEnabled(e.target.checked)} />
              Split Payment (2nd Method)
            </label>
            {splitEnabled && (
              <div className="row" style={{ gap: 6, marginTop: 6 }}>
                <select value={splitMethod} onChange={(e) => setSplitMethod(e.target.value)} style={{ flex: 1 }}>
                  <option>Card</option>
                  <option>Cash</option>
                  <option>JazzCash</option>
                  <option>Easypaisa</option>
                  <option>Online</option>
                </select>
                <input
                  type="number"
                  min={0}
                  value={splitAmount}
                  onChange={(e) => setSplitAmount(e.target.value)}
                  placeholder="2nd Amt"
                  style={{ width: 90 }}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {initialEditData?.registrations?.some((r: any) => r.invoice) && (
        <div className="panel" style={{ background: 'var(--surface2)', marginBottom: 0 }}>
          <h3 style={{ marginTop: 0 }}>Invoice Amount &amp; Refund Details</h3>
          {initialEditData.registrations.map((r: any) => {
            const inv = r.invoice;
            if (!inv) return null;
            return (
              <div key={inv.id} className="between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                <div>
                  <strong>{inv.invoice_number}</strong> ({r.lab_number}) · Total: <strong>{formatMoney(inv.total)}</strong> · Paid: <strong>{formatMoney(inv.paid)}</strong> · Balance: <strong>{formatMoney(inv.balance)}</strong>
                </div>
                {Number(inv.paid) > 0 ? (
                  <button
                    type="button"
                    className="small danger"
                    onClick={async () => {
                      try {
                        await apiFetch(`/invoices/${inv.id}/refund`, { method: 'POST' });
                        showToast(`Refunded ${inv.invoice_number} — you can now delete if needed`);
                        inv.paid = 0;
                        inv.balance = 0;
                        setPaidAmount('0');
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
            );
          })}
        </div>
      )}

      {(() => {
        let cfg: Record<string, { enabled: boolean; restrictedRoles: string[] }> = {
          save_only: { enabled: true, restrictedRoles: [] },
          save_print_invoice: { enabled: true, restrictedRoles: [] },
          save_print_both: { enabled: true, restrictedRoles: [] },
          print_invoice_only: { enabled: true, restrictedRoles: [] },
        };
        try {
          const raw = localStorage.getItem('reg_button_config');
          if (raw) cfg = { ...cfg, ...JSON.parse(raw) };
        } catch {}
        const roleCode = user?.role_code || '';
        const canShow = (k: string) =>
          cfg[k]?.enabled !== false && !(cfg[k]?.restrictedRoles || []).includes(roleCode);

        return (
          <div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8 }}>
            {onCancel && (
              <button type="button" onClick={onCancel}>
                Cancel
              </button>
            )}
            {canShow('print_invoice_only') && (
              <button type="button" onClick={() => window.print()}>
                Print Invoice
              </button>
            )}
            {canShow('save_only') && (
              <button type="submit" disabled={saving} onClick={() => setSubmitMode('save')}>
                {saving && submitMode === 'save' ? 'Saving...' : 'Save Only'}
              </button>
            )}
            {canShow('save_print_invoice') && (
              <button type="submit" className="primary" disabled={saving} onClick={() => setSubmitMode('save_invoice')}>
                {saving && submitMode === 'save_invoice' ? 'Saving...' : 'Save & Print Invoice'}
              </button>
            )}
            {canShow('save_print_both') && (
              <button type="submit" className="primary" disabled={saving} onClick={() => setSubmitMode('save_both')}>
                {saving && submitMode === 'save_both' ? 'Saving...' : 'Save, Print Invoice & Barcode'}
              </button>
            )}
          </div>
        );
      })()}
    </form>
  );
};
