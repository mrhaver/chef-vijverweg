import { Languages, LogOut, ShieldCheck, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCatalog } from '../lib/catalog';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useAsync } from '../lib/useAsync';
import { inviteUrl } from '../lib/links';
import type { Member } from '../lib/types';
import { getLang, LANGUAGES, setLang, t, type Lang } from '../i18n';

export default function Settings() {
  const { household, session, displayName } = useAuth();
  const { isAdmin } = useCatalog();
  const { data: members } = useAsync<Member[]>(async () => {
    const { data, error } = await supabase.from('household_members').select('user_id,display_name');
    if (error) throw error;
    return data;
  });

  async function shareInvite() {
    const url = inviteUrl(household!.invite_code);
    const text = t('Doe mee met ons huishouden "{name}" in Recepkes! Dan delen we recepten, de boodschappenlijst en het weekmenu. Je code is {code}.', {
      name: household!.name,
      code: household!.invite_code,
    });
    if (navigator.share) await navigator.share({ title: t('Uitnodiging voor Recepkes'), text, url }).catch(() => {});
    else {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      alert(t('Uitnodiging gekopieerd'));
    }
  }

  return (
    <main className="page">
      <h1>{t('Meer')}</h1>
      <section className="card stack">
        <h2>{t('Huishouden: {name}', { name: household!.name })}</h2>
        <p>
          {t('Uitnodigingscode')}: <strong className="code">{household!.invite_code}</strong>
        </p>
        <button onClick={shareInvite}><UserPlus size={18} /> {t('Iemand uitnodigen')}</button>
        <h3>{t('Leden')}</h3>
        <ul className="plain">
          {members?.map((m) => (
            <li key={m.user_id}>
              {m.display_name || t('Naamloos')} {m.user_id === session?.user.id && <span className="muted">{t('(jij)')}</span>}
            </li>
          ))}
        </ul>
      </section>
      <section className="card stack">
        <label className="field">
          <span className="field-label row"><Languages size={18} /> {t('Taal')}</span>
          <select value={getLang()} onChange={(e) => setLang(e.target.value as Lang)}>
            {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
        </label>
      </section>
      {isAdmin && (
        <section className="card stack">
          <Link className="button" to="/beheer"><ShieldCheck size={18} /> {t('Beheer')}</Link>
          <p className="muted small">{t('Categorieën, eenheden en abonnementen voor alle huishoudens.')}</p>
        </section>
      )}
      <section className="card stack">
        <p className="muted">
          {t('Ingelogd als {name} ({email})', { name: displayName ?? '', email: session?.user.email ?? '' })}
        </p>
        <button onClick={() => supabase.auth.signOut()}><LogOut size={18} /> {t('Uitloggen')}</button>
      </section>
      <section className="card">
        <h3>{t('Op je beginscherm zetten')}</h3>
        <p className="muted">
          {t('iPhone: open in Safari → deelknop → "Zet op beginscherm". Android: Chrome-menu (⋮) → "App installeren".')}
        </p>
      </section>
    </main>
  );
}
