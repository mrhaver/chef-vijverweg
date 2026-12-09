import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';

export default function HouseholdSetup() {
  const { refresh, error: loadError } = useAuth();
  const [name, setName] = useState('');
  const [householdName, setHouseholdName] = useState('');
  const [code, setCode] = useState('');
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
      setError('Je bent al lid van een huishouden. Lukt het niet om verder te gaan, zie de melding hieronder.');
    } else if (error) setError(error.message);
    else await refresh();
  }

  return (
    <main className="page narrow">
      <h1>Welkom!</h1>
      <p className="muted">Recepten, boodschappenlijst en weekmenu deel je met je huishouden.</p>
      <label className="card">
        Jouw naam
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="bv. Frank" />
      </label>

      <form className="card stack" onSubmit={(e) => run(e, 'create_household')}>
        <h2>Nieuw huishouden</h2>
        <label>
          Naam huishouden
          <input required value={householdName} onChange={(e) => setHouseholdName(e.target.value)} placeholder="bv. Familie Jansen" />
        </label>
        <button className="primary" disabled={busy || !name}>Aanmaken</button>
      </form>

      <form className="card stack" onSubmit={(e) => run(e, 'join_household')}>
        <h2>Aansluiten met code</h2>
        <label>
          Uitnodigingscode
          <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="bv. 3FA9C21B" />
        </label>
        <button disabled={busy || !name}>Aansluiten</button>
      </form>
      {error && <p className="error">{error}</p>}
      {loadError && <p className="error">{loadError}</p>}
      <button className="link" onClick={() => supabase.auth.signOut()}>Uitloggen</button>
    </main>
  );
}
