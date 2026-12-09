// Hoeveelheden parsen, omrekenen naar ander aantal porties en mooi tonen.

const FRACTIONS: [number, string][] = [
  [0.25, '¼'],
  [1 / 3, '⅓'],
  [0.5, '½'],
  [2 / 3, '⅔'],
  [0.75, '¾'],
];

/** "1,5" → 1.5, "1/2" → 0.5, "1 1/2" → 1.5, "½" → 0.5, "" → null */
export function parseQuantity(input: string): number | null {
  let s = input.trim();
  if (!s) return null;
  for (const [v, ch] of FRACTIONS) s = s.replace(ch, ` ${v}`);
  s = s.replace(',', '.');
  const parts = s.split(/\s+/).filter(Boolean);
  let total = 0;
  for (const p of parts) {
    const frac = p.match(/^(\d+)\/(\d+)$/);
    if (frac) {
      if (Number(frac[2]) === 0) return null;
      total += Number(frac[1]) / Number(frac[2]);
    } else if (/^\d*\.?\d+$/.test(p)) {
      total += Number(p);
    } else {
      return null;
    }
  }
  return total;
}

export function scaleQuantity(q: number | null, fromServings: number, toServings: number): number | null {
  if (q == null) return null;
  if (!fromServings || fromServings <= 0) return q;
  return (q * toServings) / fromServings;
}

/** 1.5 → "1½", 0.333 → "⅓", 250 → "250", 12.345 → "12,3" */
export function formatQuantity(q: number | null): string {
  if (q == null) return '';
  const whole = Math.floor(q + 1e-9);
  const rest = q - whole;
  if (rest < 0.02) return String(whole);
  if (q < 10) {
    for (const [v, ch] of FRACTIONS) {
      if (Math.abs(rest - v) < 0.04) return (whole ? String(whole) : '') + ch;
    }
  }
  const rounded = q >= 100 ? Math.round(q) : Math.round(q * 10) / 10;
  return String(rounded).replace('.', ',');
}

export function formatAmount(q: number | null, unit: string | null): string {
  return [formatQuantity(q), unit ?? ''].filter(Boolean).join(' ');
}
