import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import { formatDateTime, printSection } from '../../utils/lab';
import { SearchSelect } from '../../components/ui/SearchSelect';

export const QCModule: React.FC = () => {
  const { activeSub, showToast } = useAppStore();
  const [lots, setLots] = useState<any[]>([]);
  const [runs, setRuns] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [equipment, setEquipment] = useState<any[]>([]);
  const [machinesData, setMachinesData] = useState<any>({ machines: [], exceptions: [] });
  const [params, setParams] = useState<any[]>([]);
  const [lotId, setLotId] = useState<string>('');
  const [val, setVal] = useState<string>('');

  // Popup Modals
  const [showLotModal, setShowLotModal] = useState(false);
  const [lotParamId, setLotParamId] = useState('');
  const [lotLevel, setLotLevel] = useState('Level 1 (Normal)');
  const [lotNo, setLotNo] = useState('');
  const [lotExp, setLotExp] = useState('2027-12-31');
  const [lotMean, setLotMean] = useState('13.5');
  const [lotSd, setLotSd] = useState('0.3');

  const [showEqModal, setShowEqModal] = useState(false);
  const [eqName, setEqName] = useState('');
  const [eqModel, setEqModel] = useState('');
  const [eqSerial, setEqSerial] = useState('');

  const [showMachModal, setShowMachModal] = useState(false);
  const [mName, setMName] = useState('');
  const [mConn, setMConn] = useState('HL7 / TCP');
  const [mEndpoint, setMEndpoint] = useState('192.168.1.50:5000');

  const loadRuns = async () => {
    const [l, r, p] = await Promise.all([
      apiFetch<any[]>('/qc/lots'),
      apiFetch<any[]>('/qc/runs'),
      apiFetch<any[]>('/msds/parameters').catch(() => []),
    ]);
    setLots(l);
    setRuns(r);
    setParams(p || []);
    if (l.length > 0 && !lotId) setLotId(String(l[0].id));
    if (p && p.length > 0 && !lotParamId) setLotParamId(String(p[0].id));
  };

  useEffect(() => {
    if (activeSub === 'runs') loadRuns();
    if (activeSub === 'summary') {
      apiFetch('/qc/summary').then(setSummary);
      apiFetch<any[]>('/qc/runs').then(setRuns);
    }
    if (activeSub === 'equipment') apiFetch<any[]>('/qc/equipment').then(setEquipment);
    if (activeSub === 'machines') apiFetch('/qc/machines').then(setMachinesData);
  }, [activeSub]);

  if (activeSub === 'summary') {
    return (
      <div>
        <div className="between" style={{ marginBottom: 12 }}>
          <h1 style={{ margin: 0 }}>QC Summary &amp; History</h1>
          <button type="button" onClick={() => printSection('qc-summary-print')}>Print Summary</button>
        </div>
        <div id="qc-summary-print">
          <div className="kpis">
            <div className="kpi-card shade-1"><div><div className="kpi-lbl">Total Runs</div><div className="kpi-num">{summary?.total || 0}</div></div></div>
            <div className="kpi-card shade-2"><div><div className="kpi-lbl">Passed</div><div className="kpi-num">{summary?.passed || 0}</div></div></div>
            <div className="kpi-card shade-3"><div><div className="kpi-lbl">Warnings (1-2s)</div><div className="kpi-num">{summary?.warning || 0}</div></div></div>
            <div className="kpi-card shade-4"><div><div className="kpi-lbl">Failed (Reject)</div><div className="kpi-num">{summary?.failed || 0}</div></div></div>
          </div>
          <div className="panel">
            <h3>QC Run History</h3>
            <table>
              <thead><tr><th>Run Time</th><th>Parameter</th><th>Level / Lot</th><th>Mean ± SD</th><th className="num-col">Obtained</th><th>Status</th><th>Westgard</th></tr></thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td>{formatDateTime(r.run_at)}</td>
                    <td><strong>{r.parameter_name}</strong></td>
                    <td>{r.level} · {r.lot_no}</td>
                    <td>{r.target_mean} ± {r.sd}</td>
                    <td className="num-col"><strong>{r.obtained_value}</strong></td>
                    <td><span className={`tag ${r.status === 'Pass' ? 'green' : r.status === 'Warning' ? 'amber' : 'crit'}`}>{r.status}</span></td>
                    <td>{r.westgard_rule || '—'}</td>
                  </tr>
                ))}
                {runs.length === 0 && (
                  <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)', padding: 16 }}>No QC runs recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (activeSub === 'equipment') {
    return (
      <div>
        <div className="between" style={{ marginBottom: 12 }}>
          <h1 style={{ margin: 0 }}>Equipment</h1>
          <button type="button" className="primary" onClick={() => setShowEqModal(true)}>
            + Add Equipment
          </button>
        </div>
        <div className="panel">
          <table>
            <thead><tr><th>Name</th><th>Model</th><th>Serial No</th><th>Status</th><th>Next Calibration</th><th>Next Maintenance</th><th>Action</th></tr></thead>
            <tbody>
              {equipment.map((e) => (
                <tr key={e.id}>
                  <td><strong>{e.name}</strong></td>
                  <td>{e.model || '—'}</td>
                  <td>{e.serial_no || '—'}</td>
                  <td><span className="tag green">{e.status}</span></td>
                  <td>{e.next_calibration_date || '—'}</td>
                  <td>{e.next_maintenance_date || '—'}</td>
                  <td>
                    <button
                      type="button"
                      className="small danger"
                      onClick={async () => {
                        await apiFetch(`/qc/equipment/${e.id}`, { method: 'DELETE' });
                        showToast('Equipment deleted');
                        apiFetch<any[]>('/qc/equipment').then(setEquipment);
                      }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showEqModal && (
          <div className="modal-backdrop" onClick={() => setShowEqModal(false)}>
            <div className="modal-card" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>Add Equipment</h3>
                <button type="button" className="small" onClick={() => setShowEqModal(false)}>×</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label>Equipment Name *</label><input value={eqName} onChange={(e) => setEqName(e.target.value)} placeholder="e.g. Centrifuge 4000RPM" style={{ width: '100%' }} autoFocus /></div>
                <div><label>Model</label><input value={eqModel} onChange={(e) => setEqModel(e.target.value)} style={{ width: '100%' }} /></div>
                <div><label>Serial No</label><input value={eqSerial} onChange={(e) => setEqSerial(e.target.value)} style={{ width: '100%' }} /></div>
              </div>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setShowEqModal(false)}>Cancel</button>
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    if (!eqName.trim()) { showToast('Equipment name is required'); return; }
                    await apiFetch('/qc/equipment', {
                      method: 'POST',
                      body: JSON.stringify({ name: eqName, model: eqModel, serial_no: eqSerial, status: 'Operational' }),
                    });
                    showToast('Equipment added');
                    setEqName(''); setEqModel(''); setEqSerial('');
                    setShowEqModal(false);
                    apiFetch<any[]>('/qc/equipment').then(setEquipment);
                  }}
                >
                  Save Equipment
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeSub === 'machines') {
    return (
      <div>
        <div className="between" style={{ marginBottom: 12 }}>
          <h1 style={{ margin: 0 }}>Machines &amp; Gateway</h1>
          <button type="button" className="primary" onClick={() => setShowMachModal(true)}>
            + Add Machine / Analyzer
          </button>
        </div>
        <div className="panel">
          <table>
            <thead><tr><th>Analyzer</th><th>Connection</th><th>Endpoint</th><th>Status</th><th>Last Heartbeat</th><th>Action</th></tr></thead>
            <tbody>
              {machinesData.machines.map((m: any) => (
                <tr key={m.id}>
                  <td><strong>{m.name}</strong></td>
                  <td>{m.connection_type}</td>
                  <td><code>{m.endpoint}</code></td>
                  <td><span className="tag green">{m.status}</span></td>
                  <td>{formatDateTime(m.last_heartbeat)}</td>
                  <td>
                    <button
                      type="button"
                      className="small danger"
                      onClick={async () => {
                        await apiFetch(`/qc/machines/${m.id}`, { method: 'DELETE' });
                        showToast('Machine deleted');
                        apiFetch('/qc/machines').then(setMachinesData);
                      }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showMachModal && (
          <div className="modal-backdrop" onClick={() => setShowMachModal(false)}>
            <div className="modal-card" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>Add Machine / Analyzer</h3>
                <button type="button" className="small" onClick={() => setShowMachModal(false)}>×</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label>Analyzer Name *</label><input value={mName} onChange={(e) => setMName(e.target.value)} placeholder="e.g. Sysmex XN-550" style={{ width: '100%' }} autoFocus /></div>
                <div><label>Connection Type</label><input value={mConn} onChange={(e) => setMConn(e.target.value)} style={{ width: '100%' }} /></div>
                <div><label>Endpoint</label><input value={mEndpoint} onChange={(e) => setMEndpoint(e.target.value)} style={{ width: '100%' }} /></div>
              </div>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setShowMachModal(false)}>Cancel</button>
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    if (!mName.trim()) { showToast('Machine name is required'); return; }
                    await apiFetch('/qc/machines', {
                      method: 'POST',
                      body: JSON.stringify({ name: mName, connection_type: mConn, endpoint: mEndpoint, status: 'Online' }),
                    });
                    showToast('Machine added');
                    setMName('');
                    setShowMachModal(false);
                    apiFetch('/qc/machines').then(setMachinesData);
                  }}
                >
                  Save Machine
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Levey-Jennings Chart & QC Runs
  const chartRuns = [...runs].reverse();
  const mean = chartRuns[0]?.target_mean || 13.5;
  const sd = chartRuns[0]?.sd || 0.27;
  const svgW = 640;
  const svgH = 180;
  const yFor = (v: number) => {
    const z = (v - mean) / (sd || 1);
    const clamped = Math.max(-3.5, Math.min(3.5, z));
    return svgH / 2 - (clamped / 3.5) * (svgH / 2 - 20);
  };
  const pts = chartRuns
    .map((r, i) => {
      const x = chartRuns.length > 1 ? 40 + (i / (chartRuns.length - 1)) * (svgW - 80) : svgW / 2;
      return `${x},${yFor(r.obtained_value)}`;
    })
    .join(' ');

  return (
    <div>
      <div className="between" style={{ marginBottom: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>QC Runs &amp; Levey-Jennings Chart</h1>
          <div className="sub" style={{ marginBottom: 0 }}>Standardized Westgard Multi-Rule QC (1-2s Warning; 1-3s, 2-2s, R-4s, 4-1s, 10-x Reject)</div>
        </div>
        <button type="button" className="primary" onClick={() => setShowLotModal(true)}>
          + New QC Lot
        </button>
      </div>

      <div className="panel">
        <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 6, padding: '8px 12px', marginBottom: 12, fontSize: 12, color: '#1e3a8a' }}>
          <strong>Lab Owner QC Guide:</strong> Run your control sample on the analyzer each morning before patient testing.
          Enter the value below — if it stays within <strong>±2 SD</strong> (Green), you are ready to release patient reports.
          If a <strong>Westgard Reject</strong> (Red) appears, re-run control or recalibrate before approving patient results.
        </div>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <div style={{ minWidth: 320, flex: 1 }}>
            <SearchSelect
              value={lotId}
              onChange={(v) => setLotId(v)}
              placeholder="Search QC Lot / Parameter..."
              emptyLabel="Select QC Lot"
              options={lots.map((l) => ({
                value: String(l.id),
                label: `${l.parameter_name} — ${l.level}`,
                sub: `Lot ${l.lot_no} · Mean ${l.target_mean} ± ${l.sd}`,
              }))}
            />
          </div>
          <input
            type="text"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            placeholder="Enter QC Value"
            style={{ width: 160 }}
          />
          <button
            type="button"
            className="primary"
            onClick={async () => {
              if (!val) return;
              const res = await apiFetch<any>('/qc/runs', {
                method: 'POST',
                body: JSON.stringify({ lot_id: Number(lotId), obtained_value: Number(val) }),
              });
              showToast(`QC Run recorded: ${res.status} ${res.westgard_rule || ''}`);
              setVal('');
              loadRuns();
            }}
          >
            Record QC Run
          </button>
        </div>
        <div className="row" style={{ gap: 6, marginTop: 10, flexWrap: 'wrap', fontSize: 11.5 }}>
          <span className="tag amber">1-2s: ±2SD Warning</span>
          <span className="tag crit">1-3s: ±3SD Random Reject</span>
          <span className="tag crit">2-2s: 2 Consecutive &gt;2SD Systematic</span>
          <span className="tag crit">R-4s: 4SD Range Between Runs</span>
          <span className="tag crit">4-1s: 4 Consecutive &gt;1SD Trend</span>
          <span className="tag crit">10-x: 10 Consecutive Same Side Bias</span>
        </div>
      </div>

      {chartRuns.length > 0 && (
        <div className="panel">
          <div className="between" style={{ marginBottom: 10 }}>
            <h2 style={{ margin: 0 }}>Levey-Jennings Chart ({chartRuns[0].parameter_name})</h2>
            <button
              type="button"
              className="small"
              onClick={() => {
                const svgEl = document.getElementById('lj-chart-svg');
                if (!svgEl) return;
                const xml = new XMLSerializer().serializeToString(svgEl);
                const img = new Image();
                img.onload = () => {
                  const canvas = document.createElement('canvas');
                  canvas.width = svgW;
                  canvas.height = svgH;
                  const ctx = canvas.getContext('2d');
                  if (ctx) {
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, svgW, svgH);
                    ctx.drawImage(img, 0, 0);
                    const a = document.createElement('a');
                    a.download = `levey-jennings-${chartRuns[0].parameter_name}.png`;
                    a.href = canvas.toDataURL('image/png');
                    a.click();
                  }
                };
                img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(xml)));
              }}
            >
              Download Chart as Image
            </button>
          </div>
          <svg id="lj-chart-svg" xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 200 }}>
            <line x1="40" y1={yFor(mean)} x2={svgW - 40} y2={yFor(mean)} stroke="#1f2430" strokeWidth="1" strokeDasharray="4 4" />
            <text x="6" y={yFor(mean) + 4} fontSize="10" fill="#1f2430">Mean</text>
            <line x1="40" y1={yFor(mean + 2 * sd)} x2={svgW - 40} y2={yFor(mean + 2 * sd)} stroke="#d97706" strokeWidth="1" strokeDasharray="3 3" />
            <text x="6" y={yFor(mean + 2 * sd) + 4} fontSize="10" fill="#d97706">+2SD</text>
            <line x1="40" y1={yFor(mean - 2 * sd)} x2={svgW - 40} y2={yFor(mean - 2 * sd)} stroke="#d97706" strokeWidth="1" strokeDasharray="3 3" />
            <text x="6" y={yFor(mean - 2 * sd) + 4} fontSize="10" fill="#d97706">-2SD</text>
            <line x1="40" y1={yFor(mean + 3 * sd)} x2={svgW - 40} y2={yFor(mean + 3 * sd)} stroke="#b91c1c" strokeWidth="1" />
            <text x="6" y={yFor(mean + 3 * sd) + 4} fontSize="10" fill="#b91c1c">+3SD</text>
            <line x1="40" y1={yFor(mean - 3 * sd)} x2={svgW - 40} y2={yFor(mean - 3 * sd)} stroke="#b91c1c" strokeWidth="1" />
            <text x="6" y={yFor(mean - 3 * sd) + 4} fontSize="10" fill="#b91c1c">-3SD</text>
            <polyline fill="none" stroke="#1d4ed8" strokeWidth="2.5" points={pts} />
            {chartRuns.map((r, i) => {
              const x = chartRuns.length > 1 ? 40 + (i / (chartRuns.length - 1)) * (svgW - 80) : svgW / 2;
              const y = yFor(r.obtained_value);
              return <circle key={r.id} cx={x} cy={y} r="4.5" fill={r.status === 'Fail' ? '#b91c1c' : '#1d4ed8'} />;
            })}
          </svg>
        </div>
      )}

      <div className="panel">
        <table>
          <thead><tr><th>Run Time</th><th>Parameter</th><th>Level / Lot</th><th>Mean ± SD</th><th className="num-col">Obtained</th><th>Status</th><th>Westgard Rule</th><th>Action</th></tr></thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.id}>
                <td>{formatDateTime(r.run_at)}</td>
                <td><strong>{r.parameter_name}</strong></td>
                <td>{r.level} · {r.lot_no}</td>
                <td>{r.target_mean} ± {r.sd}</td>
                <td className="num-col"><strong>{r.obtained_value}</strong></td>
                <td><span className={`tag ${r.status === 'Pass' ? 'green' : r.status === 'Warning' ? 'amber' : 'crit'}`}>{r.status}</span></td>
                <td>{r.westgard_rule || '—'}</td>
                <td>
                  <button
                    type="button"
                    className="small danger"
                    onClick={async () => {
                      await apiFetch(`/qc/runs/${r.id}`, { method: 'DELETE' });
                      showToast('QC run deleted');
                      loadRuns();
                    }}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create New QC Lot Modal */}
      {showLotModal && (
        <div className="modal-backdrop" onClick={() => setShowLotModal(false)}>
          <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="between" style={{ marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Create New QC Lot</h3>
              <button type="button" className="small" onClick={() => setShowLotModal(false)}>×</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <label>Parameter *</label>
                <select value={lotParamId} onChange={(e) => setLotParamId(e.target.value)} style={{ width: '100%' }}>
                  {params.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.unit || '—'})</option>
                  ))}
                </select>
              </div>
              <div>
                <label>QC Level</label>
                <select value={lotLevel} onChange={(e) => setLotLevel(e.target.value)} style={{ width: '100%' }}>
                  <option>Level 1 (Normal)</option>
                  <option>Level 2 (Abnormal Low)</option>
                  <option>Level 3 (Abnormal High)</option>
                </select>
              </div>
              <div><label>Lot No *</label><input value={lotNo} onChange={(e) => setLotNo(e.target.value)} placeholder="e.g. QC-2026-09" style={{ width: '100%' }} /></div>
              <div className="grid2">
                <div><label>Target Mean *</label><input type="number" step="0.01" value={lotMean} onChange={(e) => setLotMean(e.target.value)} style={{ width: '100%' }} /></div>
                <div><label>SD *</label><input type="number" step="0.01" value={lotSd} onChange={(e) => setLotSd(e.target.value)} style={{ width: '100%' }} /></div>
              </div>
              <div><label>Expiry Date</label><input type="date" value={lotExp} onChange={(e) => setLotExp(e.target.value)} style={{ width: '100%' }} /></div>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button type="button" onClick={() => setShowLotModal(false)}>Cancel</button>
              <button
                type="button"
                className="primary"
                onClick={async () => {
                  if (!lotParamId || !lotNo.trim()) { showToast('Parameter and Lot No are required'); return; }
                  await apiFetch('/qc/lots', {
                    method: 'POST',
                    body: JSON.stringify({
                      parameter_id: Number(lotParamId),
                      level: lotLevel,
                      lot_no: lotNo.trim(),
                      expiry_date: lotExp,
                      target_mean: Number(lotMean),
                      sd: Number(lotSd),
                    }),
                  });
                  showToast('QC Lot created');
                  setLotNo('');
                  setShowLotModal(false);
                  loadRuns();
                }}
              >
                Save QC Lot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
