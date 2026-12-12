import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { clearPendingInvite, pendingInvite } from '../lib/invite';
import { t } from '../i18n';
import { uitloggen } from '../lib/push';

export default function HouseholdSetup() {
  const { refresh, error: loadError } = useAuth();
  const [name, setName] = useState('');
  const [householdName, setHouseholdName] = useState('');
  const [invited] = useState(() => Boolean(pendingInvite()));
  const [code, setCode] = useState(pendingInvite() ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(e: FormEvent, fn: 'create_household' | 'join_household') {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const args =
      fn === 'create_household'
        ? { p_name: householdName, p_display_name: name }
        : { p_code: code, p_display_name: name };
    const { error } = await supabase.rpc(fn, args);
    setBusy(false);
    if (error?.message.includes('duplicate key')) {
      // Je bent al lid van een huishouden: opnieuw laden in plaats van een foutmelding
      await refresh();
      setError(t('Je bent al lid van een huishouden. Lukt het niet om verder te gaan, zie de melding hieronder.'));
    } else if (error) setError(error.message);
    else {
      clearPendingInvite();
      await refresh();
    }
  }

  const createForm = (
    <form className="card stack" onSubmit={(e) => run(e, 'create_household')}>
      <h2>{t('Nieuw huishouden')}</h2>
      <label>
        {t('Naam huishouden')}
        <input required value={householdName} onChange={(e) => setHouseholdName(e.target.value)} placeholder={t('bv. Familie Jansen')} />
      </label>
      <button className={invited ? '' : 'primary'} disabled={busy || !name}>{t('Aanmaken')}</button>
    </form>
  );
  const joinForm = (
    <form className="card stack" onSubmit={(e) => run(e, 'join_household')}>
      <h2>{t('Aansluiten met code')}</h2>
      <label>
        {t('Uitnodigingscode')}
        <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder={t('bv. 3FA9C21B')} />
      </label>
      <button className={invited ? 'primary' : ''} disabled={busy || !name}>{t('Aansluiten')}</button>
    </form>
  );

  return (
    <main className="page narrow">
      <h1>{t('Welkom!')}</h1>
      <p className="muted">{t('Recepten, boodschappenlijst en weekmenu deel je met je huishouden.')}</p>
      <label className="card">
        {t('Jouw naam')}
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('bv. Frank')} />
      </label>

      {invited ? <>{joinForm}{createForm}</> : <>{createForm}{joinForm}</>}
      {error && <p className="error">{error}</p>}
      {loadError && <p className="error">{loadError}</p>}
      <button className="link" onClick={uitloggen}>{t('Uitloggen')}</button>
    </main>
  );
}
