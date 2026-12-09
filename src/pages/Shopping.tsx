import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { addShoppingItem, deleteShoppingItems, listIngredients, listShopping, setChecked } from '../lib/api';
import { useHouseholdId } from '../lib/auth';
import { formatAmount, parseQuantity } from '../lib/quantity';
import { supabase } from '../lib/supabase';
import { CATEGORIES, type ShoppingItem } from '../lib/types';
import { useAsync } from '../lib/useAsync';

export default function Shopping() {
  const householdId = useHouseholdId();
  const { data: items, error, reload, setData } = useAsync(listShopping);
  const { data: ingredients } = useAsync(listIngredients);
  const [text, setText] = useState('');

  // Live bijwerken als iemand anders in het huishouden iets afvinkt of toevoegt
  useEffect(() => {
    const ch = supabase
      .channel('shopping')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_items' }, () => reload())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [reload]);

  const groups = useMemo(() => {
    const open = (items ?? []).filter((i) => !i.checked);
    const map = new Map<string, ShoppingItem[]>();
    for (const i of open) map.set(i.category, [...(map.get(i.category) ?? []), i]);
    return [...map.entries()].sort(([a], [b]) => CATEGORIES.indexOf(a as never) - CATEGORIES.indexOf(b as never));
  }, [items]);
  const done = (items ?? []).filter((i) => i.checked);

  async function toggle(item: ShoppingItem) {
    setData((items ?? []).map((i) => (i.id === item.id ? { ...i, checked: !i.checked } : i)));
    await setChecked(item.id, !item.checked);
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    // "2 kg aardappels" → hoeveelheid 2, eenheid kg, naam aardappels
    const m = text.trim().match(/^([\d.,/½¼¾⅓⅔ ]+)?\s*([a-zA-Z]{1,6}\s)?\s*(.+)$/);
    if (!m) return;
    let quantity = m[1] ? parseQuantity(m[1]) : null;
    let unit: string | null = m[2]?.trim() ?? null;
    let name = m[3].trim();
    if (quantity == null) {
      unit = null;
      name = text.trim();
    } else if (unit && !['g', 'kg', 'ml', 'dl', 'l', 'el', 'tl', 'stuk', 'stuks', 'blik', 'pak', 'bos', 'zak', 'fles'].includes(unit.toLowerCase())) {
      name = `${unit} ${name}`;
      unit = null;
    }
    if (quantity === 0) quantity = null;
    const ing = ingredients?.find((i) => i.name.toLowerCase() === name.toLowerCase());
    await addShoppingItem(
      householdId,
      { ingredient_id: ing?.id ?? null, name: ing?.name ?? name, category: ing?.category ?? 'Overig', quantity, unit },
      [...(items ?? [])],
    );
    setText('');
    reload();
  }

  return (
    <main className="page">
      <h1>Boodschappen</h1>
      <form className="row" onSubmit={add}>
        <input className="grow" list="shop-ingredients" placeholder="bv. 2 kg aardappels" value={text} onChange={(e) => setText(e.target.value)} />
        <datalist id="shop-ingredients">
          {ingredients?.map((i) => <option key={i.id} value={i.name} />)}
        </datalist>
        <button className="primary" disabled={!text.trim()} aria-label="Toevoegen"><Plus size={20} /></button>
      </form>
      {error && <p className="error">{error}</p>}
      {items?.length === 0 && <p className="muted">De lijst is leeg. Voeg iets toe of zet een recept op de lijst.</p>}

      {groups.map(([cat, list]) => (
        <section key={cat}>
          <h3 className="cat">{cat}</h3>
          <ul className="list">
            {list.map((i) => (
              <li key={i.id}>
                <label className="check">
                  <input type="checkbox" checked={i.checked} onChange={() => toggle(i)} />
                  <span className="grow">{i.name}</span>
                  <span className="muted">{formatAmount(i.quantity, i.unit)}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {done.length > 0 && (
        <section>
          <div className="row between">
            <h3 className="cat">In het mandje ({done.length})</h3>
            <button
              className="link"
              onClick={async () => {
                await deleteShoppingItems(done.map((d) => d.id));
                reload();
              }}
            >
              Wissen
            </button>
          </div>
          <ul className="list done">
            {done.map((i) => (
              <li key={i.id}>
                <label className="check">
                  <input type="checkbox" checked onChange={() => toggle(i)} />
                  <span className="grow">{i.name}</span>
                  <span className="muted">{formatAmount(i.quantity, i.unit)}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
