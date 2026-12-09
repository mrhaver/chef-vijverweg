import type { RecipeImporter } from './types';
import { manualImporter } from './manual';

// Nieuwe importbronnen hier registreren, bv. urlImporter (schema.org/Recipe uitlezen),
// photoImporter (OCR) of textImporter (geplakte tekst opsplitsen).
export const importers: RecipeImporter[] = [manualImporter];

export type { RecipeDraft, DraftIngredient, RecipeImporter } from './types';
