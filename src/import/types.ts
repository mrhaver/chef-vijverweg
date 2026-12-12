import type { LucideIcon } from 'lucide-react';

// Uitbreidbaar importsysteem.
// Elke importbron (handmatig, website-link, foto, geplakte tekst, ...) levert een RecipeDraft op.
// Die draft wordt in het receptformulier geopend, zodat je altijd nog kunt controleren voor je opslaat.

export interface DraftIngredient {
  name: string;           // wordt gekoppeld aan (of toegevoegd aan) de ingrediëntenlijst
  quantity: number | null;
  unit: string | null;
  note?: string | null;
  category?: string;
  /** true als het ingrediënt al in de lijst van het huishouden staat */
  existing?: boolean;
}

export interface ImageOption {
  url: string;
  thumb: string;
  photographer: string;
}

export interface RecipeDraft {
  title: string;
  description?: string;
  servings?: number;
  prep_minutes?: number | null;
  steps: string[];
  tags?: string[];
  source?: string;
  image_url?: string;
  /** Maker van de foto ("Naam / Pexels" of "AI"); vervalt als je de link aanpast */
  image_credit?: string | null;
  /** Andere foto's om uit te kiezen (Pexels), bv. als de bron zelf geen foto had */
  image_options?: ImageOption[];
  ingredients: DraftIngredient[];
  /** Herkende ruwe tekst, om naast het formulier te tonen */
  rawText?: string;
  /** Uitleg boven het formulier, bv. hoe het recept is ingelezen */
  notice?: string;
}

export interface RecipeImporter {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  /** 'none' = direct naar leeg formulier; 'url' / 'text' / 'image' = eerst invoer vragen */
  input: 'none' | 'url' | 'text' | 'image';
  run(input?: string | File | File[], onProgress?: (fraction: number, label: string) => void): Promise<RecipeDraft>;
}
