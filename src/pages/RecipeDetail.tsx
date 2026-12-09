import { shareText } from '../lib/share';
import { useState, type CSSProperties } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CalendarPlus, ChevronLeft, Link2Off, Pencil, Share2, ShoppingCart, Trash2 } from 'lucide-react';
import Stepper from '../components/Stepper';
import {
  addMeal,
  addRecipeToShopping,
  deleteRecipe,
  disableSharing,
  enableSharing,
  getRecipe,
  shareUrl,
} from '../lib/api';
import { useHouseholdId } from '../lib/auth';
import { toISODate } from '../lib/dates';
import { formatAmount, scaleQuantity } from '../lib/quantity';
import { useAsync } from '../lib/useAsync';

export default function RecipeDetail() {
  const { id } = useParams();
  const householdId = useHouseholdId();
  const navigate = useNavigate();
  const { data: recipe, error, setData } = useAsync(() => getRecipe(id!), [id]);
  const [servings, setServings] = useState<number | null>(null);
  const [planDay, setPlanDay] = useState(toISODate(new Date()));
  const [toast, setToast] = useState<string | null>(null);

  if (error) return <main className="page"><p className="error">{error}</p></main>;
  if (!recipe) return <main className="page"><p className="muted">Laden…</p></main>;

  const people = servings ?? recipe.servings;
  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 2500);
  };

  async function share() {
    const token = recipe!.share_token ?? (await enableSharing(recipe!.id));
    setData({ ...recipe!, share_token: token });
    const url = shareUrl(token);
    const text = shareText(recipe!);
    if (navigator.share) await navigator.share({ title: recipe!.title, text, url }).catch(() => {});
    else {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      flash('Link gekopieerd');
    }
  }

  async function stopSharing() {
    await disableSharing(recipe!.id);
    setData({ ...recipe!, share_token: null });
    flash('Deellink uitgezet');
  }

  return (
    <main className="page">
      <header className="row between">
        <button className="link" onClick={() => navigate(-1)}><ChevronLeft size={20} /> Terug</button>
        <Link to={`/recepten/${recipe.id}/bewerken`} className="button"><Pencil size={16} /> Bewerken</Link>
      </header>
      {recipe.image_url && <img className="hero-img" src={recipe.image_url} alt="" />}
      <h1>{recipe.title}</h1>
      {recipe.description && <p>{recipe.description}</p>}
      <p className="muted small">
        {recipe.prep_minutes ? `${recipe.prep_minutes} min · ` : ''}
        {recipe.tags.join(', ')}
        {recipe.source ? ` · Bron: ${recipe.source}` : ''}
      </p>

      <section style={{ '--i': 0 } as CSSProperties} className="stagger card">
        <div className="row between">
          <h2>Ingrediënten</h2>
          <Stepper value={people} onChange={setServings} />
        </div>
        <ul className="ingredients">
          {recipe.recipe_ingredients?.map((ri) => (
            <li key={ri.id}>
              <span className={servings != null ? 'amount bump' : 'amount'} key={people}>{formatAmount(scaleQuantity(ri.quantity, recipe.servings, people), ri.unit)}</span>
              <span>
                {ri.ingredient?.name}
                {ri.note && <span className="muted">, {ri.note}</span>}
              </span>
            </li>
          ))}
        </ul>
        <button
          className="primary full"
          onClick={async () => {
            await addRecipeToShopping(householdId, recipe, people);
            flash('Op de boodschappenlijst gezet');
          }}
        >
          <ShoppingCart size={18} /> Op boodschappenlijst ({people} pers.)
        </button>
      </section>

      <section style={{ '--i': 1 } as CSSProperties} className="stagger card">
        <h2>Bereiding</h2>
        <ol className="steps">
          {recipe.steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      </section>

      <section style={{ '--i': 2 } as CSSProperties} className="stagger card stack">
        <h2>Inplannen</h2>
        <div className="row plan-row">
          <input type="date" className="grow" value={planDay} onChange={(e) => setPlanDay(e.target.value)} aria-label="Datum" />
          <button
            onClick={async () => {
              await addMeal(householdId, planDay, recipe.id, people);
              flash('Toegevoegd aan weekmenu');
            }}
          >
            <CalendarPlus size={18} /> Plan in
          </button>
        </div>
      </section>

      <section style={{ '--i': 3 } as CSSProperties} className="stagger card stack">
        <h2>Delen</h2>
        <button onClick={share}><Share2 size={18} /> Deel recept via link</button>
        {recipe.share_token && (
          <>
            <p className="muted small break">{shareUrl(recipe.share_token)}</p>
            <button className="link" onClick={stopSharing}><Link2Off size={16} /> Deellink uitzetten</button>
          </>
        )}
      </section>

      <button
        className="danger full"
        onClick={async () => {
          if (confirm(`"${recipe.title}" verwijderen?`)) {
            await deleteRecipe(recipe.id);
            navigate('/recepten', { replace: true });
          }
        }}
      >
        <Trash2 size={18} /> Recept verwijderen
      </button>
      {toast && <div className="toast" key={toast}>{toast}</div>}
    </main>
  );
}
