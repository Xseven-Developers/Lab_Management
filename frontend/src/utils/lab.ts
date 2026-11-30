import * as XLSX from 'xlsx';

export function exportToXlsx(rows: any[], filename: string, sheetName = 'Sheet1') {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function formatMoney(n: number): string {
  return `Rs ${Number(n || 0).toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getDatePresetRange(preset: string): { from: string; to: string } {
  const today = new Date();
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  if (preset === 'Today') return { from: fmt(today), to: fmt(today) };
  if (preset === 'Yesterday') {
    const y = new Date(today);
    y.setDate(y.getDate() - 1);
    return { from: fmt(y), to: fmt(y) };
  }
  if (preset === 'Previous 7 Days') {
    const s = new Date(today);
    s.setDate(s.getDate() - 6);
    return { from: fmt(s), to: fmt(today) };
  }
  if (preset === 'This Month') {
    const s = new Date(today.getFullYear(), today.getMonth(), 1);
    return { from: fmt(s), to: fmt(today) };
  }
  if (preset === 'Previous Month') {
    const s = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const e = new Date(today.getFullYear(), today.getMonth(), 0);
    return { from: fmt(s), to: fmt(e) };
  }
  if (preset === 'This Year') {
    const s = new Date(today.getFullYear(), 0, 1);
    return { from: fmt(s), to: fmt(today) };
  }
  return { from: '', to: '' };
}

export function printSection(elementId: string) {
  const el = document.getElementById(elementId);
  if (!el) {
    window.print();
    return;
  }
  const existing = document.getElementById('print-portal');
  if (existing) existing.remove();
  const portal = document.createElement('div');
  portal.id = 'print-portal';
  const clone = el.cloneNode(true) as HTMLElement;
  clone.style.maxWidth = '100%';
  clone.style.margin = '0 auto';
  portal.appendChild(clone);
  document.body.appendChild(portal);
  document.body.classList.add('printing-section');
  window.print();
  setTimeout(() => {
    document.body.classList.remove('printing-section');
    portal.remove();
  }, 600);
}
