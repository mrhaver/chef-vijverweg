import type { RecipeImporter } from './types';
import { manualImporter } from './manual';
import { photoImporter } from './photo';
import { urlImporter } from './url';

// Nieuwe importbronnen hier registreren, bv. urlImporter (schema.org/Recipe uitlezen),
// photoImporter (OCR) of textImporter (geplakte tekst opsplitsen).
export const importers: RecipeImporter[] = [photoImporter, urlImporter, manualImporter];

export type { RecipeDraft, DraftIngredient, RecipeImporter } from './types';
