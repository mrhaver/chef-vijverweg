/** Haalt alle vertaalsleutels uit broncode: t('…'), t("…") en plural(n, '…', '…'). Gebruikt door de test. */
export function extractKeys(source: string): string[] {
  const keys: string[] = [];
  const str = String.raw`'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"`;
  const unescape = (s: string) => s.replace(/\\(.)/g, '$1');
  for (const m of source.matchAll(new RegExp(String.raw`\bt\(\s*(?:${str})`, 'g'))) keys.push(unescape(m[1] ?? m[2]));
  for (const m of source.matchAll(new RegExp(String.raw`\bplural\([^,]+,\s*(?:${str})\s*,\s*(?:${str})`, 'g'))) {
    keys.push(unescape(m[1] ?? m[2]), unescape(m[3] ?? m[4]));
  }
  return keys;
}
