import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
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

export default function App() {
  const { loading, session, household } = useAuth();

  if (!isConfigured) {
    return (
      <main className="page center">
        <h1>Chef Vijverweg</h1>
        <p>Supabase is nog niet ingesteld. Zie de README voor de stappen (VITE_SUPABASE_URL en VITE_SUPABASE_ANON_KEY).</p>
      </main>
    );
  }

  return (
    <Routes>
      {/* Gedeelde recepten zijn ook zonder account te bekijken */}
      <Route path="/gedeeld/:token" element={<SharedRecipe />} />
      <Route
        path="*"
        element={
          loading ? (
            <main className="page center">Laden…</main>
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

function Shell() {
  return (
    <div className="shell">
      <div className="content">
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
          <Route path="*" element={<Navigate to="/recepten" replace />} />
        </Routes>
      </div>
      <nav className="tabbar">
        <NavLink to="/recepten"><BookOpen />Recepten</NavLink>
        <NavLink to="/weekmenu"><CalendarDays />Weekmenu</NavLink>
        <NavLink to="/boodschappen"><ShoppingCart />Boodschappen</NavLink>
        <NavLink to="/ingredienten"><Carrot />Ingrediënten</NavLink>
        <NavLink to="/instellingen"><Menu />Meer</NavLink>
      </nav>
    </div>
  );
}
