import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { pendingInvite } from '../lib/invite';
import { t } from '../i18n';
import { InstallButton } from '../components/Install';

export default function Login() {
  const invited = pendingInvite();
  const [mode, setMode] = useState<'in' | 'up'>(invited ? 'up' : 'in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { data, error } =
      mode === 'in'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.href.split('#')[0] } });
    setBusy(false);
    if (error) setMsg(error.message === 'Invalid login credentials' ? t('E-mail of wachtwoord klopt niet.') : error.message);
    else if (mode === 'up' && !data.session) setMsg(t('Check je e-mail om je account te bevestigen, en log daarna in.'));
  }

  return (
    <main className="page narrow">
      <div className="hero">
        <img src="icon.svg" alt="" width={88} height={88} />
        <h1>Recepkes</h1>
        <p className="muted">{t('Al je recepkes bij elkaar: met boodschappenlijst en weekmenu voor het hele huis.')}</p>
      </div>
      <div className="install-login">
        <InstallButton className="full" />
      </div>
      {invited && <p className="notice">{t('Je bent uitgenodigd voor een huishouden! Maak een account aan (of log in), dan sluit je daarna meteen aan.')}</p>}
      <form className="card stack" onSubmit={submit}>
        <label>
          {t('E-mail')}
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          {t('Wachtwoord')}
          <input
            type="password"
            autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
            minLength={6}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {msg && <p className="notice">{msg}</p>}
        <button className="primary" disabled={busy}>
          {mode === 'in' ? t('Inloggen') : t('Account aanmaken')}
        </button>
        <button type="button" className="link" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
          {mode === 'in' ? t('Nog geen account? Maak er een aan') : t('Ik heb al een account')}
        </button>
      </form>
    </main>
  );
}
