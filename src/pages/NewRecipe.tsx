import { useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ScanText } from 'lucide-react';
import { importers, type RecipeDraft, type RecipeImporter } from '../import';
import RecipeForm from '../components/RecipeForm';
import { getAiQuota } from '../lib/api';
import { useAsync } from '../lib/useAsync';

/** Kies hoe je een recept toevoegt: van foto of zelf invoeren (later uit te breiden). */
export default function NewRecipe() {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<RecipeDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ fraction: number; label: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const pending = useRef<RecipeImporter | null>(null);
  const { data: quota } = useAsync(getAiQuota);

  async function start(imp: RecipeImporter, input?: File[]) {
    setError(null);
    try {
      if (imp.input === 'image') setProgress({ fraction: 0, label: 'Voorbereiden…' });
      const d = await imp.run(input, (fraction, label) => setProgress({ fraction, label }));
      setDraft(d);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setProgress(null);
    }
  }

  function choose(imp: RecipeImporter) {
    if (imp.input === 'image') {
      pending.current = imp;
      fileInput.current?.click();
    } else start(imp);
  }

  if (draft) return <RecipeForm initial={draft} recipeId={null} onSaved={(id) => navigate(`/recepten/${id}`, { replace: true })} />;

  return (
    <main className="page">
      <header className="row between">
        <button className="link" onClick={() => navigate(-1)}>
          <ChevronLeft size={20} /> Terug
        </button>
      </header>
      <h1>Nieuw recept</h1>

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          if (files.length && pending.current) start(pending.current, files);
        }}
      />

      {progress ? (
        <section className="card stack scan-progress" aria-live="polite">
          <ScanText size={36} className="scan-icon" />
          <strong>{progress.label}</strong>
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress.fraction * 100)}>
            <div style={{ width: `${Math.max(4, progress.fraction * 100)}%` }} />
          </div>
          <span className="muted small">De foto wordt alleen gelezen, niet bewaard.</span>
        </section>
      ) : (
        <div className="stack">
          {importers.map((imp, idx) => (
            <button key={imp.id} className="card option stagger" style={{ '--i': idx } as CSSProperties} onClick={() => choose(imp)}>
              <imp.icon className="big" size={32} />
              <span>
                <strong>{imp.label}</strong>
                <br />
                <span className="muted small">{imp.description}</span>
                {imp.id === 'photo' && quota && (
                  <>
                    <br />
                    <span className="quota small">
                      {quota.limit == null
                        ? 'Onbeperkt AI-foto’s'
                        : quota.remaining
                          ? `Nog ${quota.remaining} van ${quota.limit} AI-foto’s vandaag`
                          : 'AI-limiet voor vandaag bereikt, de tekst wordt op je telefoon gelezen'}
                    </span>
                  </>
                )}
              </span>
            </button>
          ))}
          <p className="muted small">
            Tip voor foto's: leg het boek plat, fotografeer recht van boven met goed licht. Staat het recept op twee pagina's? Kies dan beide foto's tegelijk.
          </p>
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </main>
  );
}
