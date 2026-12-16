/** Number and date formatting shared by the primitives. */

const trim = (n: number, digits: number) =>
  n
    .toFixed(digits)
    .replace(/\.0+$/, '')
    .replace(/(\.\d*?)0+$/, '$1');

/** 1234 → "1,234", 15300 → "15.3k", 2_400_000 → "2.4m", 1_250_000_000 → "1.25b". */
export function abbreviateGp(value: number): string {
  const n = Math.abs(value);
  const sign = value < 0 ? '−' : '';
  if (n >= 1_000_000_000) return `${sign}${trim(n / 1_000_000_000, 2)}b`;
  if (n >= 1_000_000) return `${sign}${trim(n / 1_000_000, n >= 100_000_000 ? 0 : 1)}m`;
  if (n >= 10_000) return `${sign}${trim(n / 1_000, n >= 100_000 ? 0 : 1)}k`;
  return `${sign}${Math.round(n).toLocaleString('en-GB')}`;
}

export const formatNumber = (n: number) => Math.round(n).toLocaleString('en-GB');

/** "14 Dec, 23:10" in the viewer's locale; the empty string for a bad date. */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(iso: string): string {
  // A bare date (2026-12-15) is a calendar day, not midnight UTC: parse it as local.
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00`) : new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** 0.123 → "12.3%"; signed: −0.2 → "−20.0%", 0.05 → "+5.0%". */
export function formatPercent(fraction: number, signed = false): string {
  const pct = Math.abs(fraction * 100).toFixed(1);
  if (!signed || Number(pct) === 0) return `${pct}%`;
  return `${fraction > 0 ? '+' : '−'}${pct}%`;
}
