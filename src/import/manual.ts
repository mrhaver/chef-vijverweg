import { PencilLine } from 'lucide-react';
import type { RecipeImporter } from './types';
import { t } from '../i18n';

export const manualImporter: RecipeImporter = {
  id: 'manual',
  label: t('Zelf invoeren'),
  description: t('Typ titel, ingrediënten en stappen over uit een boek, foto of website.'),
  icon: PencilLine,
  input: 'none',
  async run() {
    return { title: '', servings: 4, steps: [''], ingredients: [] };
  },
};
