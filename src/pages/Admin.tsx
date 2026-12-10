import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useCatalog } from '../lib/catalog';
import { useAsync } from '../lib/useAsync';
import {
  addItem, deleteCategory, deleteUnit, listHouseholds, listPlans, renameItem, reorder, setPlan,
  type AdminHousehold, type CatalogList, type Plan,
} from '../lib/admin';
import { t } from '../i18n';

/** Beheer van systeembrede zaken. Alleen zichtbaar voor beheerders; de database controleert het nogmaals. */
export default function Admin() {
  const { categories, units, isAdmin, loaded } = useCatalog();
  if (!loaded) return <main className="page center">{t('Laden…')}</main>;
  if (!isAdmin) return <Navigate to="/instellingen" replace />;
  return (
    <main className="page">
      <h1>{t('Beheer')}</h1>
      <p className="muted">{t('Deze lijsten gelden voor alle huishoudens. Hernoemen werkt meteen door in alle ingrediënten en boodschappenlijsten.')}</p>
      <ListEditor list="categories" title={t('Categorieën (afdelingen)')} items={categories} />
      <ListEditor list="units" title={t('Eenheden')} items={units.filter(Boolean)} />
      <Households />
    </main>
  );
}

function ListEditor({ list, title, items }: { list: CatalogList; title: string; items: string[] }) {
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function move(index: number, delta: number) {
    const next = [...items];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    return run(() => reorder(list, next));
  }

  function remove(name: string) {
    if (list === 'units') {
      if (!confirm(t('"{name}" weghalen? Recepten die deze eenheid al gebruiken, houden hem.', { name }))) return;
      return run(() => deleteUnit(name));
    }
    const target = items.includes('Overig') && name !== 'Overig' ? 'Overig' : items.find((c) => c !== name);
    if (!target) return;
    if (!confirm(t('"{name}" weghalen? Ingrediënten in deze categorie gaan naar "{target}".', { name, target }))) return;
    return run(() => deleteCategory(name, target));
  }

  function add(e: FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    return run(async () => {
      await addItem(list, newName, items.length + 1);
      setNewName('');
    });
  }

  return (
    <section className="card stack">
      <h2>{title}</h2>
      <ul className="plain admin-list">
        {items.map((name, i) => (
          <li key={name} className="row">
            <NameInput
              value={name}
              disabled={busy}
              onSave={(v) => run(() => renameItem(list, name, v))}
            />
            <button className="icon" disabled={busy || i === 0} aria-label={t('Omhoog')} onClick={() => move(i, -1)}><ArrowUp size={18} /></button>
            <button className="icon" disabled={busy || i === items.length - 1} aria-label={t('Omlaag')} onClick={() => move(i, 1)}><ArrowDown size={18} /></button>
            <button className="icon" disabled={busy || items.length < 2} aria-label={t('Verwijderen')} onClick={() => remove(name)}><Trash2 size={18} /></button>
          </li>
        ))}
      </ul>
      <form className="row" onSubmit={add}>
        <input className="grow" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t('Nieuwe naam')} aria-label={t('Nieuwe naam')} />
        <button disabled={busy || !newName.trim()}><Plus size={18} /> {t('Toevoegen')}</button>
      </form>
      {error && <p className="error">{error}</p>}
    </section>
  );
}

/** Naam bewerken; opslaan bij Enter of als je het veld verlaat. */
function NameInput({ value, disabled, onSave }: { value: string; disabled: boolean; onSave: (v: string) => void }) {
  const [text, setText] = useState(value);
  const save = () => {
    const v = text.trim();
    if (!v) setText(value);
    else if (v !== value) onSave(v);
  };
  return (
    <input
      className="grow"
      value={text}
      disabled={disabled}
      aria-label={t('Naam')}
      onChange={(e) => setText(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        if (e.key === 'Escape') setText(value);
      }}
    />
  );
}

function Households() {
  const { data, error, reload } = useAsync<[AdminHousehold[], Plan[]]>(() => Promise.all([listHouseholds(), listPlans()]));
  const [msg, setMsg] = useState<string | null>(null);

  async function changePlan(h: AdminHousehold, plan: string) {
    setMsg(null);
    try {
      await setPlan(h.id, plan);
      reload();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  return (
    <section className="card stack">
      <h2>{t('Huishoudens en abonnementen')}</h2>
      {error && <p className="error">{error}</p>}
      {msg && <p className="error">{msg}</p>}
      {!data && !error && <p className="muted">{t('Laden…')}</p>}
      <ul className="plain admin-list">
        {data?.[0].map((h) => (
          <li key={h.id} className="row between">
            <div className="grow">
              <strong>{h.name}</strong>
              <div className="muted small">
                {t('{members} leden · {recipes} recepten · {ai} AI-imports vandaag', { members: h.members, recipes: h.recipes, ai: h.ai_today })}
              </div>
            </div>
            <select className="small" value={h.plan} onChange={(e) => changePlan(h, e.target.value)} aria-label={t('Abonnement')}>
              {data[1].map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </li>
        ))}
      </ul>
    </section>
  );
}
