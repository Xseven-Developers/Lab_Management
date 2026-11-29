import React, { useEffect, useState } from 'react';
import { apiFetch, apiDownload, apiUpload } from '../../api/client';
import { CenterPaymentsChart } from '../../components/charts/CenterPaymentsChart';
import { useAppStore } from '../../store/useAppStore';
import { printSection } from '../../utils/lab';

interface ElementToggles {
  showLogos: boolean;
  showLabName: boolean;
  showAddress: boolean;
  showRanges: boolean;
  showRemarks: boolean;
  showFooter: boolean;
  showDoctorSig: boolean;
  showLocation: boolean;
  showApprovedTime: boolean;
  showPrintTime: boolean;
}

const DEFAULT_TOGGLES: ElementToggles = {
  showLogos: true,
  showLabName: true,
  showAddress: true,
  showRanges: true,
  showRemarks: true,
  showFooter: true,
  showDoctorSig: true,
  showLocation: true,
  showApprovedTime: true,
  showPrintTime: true,
};

const READY_PRESETS = [
  { name: 'Standard', format: 'A4', header_layout: '50-50', description: 'Full header (Lab + PHC logos), ranges & remarks' },
  { name: 'Compact', format: 'Half', header_layout: '100', description: 'Short header, results only' },
  { name: 'Detailed', format: 'A4', header_layout: '30-70', description: 'Header with association logos, ranges, remarks & history' },
  { name: 'Classic Blue', format: 'A4', header_layout: '50-50', description: 'Lab + PHC logos with blue accent strip' },
  { name: 'Minimal', format: 'A4', header_layout: '100', description: 'Name and address only — no logo boxes' },
  { name: 'Hospital Letterhead', format: 'A4', header_layout: '70-30', description: 'Wide lab header for hospital panels' },
  { name: 'Thermal Slip', format: 'Thermal', header_layout: '100', description: 'Narrow thermal-printer report slip' },
  { name: 'Dual Logo', format: 'A4', header_layout: '50-50', description: 'Lab logo left, PHC logo right, centered name' },
  { name: 'Association Plus', format: 'A4', header_layout: '30-70', description: 'Association logos take the wide side' },
];

const formatLabel = (f: string) => (f === 'Half' ? 'A4 Half' : f);
const layoutLabel = (l: string) => (l === '100' ? '100%' : l.replace('-', '/'));

const BarcodeBars: React.FC<{ code: string }> = ({ code }) => {
  const widths = [2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 2, 1, 3, 1, 2, 1, 2, 3, 1, 2, 1, 1, 2];
  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'stretch', height: 26, gap: 1 }}>
        {widths.map((w, i) => (
          <span
            key={i}
            style={{
              display: 'inline-block',
              width: w,
              background: i % 2 === 0 ? '#111827' : 'transparent',
            }}
          />
        ))}
      </div>
      <span style={{ fontSize: 10, color: '#475569', letterSpacing: 0.5, marginTop: 2 }}>{code}</span>
    </div>
  );
};

export const ReportsModule: React.FC = () => {
  const { activeSub, showToast } = useAppStore();

  // Templates state
  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTpl, setSelectedTpl] = useState<any>(null);
  const [layout, setLayout] = useState<'100' | '50-50' | '30-70' | '70-30'>('50-50');
  const [format, setFormat] = useState<'A4' | 'Half' | 'Thermal'>('A4');
  const [logos, setLogos] = useState<Record<string, string>>({});
  const [pathologist, setPathologist] = useState('Dr. Sana Tariq, MBBS, MPhil (Pathology)');
  const [footerDoctors, setFooterDoctors] = useState<{ name: string; designation: string; qualification: string; color: string; lineColor: string; sigSlot: string }[]>([
    { name: 'Dr. Sana Tariq', designation: 'Consultant Pathologist', qualification: 'MBBS, MPhil (Pathology)', color: '#111827', lineColor: '#334155', sigSlot: 'footer_doc_0' },
  ]);
  const [disclaimer, setDisclaimer] = useState('This is a computer-generated report.');
  const [description, setDescription] = useState('Full header (Lab + PHC logos), ranges & remarks');
  const [toggles, setToggles] = useState<ElementToggles>(DEFAULT_TOGGLES);
  const [locations, setLocations] = useState<any[]>([]);
  const [tplLocFilter, setTplLocFilter] = useState<string>('');

  // Template Modals
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [modalName, setModalName] = useState('');
  const [modalLayout, setModalLayout] = useState<'100' | '50-50' | '30-70' | '70-30'>('50-50');
  const [modalFormat, setModalFormat] = useState<'A4' | 'Half' | 'Thermal'>('A4');
  const [modalDesc, setModalDesc] = useState('');
  const [modalFooter, setModalFooter] = useState('');

  // Online Reports state
  const [reports, setReports] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [viewReport, setViewReport] = useState<any>(null);
  const [scanModal, setScanModal] = useState<{ code: string } | null>(null);

  // Analytics state
  const [dashData, setDashData] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [devices, setDevices] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [anaFrom, setAnaFrom] = useState('');
  const [anaTo, setAnaTo] = useState('');
  const [anaLoc, setAnaLoc] = useState('');
  const [expRole, setExpRole] = useState('');
  const [expEmployee, setExpEmployee] = useState('');
  const [expPatient, setExpPatient] = useState('');
  const [expDevice, setExpDevice] = useState('');

  const selectTemplate = (t: any) => {
    setSelectedTpl(t);
    setLayout((t.header_layout || '50-50') as any);
    setFormat((t.format || 'A4') as any);
    try {
      const cfg = JSON.parse(t.config_json || '{}');
      setLogos(cfg.logos || {});
      setPathologist(cfg.pathologist || 'Dr. Sana Tariq, MBBS, MPhil (Pathology)');
      setFooterDoctors(
        Array.isArray(cfg.footerDoctors) && cfg.footerDoctors.length > 0
          ? cfg.footerDoctors
          : [{ name: cfg.pathologist || 'Dr. Sana Tariq', designation: 'Consultant Pathologist', qualification: 'MBBS, MPhil (Pathology)', color: '#111827', lineColor: '#334155', sigSlot: 'footer_doc_0' }]
      );
      setDisclaimer(cfg.disclaimer || 'This is a computer-generated report.');
      setDescription(cfg.description || t.description || 'Custom report template');
      setToggles({
        showLogos: cfg.showLogos !== undefined ? cfg.showLogos : t.name !== 'Minimal',
        showLabName: cfg.showLabName !== undefined ? cfg.showLabName : true,
        showAddress: cfg.showAddress !== undefined ? cfg.showAddress : true,
        showRanges: cfg.showRanges !== undefined ? cfg.showRanges : t.name !== 'Compact',
        showRemarks: cfg.showRemarks !== undefined ? cfg.showRemarks : t.name !== 'Compact',
        showFooter: cfg.showFooter !== undefined ? cfg.showFooter : true,
        showDoctorSig: cfg.showDoctorSig !== undefined ? cfg.showDoctorSig : true,
        showLocation: cfg.showLocation !== undefined ? cfg.showLocation : true,
        showApprovedTime: cfg.showApprovedTime !== undefined ? cfg.showApprovedTime : true,
        showPrintTime: cfg.showPrintTime !== undefined ? cfg.showPrintTime : true,
      });
    } catch {
      setLogos({});
      setToggles(DEFAULT_TOGGLES);
    }
  };

  const loadTemplates = async () => {
    const res = await apiFetch<any[]>('/admin/print-templates');
    setTemplates(res);
    return res;
  };

  useEffect(() => {
    if (activeSub === 'templates' || !activeSub) {
      apiFetch<any[]>('/admin/locations').then(setLocations).catch(() => {});
      loadTemplates().then((res) => {
        if (res.length > 0) selectTemplate(res[0]);
      });
    }
    if (activeSub === 'online') {
      apiFetch<any[]>('/reports').then(setReports).catch(() => {});
    }
    if (activeSub === 'analytics') {
      apiFetch<any[]>('/admin/locations').then(setLocations).catch(() => {});
      apiFetch('/dashboard/overview').then(setDashData).catch(() => {});
      apiFetch<any[]>('/admin/audit-logs').then(setAuditLogs).catch(() => {});
      apiFetch<any>('/qc/machines').then((res) => setDevices(res?.machines || [])).catch(() => {});
      apiFetch<any[]>('/patients').then(setPatients).catch(() => {});
    }
  }, [activeSub]);

  // ---------------------------------------------------------------------------
  // 1. ONLINE REPORTS
  // ---------------------------------------------------------------------------
  if (activeSub === 'online') {
    const lookup = async (qStr?: string) => {
      const q = qStr !== undefined ? qStr : search;
      const list = await apiFetch<any[]>(`/reports?search=${encodeURIComponent(q)}`);
      setReports(list);
      if (q && list.length === 1) setViewReport(list[0]);
      else if (q && list.length === 0) showToast('No matching report found for that Lab No / Report Code');
    };

    return (
      <div>
        <div className="sub" style={{ marginBottom: 4 }}>Reports / <strong>Online Reports</strong></div>
        <h1>Online Reports</h1>
        <div className="sub">
          Scan the barcode printed on the report, invoice or specimen label — or type the Lab No / report code — to open the patient&apos;s online report. Barcode only; no QR codes are used anywhere.
        </div>

        <div className="panel" style={{ marginBottom: 14 }}>
          <h3 style={{ margin: '0 0 10px' }}>Open an Online Report</h3>
          <div className="row" style={{ gap: 8 }}>
            <input
              value={search}
              onChange={(e) => {
                const q = e.target.value;
                setSearch(q);
                apiFetch<any[]>(`/reports${q ? `?search=${encodeURIComponent(q)}` : ''}`).then(setReports).catch(() => {});
              }}
              onKeyDown={(e) => e.key === 'Enter' && lookup()}
              placeholder="Live search: scan barcode or type Patient Name / Lab No / MR No / Report Code..."
              style={{ flex: 1 }}
            />
            <button
              type="button"
              onClick={() => setScanModal({ code: search || 'LAB-260844' })}
            >
              Scan Barcode
            </button>
          </div>
        </div>

        {scanModal && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 420 }}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Scan Barcode / Report Code</h2>
                <button type="button" className="small" onClick={() => setScanModal(null)}>Close</button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearch(scanModal.code);
                  lookup(scanModal.code);
                  setScanModal(null);
                }}
              >
                <label>
                  Lab / Report Barcode
                  <input
                    autoFocus
                    value={scanModal.code}
                    onChange={(e) => setScanModal({ code: e.target.value })}
                    placeholder="Scan or type Lab / Report code"
                  />
                </label>
                <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                  <button type="button" onClick={() => setScanModal(null)}>Cancel</button>
                  <button type="submit" className="primary">Find Report</button>
                </div>
              </form>
            </div>
          </div>
        )}

        <div className="panel" style={{ marginBottom: 14, padding: '14px 18px' }}>
          <div style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600 }}>Reports online</div>
          <div style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>{reports.length}</div>
        </div>

        <div className="panel">
          <table>
            <thead>
              <tr>
                <th>Lab No</th>
                <th>Patient</th>
                <th>Tests</th>
                <th>Issued</th>
                <th>Report Barcode</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.lab_number}</strong></td>
                  <td><strong>{r.patient_name}</strong></td>
                  <td>{r.tests}</td>
                  <td>{r.released_at ? new Date(r.released_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Draft'}</td>
                  <td><BarcodeBars code={r.report_number} /></td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                      <button type="button" className="small" onClick={() => setViewReport(r)}>
                        View Online
                      </button>
                      <button
                        type="button"
                        className="small primary"
                        onClick={() => apiDownload(`/reports/${r.id}/pdf`, `${r.report_number}.pdf`)}
                      >
                        Download Report
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {reports.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', padding: 20 }}>
                    No online reports found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {viewReport && (
          <div className="modal-backdrop" onClick={() => setViewReport(null)}>
            <div className="modal-card" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>Online Report — {viewReport.report_number}</h3>
                <button type="button" className="small" onClick={() => setViewReport(null)}>×</button>
              </div>
              <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 16, background: '#fff', color: '#111' }}>
                <div className="between" style={{ borderBottom: '2px solid #1d4ed8', paddingBottom: 8, marginBottom: 10 }}>
                  <div>
                    <strong style={{ fontSize: 16, color: '#1d4ed8' }}>City Diagnostic Lab</strong>
                    <div style={{ fontSize: 11, color: '#555' }}>Online Verified Report Portal</div>
                  </div>
                  <BarcodeBars code={viewReport.report_number} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 13, marginBottom: 12 }}>
                  <div><strong>Patient:</strong> {viewReport.patient_name}</div>
                  <div><strong>MR No:</strong> {viewReport.mr_number}</div>
                  <div><strong>Lab No:</strong> {viewReport.lab_number}</div>
                  <div><strong>Status:</strong> {viewReport.status} (v{viewReport.version_no || 1})</div>
                  <div style={{ gridColumn: '1 / -1' }}><strong>Tests:</strong> {viewReport.tests}</div>
                </div>
              </div>
              <div className="row" style={{ justifyContent: 'flex-end', marginTop: 14, gap: 8 }}>
                <button type="button" onClick={() => setViewReport(null)}>Close</button>
                <button
                  type="button"
                  className="primary"
                  onClick={() => apiDownload(`/reports/${viewReport.id}/pdf`, `${viewReport.report_number}.pdf`)}
                >
                  Download Report PDF
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 2. ANALYTICS
  // ---------------------------------------------------------------------------
  if (activeSub === 'analytics') {
    const filteredLogs = auditLogs.filter((a) => {
      if (expRole && !String(a.role_name || '').toLowerCase().includes(expRole.toLowerCase())) return false;
      if (expEmployee && String(a.username || '').toLowerCase() !== expEmployee.toLowerCase()) return false;
      if (expPatient.trim()) {
        const pq = expPatient.trim().toLowerCase();
        const hay = `${a.entity_id || ''} ${a.new_value || ''} ${a.old_value || ''}`.toLowerCase();
        if (!hay.includes(pq)) return false;
      }
      if (expDevice && !String(a.entity_id || '').includes(expDevice) && !String(a.new_value || '').includes(expDevice)) return false;
      return true;
    });
    const uniqueEmployees = Array.from(new Set(auditLogs.map((a) => a.username).filter(Boolean)));

    const applyAnaFilter = async () => {
      const qs = anaLoc ? `?location_id=${anaLoc}` : '';
      const d = await apiFetch(`/dashboard/overview${qs}`);
      setDashData(d);
      showToast('Analytics filter applied');
    };

    const kpis = dashData?.kpis || {};

    return (
      <div>
        <div className="sub" style={{ marginBottom: 4 }}>Reports / <strong>Analytics</strong></div>
        <h1>Analytics</h1>
        <div className="sub">
          Registrations, revenue and turnaround for your scope — plus an activity explorer filtered by role, patient and device (machine).
        </div>

        <div className="panel" style={{ marginBottom: 14 }}>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <label style={{ fontSize: 12, color: 'var(--muted)' }}>From</label>
            <input type="date" value={anaFrom} onChange={(e) => setAnaFrom(e.target.value)} />
            <label style={{ fontSize: 12, color: 'var(--muted)' }}>To</label>
            <input type="date" value={anaTo} onChange={(e) => setAnaTo(e.target.value)} />
            <label style={{ fontSize: 12, color: 'var(--muted)' }}>Collection Center</label>
            <select value={anaLoc} onChange={(e) => setAnaLoc(e.target.value)}>
              <option value="">All centers</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
            <button type="button" className="primary" onClick={applyAnaFilter}>Apply Filter</button>
            <button
              type="button"
              onClick={() => {
                setAnaFrom('');
                setAnaTo('');
                setAnaLoc('');
                apiFetch('/dashboard/overview').then(setDashData);
              }}
            >
              Reset
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12, marginBottom: 14 }}>
          <div className="panel">
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>Registrations</div>
            <div style={{ fontSize: 24, fontWeight: 700, margin: '4px 0' }}>{kpis.todays_registrations ?? 0}</div>
            <div style={{ fontSize: 11, color: '#16a34a' }}>Active period count</div>
          </div>
          <div className="panel">
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>Revenue (collected)</div>
            <div style={{ fontSize: 24, fontWeight: 700, margin: '4px 0' }}>Rs {Number(kpis.revenue_today ?? 0).toLocaleString()}</div>
            <div style={{ fontSize: 11, color: '#16a34a' }}>Payments received</div>
          </div>
          <div className="panel">
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>Pending Results</div>
            <div style={{ fontSize: 24, fontWeight: 700, margin: '4px 0' }}>{kpis.pending_results ?? 0}</div>
            <div style={{ fontSize: 11, color: 'var(--muted)' }}>Awaiting completion</div>
          </div>
          <div className="panel">
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>Critical results</div>
            <div style={{ fontSize: 24, fontWeight: 700, margin: '4px 0' }}>{kpis.critical_results ?? 0}</div>
            <div style={{ fontSize: 11, color: '#dc2626' }}>Flagged critical values</div>
          </div>
        </div>

        {dashData && <CenterPaymentsChart data={dashData.center_payments || []} />}

        <div className="panel" style={{ marginTop: 14 }}>
          <h3 style={{ margin: '0 0 10px' }}>Activity Explorer — Role · Patient · Device</h3>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
            <div>
              <label style={{ fontSize: 11, color: 'var(--muted)', display: 'block' }}>Role</label>
              <select
                value={expRole}
                onChange={(e) => {
                  setExpRole(e.target.value);
                  setExpEmployee('');
                }}
              >
                <option value="">All roles</option>
                <option value="Super Admin">Lab Super Admin</option>
                <option value="Receptionist">Receptionist</option>
                <option value="Technician">Technician</option>
                <option value="Pathologist">Pathologist</option>
                <option value="Cashier">Cashier</option>
                <option value="Technical Admin">Technical Admin</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: 'var(--muted)', display: 'block' }}>Employee / User</label>
              <select value={expEmployee} onChange={(e) => setExpEmployee(e.target.value)}>
                <option value="">All employees</option>
                {auditLogs
                  .filter((a) => !expRole || a.role_name === expRole)
                  .map((a) => a.username)
                  .filter((v, i, arr) => v && arr.indexOf(v) === i)
                  .map((u: any) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: 'var(--muted)', display: 'block' }}>Patient (Name or MR #)</label>
              <input
                value={expPatient}
                onChange={(e) => setExpPatient(e.target.value)}
                placeholder="Search patient name or MR #..."
                style={{ minWidth: 200 }}
              />
            </div>
            <div>
              <label style={{ fontSize: 11, color: 'var(--muted)', display: 'block' }}>Device / Machine</label>
              <select value={expDevice} onChange={(e) => setExpDevice(e.target.value)}>
                <option value="">All devices</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.name}>{d.name}</option>
                ))}
              </select>
            </div>
            <div className="row" style={{ alignSelf: 'flex-end', gap: 6 }}>
              <button
                type="button"
                className="primary"
                onClick={() => showToast(`Filtered ${filteredLogs.length} activity record(s)`)}
              >
                Apply
              </button>
              <button
                type="button"
                onClick={() => {
                  setExpRole('');
                  setExpEmployee('');
                  setExpPatient('');
                  setExpDevice('');
                }}
              >
                Reset
              </button>
            </div>
          </div>

          <div className="row" style={{ gap: 16, marginBottom: 12, fontSize: 13 }}>
            <div>Activity entries: <strong>{filteredLogs.length}</strong></div>
            <div>By selected role: <strong>{expRole ? filteredLogs.length : '—'}</strong></div>
            <div>Selected device filter: <strong>{expDevice || '—'}</strong></div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Date/Time</th>
                <th>User (Role)</th>
                <th>Action</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.slice(0, 30).map((a) => (
                <tr key={a.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{new Date(a.at).toLocaleString()}</td>
                  <td><strong>{a.username}</strong> ({a.role_name})</td>
                  <td><span className="tag">{a.action}</span></td>
                  <td>{a.entity} {a.entity_id || ''} {a.new_value ? `→ ${a.new_value}` : ''}</td>
                </tr>
              ))}
              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', color: 'var(--muted)', padding: 16 }}>
                    No activity entries match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 3. PRINT & TEMPLATES — TEMPLATE BUILDER
  // ---------------------------------------------------------------------------
  const scopedTemplates = templates.filter((t) =>
    tplLocFilter === '' ? true : String(t.location_id || '') === tplLocFilter
  );

  // Merge Ready Presets with DB templates so all 9 Ready Templates are always visible & clickable
  const displayTemplates = [
    ...READY_PRESETS.map((preset) => {
      const match = scopedTemplates.find((t) => t.name.toLowerCase() === preset.name.toLowerCase());
      if (match) return { ...match, _desc: preset.description };
      return {
        id: `preset:${preset.name}`,
        name: preset.name,
        format: preset.format,
        header_layout: preset.header_layout,
        location_id: tplLocFilter ? Number(tplLocFilter) : null,
        config_json: JSON.stringify({
          description: preset.description,
          pathologist: 'Dr. Sana Tariq, MBBS, MPhil (Pathology)',
          disclaimer: 'This is a computer-generated report.',
          showLogos: preset.name !== 'Minimal',
          showLabName: true,
          showAddress: true,
          showRanges: preset.name !== 'Compact',
          showRemarks: preset.name !== 'Compact',
          showFooter: true,
          showDoctorSig: true,
        }),
        _desc: preset.description,
        _isPresetOnly: true,
      };
    }),
    ...scopedTemplates.filter(
      (t) => !READY_PRESETS.some((p) => p.name.toLowerCase() === t.name.toLowerCase())
    ),
  ];

  const buildConfigJson = () =>
    JSON.stringify({
      logos,
      pathologist,
      footerDoctors,
      disclaimer,
      description,
      ...toggles,
    });

  const handleApplySettings = async () => {
    const cfg = buildConfigJson();
    if (!selectedTpl || selectedTpl._isPresetOnly) {
      const name = selectedTpl?.name || 'Standard';
      const created = await apiFetch<any>('/admin/print-templates', {
        method: 'POST',
        body: JSON.stringify({
          name,
          location_id: tplLocFilter ? Number(tplLocFilter) : null,
          format,
          header_layout: layout,
          config_json: cfg,
        }),
      });
      const updatedList = await loadTemplates();
      const found = updatedList.find((x) => x.id === created.id);
      if (found) selectTemplate(found);
      showToast(`Template '${name}' saved & applied`);
      return;
    }
    await apiFetch(`/admin/print-templates/${selectedTpl.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        format,
        header_layout: layout,
        location_id: tplLocFilter ? Number(tplLocFilter) : 0,
        config_json: cfg,
      }),
    });
    await loadTemplates();
    showToast('Template settings applied');
  };

  const handleUploadLogo = async (slotKey: string, file: File) => {
    if (file.size > 350 * 1024) {
      showToast('Image exceeds ~350 KB limit. Please choose a smaller PNG/JPG.');
      return;
    }
    let targetId = selectedTpl?.id;
    if (!targetId || selectedTpl?._isPresetOnly) {
      const created = await apiFetch<any>('/admin/print-templates', {
        method: 'POST',
        body: JSON.stringify({
          name: selectedTpl?.name || 'Standard',
          location_id: tplLocFilter ? Number(tplLocFilter) : null,
          format,
          header_layout: layout,
          config_json: buildConfigJson(),
        }),
      });
      targetId = created.id;
      const list = await loadTemplates();
      const found = list.find((x) => x.id === targetId);
      if (found) setSelectedTpl(found);
    }
    const res = await apiUpload(`/admin/print-templates/${targetId}/images?slot=${slotKey}`, file);
    setLogos((prev) => ({ ...prev, [slotKey]: res.url }));
    showToast('Logo uploaded');
  };

  const logoSlots = [
    { key: 'lab_logo', label: 'Lab Logo' },
    { key: 'phc_logo', label: 'PHC Logo' },
    { key: 'assoc_1', label: 'Association Logo 1' },
    { key: 'assoc_2', label: 'Association Logo 2' },
    { key: 'assoc_3', label: 'Association Logo 3' },
  ];

  const toggleItems: { key: keyof ElementToggles; label: string }[] = [
    { key: 'showLogos', label: 'Logos (header boxes)' },
    { key: 'showLabName', label: 'Lab name' },
    { key: 'showAddress', label: 'Address & phone' },
    { key: 'showRanges', label: 'Reference ranges on report' },
    { key: 'showRemarks', label: 'Remarks on report' },
    { key: 'showLocation', label: 'Collection Center / Location' },
    { key: 'showApprovedTime', label: 'Approved time & Approver' },
    { key: 'showPrintTime', label: 'Print timestamp in footer' },
    { key: 'showFooter', label: 'Footer (lab footer line)' },
    { key: 'showDoctorSig', label: 'Doctor name / signature line' },
  ];

  const isClassicBlue = selectedTpl?.name === 'Classic Blue';
  const isThermal = format === 'Thermal';

  const renderHeaderPreview = (compact: boolean) => {
    const leftFlex = layout === '30-70' ? 3 : layout === '70-30' ? 7 : 1;
    const rightFlex = layout === '30-70' ? 7 : layout === '70-30' ? 3 : 1;
    return (
      <div
        style={{
          borderTop: isClassicBlue ? '5px solid #1d4ed8' : undefined,
          paddingTop: isClassicBlue ? 8 : 0,
          textAlign: 'center',
        }}
      >
        {toggles.showLogos && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            {layout === '100' ? (
              <div
                style={{
                  flex: 1,
                  border: '1px dashed #cbd5e1',
                  background: '#f8fafc',
                  borderRadius: 6,
                  minHeight: compact ? 38 : 48,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 11,
                  color: '#64748b',
                }}
              >
                {logos.lab_logo ? (
                  <img src={logos.lab_logo} alt="Lab" style={{ maxHeight: compact ? 34 : 44, objectFit: 'contain' }} />
                ) : (
                  'LAB LOGO (100%)'
                )}
              </div>
            ) : (
              <>
                <div
                  style={{
                    flex: leftFlex,
                    border: '1px dashed #cbd5e1',
                    background: '#f8fafc',
                    borderRadius: 6,
                    minHeight: compact ? 38 : 48,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    color: '#64748b',
                  }}
                >
                  {logos.lab_logo ? (
                    <img src={logos.lab_logo} alt="Lab" style={{ maxHeight: compact ? 34 : 44, objectFit: 'contain' }} />
                  ) : (
                    'LAB LOGO'
                  )}
                </div>
                <div
                  style={{
                    flex: rightFlex,
                    border: '1px dashed #cbd5e1',
                    background: '#f8fafc',
                    borderRadius: 6,
                    minHeight: compact ? 38 : 48,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    fontSize: 11,
                    color: '#64748b',
                  }}
                >
                  {logos.phc_logo ? (
                    <img src={logos.phc_logo} alt="PHC" style={{ maxHeight: compact ? 34 : 44, objectFit: 'contain' }} />
                  ) : (
                    'PHC LOGO'
                  )}
                  {logos.assoc_1 && <img src={logos.assoc_1} alt="A1" style={{ maxHeight: 30, objectFit: 'contain' }} />}
                  {logos.assoc_2 && <img src={logos.assoc_2} alt="A2" style={{ maxHeight: 30, objectFit: 'contain' }} />}
                  {logos.assoc_3 && <img src={logos.assoc_3} alt="A3" style={{ maxHeight: 30, objectFit: 'contain' }} />}
                </div>
              </>
            )}
          </div>
        )}
        {toggles.showLabName && (
          <div style={{ fontWeight: 700, fontSize: compact ? 15 : 17, color: isClassicBlue ? '#1d4ed8' : '#0f172a' }}>
            City Diagnostic Lab
          </div>
        )}
        {toggles.showAddress && (
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
            14-B Main Boulevard, Gulberg, Lahore · 0328-8028422
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      <div className="sub" style={{ marginBottom: 4 }}>Reports / <strong>Print &amp; Templates</strong></div>
      <h1>Print &amp; Templates — Template Builder</h1>
      <div className="sub">Upload logos, pick a layout and format, show or hide elements — the preview updates live.</div>

      {/* Ready Templates Card */}
      <div className="panel" style={{ marginBottom: 14 }}>
        <div className="between" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
          <h3 style={{ margin: 0 }}>Ready Templates — click to apply</h3>
          <div className="row" style={{ gap: 8 }}>
            <label style={{ fontSize: 12, color: 'var(--muted)' }}>Collection Center / Scope:</label>
            <select
              value={tplLocFilter}
              onChange={(e) => setTplLocFilter(e.target.value)}
              style={{ minWidth: 200 }}
            >
              <option value="">Main Laboratory (Default)</option>
              {locations.filter((l) => !l.is_main).map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 12 }}>
          {displayTemplates.map((t) => {
            const isSel = selectedTpl?.name === t.name && selectedTpl?.id === t.id;
            let tDesc = t._desc || '';
            if (!tDesc) {
              try {
                tDesc = JSON.parse(t.config_json || '{}').description || 'Custom template';
              } catch {
                tDesc = 'Custom template';
              }
            }
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => selectTemplate(t)}
                style={{
                  textAlign: 'left',
                  padding: '12px 14px',
                  borderRadius: 8,
                  border: isSel ? '1.5px solid #1d4ed8' : '1px solid var(--border)',
                  background: isSel ? '#eff6ff' : 'var(--surface)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <strong style={{ fontSize: 13, color: '#0f172a' }}>{t.name}</strong>
                <span style={{ fontSize: 12, color: '#64748b', lineHeight: 1.35 }}>
                  {tDesc} · Header {layoutLabel(t.header_layout || '50-50')} · {formatLabel(t.format || 'A4')}
                </span>
              </button>
            );
          })}
        </div>

        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="primary"
            onClick={() => {
              setModalName('');
              setModalLayout(layout);
              setModalFormat(format);
              setModalDesc('Custom template');
              setModalFooter(pathologist);
              setSaveModalOpen(true);
            }}
          >
            + Save Current as Custom Template
          </button>
          <button
            type="button"
            onClick={() => {
              if (!selectedTpl) return;
              setModalName(selectedTpl.name);
              setModalLayout(layout);
              setModalFormat(format);
              setModalDesc(description);
              setModalFooter(pathologist);
              setEditModalOpen(true);
            }}
          >
            Edit Selected Template
          </button>
          <button
            type="button"
            style={{ color: '#dc2626', borderColor: '#fca5a5' }}
            onClick={() => {
              if (!selectedTpl) return;
              setDeleteModalOpen(true);
            }}
          >
            Delete Template
          </button>
        </div>
      </div>

      {/* Two-Column Builder + Live Preview Split */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 42%) 1fr', gap: 14, alignItems: 'start' }}>
        {/* Left: Header Builder */}
        <div className="panel">
          <h3 style={{ margin: '0 0 10px' }}>Header Builder</h3>
          <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 10, marginBottom: 14, background: '#fff' }}>
            {renderHeaderPreview(true)}
          </div>

          <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>Logo Upload Boxes</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginBottom: 6 }}>
            {logoSlots.map((slot) => (
              <div
                key={slot.key}
                style={{
                  border: '1px dashed #cbd5e1',
                  borderRadius: 8,
                  padding: 8,
                  textAlign: 'center',
                  background: '#fafbfc',
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 6 }}>{slot.label}</div>
                <div
                  style={{
                    height: 38,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    color: '#94a3b8',
                    border: '1px solid #e2e8f0',
                    borderRadius: 4,
                    background: '#fff',
                    marginBottom: 6,
                  }}
                >
                  {logos[slot.key] ? (
                    <img src={logos[slot.key]} alt={slot.label} style={{ maxHeight: 34, maxWidth: '100%', objectFit: 'contain' }} />
                  ) : (
                    'No image yet'
                  )}
                </div>
                <label className="small primary" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: '4px 10px', borderRadius: 6, background: '#1d4ed8', color: '#fff', fontSize: 11, fontWeight: 600 }}>
                  {logos[slot.key] ? 'Replace' : '+ Upload'}
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        try {
                          await handleUploadLogo(slot.key, f);
                        } catch (err: any) {
                          showToast(err.message);
                        }
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11, color: '#64748b', marginBottom: 14 }}>
            Each box uploads its own image (PNG/JPG). Images up to ~350 KB are stored; larger files are rejected so saved data stays safe.
          </div>

          <div className="grid2" style={{ gap: 10, marginBottom: 14 }}>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Header Layout</label>
              <select value={layout} onChange={(e) => setLayout(e.target.value as any)} style={{ width: '100%' }}>
                <option value="100">100%</option>
                <option value="50-50">50/50</option>
                <option value="30-70">30/70</option>
                <option value="70-30">70/30</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Paper / Format</label>
              <select value={format} onChange={(e) => setFormat(e.target.value as any)} style={{ width: '100%' }}>
                <option value="A4">A4</option>
                <option value="Half">A4 Half</option>
                <option value="Thermal">Thermal</option>
              </select>
            </div>
          </div>

          <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>Show / Hide Elements</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
            {toggleItems.map((item) => {
              const on = toggles[item.key];
              return (
                <div key={item.key} className="between" style={{ padding: '4px 0', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ fontSize: 13 }}>{item.label}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    onClick={() => setToggles((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
                    style={{
                      width: 40,
                      height: 22,
                      borderRadius: 999,
                      border: 'none',
                      background: on ? '#16a34a' : '#cbd5e1',
                      position: 'relative',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    <span
                      style={{
                        position: 'absolute',
                        top: 2,
                        left: on ? 20 : 2,
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        background: '#fff',
                        transition: 'left 0.15s',
                      }}
                    />
                  </button>
                </div>
              );
            })}
          </div>

          <div style={{ marginBottom: 10 }}>
            <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Footer Disclaimer</label>
            <input value={disclaimer} onChange={(e) => setDisclaimer(e.target.value)} style={{ width: '100%' }} />
          </div>

          {/* Whole Footer Image Upload */}
          <div style={{ marginBottom: 12, padding: 10, border: '1px solid var(--border)', borderRadius: 8, background: 'var(--surface2)' }}>
            <div className="between" style={{ marginBottom: 6 }}>
              <strong style={{ fontSize: 12 }}>Whole Footer Image / Banner (Optional)</strong>
              <div className="row" style={{ gap: 6 }}>
                {logos.footer_banner && (
                  <button
                    type="button"
                    className="small danger"
                    onClick={() => setLogos((p) => { const n = { ...p }; delete n.footer_banner; return n; })}
                  >
                    Remove
                  </button>
                )}
                <label className="small primary" style={{ cursor: 'pointer', padding: '4px 10px', borderRadius: 6, background: '#1d4ed8', color: '#fff', fontSize: 11, fontWeight: 600 }}>
                  {logos.footer_banner ? 'Replace Footer Image' : '+ Upload Footer Image'}
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        try { await handleUploadLogo('footer_banner', f); } catch (err: any) { showToast(err.message); }
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>
            {logos.footer_banner && (
              <img src={logos.footer_banner} alt="Footer Banner" style={{ maxWidth: '100%', maxHeight: 56, objectFit: 'contain' }} />
            )}
          </div>

          {/* Footer Signatory Doctors (up to 7) */}
          <div style={{ marginBottom: 14, padding: 10, border: '1px solid var(--border)', borderRadius: 8, background: 'var(--surface2)' }}>
            <div className="between" style={{ marginBottom: 8 }}>
              <strong style={{ fontSize: 12.5 }}>Footer Signatory Doctors ({footerDoctors.length}/7)</strong>
              <button
                type="button"
                className="small primary"
                disabled={footerDoctors.length >= 7}
                onClick={() =>
                  setFooterDoctors([
                    ...footerDoctors,
                    { name: '', designation: 'Pathologist', qualification: 'MBBS, MPhil', color: '#111827', lineColor: '#334155', sigSlot: `footer_doc_${footerDoctors.length}` },
                  ])
                }
              >
                + Add Doctor
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {footerDoctors.map((doc, dIdx) => (
                <div key={dIdx} style={{ padding: 8, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6 }}>
                  <div className="grid2" style={{ gap: 6, marginBottom: 6 }}>
                    <input
                      placeholder="Doctor Name *"
                      value={doc.name}
                      onChange={(e) => setFooterDoctors(footerDoctors.map((d, i) => (i === dIdx ? { ...d, name: e.target.value } : d)))}
                    />
                    <input
                      placeholder="Designation (e.g. Consultant Pathologist)"
                      value={doc.designation}
                      onChange={(e) => setFooterDoctors(footerDoctors.map((d, i) => (i === dIdx ? { ...d, designation: e.target.value } : d)))}
                    />
                    <input
                      placeholder="Qualification (e.g. MBBS, FCPS)"
                      value={doc.qualification}
                      onChange={(e) => setFooterDoctors(footerDoctors.map((d, i) => (i === dIdx ? { ...d, qualification: e.target.value } : d)))}
                    />
                    <div className="row" style={{ gap: 6, fontSize: 11 }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        Text
                        <input type="color" value={doc.color} onChange={(e) => setFooterDoctors(footerDoctors.map((d, i) => (i === dIdx ? { ...d, color: e.target.value } : d)))} style={{ width: 28, height: 24, padding: 1 }} />
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        Line
                        <input type="color" value={doc.lineColor} onChange={(e) => setFooterDoctors(footerDoctors.map((d, i) => (i === dIdx ? { ...d, lineColor: e.target.value } : d)))} style={{ width: 28, height: 24, padding: 1 }} />
                      </label>
                    </div>
                  </div>
                  <div className="between" style={{ gap: 6 }}>
                    <label className="small" style={{ cursor: 'pointer', fontSize: 11, color: 'var(--accent)' }}>
                      {logos[doc.sigSlot] ? 'Replace Signature' : '+ Signature Image'}
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            try { await handleUploadLogo(doc.sigSlot, f); } catch (err: any) { showToast(err.message); }
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      className="small danger"
                      disabled={footerDoctors.length <= 1}
                      onClick={() => setFooterDoctors(footerDoctors.filter((_, i) => i !== dIdx))}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="primary" onClick={handleApplySettings}>
              Apply Template Settings
            </button>
            <button
              type="button"
              onClick={() => {
                printSection('report-live-preview');
              }}
            >
              Print Preview
            </button>
          </div>
        </div>

        {/* Right: Live Preview */}
        <div className="panel">
          <h3 style={{ margin: '0 0 12px' }}>
            Live Preview — {selectedTpl?.name || 'Standard'} · {formatLabel(format)}
          </h3>
          <div
            id="report-live-preview"
            style={{
              background: '#fff',
              color: '#111827',
              border: '1px solid #cbd5e1',
              borderRadius: 6,
              padding: isThermal ? '14px 12px' : '20px 22px',
              maxWidth: isThermal ? 340 : '100%',
              minHeight: isThermal ? 360 : 640,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              margin: isThermal ? '0 auto' : undefined,
              boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
            }}
          >
            <div>
              {renderHeaderPreview(false)}

              <hr style={{ border: 'none', borderTop: '1px solid #cbd5e1', margin: '12px 0' }} />

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: isThermal ? '1fr' : '1fr 1fr',
                  gap: '6px 18px',
                  fontSize: 12,
                  marginBottom: 14,
                }}
              >
                <div style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: 3 }}><strong>Patient:</strong> Muhammad Imran</div>
                <div style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: 3 }}><strong>MR No:</strong> MR-2601</div>
                <div style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: 3 }}><strong>Age/Sex:</strong> 42 / Male</div>
                <div style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: 3 }}><strong>Lab No:</strong> LAB-260841</div>
                <div style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: 3 }}><strong>Referred By:</strong> Dr. Sana Tariq</div>
                {toggles.showLocation && (
                  <div style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: 3 }}>
                    <strong>Center:</strong> {locations.find((l) => String(l.id) === tplLocFilter)?.name || 'Main Laboratory'}
                  </div>
                )}
              </div>

              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
                Complete Blood Count — {selectedTpl?.name || 'Standard'} template
              </div>

              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, marginBottom: 12 }}>
                <thead>
                  <tr style={{ background: '#f1f5f9', textAlign: 'left' }}>
                    <th style={{ padding: '6px 8px' }}>Parameter</th>
                    <th style={{ padding: '6px 8px' }}>Result</th>
                    <th style={{ padding: '6px 8px' }}>Unit</th>
                    {toggles.showRanges && <th style={{ padding: '6px 8px' }}>Normal Value</th>}
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '6px 8px' }}>Haemoglobin</td>
                    <td style={{ padding: '6px 8px' }}>14.2</td>
                    <td style={{ padding: '6px 8px' }}>g/dL</td>
                    {toggles.showRanges && <td style={{ padding: '6px 8px' }}>13.0 – 17.0</td>}
                  </tr>
                  <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '6px 8px' }}>Platelets</td>
                    <td style={{ padding: '6px 8px' }}><strong>{isThermal ? '42' : '42 — CL · Critical Low'}</strong></td>
                    <td style={{ padding: '6px 8px' }}>x10⁹/L</td>
                    {toggles.showRanges && <td style={{ padding: '6px 8px' }}>150 – 400</td>}
                  </tr>
                  <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '6px 8px' }}>Blood Group</td>
                    <td style={{ padding: '6px 8px' }}>O−</td>
                    <td style={{ padding: '6px 8px' }}>—</td>
                    {toggles.showRanges && <td style={{ padding: '6px 8px' }}>Valid result (not abnormal)</td>}
                  </tr>
                </tbody>
              </table>

              {toggles.showRemarks && (
                <div style={{ fontSize: 11.5, marginBottom: 6 }}>
                  <strong>Remarks:</strong> Platelet count critically low — clinician informed by phone.
                </div>
              )}
            </div>

            {(toggles.showFooter || toggles.showDoctorSig || toggles.showApprovedTime || toggles.showPrintTime) && (
              <div>
                <hr style={{ border: 'none', borderTop: '1px solid #cbd5e1', margin: '10px 0' }} />
                <div style={{ fontSize: 11, color: '#334155', marginBottom: 8, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  {toggles.showApprovedTime && <span><strong>Approved:</strong> 27 Nov 2026, 12:05 PM</span>}
                  {toggles.showPrintTime && <span><strong>Printed:</strong> {new Date().toLocaleString()}</span>}
                </div>
                {toggles.showDoctorSig && footerDoctors.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(footerDoctors.length, 4)}, minmax(0, 1fr))`, gap: 12, marginBottom: 10 }}>
                    {footerDoctors.map((doc, dIdx) => (
                      <div key={dIdx} style={{ textAlign: 'center', fontSize: 11, color: doc.color || '#111827' }}>
                        {logos[doc.sigSlot] && (
                          <img src={logos[doc.sigSlot]} alt={doc.name} style={{ maxHeight: 32, objectFit: 'contain', marginBottom: 4 }} />
                        )}
                        <div style={{ borderTop: `1.5px solid ${doc.lineColor || '#334155'}`, paddingTop: 4 }}>
                          <div style={{ fontWeight: 700 }}>{doc.name || 'Pathologist'}</div>
                          {doc.qualification && <div style={{ fontSize: 10 }}>{doc.qualification}</div>}
                          {doc.designation && <div style={{ fontSize: 10, opacity: 0.85 }}>{doc.designation}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {toggles.showFooter && logos.footer_banner && (
                  <div style={{ textAlign: 'center', marginBottom: 6 }}>
                    <img src={logos.footer_banner} alt="Footer Banner" style={{ maxWidth: '100%', maxHeight: 60, objectFit: 'contain' }} />
                  </div>
                )}
                {toggles.showFooter && disclaimer && (
                  <div style={{ textAlign: 'center', fontSize: 11, color: '#475569', marginTop: 2 }}>
                    City Diagnostic Lab — {disclaimer}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Save Custom Template Modal */}
      {saveModalOpen && (
        <div className="modal-backdrop" onClick={() => setSaveModalOpen(false)}>
          <div className="modal-card" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Save Custom Template</h3>
              <button type="button" className="small" onClick={() => setSaveModalOpen(false)}>×</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Template Name *</label>
                <input value={modalName} onChange={(e) => setModalName(e.target.value)} style={{ width: '100%' }} autoFocus />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Header Layout</label>
                <select value={modalLayout} onChange={(e) => setModalLayout(e.target.value as any)} style={{ width: '100%' }}>
                  <option value="100">100%</option>
                  <option value="50-50">50/50</option>
                  <option value="30-70">30/70</option>
                  <option value="70-30">70/30</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Paper / Format</label>
                <select value={modalFormat} onChange={(e) => setModalFormat(e.target.value as any)} style={{ width: '100%' }}>
                  <option value="A4">A4</option>
                  <option value="Half">A4 Half</option>
                  <option value="Thermal">Thermal</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Description</label>
                <input value={modalDesc} onChange={(e) => setModalDesc(e.target.value)} style={{ width: '100%' }} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Footer (doctor name / text)</label>
                <input value={modalFooter} onChange={(e) => setModalFooter(e.target.value)} style={{ width: '100%' }} />
              </div>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button type="button" onClick={() => setSaveModalOpen(false)}>Cancel</button>
              <button
                type="button"
                className="primary"
                onClick={async () => {
                  if (!modalName.trim()) {
                    showToast('Template Name is required');
                    return;
                  }
                  const created = await apiFetch<any>('/admin/print-templates', {
                    method: 'POST',
                    body: JSON.stringify({
                      name: modalName.trim(),
                      location_id: tplLocFilter ? Number(tplLocFilter) : null,
                      format: modalFormat,
                      header_layout: modalLayout,
                      config_json: JSON.stringify({
                        logos,
                        pathologist: modalFooter,
                        disclaimer,
                        description: modalDesc,
                        ...toggles,
                      }),
                    }),
                  });
                  const list = await loadTemplates();
                  const found = list.find((x) => x.id === created.id);
                  if (found) selectTemplate(found);
                  setSaveModalOpen(false);
                  showToast(`Custom template '${modalName.trim()}' saved`);
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Template Modal */}
      {editModalOpen && selectedTpl && (
        <div className="modal-backdrop" onClick={() => setEditModalOpen(false)}>
          <div className="modal-card" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Edit Template — {selectedTpl.name}</h3>
              <button type="button" className="small" onClick={() => setEditModalOpen(false)}>×</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Template Name *</label>
                <input value={modalName} onChange={(e) => setModalName(e.target.value)} style={{ width: '100%' }} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Header Layout</label>
                <select value={modalLayout} onChange={(e) => setModalLayout(e.target.value as any)} style={{ width: '100%' }}>
                  <option value="100">100%</option>
                  <option value="50-50">50/50</option>
                  <option value="30-70">30/70</option>
                  <option value="70-30">70/30</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Description</label>
                <input value={modalDesc} onChange={(e) => setModalDesc(e.target.value)} style={{ width: '100%' }} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Footer (doctor name / text)</label>
                <input value={modalFooter} onChange={(e) => setModalFooter(e.target.value)} style={{ width: '100%' }} />
              </div>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button type="button" onClick={() => setEditModalOpen(false)}>Cancel</button>
              <button
                type="button"
                className="primary"
                onClick={async () => {
                  if (!modalName.trim()) {
                    showToast('Template Name is required');
                    return;
                  }
                  const cfg = JSON.stringify({
                    logos,
                    pathologist: modalFooter,
                    disclaimer,
                    description: modalDesc,
                    ...toggles,
                  });
                  if (selectedTpl._isPresetOnly) {
                    const created = await apiFetch<any>('/admin/print-templates', {
                      method: 'POST',
                      body: JSON.stringify({
                        name: modalName.trim(),
                        location_id: tplLocFilter ? Number(tplLocFilter) : null,
                        format,
                        header_layout: modalLayout,
                        config_json: cfg,
                      }),
                    });
                    const list = await loadTemplates();
                    const found = list.find((x) => x.id === created.id);
                    if (found) selectTemplate(found);
                  } else {
                    await apiFetch(`/admin/print-templates/${selectedTpl.id}`, {
                      method: 'PUT',
                      body: JSON.stringify({
                        name: modalName.trim(),
                        header_layout: modalLayout,
                        config_json: cfg,
                      }),
                    });
                    const list = await loadTemplates();
                    const found = list.find((x) => x.id === selectedTpl.id);
                    if (found) selectTemplate(found);
                  }
                  setEditModalOpen(false);
                  showToast('Template updated');
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Template Modal */}
      {deleteModalOpen && selectedTpl && (
        <div className="modal-backdrop" onClick={() => setDeleteModalOpen(false)}>
          <div className="modal-card" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 8px' }}>Delete template {selectedTpl.name}?</h3>
            <p style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 14px' }}>
              This will remove the saved template configuration.
            </p>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => setDeleteModalOpen(false)}>Cancel</button>
              <button
                type="button"
                className="primary"
                style={{ background: '#dc2626', borderColor: '#dc2626' }}
                onClick={async () => {
                  if (!selectedTpl._isPresetOnly) {
                    await apiFetch(`/admin/print-templates/${selectedTpl.id}`, { method: 'DELETE' });
                  }
                  const list = await loadTemplates();
                  if (list.length > 0) selectTemplate(list[0]);
                  else setSelectedTpl(null);
                  setDeleteModalOpen(false);
                  showToast(`Template '${selectedTpl.name}' deleted`);
                }}
              >
                Yes, continue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
