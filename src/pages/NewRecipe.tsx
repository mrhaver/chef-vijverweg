import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { importers, type RecipeDraft } from '../import';
import RecipeForm from '../components/RecipeForm';

/** Kies een importbron; nu alleen handmatig, later bv. link, foto of tekst. */
export default function NewRecipe() {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<RecipeDraft | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Met maar één bron direct het formulier openen
  useEffect(() => {
    if (importers.length === 1 && importers[0].input === 'none') importers[0].run().then(setDraft);
  }, []);

  if (draft) return <RecipeForm initial={draft} recipeId={null} onSaved={(id) => navigate(`/recepten/${id}`, { replace: true })} />;

  return (
    <main className="page">
      <h1>Nieuw recept</h1>
      <div className="stack">
        {importers.map((imp) => (
          <button
            key={imp.id}
            className="card option"
            onClick={() =>
              imp
                .run()
                .then(setDraft)
                .catch((e) => setError(e.message))
            }
          >
            <span className="big">{imp.icon}</span>
            <span>
              <strong>{imp.label}</strong>
              <br />
              <span className="muted small">{imp.description}</span>
            </span>
          </button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
    </main>
  );
}
