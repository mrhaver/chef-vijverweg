// Beheer: alles loopt via admin_*-functies in de database, die zelf controleren of je beheerder bent.
// Daardoor kan dit later zonder wijzigingen naar een losse beheersite.
import { supabase } from './supabase';
import { loadCatalog } from './catalog';
import { t } from '../i18n';

export type CatalogList = 'categories' | 'units';

export interface AdminHousehold {
  id: string;
  name: string;
  plan: string;
  created_at: string;
  members: number;
  recipes: number;
  ai_today: number;
}

export interface Plan {
  id: string;
  name: string;
}

async function rpc(fn: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
}

export async function addItem(list: CatalogList, name: string, position: number) {
  const { error } = await supabase.from(list).insert({ name: name.trim(), position });
  if (error) throw new Error(error.code === '23505' ? t('Bestaat al') : error.message);
  await loadCatalog();
}

export async function renameItem(list: CatalogList, oldName: string, newName: string) {
  await rpc(list === 'categories' ? 'admin_rename_category' : 'admin_rename_unit', { p_old: oldName, p_new: newName });
  await loadCatalog();
}

export async function deleteCategory(name: string, moveTo: string) {
  await rpc('admin_delete_category', { p_name: name, p_move_to: moveTo });
  await loadCatalog();
}

export async function deleteUnit(name: string) {
  const { error } = await supabase.from('units').delete().eq('name', name);
  if (error) throw new Error(error.message);
  await loadCatalog();
}

export async function reorder(list: CatalogList, names: string[]) {
  await rpc('admin_reorder', { p_table: list, p_names: names });
  await loadCatalog();
}

export async function listHouseholds(): Promise<AdminHousehold[]> {
  return (await rpc('admin_households', {})) ?? [];
}

export async function listPlans(): Promise<Plan[]> {
  const { data, error } = await supabase.from('plans').select('id,name').order('name');
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function setPlan(householdId: string, plan: string) {
  await rpc('admin_set_plan', { p_household: householdId, p_plan: plan });
}
