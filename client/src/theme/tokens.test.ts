import { describe, expect, it } from 'vitest';
import css from './tokens.css?raw';
import { gold, stone } from './theme';

/** Every custom property in tokens.css, with var() references resolved to hex. */
const tokens: Record<string, string> = (() => {
  const raw: Record<string, string> = {};
  // Only the first :root block: later ones are media-query overrides.
  const root = css.slice(css.indexOf(':root {'), css.indexOf('\n}\n', css.indexOf(':root {')));
  for (const m of root.matchAll(/(--[\w-]+):\s*([^;]+);/g)) raw[m[1]!] = m[2]!.trim();
  const resolve = (v: string, depth = 0): string => {
    const ref = /^var\((--[\w-]+)\)$/.exec(v);
    if (!ref || depth > 5) return v;
    return resolve(raw[ref[1]!] ?? v, depth + 1);
  };
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, resolve(v)]));
})();

function luminance(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`Not a 6-digit hex colour: ${hex}`);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1]!.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio between two tokens. */
function contrast(a: string, b: string): number {
  const [x, y] = [luminance(tokens[a]!), luminance(tokens[b]!)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const SURFACES = ['--color-bg', '--color-surface-1', '--color-surface-2', '--color-surface-3'];
const STATUSES = ['success', 'warning', 'danger', 'info'];

/** Body-size text: must reach 4.5:1 on every surface it can sit on. */
const TEXT = [
  '--color-text',
  '--color-text-muted',
  '--color-accent',
  '--color-heading-2',
  ...STATUSES.map((s) => `--color-${s}-emphasis`),
];
/** Non-text marks (control outlines, focus ring, icons, progress fill): 3:1. */
const MARKS = [
  '--color-border',
  '--color-focus',
  '--color-accent-fill',
  ...STATUSES.map((s) => `--color-${s}`),
];

describe('design tokens', () => {
  it('resolve to hex colours', () => {
    for (const t of [...SURFACES, ...TEXT, ...MARKS])
      expect(tokens[t], t).toMatch(/^#[0-9a-f]{6}$/);
    expect(tokens['--color-bg']).toBe('#14110d');
  });

  it.each(TEXT.flatMap((t) => SURFACES.map((s) => [t, s] as const)))(
    'text %s on %s is at least 4.5:1',
    (text, surface) => {
      expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(MARKS.flatMap((t) => SURFACES.map((s) => [t, s] as const)))(
    'mark %s on %s is at least 3:1',
    (mark, surface) => {
      expect(contrast(mark, surface)).toBeGreaterThanOrEqual(3);
    },
  );

  it.each(STATUSES)('%s: text 4.5:1 and marks 3:1 on its own muted background', (s) => {
    expect(contrast(`--color-${s}-emphasis`, `--color-${s}-muted`)).toBeGreaterThanOrEqual(4.5);
    expect(contrast('--color-text', `--color-${s}-muted`)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(`--color-${s}`, `--color-${s}-muted`)).toBeGreaterThanOrEqual(3);
  });

  it('text on the accent fill (primary buttons, skip link) is at least 4.5:1', () => {
    expect(contrast('--color-on-accent', '--color-accent-fill')).toBeGreaterThanOrEqual(4.5);
  });

  it('surfaces step lighter with each layer', () => {
    const l = SURFACES.map((s) => luminance(tokens[s]!));
    expect([...l].sort((a, b) => a - b)).toEqual(l);
    expect(new Set(l).size).toBe(l.length);
  });

  it('the Mantine colour tuples mirror the base ramps', () => {
    stone.forEach((hex, i) => expect(tokens[`--stone-${i}`], `stone ${i}`).toBe(hex));
    gold.forEach((hex, i) => expect(tokens[`--gold-${i}`], `gold ${i}`).toBe(hex));
  });

  it('prints the ratios (run with --reporter verbose to read them)', () => {
    const rows = [...TEXT, ...MARKS, '--color-text-disabled'].map(
      (t) =>
        `${t.padEnd(26)} ${SURFACES.map((s) => contrast(t, s).toFixed(2).padStart(6)).join('')}`,
    );
    console.info(['token'.padEnd(26) + '     bg    s1    s2    s3', ...rows].join('\n'));
  });
});
