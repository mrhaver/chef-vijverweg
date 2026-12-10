/** Basisadres van de app, bv. https://app.recepkes.nl/ of https://beta-app.recepkes.nl/ */
export function appRoot(): string {
  return location.origin + location.pathname.replace(/[^/]*$/, '');
}

/** Deellink voor een recept: eigen pagina met linkvoorbeeld, die doorstuurt naar #/gedeeld/<token>. */
export function shareUrl(token: string): string {
  return `${appRoot()}recept/?t=${encodeURIComponent(token)}`;
}

/** Uitnodigingslink: eigen pagina met linkvoorbeeld, die doorstuurt naar #/meedoen/<code>. */
export function inviteUrl(code: string): string {
  return `${appRoot()}uitnodiging/?code=${encodeURIComponent(code)}`;
}

/**
 * Herkent een deel- of uitnodigingslink van Recepkes zelf (ook beta) en geeft de route in de app terug,
 * bv. "https://app.recepkes.nl/recept/?t=abc" → "/gedeeld/abc". Anders null.
 */
export function ownLinkRoute(text: string): string | null {
  const m = text.match(/https?:\/\/([a-z0-9.-]+)(\/[^\s<>"]*)/i);
  if (!m) return null;
  const host = m[1].toLowerCase();
  if (!/(^|\.)recepkes\.nl$/.test(host) && host !== (typeof location === 'undefined' ? '' : location.host)) return null;
  const path = m[2];
  const param = (name: string) => path.match(new RegExp(`[?&]${name}=([^&#\\s]+)`))?.[1];
  const hash = (route: string) => path.match(new RegExp(`#/${route}/([^/?#\\s]+)`))?.[1];
  const tok = /\/recept\/?\?/.test(path) ? param('t') : hash('gedeeld');
  if (tok) return `/gedeeld/${tok}`;
  const code = /\/uitnodiging\/?\?/.test(path) ? param('code') : hash('meedoen');
  if (code) return `/meedoen/${code}`;
  return null;
}
