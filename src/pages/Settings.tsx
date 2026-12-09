import { LogOut, UserPlus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useAsync } from '../lib/useAsync';
import type { Member } from '../lib/types';

export default function Settings() {
  const { household, session, displayName } = useAuth();
  const { data: members } = useAsync<Member[]>(async () => {
    const { data, error } = await supabase.from('household_members').select('user_id,display_name');
    if (error) throw error;
    return data;
  });

  async function shareInvite() {
    const text = `Doe mee met ons huishouden "${household!.name}" in Chef Vijverweg! Maak een account aan op ${location.href.split('#')[0]} en gebruik code: ${household!.invite_code}`;
    if (navigator.share) await navigator.share({ text }).catch(() => {});
    else {
      await navigator.clipboard.writeText(text);
      alert('Uitnodiging gekopieerd');
    }
  }

  return (
    <main className="page">
      <h1>Meer</h1>
      <section className="card stack">
        <h2>Huishouden: {household!.name}</h2>
        <p>
          Uitnodigingscode: <strong className="code">{household!.invite_code}</strong>
        </p>
        <button onClick={shareInvite}><UserPlus size={18} /> Iemand uitnodigen</button>
        <h3>Leden</h3>
        <ul className="plain">
          {members?.map((m) => (
            <li key={m.user_id}>
              {m.display_name || 'Naamloos'} {m.user_id === session?.user.id && <span className="muted">(jij)</span>}
            </li>
          ))}
        </ul>
      </section>
      <section className="card stack">
        <p className="muted">
          Ingelogd als {displayName ?? ''} ({session?.user.email})
        </p>
        <button onClick={() => supabase.auth.signOut()}><LogOut size={18} /> Uitloggen</button>
      </section>
      <section className="card">
        <h3>Op je beginscherm zetten</h3>
        <p className="muted">
          iPhone: open in Safari → deelknop → "Zet op beginscherm". Android: Chrome-menu (⋮) → "App installeren".
        </p>
      </section>
    </main>
  );
}
