import React from 'react';

export const FlagBadge: React.FC<{ flag?: string | null }> = ({ flag }) => {
  if (!flag) return null;
  if (flag === 'CH' || flag === 'CL') {
    return (
      <span className="tag crit">
        {flag} — {flag === 'CH' ? 'Critical High' : 'Critical Low'}
      </span>
    );
  }
  if (flag === 'H') return <span className="tag red">H — High</span>;
  if (flag === 'L') return <span className="tag amber">L — Low</span>;
  return <span className="tag">{flag}</span>;
};
