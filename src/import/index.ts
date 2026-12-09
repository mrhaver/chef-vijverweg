import type { RecipeImporter } from './types';
import { manualImporter } from './manual';
import { photoImporter } from './photo';

// Nieuwe importbronnen hier registreren, bv. urlImporter (schema.org/Recipe uitlezen),
// photoImporter (OCR) of textImporter (geplakte tekst opsplitsen).
export const importers: RecipeImporter[] = [photoImporter, manualImporter];

export type { RecipeDraft, DraftIngredient, RecipeImporter } from './types';
