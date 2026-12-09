import { PencilLine } from 'lucide-react';
import type { RecipeImporter } from './types';

export const manualImporter: RecipeImporter = {
  id: 'manual',
  label: 'Zelf invoeren',
  description: 'Typ titel, ingrediënten en stappen over uit een boek, foto of website.',
  icon: PencilLine,
  input: 'none',
  async run() {
    return { title: '', servings: 4, steps: [''], ingredients: [] };
  },
};
