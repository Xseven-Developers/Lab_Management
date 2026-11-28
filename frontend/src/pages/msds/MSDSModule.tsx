import React, { useEffect, useState } from 'react';
import { apiFetch, apiDownload, apiUpload } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import { formatMoney } from '../../utils/lab';

export const MSDSModule: React.FC = () => {
  const { activeSub, showToast } = useAppStore();
  const [tests, setTests] = useState<any[]>([]);
  const [params, setParams] = useState<any[]>([]);
  const [normals, setNormals] = useState<any[]>([]);
  const [interps, setInterps] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<any>(null);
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

  // Tests + Edit Test in Detail
  return (
    <div>
      <div className="between" style={{ marginBottom: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>MSDS — Tests</h1>
          <div className="sub" style={{ marginBottom: 0 }}>Live test search, Edit Test in Detail, Excel (.xlsx) bulk import & export</div>
        </div>
        <div className="row">
          <button type="button" onClick={() => apiDownload('/msds/tests/import-template', 'tests-import-template.xlsx')}>
            Download Template (.xlsx)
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
            Import Excel (.xlsx)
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
          <button type="button" className="primary" onClick={() => apiDownload('/msds/tests/export', 'msds-tests.xlsx')}>
            Export Tests (.xlsx)
          </button>
        </div>
      </div>

      {importRes && (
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

      <div className="panel">
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            loadTests(e.target.value);
          }}
          placeholder="Live search tests by code, name, or category..."
          style={{ width: '100%', marginBottom: 12 }}
        />
        <table>
          <thead>
            <tr>
              <th>Code</th>
              <th>Test Name</th>
              <th>Category</th>
              <th>Sample / Container</th>
              <th className="num-col">TAT (hrs)</th>
              <th className="num-col">Base Rate</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {tests.map((t) => (
              <tr key={t.id}>
                <td><strong>{t.code}</strong></td>
                <td>{t.name}</td>
                <td>{t.category}</td>
                <td>{t.sample_type} · {t.container}</td>
                <td className="num-col">{t.tat_hours}</td>
                <td className="num-col">{formatMoney(t.base_rate)}</td>
                <td>
                  <button
                    type="button"
                    className="small primary"
                    onClick={async () => {
                      const d = await apiFetch(`/msds/tests/${t.id}/detail`);
                      setDetail(d);
                    }}
                  >
                    Edit in Detail
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {detail && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>{detail.code} — {detail.name} (Detail)</h2>
              <button type="button" className="small" onClick={() => setDetail(null)}>Close</button>
            </div>
            <div style={{ marginBottom: 12, fontSize: 13, color: 'var(--muted)' }}>
              Category: <strong>{detail.category}</strong> · Sample: {detail.sample_type} · Container: {detail.container} · TAT: {detail.tat_hours}h
            </div>
            <div style={{ background: 'var(--surface2)', padding: 10, borderRadius: 6, marginBottom: 12, fontSize: 12 }}>
              <strong>Material Safety Data Sheet (MSDS):</strong> Biohazard Level 2 · PPE: Gloves & Lab Coat · Storage: 2–8°C · Spill Protocol: Disinfect with 1% Sodium Hypochlorite.
            </div>
            <table>
              <thead>
                <tr><th>Parameter</th><th>Unit</th><th>Type</th><th>Age/Sex Bands</th></tr>
              </thead>
              <tbody>
                {detail.parameters.map((p: any) => (
                  <tr key={p.parameter_id}>
                    <td><strong>{p.name}</strong></td>
                    <td>{p.unit}</td>
                    <td>{p.result_type}</td>
                    <td>
                      {p.ranges.map((r: any) => (
                        <div key={r.id} style={{ fontSize: 12 }}>
                          {r.sex} ({r.age_from}–{r.age_to}y): Normal {r.normal_low ?? '—'}–{r.normal_high ?? '—'} | Crit {r.critical_low ?? '—'}–{r.critical_high ?? '—'}
                        </div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
