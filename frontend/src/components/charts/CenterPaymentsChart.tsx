import React, { useState } from 'react';
import { formatMoney } from '../../utils/lab';

export interface CenterPaymentBar {
  location_id: number;
  center: string;
  code: string;
  received: number;
  approved: number;
  remaining: number;
  count: number;
}

interface Props {
  data: CenterPaymentBar[];
  onDrillDown?: (locationId: number) => void;
}

export const CenterPaymentsChart: React.FC<Props> = ({ data, onDrillDown }) => {
  const [groupBy, setGroupBy] = useState<'day' | 'month'>('day');
  const [hovered, setHovered] = useState<CenterPaymentBar | null>(null);

  const maxTotal = Math.max(
    1,
    ...data.map((d) => d.received + d.approved + d.remaining)
  );

  return (
    <div className="panel">
      <div className="between" style={{ marginBottom: 12 }}>
        <div>
          <h2 style={{ margin: 0 }}>CC Share</h2>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>
            Received, Approved &amp; Remaining CC Share per center
          </div>
        </div>
        <div className="seg">
          <button
            type="button"
            className={groupBy === 'day' ? 'active' : ''}
            onClick={() => setGroupBy('day')}
          >
            Day-wise
          </button>
          <button
            type="button"
            className={groupBy === 'month' ? 'active' : ''}
            onClick={() => setGroupBy('month')}
          >
            Month-wise
          </button>
        </div>
      </div>

      <div className="row" style={{ gap: 16, marginBottom: 12, fontSize: 12 }}>
        <span className="row" style={{ gap: 6 }}>
          <span style={{ width: 12, height: 12, borderRadius: 3, background: '#15803d', display: 'inline-block' }} />
          Received ({formatMoney(data.reduce((s, d) => s + d.received, 0))})
        </span>
        <span className="row" style={{ gap: 6 }}>
          <span style={{ width: 12, height: 12, borderRadius: 3, background: 'var(--accent)', display: 'inline-block' }} />
          Approved ({formatMoney(data.reduce((s, d) => s + d.approved, 0))})
        </span>
        <span className="row" style={{ gap: 6 }}>
          <span style={{ width: 12, height: 12, borderRadius: 3, background: '#d97706', display: 'inline-block' }} />
          Remaining ({formatMoney(data.reduce((s, d) => s + d.remaining, 0))})
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {data.map((d) => {
          const total = d.received + d.approved + d.remaining;
          const rPct = total ? (d.received / maxTotal) * 100 : 0;
          const aPct = total ? (d.approved / maxTotal) * 100 : 0;
          const remPct = total ? (d.remaining / maxTotal) * 100 : 0;
          return (
            <div
              key={d.location_id}
              tabIndex={0}
              onMouseEnter={() => setHovered(d)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(d)}
              onClick={() => onDrillDown?.(d.location_id)}
              style={{ cursor: 'pointer' }}
            >
              <div className="between" style={{ fontSize: 12.5, marginBottom: 4 }}>
                <strong>{d.center}</strong>
                <span style={{ color: 'var(--muted)' }}>
                  {formatMoney(total)} ({d.count} payments)
                </span>
              </div>
              <div
                style={{
                  height: 18,
                  background: 'var(--surface2)',
                  borderRadius: 4,
                  overflow: 'hidden',
                  display: 'flex',
                }}
              >
                <div style={{ width: `${rPct}%`, background: '#15803d' }} />
                <div style={{ width: `${aPct}%`, background: 'var(--accent)' }} />
                <div style={{ width: `${remPct}%`, background: '#d97706' }} />
              </div>
            </div>
          );
        })}
      </div>

      {hovered && (
        <div
          style={{
            marginTop: 12,
            padding: 10,
            background: 'var(--surface2)',
            borderRadius: 6,
            fontSize: 12,
          }}
        >
          <strong>{hovered.center}</strong> ({groupBy === 'day' ? 'Today' : 'This Month'}) —{' '}
          Received: <strong>{formatMoney(hovered.received)}</strong> · Approved:{' '}
          <strong>{formatMoney(hovered.approved)}</strong> · Remaining:{' '}
          <strong>{formatMoney(hovered.remaining)}</strong> · Payments: {hovered.count}
        </div>
      )}
    </div>
  );
};
