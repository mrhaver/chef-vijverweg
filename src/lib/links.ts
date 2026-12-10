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
