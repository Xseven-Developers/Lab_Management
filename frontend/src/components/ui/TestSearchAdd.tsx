import React, { useState, useMemo } from 'react';
import { Search, X } from 'lucide-react';
import { formatMoney } from '../../utils/lab';

export interface TestOption {
  id: number;
  code: string;
  name: string;
  category?: string;
  sample_type?: string;
  base_rate: number;
}

interface Props {
  allTests: TestOption[];
  selectedTests: TestOption[];
  onAdd: (test: TestOption) => void;
  onRemove: (testId: number) => void;
}

export const TestSearchAdd: React.FC<Props> = ({
  allTests,
  selectedTests,
  onAdd,
  onRemove,
}) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);

  const selectedIds = useMemo(() => new Set(selectedTests.map((t) => t.id)), [selectedTests]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? allTests.filter(
          (t) =>
            t.code.toLowerCase().includes(q) ||
            t.name.toLowerCase().includes(q) ||
            (t.category || '').toLowerCase().includes(q)
        )
      : allTests;
    return list.slice(0, 12);
  }, [allTests, query]);

  const handleSelect = (t: TestOption) => {
    if (selectedIds.has(t.id)) return;
    onAdd(t);
    setQuery('');
    setHi(0);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHi((prev) => Math.min(matches.length - 1, prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHi((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (matches[hi]) handleSelect(matches[hi]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div>
      <div style={{ position: 'relative' }}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={15} style={{ position: 'absolute', left: 10, color: 'var(--muted)' }} />
          <input
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 180)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setHi(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search test by code or name (↑↓ + Enter or click)..."
            style={{ width: '100%', paddingLeft: 32 }}
          />
        </div>
        {open && matches.length > 0 && (
          <div
            style={{
              position: 'absolute',
              top: '100%',
              left: 0,
              right: 0,
              background: 'var(--surface)',
              border: '1px solid var(--border2)',
              borderRadius: 6,
              marginTop: 4,
              maxHeight: 260,
              overflowY: 'auto',
              zIndex: 50,
              boxShadow: '0 8px 20px rgba(0,0,0,0.12)',
            }}
          >
            {matches.map((t, idx) => {
              const added = selectedIds.has(t.id);
              const active = idx === hi;
              return (
                <div
                  key={t.id}
                  onMouseDown={() => handleSelect(t)}
                  onMouseEnter={() => setHi(idx)}
                  style={{
                    padding: '8px 12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: added ? 'not-allowed' : 'pointer',
                    background: active ? 'var(--accent-bg)' : 'transparent',
                    opacity: added ? 0.6 : 1,
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <strong>{t.code}</strong> — {t.name}
                    {added && (
                      <span className="tag green" style={{ marginLeft: 8 }}>
                        Already added
                      </span>
                    )}
                  </div>
                  <div style={{ fontWeight: 600 }}>{formatMoney(t.base_rate)}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {selectedTests.length > 0 && (
        <table style={{ marginTop: 10 }}>
          <thead>
            <tr>
              <th>Code</th>
              <th>Test Name</th>
              <th>Sample Type</th>
              <th className="num-col">Rate</th>
              <th style={{ width: 60 }}></th>
            </tr>
          </thead>
          <tbody>
            {selectedTests.map((t) => (
              <tr key={t.id}>
                <td><strong>{t.code}</strong></td>
                <td>{t.name}</td>
                <td>{t.sample_type || 'Serum'}</td>
                <td className="num-col">{formatMoney(t.base_rate)}</td>
                <td>
                  <button
                    type="button"
                    className="small danger"
                    onClick={() => onRemove(t.id)}
                    title="Remove test"
                  >
                    <X size={13} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};
