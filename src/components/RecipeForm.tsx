import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Plus, X } from 'lucide-react';
import type { DraftIngredient, RecipeDraft } from '../import';
import { listIngredients, listTags, saveRecipe } from '../lib/api';
import TagInput from './TagInput';
import StepsEditor from './StepsEditor';
import { useHouseholdId } from '../lib/auth';
import { formatQuantity, parseQuantity } from '../lib/quantity';
import { CATEGORIES, UNITS } from '../lib/types';
import { useAsync } from '../lib/useAsync';

interface Props {
  initial: RecipeDraft;
  recipeId: string | null;
  onSaved: (id: string) => void;
}

type Line = DraftIngredient & { qtyText: string; key: number };
let nextKey = 1;
const toLine = ({ existing: _e, ...d }: DraftIngredient): Line => ({ ...d, qtyText: formatQuantity(d.quantity), key: nextKey++ });
const emptyLine = (): Line => toLine({ name: '', quantity: null, unit: '' });

export default function RecipeForm({ initial, recipeId, onSaved }: Props) {
  const householdId = useHouseholdId();
  const navigate = useNavigate();
  const { data: allIngredients } = useAsync(listIngredients);
  const [draft, setDraft] = useState<RecipeDraft>(initial);
  const { data: allTags } = useAsync(listTags);
  const [lines, setLines] = useState<Line[]>(initial.ingredients.length ? initial.ingredients.map(toLine) : [emptyLine()]);
  const [busy, setBusy] = useState(false);
  // Los tekstveld zodat je het getal helemaal kunt wissen tijdens het typen
  const [servingsText, setServingsText] = useState(String(initial.servings ?? 4));
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof RecipeDraft>(k: K, v: RecipeDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const setLine = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const known = (name: string) => allIngredients?.find((i) => i.name.toLowerCase() === name.trim().toLowerCase());

  function onIngredientName(key: number, name: string) {
    const k = known(name);
    setLine(key, { name, ...(k ? { category: k.category } : {}) });
    const line = lines.find((l) => l.key === key);
    if (k?.default_unit && line && !line.unit) setLine(key, { unit: k.default_unit });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    for (const l of lines) {
      if (l.qtyText.trim() && parseQuantity(l.qtyText) == null) {
        setError(`Hoeveelheid "${l.qtyText}" bij ${l.name || 'een ingrediënt'} begrijp ik niet. Gebruik bv. 250, 1,5 of 1/2.`);
        return;
      }
    }
    setBusy(true);
    setError(null);
    try {
      const id = await saveRecipe(
        householdId,
        recipeId,
        {
          ...draft,
          ingredients: lines.map(({ qtyText, key: _k, ...l }) => ({ ...l, quantity: parseQuantity(qtyText) })),
        },
        allIngredients ?? [],
      );
      onSaved(id);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <form className="stack" onSubmit={submit}>
        <header className="row between">
          <button type="button" className="link" onClick={() => navigate(-1)}>Annuleren</button>
          <button className="primary" disabled={busy || !draft.title.trim()}>
            {busy ? 'Opslaan…' : 'Opslaan'}
          </button>
        </header>
        <h1>{recipeId ? 'Recept bewerken' : 'Nieuw recept'}</h1>
        {(initial.notice || initial.rawText) && (
          <div className="notice stack">
            <span>{initial.notice ?? 'Ingevuld vanaf je foto. Controleer alles even: tekstherkenning maakt soms foutjes.'}</span>
            {initial.rawText && (
              <details>
                <summary>Herkende tekst bekijken</summary>
                <pre className="raw-text">{initial.rawText}</pre>
              </details>
            )}
          </div>
        )}

        <section className="card stack">
          <label>
            Titel
            <input required value={draft.title} onChange={(e) => set('title', e.target.value)} placeholder="bv. Pasta pesto met kip" />
          </label>
          <label>
            Korte omschrijving
            <textarea rows={2} value={draft.description ?? ''} onChange={(e) => set('description', e.target.value)} />
          </label>
          <div className="row">
            <label className="grow">
              Personen
              <input
                type="number"
                min={1}
                inputMode="numeric"
                value={servingsText}
                onChange={(e) => {
                  setServingsText(e.target.value);
                  const n = Math.round(Number(e.target.value));
                  if (n >= 1) set('servings', n);
                }}
                onBlur={() => setServingsText(String(draft.servings ?? 4))}
              />
            </label>
            <label className="grow">
              Bereidingstijd (min)
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={draft.prep_minutes ?? ''}
                onChange={(e) => set('prep_minutes', e.target.value ? Number(e.target.value) : null)}
              />
            </label>
          </div>
          <div className="field">
            <span className="field-label">Labels</span>
            <TagInput value={draft.tags ?? []} onChange={(t) => set('tags', t)} suggestions={allTags ?? []} placeholder="bv. pasta (Enter om toe te voegen)" />
          </div>
        </section>

        <section className="card stack">
          <h2>Ingrediënten</h2>
          <datalist id="ingredient-names">
            {allIngredients?.map((i) => <option key={i.id} value={i.name} />)}
          </datalist>
          <datalist id="units">
            {UNITS.filter(Boolean).map((u) => <option key={u} value={u} />)}
          </datalist>
          {lines.map((l) => (
            <div key={l.key} className="ing-line">
              <div className="row">
                <input className="grow" list="ingredient-names" placeholder="Ingrediënt" value={l.name} onChange={(e) => onIngredientName(l.key, e.target.value)} aria-label="Ingrediënt" />
                <button type="button" className="icon" aria-label="Verwijderen" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                  <X size={18} />
                </button>
              </div>
              <div className="row">
                <input className="qty small" inputMode="decimal" placeholder="250" value={l.qtyText} onChange={(e) => setLine(l.key, { qtyText: e.target.value })} aria-label="Hoeveelheid" />
                <input className="unit small" list="units" placeholder="g" value={l.unit ?? ''} onChange={(e) => setLine(l.key, { unit: e.target.value })} aria-label="Eenheid" />
                <input className="grow small" placeholder="Opmerking" value={l.note ?? ''} onChange={(e) => setLine(l.key, { note: e.target.value })} aria-label="Opmerking" />
              </div>
              {l.name.trim() && known(l.name) && (
                <span className="known-ing"><Check size={14} /> Staat al in je ingrediëntenlijst</span>
              )}
              {l.name.trim() && !known(l.name) && (
                <label className="new-ing">
                  Nieuw ingrediënt, afdeling:
                  <select className="small" value={l.category ?? 'Overig'} onChange={(e) => setLine(l.key, { category: e.target.value })}>
                    {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </label>
              )}
            </div>
          ))}
          <button type="button" onClick={() => setLines((ls) => [...ls, emptyLine()])}><Plus size={18} /> Ingrediënt</button>
        </section>

        <section className="card stack">
          <h2>Bereiding</h2>
          <StepsEditor value={draft.steps} onChange={(steps) => set('steps', steps)} />
        </section>

        <section className="card stack">
          <h2>Extra</h2>
          <label>
            Bron
            <input value={draft.source ?? ''} onChange={(e) => set('source', e.target.value)} placeholder="bv. Boek 'Koken met Oma', p. 12 of een link" />
          </label>
          <label>
            Link naar foto (optioneel)
            <input type="url" value={draft.image_url ?? ''} onChange={(e) => set('image_url', e.target.value)} placeholder="https://…" />
          </label>
        </section>
        {error && <p className="error">{error}</p>}
        <button className="primary full" disabled={busy || !draft.title.trim()}>Opslaan</button>
      </form>
    </main>
  );
}
