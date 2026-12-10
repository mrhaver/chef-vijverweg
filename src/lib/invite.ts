/** Uitnodigingscode uit een uitnodigingslink onthouden tot iemand is ingelogd en kan aanschuiven. */
const KEY = 'recepkes-uitnodiging';

export function savePendingInvite(code: string) {
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
  if (clean) localStorage.setItem(KEY, clean);
}

export function pendingInvite(): string | null {
  return localStorage.getItem(KEY);
}

export function clearPendingInvite() {
  localStorage.removeItem(KEY);
}
