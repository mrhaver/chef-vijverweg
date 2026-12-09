import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { AiQuota } from '../lib/api';
import type { RecipeDraft } from './types';

/** Fout van de AI-functie; `code` zegt of we terug moeten vallen op tekstherkenning. */
export class AiImportError extends Error {
  constructor(message: string, public code: 'limit' | 'no_recipe' | 'unavailable' | 'ai_error') {
    super(message);
  }
}

/** Foto verkleinen naar max 1568px (meer helpt de AI niet) en als JPEG base64 teruggeven. */
async function toJpegBase64(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 1568 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
}

interface AiIngredient {
  existing_ingredient_id: string | null;
  name: string;
  quantity: number | null;
  unit: string;
  note: string | null;
  category: string;
}

interface AiResponse {
  recipe: {
    title: string;
    description: string | null;
    servings: number | null;
    prep_minutes: number | null;
    tags: string[];
    ingredients: AiIngredient[];
    steps: string[];
  };
  quota: AiQuota | null;
}

export async function aiRecipeFromPhotos(
  files: File[],
  onProgress?: (fraction: number, label: string) => void,
): Promise<{ draft: RecipeDraft; quota: AiQuota | null }> {
  onProgress?.(0.1, "Foto's voorbereiden…");
  const images = await Promise.all(files.slice(0, 4).map(async (f) => ({ media_type: 'image/jpeg', data: await toJpegBase64(f) })));

  onProgress?.(0.3, 'AI leest het recept…');
  // Voortgang langzaam laten oplopen terwijl we wachten
  let fake = 0.3;
  const timer = setInterval(() => onProgress?.((fake = Math.min(0.92, fake + (0.95 - fake) * 0.08)), 'AI leest het recept…'), 400);
  try {
    const { data, error } = await supabase.functions.invoke<AiResponse>('recipe-from-photo', { body: { images } });
    if (error) {
      if (error instanceof FunctionsHttpError) {
        const body = await error.context.json().catch(() => null);
        const code = body?.code === 'limit' || body?.code === 'no_recipe' ? body.code : 'ai_error';
        throw new AiImportError(body?.error ?? 'De AI gaf een fout.', code);
      }
      throw new AiImportError('De AI-functie is niet bereikbaar.', 'unavailable');
    }
    if (!data?.recipe) throw new AiImportError('Leeg antwoord van de AI.', 'ai_error');
    onProgress?.(1, 'Klaar');
    const r = data.recipe;
    return {
      quota: data.quota,
      draft: {
        title: r.title,
        description: r.description ?? undefined,
        servings: r.servings ?? undefined,
        prep_minutes: r.prep_minutes,
        tags: r.tags,
        steps: r.steps,
        ingredients: r.ingredients.map((i) => ({
          name: i.name,
          quantity: i.quantity,
          unit: i.unit,
          note: i.note,
          category: i.category,
          existing: Boolean(i.existing_ingredient_id) || undefined,
        })),
      },
    };
  } finally {
    clearInterval(timer);
  }
}
