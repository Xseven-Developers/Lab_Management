import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiDownload } from '../../api/client';
import { formatDateTime, printSection } from '../../utils/lab';
import { FlagBadge } from './FlagBadge';

export type ReportBodyStyle = 'Standard Table' | 'Trend Cards' | 'Range Bars' | 'Trend Slope' | 'Lipid Risk';

interface Props {
  detail: any;
  printId?: string;
  initialFormat?: 'A4' | 'Half' | 'Thermal';
}

const BODY_STYLES: ReportBodyStyle[] = ['Standard Table', 'Trend Cards', 'Range Bars', 'Trend Slope', 'Lipid Risk'];

function calcPctOnBar(val: number | null, low: number | null, high: number | null): number {
  if (val === null || Number.isNaN(val)) return 50;
  const lo = low ?? 0;
  const hi = high ?? (lo + 100);
  const span = Math.max(1e-6, hi - lo);
  const minBound = lo - span * 0.45;
  const maxBound = hi + span * 0.65;
  return Math.max(3, Math.min(97, ((val - minBound) / (maxBound - minBound)) * 100));
}

export const ReportRenderer: React.FC<Props> = ({ detail, printId = 'printable-report', initialFormat = 'A4' }) => {
  const [format, setFormat] = useState<'A4' | 'Half' | 'Thermal'>(initialFormat);
  const [bodyStyle, setBodyStyle] = useState<ReportBodyStyle>(() => {
    const firstStyle = detail?.tests?.[0]?.report_body_style;
    return BODY_STYLES.includes(firstStyle) ? firstStyle : 'Standard Table';
  });

  useEffect(() => {
    const firstStyle = detail?.tests?.[0]?.report_body_style;
    if (firstStyle && BODY_STYLES.includes(firstStyle)) {
      setBodyStyle(firstStyle);
    }
  }, [detail?.registration_id]);

  if (!detail) return null;

  const tplCfg = detail.active_template?.config || {};
  const labInfo = detail.lab_info || {};
  const labName = tplCfg.labName || labInfo.name || 'Lab Software Diagnostics';
  const labSub = [
    tplCfg.subtitle || labInfo.address || 'Main Boulevard, Lahore',
    labInfo.phone ? `Tel: ${labInfo.phone}` : '',
    labInfo.phc_reg_number ? `Health Care Commission Reg: ${labInfo.phc_reg_number}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const rawFooterDocs =
    (Array.isArray(tplCfg.footer_doctors) && tplCfg.footer_doctors.length > 0 && tplCfg.footer_doctors) ||
    (Array.isArray(tplCfg.footerDoctors) && tplCfg.footerDoctors.length > 0 && tplCfg.footerDoctors) ||
    null;
  const footerDoctors: any[] = rawFooterDocs
    ? rawFooterDocs
    : [{ name: tplCfg.pathologist || 'Dr. Sana Tariq', designation: 'Consultant Pathologist', qualification: 'MBBS, FCPS', color: '#0f172a' }];
  const footerImageUrl = tplCfg.footer_image_url || tplCfg.logos?.footer_banner || '';
  const footerNote = tplCfg.footer_note || tplCfg.disclaimer || 'Result values must be correlated with clinical history and findings.';

  const entryTimes = (detail.tests || [])
    .filter((t: any) => t.entered_at)
    .map((t: any) => `${t.test_code}: ${formatDateTime(t.entered_at)}`);

  const barCount = Math.min(28, (detail.lab_number || 'LAB01').length * 2 + 12);
  const pdfQuery = `?body_style=${encodeURIComponent(bodyStyle)}${detail.active_template?.id ? `&template_id=${detail.active_template.id}` : ''}`;

  return (
    <div>
      <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>Format:</span>
          <div className="seg">
            {(['A4', 'Half', 'Thermal'] as const).map((f) => (
              <button key={f} type="button" className={format === f ? 'active' : ''} onClick={() => setFormat(f)}>
                {f === 'Half' ? 'A4 Half' : f}
              </button>
            ))}
          </div>
          <span style={{ fontSize: 12, color: 'var(--muted)', marginLeft: 4 }}>Report Body Template:</span>
          <div className="seg">
            {BODY_STYLES.map((st) => (
              <button key={st} type="button" className={bodyStyle === st ? 'active' : ''} onClick={() => setBodyStyle(st)}>
                {st}
              </button>
            ))}
          </div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className="small" onClick={() => printSection(printId)}>
            Print Report
          </button>
          <button
            type="button"
            className="small"
            onClick={() => {
              const msg = encodeURIComponent(`Lab Report Ready: ${detail.patient_name} (${detail.lab_number}) — Report No: ${detail.report_number || detail.lab_number}`);
              window.open(`https://wa.me/?text=${msg}`, '_blank');
            }}
          >
            WhatsApp Report
          </button>
          {detail.report_id && (
            <button
              type="button"
              className="small primary"
              onClick={() => apiDownload(`/reports/${detail.report_id}/pdf${pdfQuery}`, `${detail.report_number}.pdf`)}
            >
              <Download size={13} /> Download PDF
            </button>
          )}
        </div>
      </div>

      <div style={{ background: 'var(--surface2)', padding: 18, borderRadius: 8 }}>
        <div
          id={printId}
          style={{
            background: '#fff',
            color: '#0f172a',
            border: '1px solid #d4d9df',
            borderTop: '5px solid #0f766e',
            borderRadius: 4,
            boxShadow: '0 4px 18px rgba(0,0,0,0.08)',
            padding: format === 'Thermal' ? 14 : 28,
            maxWidth: format === 'Thermal' ? 340 : format === 'Half' ? 660 : 780,
            minHeight: format === 'Thermal' ? 420 : format === 'Half' ? 520 : 960,
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          {/* TOP HEADER + BODY */}
          <div>
            <div className="between" style={{ borderBottom: '1.5px solid #cbd5e1', paddingBottom: 10, marginBottom: 12, gap: 10 }}>
              <div className="row" style={{ gap: 10, alignItems: 'center' }}>
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 6,
                    background: '#0f766e',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: 17,
                    flexShrink: 0,
                  }}
                >
                  {labName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div style={{ fontSize: format === 'Thermal' ? 14 : 18, fontWeight: 700, color: '#0f172a' }}>{labName}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>{labSub}</div>
                </div>
              </div>
              <div style={{ textAlign: 'right', fontSize: 12 }}>
                <div style={{ fontWeight: 700 }}>{detail.patient_name} · {detail.age_years || '—'} {detail.gender?.[0] || ''}</div>
                <div style={{ color: '#64748b', fontSize: 11 }}>
                  Reported {detail.registered_at ? formatDateTime(detail.registered_at) : ''}
                </div>
              </div>
            </div>

            {/* Patient Details Strip */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: format === 'Thermal' ? '1fr' : '1fr 1fr',
                gap: 6,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                padding: 10,
                borderRadius: 6,
                fontSize: 12,
                marginBottom: 14,
              }}
            >
              <div>Patient: <strong>{detail.patient_name}</strong> · Age/Sex: {detail.age_years || '—'} yrs / {detail.gender}</div>
              <div>Lab No: <strong>{detail.lab_number}</strong> · MR: <strong>{detail.mr_number}</strong></div>
              <div>Referring Doctor: {detail.doctor_name}</div>
              <div>Report No: <strong>{detail.report_number || '—'}</strong> · Status: <strong>{detail.report_status}</strong></div>
            </div>

            {/* TEST BODY */}
            {(detail.tests || []).map((t: any) => (
              <div key={t.registration_test_id} style={{ marginBottom: 18 }}>
                <div
                  style={{
                    background: '#f1f5f9',
                    padding: '6px 10px',
                    borderRadius: 4,
                    fontWeight: 700,
                    fontSize: 13,
                    marginBottom: 10,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span>{t.test_name} ({t.test_code})</span>
                  <span style={{ fontSize: 11, color: '#64748b', fontWeight: 500 }}>{bodyStyle}</span>
                </div>

                {/* BODY TEMPLATE 1: STANDARD TABLE */}
                {bodyStyle === 'Standard Table' && (
                  <table style={{ width: '100%', fontSize: 12 }}>
                    <thead>
                      <tr>
                        <th style={{ background: 'transparent', color: '#475569' }}>INVESTIGATION</th>
                        <th style={{ background: 'transparent', color: '#475569' }}>RESULT</th>
                        {format !== 'Thermal' && <th style={{ background: 'transparent', color: '#475569' }}>PREV HISTORY (UP TO 2)</th>}
                        {format !== 'Thermal' && <th style={{ background: 'transparent', color: '#475569' }}>FLAG</th>}
                        <th style={{ background: 'transparent', color: '#475569' }}>UNIT</th>
                        <th style={{ background: 'transparent', color: '#475569' }}>REFERENCE INTERVAL</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(t.parameters || []).map((p: any) => {
                        const prevTwo = (p.history_series || []).slice(0, -1).slice(-2);
                        return (
                        <React.Fragment key={p.parameter_id}>
                        <tr>
                          <td><strong>{p.parameter_name || p.name}</strong></td>
                          <td style={{ fontWeight: p.flag ? 700 : 500, color: p.flag ? '#b91c1c' : '#0f172a' }}>
                            {p.value_text || '—'}
                          </td>
                          {format !== 'Thermal' && (
                            <td style={{ fontSize: 11, color: '#64748b' }}>
                              {prevTwo.length > 0 ? prevTwo.map((h: any) => `${h.value_text}${h.date ? ` (${h.date})` : ''}`).join(' → ') : '—'}
                            </td>
                          )}
                          {format !== 'Thermal' && <td>{p.flag ? <FlagBadge flag={p.flag} /> : <span style={{ color: '#059669' }}>Normal</span>}</td>}
                          <td style={{ color: '#64748b' }}>{p.unit}</td>
                          <td style={{ color: '#64748b' }}>{p.normal_range_text}</td>
                        </tr>
                        {p.interpretation && (
                          <tr>
                            <td colSpan={format === 'Thermal' ? 4 : 6} style={{ fontSize: 11, color: '#475569', paddingTop: 2, paddingBottom: 6, borderBottom: '1px dashed #e2e8f0' }}>
                              <em>{p.interpretation}</em>
                            </td>
                          </tr>
                        )}
                        </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                )}

                {/* BODY TEMPLATE 2: TREND CARDS (Matching Reference Image 1) */}
                {bodyStyle === 'Trend Cards' && (
                  <div>
                    <div style={{ display: 'grid', gridTemplateColumns: format === 'Thermal' ? '1fr' : '1fr 1fr', gap: 10, marginBottom: 10 }}>
                      {(t.parameters || []).map((p: any) => {
                        const pts: number[] = (p.history_series || []).map((x: any) => x.value_num).filter((n: any) => n !== null);
                        const curNum = p.value_text && !Number.isNaN(Number(p.value_text)) ? Number(p.value_text) : null;
                        const series = pts.length > 0 ? pts : curNum !== null ? [curNum] : [];
                        const isHigh = Boolean(p.flag);
                        const badgeColor = isHigh ? '#b45309' : '#047857';
                        const badgeBg = isHigh ? '#fef3c7' : '#dcfce7';
                        const sMin = series.length ? Math.min(...series) : 0;
                        const sMax = series.length ? Math.max(...series) : 1;
                        return (
                          <div key={p.parameter_id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#fff' }}>
                            <div className="between" style={{ marginBottom: 4 }}>
                              <span style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>{p.parameter_name || p.name}</span>
                              <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: badgeBg, color: badgeColor }}>
                                {p.flag || (p.delta_flag ? 'Trending' : 'Normal')}
                              </span>
                            </div>
                            <div style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>
                              {p.value_text || '—'} <span style={{ fontSize: 12, fontWeight: 500, color: '#64748b' }}>{p.unit}</span>
                            </div>
                            {series.length > 1 && (
                              <div>
                                <svg viewBox="0 0 180 34" width="100%" height="34">
                                  {(() => {
                                    const coords = series.map((v, idx) => {
                                      const x = 8 + (idx * 164) / Math.max(1, series.length - 1);
                                      const y = 26 - ((v - sMin) / Math.max(1e-6, sMax - sMin)) * 18;
                                      return `${x},${y}`;
                                    });
                                    return (
                                      <>
                                        <polyline fill="none" stroke={isHigh ? '#b45309' : '#0f766e'} strokeWidth="2.2" points={coords.join(' ')} />
                                        {series.map((v, idx) => {
                                          const x = 8 + (idx * 164) / Math.max(1, series.length - 1);
                                          const y = 26 - ((v - sMin) / Math.max(1e-6, sMax - sMin)) * 18;
                                          return <circle key={idx} cx={x} cy={y} r={idx === series.length - 1 ? 3.5 : 2.5} fill={idx === series.length - 1 ? badgeColor : '#fff'} stroke={badgeColor} strokeWidth="1.5" />;
                                        })}
                                      </>
                                    );
                                  })()}
                                </svg>
                                <div className="between" style={{ fontSize: 10, color: '#64748b' }}>
                                  {(p.history_series || []).slice(-4).map((h: any, i: number) => (
                                    <span key={i}>{h.value_text}</span>
                                  ))}
                                </div>
                              </div>
                            )}
                            {p.normal_range_text && (
                              <div style={{ fontSize: 10.5, color: '#64748b', marginTop: 4 }}>Ref Range: {p.normal_range_text}</div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* BODY TEMPLATE 3: RANGE SLIDER BARS (Matching Reference Image 2) */}
                {(bodyStyle === 'Range Bars' || bodyStyle === 'Lipid Risk') && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {(t.parameters || []).map((p: any) => {
                      const valNum = p.value_text && !Number.isNaN(Number(p.value_text)) ? Number(p.value_text) : null;
                      const pct = calcPctOnBar(valNum, p.normal_low, p.normal_high);
                      const isFlagged = Boolean(p.flag);
                      return (
                        <div key={p.parameter_id} style={{ paddingBottom: 10, borderBottom: '1px solid #f1f5f9' }}>
                          <div className="between" style={{ marginBottom: 6 }}>
                            <div className="row" style={{ gap: 8 }}>
                              <strong style={{ fontSize: 13.5 }}>{p.parameter_name || p.name}</strong>
                              <span style={{ fontSize: 12, color: '#64748b' }}>Ref: {p.normal_range_text}</span>
                              {p.delta_flag && (
                                <span style={{ fontSize: 10, fontWeight: 700, border: '1px solid #991b1b', color: '#991b1b', borderRadius: 4, padding: '1px 6px' }}>
                                  {(p.delta_pct || 0) > 0 ? 'TRENDING UP' : 'TRENDING DOWN'}
                                </span>
                              )}
                            </div>
                            <strong style={{ fontSize: 15, color: isFlagged ? '#991b1b' : '#047857' }}>
                              {p.value_text || '—'} <span style={{ fontSize: 11.5, fontWeight: 500, color: '#64748b' }}>{p.unit}</span>
                            </strong>
                          </div>
                          {/* Color-coded horizontal slider bar */}
                          <div style={{ position: 'relative', height: 8, borderRadius: 999, overflow: 'visible', display: 'flex', marginBottom: 6 }}>
                            <div style={{ width: '48%', height: '100%', background: '#86efac', borderRadius: '999px 0 0 999px' }} />
                            <div style={{ width: '24%', height: '100%', background: '#fde68a' }} />
                            <div style={{ width: '28%', height: '100%', background: '#fca5a5', borderRadius: '0 999px 999px 0' }} />
                            {valNum !== null && (
                              <div
                                style={{
                                  position: 'absolute',
                                  left: `${pct}%`,
                                  top: -3,
                                  width: 3,
                                  height: 14,
                                  background: '#0f172a',
                                  borderRadius: 2,
                                }}
                              />
                            )}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#475569' }}>
                            {p.interpretation || (isFlagged ? `Value (${p.value_text} ${p.unit}) is outside the optimal interval (${p.normal_range_text}).` : 'Within optimal reference interval.')}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* BODY TEMPLATE 4: HISTORICAL TREND SLOPE (Matching Reference Image 3) */}
                {bodyStyle === 'Trend Slope' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {(t.parameters || []).map((p: any) => {
                      const hist = p.history_series || [];
                      const pts: number[] = hist.map((x: any) => x.value_num).filter((n: any) => n !== null);
                      const curNum = p.value_text && !Number.isNaN(Number(p.value_text)) ? Number(p.value_text) : null;
                      const series = pts.length > 0 ? pts : curNum !== null ? [curNum] : [];
                      const sMin = series.length ? Math.min(...series) : 0;
                      const sMax = series.length ? Math.max(...series) : 1;
                      const diff = series.length >= 2 ? Number((series[series.length - 1] - series[0]).toFixed(2)) : null;
                      const isFlagged = Boolean(p.flag);
                      return (
                        <div key={p.parameter_id} className="between" style={{ padding: '10px 0', borderBottom: '1px solid #e2e8f0', gap: 12 }}>
                          <div style={{ minWidth: 180 }}>
                            <strong style={{ fontSize: 13.5 }}>{p.parameter_name || p.name}</strong>
                            <div style={{ fontSize: 11.5, color: '#64748b', fontFamily: 'monospace', marginTop: 2 }}>
                              {hist.length > 0 ? hist.map((h: any) => h.value_text).join(' → ') : p.value_text || '—'} {p.unit}
                            </div>
                          </div>
                          <div style={{ flex: 1, maxWidth: 200 }}>
                            {series.length > 1 && (
                              <svg viewBox="0 0 140 28" width="140" height="28">
                                {(() => {
                                  const coords = series.map((v, idx) => {
                                    const x = 6 + (idx * 124) / Math.max(1, series.length - 1);
                                    const y = 22 - ((v - sMin) / Math.max(1e-6, sMax - sMin)) * 16;
                                    return `${x},${y}`;
                                  });
                                  const col = isFlagged ? '#991b1b' : '#0f766e';
                                  return (
                                    <>
                                      <polyline fill="none" stroke={col} strokeWidth="2.2" points={coords.join(' ')} />
                                      <circle cx={Number(coords[coords.length - 1].split(',')[0])} cy={Number(coords[coords.length - 1].split(',')[1])} r="3" fill={col} />
                                    </>
                                  );
                                })()}
                              </svg>
                            )}
                          </div>
                          <div style={{ textAlign: 'right', minWidth: 90 }}>
                            <div style={{ fontWeight: 700, fontSize: 13.5, color: isFlagged ? '#991b1b' : '#0f766e' }}>
                              {p.value_text || '—'} {p.unit}
                            </div>
                            {diff !== null && (
                              <div style={{ fontSize: 11, color: '#64748b' }}>
                                {diff > 0 ? `+${diff}` : diff} trend
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Test-Level Selected Notes & Test Interpretation ALWAYS printed AT LAST below all parameters */}
                {((Array.isArray(t.selected_notes) && t.selected_notes.length > 0) || t.test_interpretation) && (
                  <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px dashed #cbd5e1', fontSize: 12, color: '#1e293b' }}>
                    {Array.isArray(t.selected_notes) && t.selected_notes.length > 0 && (
                      <div style={{ marginBottom: t.test_interpretation ? 4 : 0 }}>
                        <strong style={{ color: '#334155' }}>Notes:</strong>
                        <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
                          {t.selected_notes.map((nTxt: string, nIdx: number) => (
                            <li key={nIdx} style={{ marginBottom: 2 }}>{nTxt}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {t.test_interpretation && (
                      <div style={{ marginTop: 4, whiteSpace: 'pre-line' }}>
                        <strong style={{ color: '#1e3a8a' }}>Interpretation:</strong> {t.test_interpretation}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* PINNED BOTTOM FOOTER + COMPLETE BARCODE */}
          <div style={{ marginTop: 20, paddingTop: 10, borderTop: '1px solid #cbd5e1' }}>
            {/* Doctors Signatories Footer — up to 6 on a single horizontal line */}
            {(() => {
              const visibleDocs = footerDoctors.slice(0, 6);
              const compact = visibleDocs.length >= 5;
              return (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${Math.max(1, visibleDocs.length)}, minmax(0, 1fr))`,
                    gap: compact ? 6 : 10,
                    marginBottom: 10,
                    alignItems: 'start',
                  }}
                >
                  {visibleDocs.map((doc: any, i: number) => (
                    <div
                      key={i}
                      style={{
                        fontSize: compact ? 9.5 : 10.5,
                        lineHeight: 1.25,
                        color: doc.color || '#0f172a',
                        textAlign: visibleDocs.length >= 4 ? 'center' : 'left',
                        borderTop: `1px solid ${doc.lineColor || '#94a3b8'}`,
                        paddingTop: 4,
                        paddingLeft: compact ? 3 : 4,
                        paddingRight: compact ? 3 : 4,
                        borderRight: i < visibleDocs.length - 1 ? '1px solid #e2e8f0' : 'none',
                        minWidth: 0,
                        wordBreak: 'break-word',
                      }}
                    >
                      <div style={{ fontWeight: 700 }}>{doc.name}</div>
                      <div style={{ color: '#475569', fontSize: compact ? 8.5 : 9.5 }}>{doc.designation}</div>
                      {doc.qualification && (
                        <div style={{ color: '#64748b', fontSize: compact ? 8 : 9 }}>{doc.qualification}</div>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}

            {footerImageUrl && (
              <div style={{ marginBottom: 8, textAlign: 'center' }}>
                <img src={footerImageUrl} alt="Report Footer" style={{ maxHeight: 56, maxWidth: '100%' }} />
              </div>
            )}

            {/* Complete Code-128 Barcode + Verification Info */}
            <div className="between" style={{ borderTop: '1px solid #e2e8f0', paddingTop: 10, alignItems: 'flex-end', gap: 10 }}>
              <div style={{ textAlign: 'left' }}>
                <div style={{ display: 'inline-flex', gap: 2, height: 28, alignItems: 'stretch' }}>
                  {Array.from({ length: barCount }).map((_, idx) => (
                    <div
                      key={idx}
                      style={{
                        width: idx % 4 === 0 ? 3 : idx % 2 === 0 ? 2 : 1,
                        background: idx % 2 === 0 ? '#111' : 'transparent',
                      }}
                    />
                  ))}
                </div>
                <div style={{ fontFamily: 'monospace', fontSize: 10, color: '#334155', marginTop: 2 }}>
                  {detail.lab_number} · {detail.report_number || 'DRAFT'}
                </div>
              </div>
              <div style={{ textAlign: 'right', fontSize: 10, color: '#64748b' }}>
                <div>Result Entry Time: {entryTimes.length ? entryTimes.join(' · ') : 'Pending'}</div>
                <div>{footerNote}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
