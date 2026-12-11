import { useState, type FormEvent } from 'react';
import { KeyRound } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { t } from '../i18n';

/** Na de link uit de "wachtwoord vergeten"-mail: nieuw wachtwoord kiezen. */
export default function NewPassword() {
  const { endRecovery, session } = useAuth();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password !== again) return setMsg(t('De wachtwoorden zijn niet hetzelfde.'));
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setMsg(
        error.code === 'same_password'
          ? t('Kies een ander wachtwoord dan je oude.')
          : error.code === 'weak_password'
            ? t('Dit wachtwoord is te zwak. Kies er een van minstens 6 tekens.')
            : error.message,
      );
      return;
    }
    alert(t('Je wachtwoord is gewijzigd.'));
    endRecovery();
  }

  return (
    <main className="page narrow">
      <div className="hero">
        <img src="icon.svg" alt="" width={72} height={72} />
        <h1>{t('Nieuw wachtwoord')}</h1>
        <p className="muted">{t('Kies een nieuw wachtwoord voor {email}.', { email: session?.user.email ?? '' })}</p>
      </div>
      <form className="card stack" onSubmit={submit}>
        <label>
          {t('Nieuw wachtwoord')}
          <input type="password" autoComplete="new-password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label>
          {t('Nog een keer')}
          <input type="password" autoComplete="new-password" minLength={6} required value={again} onChange={(e) => setAgain(e.target.value)} />
        </label>
        {msg && <p className="notice">{msg}</p>}
        <button className="primary" disabled={busy}><KeyRound size={18} /> {t('Wachtwoord opslaan')}</button>
        <button type="button" className="link" onClick={endRecovery}>{t('Overslaan')}</button>
      </form>
    </main>
  );
}
