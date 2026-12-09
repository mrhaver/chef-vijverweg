import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getSharedRecipe, importSharedRecipe } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatAmount, scaleQuantity } from '../lib/quantity';
import { useAsync } from '../lib/useAsync';

export default function SharedRecipe() {
  const { token } = useParams();
  const { session, household } = useAuth();
  const navigate = useNavigate();
  const { data: recipe, error, loading } = useAsync(() => getSharedRecipe(token!), [token]);
  const [servings, setServings] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  if (loading) return <main className="page"><p className="muted">Laden…</p></main>;
  if (error || !recipe)
    return (
      <main className="page center">
        <p>Dit recept is niet (meer) gedeeld.</p>
        <Link to="/">Naar Chef Vijverweg</Link>
      </main>
    );

  const base = recipe.servings ?? 4;
  const people = servings ?? base;

  async function save() {
    try {
      const id = await importSharedRecipe(token!);
      navigate(`/recepten/${id}`);
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  return (
    <main className="page">
      <p className="muted small">Gedeeld via Chef Vijverweg</p>
      {recipe.image_url && <img className="hero-img" src={recipe.image_url} alt="" />}
      <h1>{recipe.title}</h1>
      {recipe.description && <p>{recipe.description}</p>}
      <section className="card">
        <div className="row between">
          <h2>Ingrediënten</h2>
          <div className="stepper">
            <button onClick={() => setServings(Math.max(1, people - 1))}>−</button>
            <span>{people} pers.</span>
            <button onClick={() => setServings(people + 1)}>+</button>
          </div>
        </div>
        <ul className="ingredients">
          {recipe.ingredients.map((ri, i) => (
            <li key={i}>
              <span className="amount">{formatAmount(scaleQuantity(ri.quantity, base, people), ri.unit)}</span>
              <span>
                {ri.name}
                {ri.note && <span className="muted">, {ri.note}</span>}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2>Bereiding</h2>
        <ol className="steps">
          {recipe.steps.map((s, i) => <li key={i}>{s}</li>)}
        </ol>
      </section>
      {session && household ? (
        <button className="primary full" onClick={save}>Bewaar in mijn recepten</button>
      ) : (
        <Link className="button primary full" to="/">Log in om dit recept te bewaren</Link>
      )}
      {msg && <p className="error">{msg}</p>}
    </main>
  );
}
