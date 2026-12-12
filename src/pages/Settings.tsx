import { ChevronRight, Download, Home, Languages, LayoutGrid, LogOut, Mic, ShieldCheck, UserPlus } from 'lucide-react';
import { Kaart } from '../components/Kaart';
import { Link } from 'react-router-dom';
import { useCatalog } from '../lib/catalog';
import { MAX_NAV, NAV_ITEMS, setNav, useNav } from '../lib/nav';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useAsync } from '../lib/useAsync';
import { getAiQuota } from '../lib/api';
import { inviteUrl } from '../lib/links';
import type { Member } from '../lib/types';
import { getLang, LANGUAGES, setLang, t, type Lang } from '../i18n';
import { isStandalone, platform } from '../lib/install';
import { InstallButton } from '../components/Install';
import { Meldingen } from '../components/Meldingen';
import { uitloggen } from '../lib/push';

export default function Settings() {
  const { household, session, displayName } = useAuth();
  const { isAdmin } = useCatalog();
  const { data: quota } = useAsync(getAiQuota);
  const nav = useNav();
  const device = platform();
  const inNav = (id: string) => nav.some((n) => n.id === id);
  const toggleNav = (id: (typeof NAV_ITEMS)[number]['id']) =>
    setNav(inNav(id) ? nav.map((n) => n.id).filter((x) => x !== id) : [...nav.map((n) => n.id), id]);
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
      {NAV_ITEMS.some((i) => !inNav(i.id)) && (
        <section>
          <ul className="list">
            {NAV_ITEMS.filter((i) => !inNav(i.id)).map((i) => (
              <li key={i.id}>
                <Link className="list-link" to={i.path}>
                  <span className="row"><i.icon size={20} /> {i.label()}</span>
                  <ChevronRight size={18} className="muted" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Kaart id="huishouden" standaardOpen titel={<><Home size={18} /> {t('Huishouden: {name}', { name: household!.name })}</>}>
        <div className="info-rows">
          <p>{t('Uitnodigingscode')}: <strong className="code">{household!.invite_code}</strong></p>
          {quota && <p>{t('Abonnement')}: <strong>{quota.plan_name}</strong> <Link to="/abonnement" className="small">{t('Bekijken')}</Link></p>}
        </div>
        <button onClick={shareInvite}><UserPlus size={18} /> {t('Iemand uitnodigen')}</button>
        <h3>{t('Leden')}</h3>
        <ul className="plain">
          {members?.map((m) => (
            <li key={m.user_id}>
              {m.display_name || t('Naamloos')} {m.user_id === session?.user.id && <span className="muted">{t('(jij)')}</span>}
            </li>
          ))}
        </ul>
      </Kaart>
      {device === 'ios' && (
        <section>
          <ul className="list">
            <li>
              <Link className="list-link" to="/koppelingen">
                <span className="row"><Mic size={20} /> {t('Koppelingen (Siri)')}</span>
                <ChevronRight size={18} className="muted" />
              </Link>
            </li>
          </ul>
        </section>
      )}
      <Kaart id="taal" titel={<><Languages size={18} /> {t('Taal')}</>} extra={LANGUAGES.find((l) => l.id === getLang())?.label}>
        <label className="field">
          <select aria-label={t('Taal')} value={getLang()} onChange={(e) => setLang(e.target.value as Lang)}>
            {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
        </label>
      </Kaart>
      <Meldingen />
      <Kaart id="menu" titel={<><LayoutGrid size={18} /> {t('Menu onderaan')}</>}>
        <p className="muted small">{t('Kies wat je onderin wilt zien (hooguit {n}). De rest vind je hier onder Meer.', { n: MAX_NAV })}</p>
        {NAV_ITEMS.map((i) => (
          <label key={i.id} className="row check-row">
            <input
              type="checkbox"
              checked={inNav(i.id)}
              disabled={(!inNav(i.id) && nav.length >= MAX_NAV) || (inNav(i.id) && nav.length === 1)}
              onChange={() => toggleNav(i.id)}
            />
            <i.icon size={18} /> {i.label()}
          </label>
        ))}
      </Kaart>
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
        <button onClick={uitloggen}><LogOut size={18} /> {t('Uitloggen')}</button>
      </section>
      {!isStandalone() && (
        <Kaart id="installeren" titel={<><Download size={18} /> {device === 'desktop' ? t('Als app installeren') : t('Op je beginscherm zetten')}</>}>
          <p className="muted">
            {device === 'ios'
              ? t('Open Recepkes in Safari, tik op de deelknop en kies "Zet op beginscherm".')
              : device === 'android'
                ? t('Open het Chrome-menu (⋮) en kies "App installeren".')
                : t('Chrome of Edge: klik op het installeer-icoon rechts in de adresbalk. Safari op de Mac: Archief → "Voeg toe aan Dock".')}
          </p>
          <InstallButton />
        </Kaart>
      )}
    </main>
  );
}
