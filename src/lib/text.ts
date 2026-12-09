/** Eerste letter een hoofdletter, de rest ongewijzigd: "kipfilet" → "Kipfilet", "ijsbergsla" → "IJsbergsla". */
export function capitalize(s: string): string {
  const t = s.trim();
  if (/^ij/i.test(t)) return 'IJ' + t.slice(2);
  return t ? t.charAt(0).toLocaleUpperCase('nl') + t.slice(1) : t;
}
