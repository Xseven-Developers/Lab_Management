import React, { useEffect, useState } from 'react';
import { apiFetch, apiDownload, apiUpload } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import { formatMoney } from '../../utils/lab';

export const MSDSModule: React.FC = () => {
  const { activeSub, navigate, showToast } = useAppStore();
  const renderTestSettingsTabs = () => (
    <div className="panel between" style={{ padding: '10px 14px', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="small" onClick={() => navigate('admin', 'test-settings')}>
          ← Clinical Controls
        </button>
        <button
          type="button"
          className={`small ${activeSub === 'tests' || activeSub === 'catalog' ? 'primary' : ''}`}
          onClick={() => navigate('msds', 'tests')}
        >
          1. Test Catalog
        </button>
        <button
          type="button"
          className={`small ${activeSub === 'parameters' || activeSub === 'normal-values' ? 'primary' : ''}`}
          onClick={() => navigate('msds', 'parameters')}
        >
          2. Parameters &amp; Ranges
        </button>
        <button
          type="button"
          className={`small ${activeSub === 'normal-values' ? 'primary' : ''}`}
          onClick={() => navigate('msds', 'normal-values')}
        >
          Normal Values Matrix
        </button>
      </div>
    </div>
  );
  const [tests, setTests] = useState<any[]>([]);
  const [params, setParams] = useState<any[]>([]);
  const [normals, setNormals] = useState<any[]>([]);
  const [interps, setInterps] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 50;
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [editorModal, setEditorModal] = useState<{
    mode: 'create' | 'edit';
    id?: number;
    tab: 'settings' | 'params';
    code: string;
    name: string;
    category_name: string;
    sample_type: string;
    container: string;
    method: string;
    tat_hours: string;
    base_rate: string;
    report_template: string;
    report_body_style: string;
    is_active: boolean;
    parameters: {
      parameter_id?: number;
      code: string;
      name: string;
      group_header: string;
      method: string;
      unit: string;
      result_type: string;
      decimals: number;
      required_before_verify: boolean;
      dropdown_options: string;
      formula_expression: string;
      default_note: string;
      default_interpretation: string;
      ranges: {
        sex: string;
        age_from: number;
        age_to: number;
        normal_low: string;
        normal_high: string;
        critical_low: string;
        critical_high: string;
      }[];
    }[];
    interpretations: {
      parameter_name: string;
      title: string;
      condition_type: string;
      text: string;
    }[];
  } | null>(null);
  const [catalogTab, setCatalogTab] = useState<'catalog' | 'categories' | 'specimens' | 'methods'>('catalog');
  const [expandedParamIdx, setExpandedParamIdx] = useState<number | null>(null);
  const [specimensList, setSpecimensList] = useState<{ name: string; container: string }[]>(() => {
    try {
      const s = localStorage.getItem('msds_specimens');
      return s ? JSON.parse(s) : [
        { name: 'Serum', container: 'SST (Yellow)' },
        { name: 'Whole Blood', container: 'EDTA (Purple)' },
        { name: 'Plasma', container: 'Fluoride (Grey)' },
        { name: 'Urine', container: 'Sterile Container' },
        { name: 'Stool', container: 'Stool Container' },
      ];
    } catch { return []; }
  });
  const [methodsList, setMethodsList] = useState<string[]>(() => {
    try {
      const s = localStorage.getItem('msds_methods');
      return s ? JSON.parse(s) : ['Spectrophotometry', 'CLIA', 'ELISA', 'Flow Cytometry', 'HPLC', 'Microscopy', 'ICT / Rapid'];
    } catch { return []; }
  });
  const [customCategories, setCustomCategories] = useState<string[]>(() => {
    try {
      const s = localStorage.getItem('msds_categories');
      return s ? JSON.parse(s) : ['Haematology', 'Biochemistry', 'Microbiology', 'Immunology', 'Endocrinology', 'Clinical Pathology'];
    } catch { return []; }
  });
  const [newMasterVal, setNewMasterVal] = useState('');
  const [newMasterExtra, setNewMasterExtra] = useState('');
  const [pasteModal, setPasteModal] = useState<{ text: string } | null>(null);
  const [bulkModal, setBulkModal] = useState<{
    category_name: string;
    sample_type: string;
    container: string;
    tat_hours: string;
    status: string;
    rate_mode: string;
    rate_value: string;
  } | null>(null);
  const [deleteTestModal, setDeleteTestModal] = useState<{ id: number; code: string; name: string } | null>(null);
  const [importRes, setImportRes] = useState<any>(null);
  const [showNewParam, setShowNewParam] = useState(false);
  const [pName, setPName] = useState('');
  const [pUnit, setPUnit] = useState('');
  const [pType, setPType] = useState('numeric');
  const [pLow, setPLow] = useState('');
  const [pHigh, setPHigh] = useState('');
  const [pOptions, setPOptions] = useState('Negative, Positive');
  const [normSearch, setNormSearch] = useState('');
  const [normSexFilter, setNormSexFilter] = useState('All');
  const [showNewInterp, setShowNewInterp] = useState(false);
  const [iTitle, setITitle] = useState('');
  const [iCond, setICond] = useState('High');
  const [iText, setIText] = useState('');

  const loadTests = (q = search) =>
    apiFetch<any[]>(`/msds/tests${q ? `?search=${encodeURIComponent(q)}` : ''}`).then(setTests);

  useEffect(() => {
    if (activeSub === 'tests') loadTests();
    if (activeSub === 'parameters') apiFetch<any[]>('/msds/parameters').then(setParams);
    if (activeSub === 'normal-values') apiFetch<any[]>('/msds/normal-values').then(setNormals);
    if (activeSub === 'interpretations') apiFetch<any[]>('/msds/interpretations').then(setInterps);
  }, [activeSub]);

  if (activeSub === 'parameters') {
    return (
      <div>
        {renderTestSettingsTabs()}
        <div className="between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Parameters</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Master parameters with unit, decimals, result type & Excel (.xlsx) bulk upload</div>
          </div>
          <div className="row">
            <button type="button" className="primary" onClick={() => setShowNewParam(true)}>
              + New Parameter
            </button>
            <button type="button" onClick={() => apiDownload('/msds/parameters/import-template', 'parameters-import-template.xlsx')}>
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
              Bulk Upload Parameters (.xlsx)
              <input
                type="file"
                accept=".xlsx"
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const res = await apiUpload('/msds/parameters/import', f);
                    showToast(`Imported ${res.imported_count} parameter(s)${res.failed_rows.length ? `, ${res.failed_rows.length} failed` : ''}`);
                    apiFetch<any[]>('/msds/parameters').then(setParams);
                  } catch (err: any) {
                    showToast(err.message);
                  }
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>
        <div className="panel">
          <table>
            <thead><tr><th>Parameter Name</th><th>Unit</th><th>Result Type</th><th>Decimals</th><th>Status</th></tr></thead>
            <tbody>
              {params.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.name}</strong></td>
                  <td>{p.unit || '—'}</td>
                  <td><span className="tag blue">{p.result_type}</span></td>
                  <td>{p.decimals}</td>
                  <td><span className="tag green">{p.is_active ? 'Active' : 'Inactive'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showNewParam && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 460 }}>
              <h2>Add New Parameter</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <input placeholder="Parameter Name *" value={pName} onChange={(e) => setPName(e.target.value)} />
                <input placeholder="Unit (e.g. g/dL, U/L)" value={pUnit} onChange={(e) => setPUnit(e.target.value)} />
                <select value={pType} onChange={(e) => setPType(e.target.value)}>
                  <option value="numeric">numeric</option>
                  <option value="pos_neg">pos_neg (Positive / Negative)</option>
                  <option value="blood_group">blood_group</option>
                  <option value="text">text / dropdown</option>
                </select>
                {pType === 'numeric' ? (
                  <div className="grid2">
                    <input type="number" placeholder="Normal Low" value={pLow} onChange={(e) => setPLow(e.target.value)} />
                    <input type="number" placeholder="Normal High" value={pHigh} onChange={(e) => setPHigh(e.target.value)} />
                  </div>
                ) : pType === 'pos_neg' || pType === 'text' ? (
                  <div>
                    <label style={{ fontSize: 12, color: 'var(--muted)' }}>Dropdown Options (comma-separated)</label>
                    <input placeholder="e.g. Negative, Positive, Equivocal" value={pOptions} onChange={(e) => setPOptions(e.target.value)} style={{ width: '100%' }} />
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>Blood Group uses standard ABO/Rh options (no numeric range).</div>
                )}
                <div className="row" style={{ justifyContent: 'flex-end' }}>
                  <button type="button" onClick={() => setShowNewParam(false)}>Cancel</button>
                  <button
                    type="button"
                    className="primary"
                    onClick={async () => {
                      if (!pName.trim()) return;
                      await apiFetch('/msds/parameters', {
                        method: 'POST',
                        body: JSON.stringify({
                          name: pName,
                          unit: pUnit,
                          result_type: pType,
                          normal_low: pLow ? Number(pLow) : null,
                          normal_high: pHigh ? Number(pHigh) : null,
                        }),
                      });
                      setShowNewParam(false);
                      setPName('');
                      setPUnit('');
                      setPLow('');
                      setPHigh('');
                      showToast('Parameter added');
                      apiFetch<any[]>('/msds/parameters').then(setParams);
                    }}
                  >
                    Save Parameter
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeSub === 'normal-values') {
    const filteredNormals = normals.filter((n) => {
      if (normSexFilter !== 'All' && n.sex !== normSexFilter) return false;
      if (normSearch.trim()) {
        const q = normSearch.toLowerCase();
        if (!n.parameter_name.toLowerCase().includes(q) && !(n.range_text || '').toLowerCase().includes(q)) return false;
      }
      return true;
    });
    return (
      <div>
        {renderTestSettingsTabs()}
        <h1>Normal Values & Critical Limits</h1>
        <div className="sub">Search and filter age-wise and sex-wise reference ranges driving automatic H/L/CH/CL flags</div>
        <div className="panel" style={{ padding: 12 }}>
          <div className="row" style={{ gap: 10 }}>
            <input
              value={normSearch}
              onChange={(e) => setNormSearch(e.target.value)}
              placeholder="Search parameter or range..."
              style={{ flex: 1 }}
            />
            <select value={normSexFilter} onChange={(e) => setNormSexFilter(e.target.value)}>
              <option value="All">All Groups / Sex</option>
              <option value="All">All</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Child">Child</option>
            </select>
          </div>
        </div>
        <div className="panel">
          <table>
            <thead><tr><th>Parameter</th><th>Sex / Group</th><th>Age Band</th><th>Normal Low</th><th>Normal High</th><th>Critical Low</th><th>Critical High</th><th>Display</th></tr></thead>
            <tbody>
              {filteredNormals.map((n) => (
                <tr key={n.id}>
                  <td><strong>{n.parameter_name}</strong></td>
                  <td><span className="tag blue">{n.sex}</span></td>
                  <td>{n.age_from} – {n.age_to} yrs</td>
                  <td>{n.normal_low ?? '—'}</td>
                  <td>{n.normal_high ?? '—'}</td>
                  <td>{n.critical_low ?? '—'}</td>
                  <td>{n.critical_high ?? '—'}</td>
                  <td>{n.range_text || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showNewParam && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 460 }}>
              <h2>Add New Parameter</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <input placeholder="Parameter Name *" value={pName} onChange={(e) => setPName(e.target.value)} />
                <input placeholder="Unit (e.g. g/dL, U/L)" value={pUnit} onChange={(e) => setPUnit(e.target.value)} />
                <select value={pType} onChange={(e) => setPType(e.target.value)}>
                  <option value="numeric">numeric</option>
                  <option value="pos_neg">pos_neg (Positive / Negative)</option>
                  <option value="blood_group">blood_group</option>
                  <option value="text">text / dropdown</option>
                </select>
                {pType === 'numeric' ? (
                  <div className="grid2">
                    <input type="number" placeholder="Normal Low" value={pLow} onChange={(e) => setPLow(e.target.value)} />
                    <input type="number" placeholder="Normal High" value={pHigh} onChange={(e) => setPHigh(e.target.value)} />
                  </div>
                ) : pType === 'pos_neg' || pType === 'text' ? (
                  <div>
                    <label style={{ fontSize: 12, color: 'var(--muted)' }}>Dropdown Options (comma-separated)</label>
                    <input placeholder="e.g. Negative, Positive, Equivocal" value={pOptions} onChange={(e) => setPOptions(e.target.value)} style={{ width: '100%' }} />
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>Blood Group uses standard ABO/Rh options (no numeric range).</div>
                )}
                <div className="row" style={{ justifyContent: 'flex-end' }}>
                  <button type="button" onClick={() => setShowNewParam(false)}>Cancel</button>
                  <button
                    type="button"
                    className="primary"
                    onClick={async () => {
                      if (!pName.trim()) return;
                      await apiFetch('/msds/parameters', {
                        method: 'POST',
                        body: JSON.stringify({
                          name: pName,
                          unit: pUnit,
                          result_type: pType,
                          normal_low: pLow ? Number(pLow) : null,
                          normal_high: pHigh ? Number(pHigh) : null,
                        }),
                      });
                      setShowNewParam(false);
                      setPName('');
                      setPUnit('');
                      setPLow('');
                      setPHigh('');
                      showToast('Parameter added');
                      apiFetch<any[]>('/msds/parameters').then(setParams);
                    }}
                  >
                    Save Parameter
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeSub === 'interpretations') {
    return (
      <div>
        {renderTestSettingsTabs()}
        <div className="between" style={{ marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Interpretations</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Rule-based clinical interpretation templates maintained separately from parameters</div>
          </div>
          <button
            type="button"
            className="primary"
            onClick={() => {
              setITitle('');
              setICond('High');
              setIText('');
              setShowNewInterp(true);
            }}
          >
            + Add Interpretation Rule
          </button>
        </div>
        <div className="panel">
          {interps.length === 0 ? (
            <div style={{ color: 'var(--muted)' }}>No interpretation rules configured yet. Click <strong>+ Add Interpretation Rule</strong> to create one.</div>
          ) : (
            <table>
              <thead><tr><th>Condition</th><th>Title</th><th>Text</th><th>Action</th></tr></thead>
              <tbody>
                {interps.map((i) => (
                  <tr key={i.id}>
                    <td><span className="tag blue">{i.condition_type}</span></td>
                    <td><strong>{i.title}</strong></td>
                    <td>{i.text}</td>
                    <td>
                      <button
                        type="button"
                        className="small danger"
                        onClick={async () => {
                          await apiFetch(`/msds/interpretations/${i.id}`, { method: 'DELETE' });
                          showToast('Rule deleted');
                          apiFetch<any[]>('/msds/interpretations').then(setInterps);
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {showNewInterp && (
          <div className="modal-backdrop" onClick={() => setShowNewInterp(false)}>
            <div className="modal-card" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>Add Interpretation Rule</h3>
                <button type="button" className="small" onClick={() => setShowNewInterp(false)}>×</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label>Rule Title *</label>
                  <input value={iTitle} onChange={(e) => setITitle(e.target.value)} placeholder="e.g. Elevated HbA1c" style={{ width: '100%' }} autoFocus />
                </div>
                <div>
                  <label>Condition</label>
                  <select value={iCond} onChange={(e) => setICond(e.target.value)} style={{ width: '100%' }}>
                    <option value="High">High</option>
                    <option value="Low">Low</option>
                    <option value="Critical">Critical</option>
                    <option value="Normal">Normal</option>
                  </select>
                </div>
                <div>
                  <label>Interpretation Text *</label>
                  <textarea rows={3} value={iText} onChange={(e) => setIText(e.target.value)} placeholder="Clinical interpretation note..." style={{ width: '100%' }} />
                </div>
              </div>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setShowNewInterp(false)}>Cancel</button>
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    if (!iTitle.trim() || !iText.trim()) {
                      showToast('Title and Text are required');
                      return;
                    }
                    await apiFetch('/msds/interpretations', {
                      method: 'POST',
                      body: JSON.stringify({ title: iTitle, condition_type: iCond, text: iText }),
                    });
                    setShowNewInterp(false);
                    showToast('Interpretation rule added');
                    apiFetch<any[]>('/msds/interpretations').then(setInterps);
                  }}
                >
                  Save Rule
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Tests & Parameters Catalog (#catalog)
  const categories = ['All', ...Array.from(new Set(tests.map((t) => t.category || 'General')))];
  const filteredTests = tests.filter((t) => {
    if (catFilter !== 'All' && (t.category || 'General') !== catFilter) return false;
    return true;
  });
  const totalPages = Math.max(1, Math.ceil(filteredTests.length / PAGE_SIZE));
  const pagedTests = filteredTests.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const allVisibleSelected = pagedTests.length > 0 && pagedTests.every((t) => selectedIds.includes(t.id));

  const openNewTestModal = () =>
    setEditorModal({
      mode: 'create',
      tab: 'settings',
      code: '',
      name: '',
      category_name: 'Biochemistry',
      sample_type: 'Serum',
      container: 'SST (Yellow)',
      method: '',
      tat_hours: '6',
      base_rate: '500',
      report_template: 'Standard laboratory A4',
      report_body_style: 'Standard Table',
      is_active: true,
      parameters: [
        {
          code: 'P01',
          name: '',
          group_header: '',
          method: '',
          unit: '',
          result_type: 'numeric',
          decimals: 2,
          required_before_verify: true,
          dropdown_options: '',
          formula_expression: '',
          default_note: '',
          default_interpretation: '',
          ranges: [{ sex: 'Any', age_from: 0, age_to: 120, normal_low: '', normal_high: '', critical_low: '', critical_high: '' }],
        },
      ],
      interpretations: [],
    });

  const openEditTestModal = async (t: any, initialTab: 'settings' | 'params' | 'interpretations' = 'params') => {
    const d = await apiFetch<any>(`/msds/tests/${t.id}/detail`);
    const pidToName: Record<number, string> = {};
    (d.parameters || []).forEach((p: any) => {
      pidToName[p.parameter_id] = p.name;
    });
    setExpandedParamIdx(null);
    setEditorModal({
      mode: 'edit',
      id: d.id,
      tab: initialTab === 'settings' ? 'settings' : 'params',
      code: d.code,
      name: d.name,
      category_name: d.category || 'General',
      sample_type: d.sample_type || 'Serum',
      container: d.container || 'SST (Yellow)',
      method: d.method || '',
      tat_hours: String(d.tat_hours ?? 6),
      base_rate: String(d.base_rate ?? 0),
      report_template: d.report_template || 'Standard laboratory A4',
      report_body_style: d.report_body_style || 'Standard Table',
      is_active: d.is_active !== false,
      parameters: (d.parameters || []).map((p: any, i: number) => ({
        parameter_id: p.parameter_id,
        code: p.code || `P${String(i + 1).padStart(2, '0')}`,
        name: p.name || '',
        group_header: p.group_header || '',
        method: p.method || '',
        unit: p.unit || '',
        result_type: p.result_type || 'numeric',
        decimals: p.decimals ?? 2,
        required_before_verify: p.required_before_verify !== false,
        dropdown_options: p.dropdown_options || '',
        formula_expression: p.formula_expression || '',
        default_note: p.default_note || '',
        default_interpretation: p.default_interpretation || '',
        ranges: (p.ranges && p.ranges.length > 0 ? p.ranges : [{ sex: 'Any', age_from: 0, age_to: 120, normal_low: null, normal_high: null, critical_low: null, critical_high: null }]).map((rr: any) => ({
          sex: rr.sex === 'All' ? 'Any' : (rr.sex || 'Any'),
          age_from: rr.age_from ?? 0,
          age_to: rr.age_to ?? 120,
          normal_low: rr.normal_low != null ? String(rr.normal_low) : '',
          normal_high: rr.normal_high != null ? String(rr.normal_high) : '',
          critical_low: rr.critical_low != null ? String(rr.critical_low) : '',
          critical_high: rr.critical_high != null ? String(rr.critical_high) : '',
        })),
      })),
      interpretations: (d.interpretations || []).map((it: any) => ({
        parameter_name: it.parameter_id ? (pidToName[it.parameter_id] || '') : '',
        title: it.title || '',
        condition_type: it.condition_type || 'manual',
        text: it.text || '',
      })),
    });
  };

  return (
    <div>
      {renderTestSettingsTabs()}
      <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ margin: 0 }}>Tests &amp; Parameters Catalog</h1>
          <div className="sub" style={{ marginBottom: 0 }}>
            Create &amp; edit tests, parameters, reference ranges, bulk updates, and Excel (.xlsx) import/export
          </div>
        </div>
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="primary" onClick={openNewTestModal}>
            + New Test
          </button>
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() =>
              setBulkModal({
                category_name: '',
                sample_type: '',
                container: '',
                tat_hours: '',
                status: '',
                rate_mode: '',
                rate_value: '',
              })
            }
          >
            Bulk Change ({selectedIds.length})
          </button>
          <button type="button" onClick={() => apiDownload('/msds/tests/import-template', 'tests-import-template.xlsx')}>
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
            Import (.xlsx)
            <input
              type="file"
              accept=".xlsx"
              style={{ display: 'none' }}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const res = await apiUpload('/msds/tests/import', f);
                  setImportRes(res);
                  showToast(`Imported ${res.imported_count} test(s)`);
                  loadTests();
                } catch (err: any) {
                  showToast(err.message);
                }
                e.target.value = '';
              }}
            />
          </label>
          <button type="button" onClick={() => apiDownload('/msds/tests/export', 'msds-tests.xlsx')}>
            Export (.xlsx)
          </button>
        </div>
      </div>

      <div className="seg" style={{ marginBottom: 14 }}>
        <button type="button" className={catalogTab === 'catalog' ? 'active' : ''} onClick={() => setCatalogTab('catalog')}>Test Catalog</button>
        <button type="button" className={catalogTab === 'categories' ? 'active' : ''} onClick={() => setCatalogTab('categories')}>Categories ({customCategories.length})</button>
        <button type="button" className={catalogTab === 'specimens' ? 'active' : ''} onClick={() => setCatalogTab('specimens')}>Specimens &amp; Containers ({specimensList.length})</button>
        <button type="button" className={catalogTab === 'methods' ? 'active' : ''} onClick={() => setCatalogTab('methods')}>Methods ({methodsList.length})</button>
      </div>

      {catalogTab === 'categories' && (
        <div className="panel">
          <div className="between" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>Test Categories / Departments</h2>
            <div className="row" style={{ gap: 6 }}>
              <input value={newMasterVal} onChange={(e) => setNewMasterVal(e.target.value)} placeholder="New category name..." />
              <button
                type="button"
                className="primary"
                onClick={() => {
                  if (!newMasterVal.trim()) return;
                  const next = Array.from(new Set([...customCategories, newMasterVal.trim()]));
                  setCustomCategories(next);
                  localStorage.setItem('msds_categories', JSON.stringify(next));
                  setNewMasterVal('');
                  showToast('Category added');
                }}
              >
                + Add Category
              </button>
            </div>
          </div>
          <table>
            <thead><tr><th>Category / Department</th><th style={{ width: 90 }}>Action</th></tr></thead>
            <tbody>
              {customCategories.map((c) => (
                <tr key={c}>
                  <td><strong>{c}</strong></td>
                  <td>
                    <button
                      type="button"
                      className="small danger"
                      onClick={() => {
                        const next = customCategories.filter((x) => x !== c);
                        setCustomCategories(next);
                        localStorage.setItem('msds_categories', JSON.stringify(next));
                      }}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {catalogTab === 'specimens' && (
        <div className="panel">
          <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ margin: 0 }}>Specimens &amp; Containers</h2>
            <div className="row" style={{ gap: 6 }}>
              <input value={newMasterVal} onChange={(e) => setNewMasterVal(e.target.value)} placeholder="Specimen (e.g. Serum)" />
              <input value={newMasterExtra} onChange={(e) => setNewMasterExtra(e.target.value)} placeholder="Container (e.g. SST Yellow)" />
              <button
                type="button"
                className="primary"
                onClick={() => {
                  if (!newMasterVal.trim()) return;
                  const next = [...specimensList, { name: newMasterVal.trim(), container: newMasterExtra.trim() || 'Standard Tube' }];
                  setSpecimensList(next);
                  localStorage.setItem('msds_specimens', JSON.stringify(next));
                  setNewMasterVal('');
                  setNewMasterExtra('');
                  showToast('Specimen & Container added');
                }}
              >
                + Add Specimen
              </button>
            </div>
          </div>
          <table>
            <thead><tr><th>Specimen</th><th>Container</th><th style={{ width: 90 }}>Action</th></tr></thead>
            <tbody>
              {specimensList.map((sp, i) => (
                <tr key={i}>
                  <td><strong>{sp.name}</strong></td>
                  <td>{sp.container}</td>
                  <td>
                    <button
                      type="button"
                      className="small danger"
                      onClick={() => {
                        const next = specimensList.filter((_, idx) => idx !== i);
                        setSpecimensList(next);
                        localStorage.setItem('msds_specimens', JSON.stringify(next));
                      }}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {catalogTab === 'methods' && (
        <div className="panel">
          <div className="between" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>Testing Methods</h2>
            <div className="row" style={{ gap: 6 }}>
              <input value={newMasterVal} onChange={(e) => setNewMasterVal(e.target.value)} placeholder="New method (e.g. PCR, ELISA)..." />
              <button
                type="button"
                className="primary"
                onClick={() => {
                  if (!newMasterVal.trim()) return;
                  const next = Array.from(new Set([...methodsList, newMasterVal.trim()]));
                  setMethodsList(next);
                  localStorage.setItem('msds_methods', JSON.stringify(next));
                  setNewMasterVal('');
                  showToast('Method added');
                }}
              >
                + Add Method
              </button>
            </div>
          </div>
          <table>
            <thead><tr><th>Method Name</th><th style={{ width: 90 }}>Action</th></tr></thead>
            <tbody>
              {methodsList.map((m) => (
                <tr key={m}>
                  <td><strong>{m}</strong></td>
                  <td>
                    <button
                      type="button"
                      className="small danger"
                      onClick={() => {
                        const next = methodsList.filter((x) => x !== m);
                        setMethodsList(next);
                        localStorage.setItem('msds_methods', JSON.stringify(next));
                      }}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {catalogTab === 'catalog' && importRes && (
        <div className="panel" style={{ borderLeft: '4px solid var(--accent)' }}>
          <div className="between">
            <strong>Excel Import Result: {importRes.imported_count} imported, {importRes.failed_rows.length} failed</strong>
            <button type="button" className="small" onClick={() => setImportRes(null)}>Dismiss</button>
          </div>
          {importRes.failed_rows.length > 0 && (
            <div style={{ marginTop: 8, fontSize: 12, color: 'var(--red)' }}>
              {importRes.failed_rows.map((fr: any, i: number) => (
                <div key={i}>Row {fr.row}: {fr.reason}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {catalogTab === 'catalog' && (
        <div className="panel">
          <div className="row" style={{ gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
              loadTests(e.target.value);
            }}
            placeholder="Find test by code, name, or department..."
            style={{ flex: 1, minWidth: 220 }}
          />
          <select
            value={catFilter}
            onChange={(e) => {
              setCatFilter(e.target.value);
              setPage(1);
            }}
            style={{ minWidth: 160 }}
          >
            {categories.map((c) => (
              <option key={c} value={c}>{c === 'All' ? 'All Departments' : c}</option>
            ))}
          </select>
          <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 500 }}>
            {filteredTests.length} test definitions
          </span>
        </div>

        <table>
          <thead>
            <tr>
              <th style={{ width: 34 }}>
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedIds(Array.from(new Set([...selectedIds, ...pagedTests.map((t) => t.id)])));
                    } else {
                      const pageSet = new Set(pagedTests.map((t) => t.id));
                      setSelectedIds(selectedIds.filter((id) => !pageSet.has(id)));
                    }
                  }}
                />
              </th>
              <th>Code</th>
              <th>Test / Department</th>
              <th className="num-col">Parameters</th>
              <th>Specimen</th>
              <th className="num-col">TAT</th>
              <th className="num-col">Base Rate</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {pagedTests.map((t) => (
              <tr key={t.id}>
                <td>
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(t.id)}
                    onChange={(e) => {
                      if (e.target.checked) setSelectedIds([...selectedIds, t.id]);
                      else setSelectedIds(selectedIds.filter((x) => x !== t.id));
                    }}
                  />
                </td>
                <td><code><strong>{t.code}</strong></code></td>
                <td>
                  <div style={{ fontWeight: 600 }}>{t.name}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{t.category || 'General'}</div>
                </td>
                <td className="num-col">
                  <span className="tag blue">{t.param_count ?? 0}</span>
                </td>
                <td>{t.sample_type} · {t.container}</td>
                <td className="num-col">{t.tat_hours}h</td>
                <td className="num-col"><strong>{formatMoney(t.base_rate)}</strong></td>
                <td>
                  <span className={`tag ${t.is_active !== false ? 'green' : 'crit'}`}>
                    {t.is_active !== false ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td>
                  <div className="row" style={{ gap: 6 }}>
                    <button type="button" className="small primary" onClick={() => openEditTestModal(t, 'params')}>
                      Edit &amp; Parameters
                    </button>
                    <button
                      type="button"
                      className="small"
                      onClick={async () => {
                        try {
                          const res = await apiFetch<any>(`/msds/tests/${t.id}/duplicate`, { method: 'POST' });
                          showToast(`Duplicated as ${res.code}`);
                          loadTests();
                        } catch (err: any) {
                          showToast(err.message || 'Failed to duplicate');
                        }
                      }}
                    >
                      Duplicate
                    </button>
                    <button
                      type="button"
                      className="small danger"
                      onClick={() => setDeleteTestModal({ id: t.id, code: t.code, name: t.name })}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {totalPages > 1 && (
          <div className="between" style={{ marginTop: 12 }}>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>
              Page {page} of {totalPages}
            </span>
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</button>
              <button type="button" className="small" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>
      )}
      {editorModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 1080 }}>
            <div className="between" style={{ marginBottom: 12, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
              <div>
                <h2 style={{ margin: 0 }}>
                  {editorModal.mode === 'create' ? 'New test definition' : `${editorModal.code} — ${editorModal.name}`}
                </h2>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Test master / {editorModal.mode === 'create' ? 'New test' : editorModal.code} · Changes apply to future registrations
                </div>
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={editorModal.tab === 'settings' ? 'small primary' : 'small'}
                  onClick={() => setEditorModal({ ...editorModal, tab: 'settings' })}
                >
                  Test settings
                </button>
                <button
                  type="button"
                  className={editorModal.tab === 'params' ? 'small primary' : 'small'}
                  onClick={() => setEditorModal({ ...editorModal, tab: 'params' })}
                >
                  Parameters, Notes &amp; Interpretation ({editorModal.parameters.length})
                </button>
                <button type="button" className="small" onClick={() => setEditorModal(null)}>Close</button>
              </div>
            </div>

            {editorModal.tab === 'settings' && (
              <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <label>
                  Test name *
                  <input
                    value={editorModal.name}
                    onChange={(e) => setEditorModal({ ...editorModal, name: e.target.value })}
                    placeholder="e.g. Complete Blood Count"
                  />
                </label>
                <label>
                  Test code *
                  <input
                    value={editorModal.code}
                    readOnly={editorModal.mode === 'edit'}
                    onChange={(e) => setEditorModal({ ...editorModal, code: e.target.value.toUpperCase() })}
                    placeholder="e.g. CBC"
                  />
                </label>
                <label>
                  Department *
                  <input
                    list="cat-list-opts"
                    value={editorModal.category_name}
                    onChange={(e) => setEditorModal({ ...editorModal, category_name: e.target.value })}
                    placeholder="Biochemistry"
                  />
                  <datalist id="cat-list-opts">
                    {customCategories.map((c) => <option key={c} value={c} />)}
                  </datalist>
                </label>
                <label>
                  Specimen *
                  <select
                    value={editorModal.sample_type}
                    onChange={(e) => {
                      const sp = specimensList.find((x) => x.name === e.target.value);
                      setEditorModal({
                        ...editorModal,
                        sample_type: e.target.value,
                        container: sp ? sp.container : editorModal.container,
                      });
                    }}
                  >
                    {!specimensList.some((x) => x.name === editorModal.sample_type) && (
                      <option value={editorModal.sample_type}>{editorModal.sample_type}</option>
                    )}
                    {specimensList.map((sp) => (
                      <option key={sp.name} value={sp.name}>{sp.name} ({sp.container})</option>
                    ))}
                  </select>
                </label>
                <label>
                  Method
                  <input
                    list="method-list-opts"
                    value={editorModal.method}
                    onChange={(e) => setEditorModal({ ...editorModal, method: e.target.value })}
                    placeholder="e.g. Spectrophotometry, CLIA"
                  />
                  <datalist id="method-list-opts">
                    {methodsList.map((m) => <option key={m} value={m} />)}
                  </datalist>
                </label>
                <label>
                  Report Body Graphic Template
                  <select
                    value={editorModal.report_body_style}
                    onChange={(e) => setEditorModal({ ...editorModal, report_body_style: e.target.value })}
                  >
                    <option value="Standard Table">Standard Table (Health Care Commission)</option>
                    <option value="Trend Cards">Graphical Trend Cards (Sparklines)</option>
                    <option value="Range Bars">Range Slider Bars (Optimal / High)</option>
                    <option value="Trend Slope">Historical Trend Slope</option>
                    <option value="Lipid Risk">Lipid / Metabolic Risk Graphic</option>
                  </select>
                </label>
                <label>
                  Report template
                  <select
                    value={editorModal.report_template}
                    onChange={(e) => setEditorModal({ ...editorModal, report_template: e.target.value })}
                  >
                    <option value="Standard laboratory A4">Standard laboratory A4</option>
                    <option value="Compact result sheet">Compact result sheet</option>
                  </select>
                </label>
                <label>
                  Base rate (PKR)
                  <input
                    type="number"
                    min={0}
                    value={editorModal.base_rate}
                    onChange={(e) => setEditorModal({ ...editorModal, base_rate: e.target.value })}
                  />
                </label>
                <label>
                  Turnaround target (hours)
                  <input
                    type="number"
                    min={0}
                    value={editorModal.tat_hours}
                    onChange={(e) => setEditorModal({ ...editorModal, tat_hours: e.target.value })}
                  />
                </label>
                <label style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={editorModal.is_active}
                    onChange={(e) => setEditorModal({ ...editorModal, is_active: e.target.checked })}
                  />
                  <span>Available for new registrations</span>
                </label>
                <div style={{ gridColumn: '1 / -1', fontSize: 12, color: 'var(--muted)' }}>
                  Container is linked cleanly to Specimen ({editorModal.container}). Maintained rate lists control invoice prices.
                </div>
              </div>
            )}

            {editorModal.tab === 'params' && (
              <div>
                <div className="between" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                    Numeric, text or choice results. Blank limits remain unconfigured. Critical limits are inclusive.
                  </span>
                  <div className="row" style={{ gap: 6 }}>
                    <button type="button" className="small" onClick={() => setPasteModal({ text: '' })}>
                      Paste rows
                    </button>
                    <button
                      type="button"
                      className="small primary"
                      onClick={() => {
                        const nextCode = `P${String(editorModal.parameters.length + 1).padStart(2, '0')}`;
                        setEditorModal({
                          ...editorModal,
                          parameters: [
                            ...editorModal.parameters,
                            {
                              code: nextCode,
                              name: '',
                              group_header: '',
                              method: '',
                              unit: '',
                              result_type: 'numeric',
                              decimals: 2,
                              required_before_verify: true,
                              dropdown_options: '',
                              formula_expression: '',
                              default_note: '',
                              default_interpretation: '',
                              ranges: [{ sex: 'Any', age_from: 0, age_to: 120, normal_low: '', normal_high: '', critical_low: '', critical_high: '' }],
                            },
                          ],
                        });
                      }}
                    >
                      + Add parameter
                    </button>
                  </div>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Parameter / Code *</th>
                        <th style={{ width: 105 }}>Type</th>
                        <th style={{ width: 85 }}>Unit</th>
                        <th style={{ width: 150 }}>Reference Low / High</th>
                        <th style={{ width: 150 }}>Critical ≤ / ≥</th>
                        <th style={{ width: 175 }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {editorModal.parameters.map((pr, idx) => {
                        const r0 = pr.ranges[0] || { sex: 'Any', age_from: 0, age_to: 120, normal_low: '', normal_high: '', critical_low: '', critical_high: '' };
                        const updateFirstRange = (patch: any) => {
                          const next = [...editorModal.parameters];
                          const nextRanges = [...(pr.ranges.length ? pr.ranges : [r0])];
                          nextRanges[0] = { ...nextRanges[0], ...patch };
                          next[idx] = { ...pr, ranges: nextRanges };
                          setEditorModal({ ...editorModal, parameters: next });
                        };
                        const moveParam = (dir: -1 | 1) => {
                          const target = idx + dir;
                          if (target < 0 || target >= editorModal.parameters.length) return;
                          const next = [...editorModal.parameters];
                          [next[idx], next[target]] = [next[target], next[idx]];
                          setEditorModal({ ...editorModal, parameters: next });
                          setExpandedParamIdx(expandedParamIdx === idx ? target : expandedParamIdx);
                        };
                        return (
                          <React.Fragment key={idx}>
                            <tr>
                              <td>
                                <div style={{ display: 'flex', gap: 6 }}>
                                  <input
                                    value={pr.name}
                                    onChange={(e) => {
                                      const next = [...editorModal.parameters];
                                      next[idx] = { ...pr, name: e.target.value };
                                      setEditorModal({ ...editorModal, parameters: next });
                                    }}
                                    placeholder="Parameter name"
                                    style={{ flex: 1, minWidth: 130 }}
                                  />
                                  <input
                                    value={pr.code}
                                    onChange={(e) => {
                                      const next = [...editorModal.parameters];
                                      next[idx] = { ...pr, code: e.target.value.toUpperCase() };
                                      setEditorModal({ ...editorModal, parameters: next });
                                    }}
                                    placeholder="P01"
                                    style={{ width: 64 }}
                                  />
                                </div>
                              </td>
                              <td>
                                <select
                                  value={pr.result_type}
                                  onChange={(e) => {
                                    const next = [...editorModal.parameters];
                                    next[idx] = { ...pr, result_type: e.target.value };
                                    setEditorModal({ ...editorModal, parameters: next });
                                  }}
                                  style={{ width: '100%' }}
                                >
                                  <option value="numeric">numeric</option>
                                  <option value="text">text</option>
                                  <option value="choice">choice</option>
                                  <option value="pos_neg">pos_neg</option>
                                  <option value="blood_group">blood_group</option>
                                </select>
                              </td>
                              <td>
                                <input
                                  value={pr.unit}
                                  onChange={(e) => {
                                    const next = [...editorModal.parameters];
                                    next[idx] = { ...pr, unit: e.target.value };
                                    setEditorModal({ ...editorModal, parameters: next });
                                  }}
                                  placeholder="g/dL"
                                  style={{ width: '100%' }}
                                />
                              </td>
                              <td>
                                <div style={{ display: 'flex', gap: 4 }}>
                                  <input type="number" step="any" placeholder="Low" value={r0.normal_low} onChange={(e) => updateFirstRange({ normal_low: e.target.value })} style={{ width: '50%' }} />
                                  <input type="number" step="any" placeholder="High" value={r0.normal_high} onChange={(e) => updateFirstRange({ normal_high: e.target.value })} style={{ width: '50%' }} />
                                </div>
                              </td>
                              <td>
                                <div style={{ display: 'flex', gap: 4 }}>
                                  <input type="number" step="any" placeholder="≤" value={r0.critical_low} onChange={(e) => updateFirstRange({ critical_low: e.target.value })} style={{ width: '50%' }} />
                                  <input type="number" step="any" placeholder="≥" value={r0.critical_high} onChange={(e) => updateFirstRange({ critical_high: e.target.value })} style={{ width: '50%' }} />
                                </div>
                              </td>
                              <td>
                                <div className="row" style={{ gap: 4 }}>
                                  <button type="button" className="small" disabled={idx === 0} onClick={() => moveParam(-1)} title="Move up">↑</button>
                                  <button type="button" className="small" disabled={idx === editorModal.parameters.length - 1} onClick={() => moveParam(1)} title="Move down">↓</button>
                                  <button
                                    type="button"
                                    className="small primary"
                                    onClick={() => setExpandedParamIdx(expandedParamIdx === idx ? null : idx)}
                                  >
                                    {expandedParamIdx === idx ? 'Close' : 'Detail'}
                                  </button>
                                  <button
                                    type="button"
                                    className="small danger"
                                    onClick={() =>
                                      setEditorModal({
                                        ...editorModal,
                                        parameters: editorModal.parameters.filter((_, i) => i !== idx),
                                      })
                                    }
                                    title="Remove"
                                  >
                                    ×
                                  </button>
                                </div>
                              </td>
                            </tr>
                            {expandedParamIdx === idx && (
                              <tr>
                                <td colSpan={6} style={{ background: 'var(--surface2)', padding: 14, borderBottom: '2px solid var(--border2)' }}>
                                  <div className="form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 12 }}>
                                    <label style={{ fontSize: 12 }}>
                                      Parameter group header
                                      <input
                                        value={pr.group_header}
                                        onChange={(e) => {
                                          const next = [...editorModal.parameters];
                                          next[idx] = { ...pr, group_header: e.target.value };
                                          setEditorModal({ ...editorModal, parameters: next });
                                        }}
                                        placeholder="e.g. Differential Count"
                                      />
                                    </label>
                                    <label style={{ fontSize: 12 }}>
                                      Method (Parameter)
                                      <input
                                        list="method-list-opts"
                                        value={pr.method}
                                        onChange={(e) => {
                                          const next = [...editorModal.parameters];
                                          next[idx] = { ...pr, method: e.target.value };
                                          setEditorModal({ ...editorModal, parameters: next });
                                        }}
                                        placeholder="e.g. Flow Cytometry"
                                      />
                                    </label>
                                    <label style={{ fontSize: 12 }}>
                                      Report decimal places
                                      <input
                                        type="number"
                                        min={0}
                                        max={6}
                                        value={pr.decimals}
                                        onChange={(e) => {
                                          const next = [...editorModal.parameters];
                                          next[idx] = { ...pr, decimals: Number(e.target.value) || 0 };
                                          setEditorModal({ ...editorModal, parameters: next });
                                        }}
                                      />
                                    </label>
                                    <label style={{ fontSize: 12 }}>
                                      Choice results, separated by |
                                      <input
                                        value={pr.dropdown_options}
                                        onChange={(e) => {
                                          const next = [...editorModal.parameters];
                                          next[idx] = { ...pr, dropdown_options: e.target.value };
                                          setEditorModal({ ...editorModal, parameters: next });
                                        }}
                                        placeholder="Positive | Negative | Weakly Positive"
                                      />
                                    </label>
                                    <label style={{ fontSize: 12 }}>
                                      Formula calculation (optional)
                                      <input
                                        value={pr.formula_expression}
                                        onChange={(e) => {
                                          const next = [...editorModal.parameters];
                                          next[idx] = { ...pr, formula_expression: e.target.value };
                                          setEditorModal({ ...editorModal, parameters: next });
                                        }}
                                        placeholder="e.g. Cholesterol - HDL - (Triglycerides / 5)"
                                      />
                                    </label>
                                    <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 8, paddingTop: 16 }}>
                                      <input
                                        type="checkbox"
                                        checked={pr.required_before_verify}
                                        onChange={(e) => {
                                          const next = [...editorModal.parameters];
                                          next[idx] = { ...pr, required_before_verify: e.target.checked };
                                          setEditorModal({ ...editorModal, parameters: next });
                                        }}
                                      />
                                      Result is required before verification
                                    </label>
                                  </div>
                                  <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                                    <label style={{ fontSize: 12 }}>
                                      Multiple Selectable Parameter Notes (1 per line)
                                      <textarea
                                        rows={3}
                                        placeholder="Enter reusable notes (one per line) so staff can multi-select them in Test Results..."
                                        value={pr.default_note}
                                        onChange={(e) => {
                                          const next = [...editorModal.parameters];
                                          next[idx] = { ...pr, default_note: e.target.value };
                                          setEditorModal({ ...editorModal, parameters: next });
                                        }}
                                      />
                                    </label>
                                    <label style={{ fontSize: 12 }}>
                                      Parameter-wise Default Interpretation
                                      <textarea
                                        rows={3}
                                        placeholder="Default clinical interpretation for this specific parameter..."
                                        value={pr.default_interpretation}
                                        onChange={(e) => {
                                          const next = [...editorModal.parameters];
                                          next[idx] = { ...pr, default_interpretation: e.target.value };
                                          setEditorModal({ ...editorModal, parameters: next });
                                        }}
                                      />
                                    </label>
                                  </div>
                                  <div style={{ marginBottom: 12, padding: 8, background: 'var(--surface)', borderRadius: 8, border: '1px solid var(--border)' }}>
                                    <div className="between" style={{ marginBottom: 6 }}>
                                      <strong style={{ fontSize: 12 }}>Parameter-wise Conditional Interpretations ({pr.name || `Param ${idx + 1}`})</strong>
                                      <button
                                        type="button"
                                        className="small"
                                        onClick={() => {
                                          if (!pr.name.trim()) {
                                            showToast('Enter parameter name first');
                                            return;
                                          }
                                          setEditorModal({
                                            ...editorModal,
                                            interpretations: [
                                              ...editorModal.interpretations,
                                              { title: '', parameter_name: pr.name.trim(), condition_type: 'high', text: '' },
                                            ],
                                          });
                                        }}
                                      >
                                        + Add Parameter Interpretation
                                      </button>
                                    </div>
                                    {editorModal.interpretations
                                      .map((it, origIdx) => ({ it, origIdx }))
                                      .filter(({ it }) => it.parameter_name === pr.name.trim() && it.condition_type !== 'note')
                                      .map(({ it, origIdx }) => (
                                        <div key={origIdx} className="row" style={{ gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
                                          <select
                                            value={it.condition_type}
                                            onChange={(e) => {
                                              const next = [...editorModal.interpretations];
                                              next[origIdx] = { ...it, condition_type: e.target.value };
                                              setEditorModal({ ...editorModal, interpretations: next });
                                            }}
                                            style={{ width: 130, minHeight: 30, fontSize: 12 }}
                                          >
                                            <option value="high">High result</option>
                                            <option value="low">Low result</option>
                                            <option value="critical">Critical result</option>
                                            <option value="manual">Selectable</option>
                                          </select>
                                          <input
                                            placeholder="Parameter interpretation text..."
                                            value={it.text}
                                            onChange={(e) => {
                                              const next = [...editorModal.interpretations];
                                              next[origIdx] = { ...it, text: e.target.value };
                                              setEditorModal({ ...editorModal, interpretations: next });
                                            }}
                                            style={{ flex: 1, minHeight: 30, fontSize: 12 }}
                                          />
                                          <button
                                            type="button"
                                            className="small danger"
                                            onClick={() =>
                                              setEditorModal({
                                                ...editorModal,
                                                interpretations: editorModal.interpretations.filter((_, k) => k !== origIdx),
                                              })
                                            }
                                          >
                                            Remove
                                          </button>
                                        </div>
                                      ))}
                                  </div>
                                  <div style={{ background: 'var(--surface)', padding: 10, borderRadius: 8, border: '1px solid var(--border)' }}>
                                    <div className="between" style={{ marginBottom: 8 }}>
                                      <div>
                                        <strong style={{ fontSize: 12.5 }}>Age / sex reference rules</strong>
                                        <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                                          Matching sex-specific rules take precedence over Any-sex rules. Overlapping intervals for the same sex are rejected.
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        className="small primary"
                                        onClick={() => {
                                          const next = [...editorModal.parameters];
                                          next[idx] = {
                                            ...pr,
                                            ranges: [...pr.ranges, { sex: 'Any', age_from: 0, age_to: 120, normal_low: '', normal_high: '', critical_low: '', critical_high: '' }],
                                          };
                                          setEditorModal({ ...editorModal, parameters: next });
                                        }}
                                      >
                                        + Add reference rule
                                      </button>
                                    </div>
                                    <table>
                                      <thead>
                                        <tr>
                                          <th style={{ width: 105 }}>Sex</th>
                                          <th style={{ width: 150 }}>Age From / To (Years)</th>
                                          <th>Reference Low / High</th>
                                          <th>Critical ≤ / ≥</th>
                                          <th style={{ width: 70 }}>Action</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {pr.ranges.map((rr, rIdx) => (
                                          <tr key={rIdx}>
                                            <td>
                                              <select
                                                value={rr.sex}
                                                onChange={(e) => {
                                                  const next = [...editorModal.parameters];
                                                  const nRanges = [...pr.ranges];
                                                  nRanges[rIdx] = { ...rr, sex: e.target.value };
                                                  next[idx] = { ...pr, ranges: nRanges };
                                                  setEditorModal({ ...editorModal, parameters: next });
                                                }}
                                                style={{ width: '100%' }}
                                              >
                                                <option value="Any">Any</option>
                                                <option value="Male">Male</option>
                                                <option value="Female">Female</option>
                                                <option value="Other">Other</option>
                                              </select>
                                            </td>
                                            <td>
                                              <div style={{ display: 'flex', gap: 4 }}>
                                                <input
                                                  type="number"
                                                  min={0}
                                                  value={rr.age_from}
                                                  onChange={(e) => {
                                                    const next = [...editorModal.parameters];
                                                    const nRanges = [...pr.ranges];
                                                    nRanges[rIdx] = { ...rr, age_from: Number(e.target.value) || 0 };
                                                    next[idx] = { ...pr, ranges: nRanges };
                                                    setEditorModal({ ...editorModal, parameters: next });
                                                  }}
                                                  style={{ width: '50%' }}
                                                />
                                                <input
                                                  type="number"
                                                  min={0}
                                                  value={rr.age_to}
                                                  onChange={(e) => {
                                                    const next = [...editorModal.parameters];
                                                    const nRanges = [...pr.ranges];
                                                    nRanges[rIdx] = { ...rr, age_to: Number(e.target.value) || 120 };
                                                    next[idx] = { ...pr, ranges: nRanges };
                                                    setEditorModal({ ...editorModal, parameters: next });
                                                  }}
                                                  style={{ width: '50%' }}
                                                />
                                              </div>
                                            </td>
                                            <td>
                                              <div style={{ display: 'flex', gap: 4 }}>
                                                <input
                                                  type="number"
                                                  step="any"
                                                  placeholder="Low"
                                                  value={rr.normal_low}
                                                  onChange={(e) => {
                                                    const next = [...editorModal.parameters];
                                                    const nRanges = [...pr.ranges];
                                                    nRanges[rIdx] = { ...rr, normal_low: e.target.value };
                                                    next[idx] = { ...pr, ranges: nRanges };
                                                    setEditorModal({ ...editorModal, parameters: next });
                                                  }}
                                                  style={{ width: '50%' }}
                                                />
                                                <input
                                                  type="number"
                                                  step="any"
                                                  placeholder="High"
                                                  value={rr.normal_high}
                                                  onChange={(e) => {
                                                    const next = [...editorModal.parameters];
                                                    const nRanges = [...pr.ranges];
                                                    nRanges[rIdx] = { ...rr, normal_high: e.target.value };
                                                    next[idx] = { ...pr, ranges: nRanges };
                                                    setEditorModal({ ...editorModal, parameters: next });
                                                  }}
                                                  style={{ width: '50%' }}
                                                />
                                              </div>
                                            </td>
                                            <td>
                                              <div style={{ display: 'flex', gap: 4 }}>
                                                <input
                                                  type="number"
                                                  step="any"
                                                  placeholder="≤"
                                                  value={rr.critical_low}
                                                  onChange={(e) => {
                                                    const next = [...editorModal.parameters];
                                                    const nRanges = [...pr.ranges];
                                                    nRanges[rIdx] = { ...rr, critical_low: e.target.value };
                                                    next[idx] = { ...pr, ranges: nRanges };
                                                    setEditorModal({ ...editorModal, parameters: next });
                                                  }}
                                                  style={{ width: '50%' }}
                                                />
                                                <input
                                                  type="number"
                                                  step="any"
                                                  placeholder="≥"
                                                  value={rr.critical_high}
                                                  onChange={(e) => {
                                                    const next = [...editorModal.parameters];
                                                    const nRanges = [...pr.ranges];
                                                    nRanges[rIdx] = { ...rr, critical_high: e.target.value };
                                                    next[idx] = { ...pr, ranges: nRanges };
                                                    setEditorModal({ ...editorModal, parameters: next });
                                                  }}
                                                  style={{ width: '50%' }}
                                                />
                                              </div>
                                            </td>
                                            <td>
                                              <button
                                                type="button"
                                                className="small danger"
                                                disabled={pr.ranges.length <= 1}
                                                onClick={() => {
                                                  const next = [...editorModal.parameters];
                                                  next[idx] = { ...pr, ranges: pr.ranges.filter((_, i) => i !== rIdx) };
                                                  setEditorModal({ ...editorModal, parameters: next });
                                                }}
                                              >
                                                Remove
                                              </button>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Test-Level Multiple Notes & Test Interpretation (AT LAST — Below All Parameters) */}
                <div style={{ marginTop: 18, padding: 14, borderRadius: 10, border: '1px solid var(--border2)', background: 'var(--surface2)' }}>
                  <div className="between" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <strong style={{ fontSize: 13.5 }}>Multiple Saved Test Notes (Selectable in Test Results)</strong>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        Add multiple reusable clinical notes for this test. Technicians &amp; pathologists can tick multiple notes on the Result Entry worksheet.
                      </div>
                    </div>
                    <button
                      type="button"
                      className="small primary"
                      onClick={() =>
                        setEditorModal({
                          ...editorModal,
                          interpretations: [
                            ...editorModal.interpretations,
                            { title: 'Note', parameter_name: '', condition_type: 'note', text: '' },
                          ],
                        })
                      }
                    >
                      + Add Note Option
                    </button>
                  </div>
                  {editorModal.interpretations.filter((x) => x.condition_type === 'note').length === 0 ? (
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 12 }}>No saved test notes yet. Click &ldquo;+ Add Note Option&rdquo; to add reusable notes.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
                      {editorModal.interpretations
                        .map((it, iIdx) => ({ it, iIdx }))
                        .filter(({ it }) => it.condition_type === 'note')
                        .map(({ it, iIdx }) => (
                          <div key={iIdx} className="row" style={{ gap: 8 }}>
                            <input
                              value={it.text}
                              placeholder="Enter selectable note text (e.g. Sample hemolyzed — repeat advised)..."
                              onChange={(e) => {
                                const next = [...editorModal.interpretations];
                                next[iIdx] = { ...it, text: e.target.value };
                                setEditorModal({ ...editorModal, interpretations: next });
                              }}
                              style={{ flex: 1 }}
                            />
                            <button
                              type="button"
                              className="small danger"
                              onClick={() =>
                                setEditorModal({
                                  ...editorModal,
                                  interpretations: editorModal.interpretations.filter((_, i) => i !== iIdx),
                                })
                              }
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                    </div>
                  )}

                  <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                    <div className="between" style={{ marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                      <div>
                        <strong style={{ fontSize: 13.5 }}>Test Interpretation (Printed Last — Below All Parameters)</strong>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                          Test-wide clinical interpretation shown at the bottom after all parameters in Result Entry and Patient Reports.
                        </div>
                      </div>
                      <button
                        type="button"
                        className="small"
                        onClick={() =>
                          setEditorModal({
                            ...editorModal,
                            interpretations: [
                              ...editorModal.interpretations,
                              { title: '', parameter_name: '', condition_type: 'always', text: '' },
                            ],
                          })
                        }
                      >
                        + Add Test Interpretation
                      </button>
                    </div>
                    {editorModal.interpretations
                      .map((it, iIdx) => ({ it, iIdx }))
                      .filter(({ it }) => !it.parameter_name && it.condition_type !== 'note')
                      .map(({ it, iIdx }) => (
                        <div key={iIdx} style={{ padding: 10, border: '1px solid var(--border)', borderRadius: 8, background: 'var(--surface)', marginBottom: 8 }}>
                          <div className="row" style={{ gap: 8, marginBottom: 6 }}>
                            <input
                              placeholder="Title (e.g. Clinical Comment)"
                              value={it.title}
                              onChange={(e) => {
                                const next = [...editorModal.interpretations];
                                next[iIdx] = { ...it, title: e.target.value };
                                setEditorModal({ ...editorModal, interpretations: next });
                              }}
                              style={{ flex: 1 }}
                            />
                            <select
                              value={it.condition_type}
                              onChange={(e) => {
                                const next = [...editorModal.interpretations];
                                next[iIdx] = { ...it, condition_type: e.target.value };
                                setEditorModal({ ...editorModal, interpretations: next });
                              }}
                              style={{ width: 160 }}
                            >
                              <option value="always">Always / End of Test</option>
                              <option value="manual">Manual Selection</option>
                              <option value="high">High Result</option>
                              <option value="low">Low Result</option>
                              <option value="critical">Critical Result</option>
                            </select>
                            <button
                              type="button"
                              className="small danger"
                              onClick={() =>
                                setEditorModal({
                                  ...editorModal,
                                  interpretations: editorModal.interpretations.filter((_, i) => i !== iIdx),
                                })
                              }
                            >
                              Remove
                            </button>
                          </div>
                          <textarea
                            rows={2}
                            placeholder="Test interpretation printed after parameter results..."
                            value={it.text}
                            onChange={(e) => {
                              const next = [...editorModal.interpretations];
                              next[iIdx] = { ...it, text: e.target.value };
                              setEditorModal({ ...editorModal, interpretations: next });
                            }}
                            style={{ width: '100%' }}
                          />
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            )}

            <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
              <button type="button" onClick={() => setEditorModal(null)}>Cancel</button>
              <button
                type="button"
                className="primary"
                onClick={async () => {
                  if (!editorModal.name.trim() || !editorModal.code.trim()) {
                    showToast('Test Name and Test Code are required');
                    return;
                  }
                  try {
                    const paramsPayload = editorModal.parameters
                      .filter((p) => p.name.trim())
                      .map((p) => ({
                        parameter_id: p.parameter_id,
                        code: p.code.trim(),
                        name: p.name.trim(),
                        group_header: p.group_header.trim(),
                        method: p.method.trim(),
                        unit: p.unit.trim(),
                        result_type: p.result_type,
                        decimals: p.decimals,
                        required_before_verify: p.required_before_verify,
                        dropdown_options: p.dropdown_options.trim(),
                        formula_expression: p.formula_expression.trim(),
                        default_note: p.default_note.trim(),
                        default_interpretation: p.default_interpretation.trim(),
                        ranges: p.ranges.map((rr) => ({
                          sex: rr.sex === 'Any' ? 'All' : rr.sex,
                          age_from: rr.age_from,
                          age_to: rr.age_to,
                          normal_low: rr.normal_low !== '' ? Number(rr.normal_low) : null,
                          normal_high: rr.normal_high !== '' ? Number(rr.normal_high) : null,
                          critical_low: rr.critical_low !== '' ? Number(rr.critical_low) : null,
                          critical_high: rr.critical_high !== '' ? Number(rr.critical_high) : null,
                        })),
                      }));
                    const body = {
                      code: editorModal.code.trim().toUpperCase(),
                      name: editorModal.name.trim(),
                      category_name: editorModal.category_name.trim(),
                      sample_type: editorModal.sample_type.trim(),
                      container: editorModal.container.trim(),
                      method: editorModal.method.trim(),
                      tat_hours: Math.max(0, Number(editorModal.tat_hours) || 6),
                      base_rate: Math.max(0, Number(editorModal.base_rate) || 0),
                      report_template: editorModal.report_template,
                      report_body_style: editorModal.report_body_style,
                      is_active: editorModal.is_active,
                      parameters: paramsPayload,
                      interpretations: editorModal.interpretations
                        .filter((it) => it.text.trim())
                        .map((it) => ({
                          title: it.title.trim(),
                          parameter_name: it.parameter_name || null,
                          condition_type: it.condition_type,
                          text: it.text.trim(),
                        })),
                    };
                    if (editorModal.mode === 'create') {
                      await apiFetch('/msds/tests', { method: 'POST', body: JSON.stringify(body) });
                      showToast(`Test '${body.code}' created`);
                    } else {
                      await apiFetch(`/msds/tests/${editorModal.id}`, { method: 'PUT', body: JSON.stringify(body) });
                      showToast(`Test '${body.code}' updated`);
                    }
                    setEditorModal(null);
                    loadTests();
                  } catch (err: any) {
                    showToast(err.message || 'Failed to save test');
                  }
                }}
              >
                Save test definition
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Paste Parameter Rows Modal */}
      {pasteModal && editorModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 560 }}>
            <div className="between" style={{ marginBottom: 10 }}>
              <h2 style={{ margin: 0 }}>Paste Parameter Rows</h2>
              <button type="button" className="small" onClick={() => setPasteModal(null)}>Close</button>
            </div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>
              Paste tab-separated rows from Excel: <code>Code [Tab] Name [Tab] Unit [Tab] RefLow [Tab] RefHigh [Tab] CritLow [Tab] CritHigh</code> (or omit Code).
            </div>
            <textarea
              rows={7}
              value={pasteModal.text}
              onChange={(e) => setPasteModal({ text: e.target.value })}
              placeholder={"P01\tHemoglobin\tg/dL\t12\t17\t7\t20\nP02\tWBC Count\t/cmm\t4000\t11000\t2000\t30000"}
              style={{ width: '100%', fontFamily: 'monospace', fontSize: 12 }}
            />
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
              <button type="button" onClick={() => setPasteModal(null)}>Cancel</button>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  const lines = pasteModal.text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
                  const baseIdx = editorModal.parameters.length;
                  const parsed = lines.map((line, i) => {
                    const cols = line.split('\t');
                    const hasCode = cols.length >= 7 || /^P\d+$/i.test((cols[0] || '').trim());
                    const code = hasCode ? (cols[0] || '').trim().toUpperCase() : `P${String(baseIdx + i + 1).padStart(2, '0')}`;
                    const offset = hasCode ? 1 : 0;
                    return {
                      code,
                      name: (cols[offset] || '').trim(),
                      group_header: '',
                      method: '',
                      unit: (cols[offset + 1] || '').trim(),
                      result_type: 'numeric',
                      decimals: 2,
                      required_before_verify: true,
                      dropdown_options: '',
                      formula_expression: '',
                      default_note: '',
                      default_interpretation: '',
                      ranges: [{
                        sex: 'Any',
                        age_from: 0,
                        age_to: 120,
                        normal_low: (cols[offset + 2] || '').trim(),
                        normal_high: (cols[offset + 3] || '').trim(),
                        critical_low: (cols[offset + 4] || '').trim(),
                        critical_high: (cols[offset + 5] || '').trim(),
                      }],
                    };
                  }).filter((r) => r.name);
                  setEditorModal({ ...editorModal, parameters: [...editorModal.parameters, ...parsed] });
                  setPasteModal(null);
                  showToast(`Added ${parsed.length} pasted parameter(s)`);
                }}
              >
                Add Pasted Rows
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Change Modal */}
      {bulkModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 520 }}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Bulk Update ({selectedIds.length} Selected Tests)</h2>
              <button type="button" className="small" onClick={() => setBulkModal(null)}>Close</button>
            </div>
            <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label>
                Department / Category (optional)
                <input
                  value={bulkModal.category_name}
                  onChange={(e) => setBulkModal({ ...bulkModal, category_name: e.target.value })}
                  placeholder="Leave blank to keep"
                />
              </label>
              <label>
                TAT Hours (optional)
                <input
                  type="number"
                  min={0}
                  value={bulkModal.tat_hours}
                  onChange={(e) => setBulkModal({ ...bulkModal, tat_hours: e.target.value })}
                  placeholder="Leave blank to keep"
                />
              </label>
              <label>
                Sample Type (optional)
                <input
                  value={bulkModal.sample_type}
                  onChange={(e) => setBulkModal({ ...bulkModal, sample_type: e.target.value })}
                  placeholder="e.g. Serum"
                />
              </label>
              <label>
                Container (optional)
                <input
                  value={bulkModal.container}
                  onChange={(e) => setBulkModal({ ...bulkModal, container: e.target.value })}
                  placeholder="e.g. SST (Yellow)"
                />
              </label>
              <label>
                Rate Adjustment
                <select
                  value={bulkModal.rate_mode}
                  onChange={(e) => setBulkModal({ ...bulkModal, rate_mode: e.target.value })}
                >
                  <option value="">No Rate Change</option>
                  <option value="percent">% Increase / Decrease</option>
                  <option value="flat">Flat Rs +/-</option>
                  <option value="set">Set Exact Rate (Rs)</option>
                </select>
              </label>
              <label>
                Rate Value
                <input
                  type="number"
                  step="any"
                  disabled={!bulkModal.rate_mode}
                  value={bulkModal.rate_value}
                  onChange={(e) => setBulkModal({ ...bulkModal, rate_value: e.target.value })}
                  placeholder={bulkModal.rate_mode === 'percent' ? 'e.g. 10 or -10' : 'Amount in Rs'}
                />
              </label>
              <label style={{ gridColumn: '1 / -1' }}>
                Status
                <select value={bulkModal.status} onChange={(e) => setBulkModal({ ...bulkModal, status: e.target.value })}>
                  <option value="">Keep Current Status</option>
                  <option value="active">Set Active</option>
                  <option value="inactive">Set Inactive</option>
                </select>
              </label>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button type="button" onClick={() => setBulkModal(null)}>Cancel</button>
              <button
                type="button"
                className="primary"
                onClick={async () => {
                  try {
                    const payload: any = { test_ids: selectedIds };
                    if (bulkModal.category_name.trim()) payload.category_name = bulkModal.category_name.trim();
                    if (bulkModal.sample_type.trim()) payload.sample_type = bulkModal.sample_type.trim();
                    if (bulkModal.container.trim()) payload.container = bulkModal.container.trim();
                    if (bulkModal.tat_hours.trim() !== '') payload.tat_hours = Number(bulkModal.tat_hours);
                    if (bulkModal.status === 'active') payload.is_active = true;
                    if (bulkModal.status === 'inactive') payload.is_active = false;
                    if (bulkModal.rate_mode && bulkModal.rate_value.trim() !== '') {
                      payload.rate_mode = bulkModal.rate_mode;
                      payload.rate_value = Number(bulkModal.rate_value);
                    }
                    const res = await apiFetch<any>('/msds/tests/bulk-update', {
                      method: 'POST',
                      body: JSON.stringify(payload),
                    });
                    showToast(`Bulk updated ${res.updated_count} test(s)`);
                    setBulkModal(null);
                    setSelectedIds([]);
                    loadTests();
                  } catch (err: any) {
                    showToast(err.message || 'Bulk update failed');
                  }
                }}
              >
                Apply Bulk Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Test Confirmation Modal */}
      {deleteTestModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 420 }}>
            <h2 style={{ marginTop: 0 }}>Delete Test</h2>
            <p>
              Are you sure you want to delete <strong>{deleteTestModal.code} — {deleteTestModal.name}</strong>?
            </p>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => setDeleteTestModal(null)}>Cancel</button>
              <button
                type="button"
                className="danger"
                onClick={async () => {
                  try {
                    await apiFetch(`/msds/tests/${deleteTestModal.id}`, { method: 'DELETE' });
                    showToast(`Deleted ${deleteTestModal.code}`);
                    setDeleteTestModal(null);
                    loadTests();
                  } catch (err: any) {
                    showToast(err.message || 'Failed to delete test');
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
};
