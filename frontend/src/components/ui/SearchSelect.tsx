import React, { useState, useRef, useEffect } from 'react';

export interface SearchOption {
  value: string;
  label: string;
  sub?: string;
}

interface Props {
  options: SearchOption[];
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  emptyLabel?: string;
  style?: React.CSSProperties;
}

export const SearchSelect: React.FC<Props> = ({
  options,
  value,
  onChange,
  placeholder = 'Type to search...',
  emptyLabel = '— Select —',
  style,
}) => {
  const selected = options.find((o) => o.value === value);
  const [query, setQuery] = useState(selected ? selected.label : '');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sel = options.find((o) => o.value === value);
    setQuery(sel ? sel.label : '');
  }, [value, options]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        const sel = options.find((o) => o.value === value);
        setQuery(sel ? sel.label : '');
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [value, options]);

  const filtered = options.filter((o) => {
    const q = query.trim().toLowerCase();
    if (!q || (selected && q === selected.label.toLowerCase())) return true;
    return o.label.toLowerCase().includes(q) || (o.sub || '').toLowerCase().includes(q);
  });

  return (
    <div ref={wrapRef} style={{ position: 'relative', ...style }}>
      <input
        type="text"
        value={query}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          if (!e.target.value.trim()) onChange('');
        }}
        style={{ width: '100%' }}
      />
      {open && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            maxHeight: 220,
            overflowY: 'auto',
            background: 'var(--surface)',
            border: '1px solid var(--border2)',
            borderRadius: 6,
            marginTop: 3,
            zIndex: 90,
            boxShadow: '0 8px 20px rgba(0,0,0,0.15)',
          }}
        >
          <div
            onMouseDown={() => {
              onChange('');
              setQuery('');
              setOpen(false);
            }}
            style={{ padding: '7px 10px', cursor: 'pointer', fontSize: 12, color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}
          >
            {emptyLabel}
          </div>
          {filtered.length === 0 ? (
            <div style={{ padding: '8px 10px', fontSize: 12, color: 'var(--muted)' }}>No matches</div>
          ) : (
            filtered.slice(0, 40).map((o) => (
              <div
                key={o.value}
                onMouseDown={() => {
                  onChange(o.value);
                  setQuery(o.label);
                  setOpen(false);
                }}
                style={{
                  padding: '7px 10px',
                  cursor: 'pointer',
                  fontSize: 12.5,
                  borderBottom: '1px solid var(--border)',
                  background: o.value === value ? 'var(--accent-bg)' : 'transparent',
                }}
              >
                <strong>{o.label}</strong>
                {o.sub && <span style={{ fontSize: 11, color: 'var(--muted)', marginLeft: 6 }}>{o.sub}</span>}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
