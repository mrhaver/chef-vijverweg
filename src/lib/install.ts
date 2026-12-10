import { useEffect, useState } from 'react';

/** "App installeren" (Android/Chrome): het event bewaren zodat een eigen knop het later kan tonen. */
type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

let deferred: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // geen eigen balkje van de browser, wij tonen een knop
    deferred = e as InstallEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installed = true;
    notify();
  });
}

const ua = () => navigator.userAgent;
export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(ua()) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** Ingebouwde browser van bv. Instagram of Facebook: daar kun je niets op je beginscherm zetten */
export const isInAppBrowser = () => /Instagram|FBAN|FBAV|FB_IAB|Line\//i.test(ua());
export const isAndroid = () => /android/i.test(ua());
export const isMobile = () => isIOS() || isAndroid();

/** Waar draait de app? Teksten en functies die maar op één soort apparaat werken, tonen we alleen daar. */
export type Platform = 'ios' | 'android' | 'desktop';
export const platform = (): Platform => (isIOS() ? 'ios' : isAndroid() ? 'android' : 'desktop');

export type InstallHow = 'prompt' | 'ios' | 'android' | 'inapp';

export function useInstall() {
  const [, rerender] = useState(0);
  useEffect(() => {
    const l = () => rerender((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  const how: InstallHow | null = installed || isStandalone()
    ? null
    : isInAppBrowser() ? 'inapp'
    : deferred ? 'prompt'
    : isIOS() ? 'ios'
    : isMobile() ? 'android'
    : null; // computer zonder installatieknop: niets tonen
  async function promptInstall(): Promise<boolean> {
    if (!deferred) return false;
    const e = deferred;
    deferred = null;
    await e.prompt();
    const { outcome } = await e.userChoice;
    if (outcome === 'accepted') installed = true;
    notify();
    return true;
  }
  return { how, promptInstall };
}

const LATER_KEY = 'recepkes-install-later';
const LATER_DAYS = 3;
export const installSnoozed = () => Number(localStorage.getItem(LATER_KEY) ?? 0) > Date.now();
export const snoozeInstall = () => localStorage.setItem(LATER_KEY, String(Date.now() + LATER_DAYS * 864e5));
