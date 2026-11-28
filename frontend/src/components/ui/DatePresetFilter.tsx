import React, { useState } from 'react';
import { getDatePresetRange } from '../../utils/lab';

const PRESETS = [
  'All',
  'Today',
  'Yesterday',
  'Previous 7 Days',
  'This Month',
  'Previous Month',
  'This Year',
  'Custom',
];

interface Props {
  onApply: (from: string, to: string) => void;
}

export const DatePresetFilter: React.FC<Props> = ({ onApply }) => {
  const [preset, setPreset] = useState('All');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const onSelectChange = (val: string) => {
    setPreset(val);
    if (val === 'All') {
      setFrom('');
      setTo('');
    } else if (val !== 'Custom') {
      const r = getDatePresetRange(val);
      setFrom(r.from);
      setTo(r.to);
    }
  };

  const reset = () => {
    setPreset('All');
    setFrom('');
    setTo('');
    onApply('', '');
  };

  return (
    <div className="row" style={{ gap: 8 }}>
      <select
        value={preset}
        onChange={(e) => onSelectChange(e.target.value)}
        aria-label="Date preset filter"
        style={{ minWidth: 165 }}
      >
        {PRESETS.map((p) => (
          <option key={p} value={p}>
            {p === 'All' ? 'All Dates' : p}
          </option>
        ))}
      </select>
      {preset === 'Custom' && (
        <>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} title="From Date" />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} title="To Date" />
        </>
      )}
      <button type="button" className="primary small" onClick={() => onApply(from, to)}>
        Apply Filter
      </button>
      <button type="button" className="small" onClick={reset}>
        Reset
      </button>
    </div>
  );
};
