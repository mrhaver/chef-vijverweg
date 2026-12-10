import { useEffect, useRef } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { BookOpen, CalendarDays, Carrot, Menu, ShoppingCart } from 'lucide-react';
import { useAuth } from './lib/auth';
import { isConfigured } from './lib/supabase';
import Login from './pages/Login';
import HouseholdSetup from './pages/HouseholdSetup';
import Recipes from './pages/Recipes';
import RecipeDetail from './pages/RecipeDetail';
import RecipeEdit from './pages/RecipeEdit';
import NewRecipe from './pages/NewRecipe';
import Ingredients from './pages/Ingredients';
import Shopping from './pages/Shopping';
import WeekMenu from './pages/WeekMenu';
import Settings from './pages/Settings';
import SharedRecipe from './pages/SharedRecipe';
import JoinInvite from './pages/JoinInvite';
import Admin from './pages/Admin';
import { loadCatalog } from './lib/catalog';
import { t } from './i18n';

export default function App() {
  const { loading, session, household } = useAuth();

  if (!isConfigured) {
    return (
      <main className="page center">
        <h1>Recepkes</h1>
        <p>{t('Supabase is nog niet ingesteld. Zie de README voor de stappen (VITE_SUPABASE_URL en VITE_SUPABASE_ANON_KEY).')}</p>
      </main>
    );
  }

  return (
    <Routes>
      {/* Gedeelde recepten zijn ook zonder account te bekijken */}
      <Route path="/gedeeld/:token" element={<SharedRecipe />} />
      <Route path="/meedoen/:code" element={<JoinInvite />} />
      <Route
        path="*"
        element={
          loading ? (
            <main className="page center">{t('Laden…')}</main>
          ) : !session ? (
            <Login />
          ) : !household ? (
            <HouseholdSetup />
          ) : (
            <Shell />
          )
        }
      />
    </Routes>
  );
}

/** Dieper de app in = van rechts inschuiven, terug = van links, tab wisselen = vervagen */
function useTransitionClass(path: string): string {
  const prev = useRef(path);
  const cls = useRef('page-fade');
  if (prev.current !== path) {
    const depth = (p: string) => p.split('/').filter(Boolean).length;
    const sameSection = prev.current.split('/')[1] === path.split('/')[1];
    cls.current = !sameSection ? 'page-fade' : depth(path) > depth(prev.current) ? 'page-forward' : 'page-back';
    prev.current = path;
  }
  return cls.current;
}

function Shell() {
  const { pathname } = useLocation();
  const transition = useTransitionClass(pathname);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    loadCatalog().catch(() => {}); // lukt het niet, dan blijft de laatst bekende lijst staan
  }, []);
  return (
    <div className="shell">
      <div className={`content ${transition}`} key={pathname}>
        <Routes>
          <Route path="/" element={<Navigate to="/recepten" replace />} />
          <Route path="/recepten" element={<Recipes />} />
          <Route path="/recepten/nieuw" element={<NewRecipe />} />
          <Route path="/recepten/:id" element={<RecipeDetail />} />
          <Route path="/recepten/:id/bewerken" element={<RecipeEdit />} />
          <Route path="/ingredienten" element={<Ingredients />} />
          <Route path="/boodschappen" element={<Shopping />} />
          <Route path="/weekmenu" element={<WeekMenu />} />
          <Route path="/instellingen" element={<Settings />} />
          <Route path="/beheer" element={<Admin />} />
          <Route path="*" element={<Navigate to="/recepten" replace />} />
        </Routes>
      </div>
      <nav className="tabbar">
        <NavLink to="/recepten" aria-label={t('Recepten')}><BookOpen /><span className="tab-label">{t('Recepten')}</span></NavLink>
        <NavLink to="/weekmenu" aria-label={t('Weekmenu')}><CalendarDays /><span className="tab-label">{t('Weekmenu')}</span></NavLink>
        <NavLink to="/boodschappen" aria-label={t('Boodschappen')}><ShoppingCart /><span className="tab-label">{t('Boodschappen')}</span></NavLink>
        <NavLink to="/ingredienten" aria-label={t('Ingrediënten')}><Carrot /><span className="tab-label">{t('Ingrediënten')}</span></NavLink>
        <NavLink to="/instellingen" aria-label={t('Meer')}><Menu /><span className="tab-label">{t('Meer')}</span></NavLink>
      </nav>
    </div>
  );
}
