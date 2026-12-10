import { useNavigate, useParams } from 'react-router-dom';
import { getRecipe, recipeToDraft } from '../lib/api';
import { useAsync } from '../lib/useAsync';
import RecipeForm from '../components/RecipeForm';
import { t } from '../i18n';

export default function RecipeEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, error } = useAsync(() => getRecipe(id!), [id]);
  if (error) return <main className="page"><p className="error">{error}</p></main>;
  if (!data) return <main className="page"><p className="muted">{t('Laden…')}</p></main>;
  return <RecipeForm initial={recipeToDraft(data)} recipeId={data.id} onSaved={(rid) => navigate(`/recepten/${rid}`, { replace: true })} />;
}
