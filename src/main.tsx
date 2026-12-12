import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { AuthProvider } from './lib/auth';
import App from './App';
import { registerSW } from 'virtual:pwa-register';
import './styles.css';
import './lib/install'; // vangt het installatie-event van de browser vroeg op
import { luisterNaarMeldingen } from './lib/push';

luisterNaarMeldingen();

// Beta-omgeving herkenbaar maken (zie deploy.yml: VITE_OMGEVING=beta)
if (import.meta.env.VITE_OMGEVING === 'beta') {
  document.title = 'Recepkes beta';
  document.documentElement.classList.add('beta');
  const badge = document.createElement('div');
  badge.className = 'beta-badge';
  badge.textContent = 'BETA';
  document.body.appendChild(badge);
}

// Nieuwe versie automatisch ophalen en herladen. Vooral nodig voor de app op het beginscherm,
// die vaak niet opnieuw opstart maar alleen weer naar voren komt.
const updateSW = registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return;
    const check = () => registration.update().catch(() => {});
    setInterval(check, 30 * 60 * 1000);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
  },
  onNeedRefresh() {
    updateSW(true);
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </HashRouter>
  </React.StrictMode>,
);
