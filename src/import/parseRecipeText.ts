import type { DraftIngredient, RecipeDraft } from './types';
import { parseQuantity } from '../lib/quantity';

// Zet ruwe tekst (uit tekstherkenning of geplakt) om naar een receptopzet.
// Werkt met kopjes als "Ingrediënten" / "Bereiding", en valt zonder kopjes terug op slim raden.

const INGREDIENT_HEADING =
  /^(ingredi[eëé]+nten|ingredients|benodigdheden|wat heb je nodig|je hebt nodig|nodig|boodschappen(lijst)?)\b[\s:]*/i;
const STEPS_HEADING =
  /^(bereiding(swijze)?|werkwijze|zo maak je (het|dit)|instructies|methode|aan de slag|zo doe je het|zo maak je|preparation|method|directions)\b[\s:]*/i;
const OTHER_HEADING = /^(tip|tips|variatie|serveertip|voedingswaarde|per portie|nb|let op)\b[\s:]*/i;

const UNIT_ALIASES: [RegExp, string][] = [
  [/^(gram|grams|gr|g)\.?$/i, 'g'],
  [/^(kilo|kilogram|kg)\.?$/i, 'kg'],
  [/^(milliliter|ml)\.?$/i, 'ml'],
  [/^(centiliter|cl)\.?$/i, 'cl'],
  [/^(deciliter|dl)\.?$/i, 'dl'],
  [/^(liter|l)\.?$/i, 'l'],
  [/^(eetlepels?|el|eetl)\.?$/i, 'el'],
  [/^(theelepels?|tl|theel)\.?$/i, 'tl'],
  [/^(stuks?|st)\.?$/i, 'stuk'],
  [/^(tenen|teentjes?|teen)$/i, 'teen'],
  [/^(blikken|blikjes?|blik)$/i, 'blik'],
  [/^(pakken|pakjes?|pak)$/i, 'pak'],
  [/^(bossen|bosjes?|bos)$/i, 'bos'],
  [/^(snufjes?|snuf)$/i, 'snufje'],
  [/^(scheutjes?|scheut)$/i, 'scheutje'],
  [/^(takjes?)$/i, 'takje'],
  [/^(plakken|plakjes?|plak)$/i, 'plak'],
  [/^(zakken|zakjes?|zak)$/i, 'zak'],
  [/^(kopjes?|kop|cups?)$/i, 'kopje'],
  [/^(handjes?|handvol|hand)$/i, 'handvol'],
  [/^(potten|potjes?|pot)$/i, 'pot'],
  [/^(flessen|flesjes?|fles)$/i, 'fles'],
  [/^(blaadjes?|blad)$/i, 'blaadje'],
  [/^(stengels?)$/i, 'stengel'],
];

/** "gram" → "g", "eetlepels" → "el" enz.; null als het geen bekende eenheid is */
export function normalizeUnit(word: string): string | null {
  for (const [re, unit] of UNIT_ALIASES) if (re.test(word.trim())) return unit;
  return null;
}

/** Veelvoorkomende tekstherkenningsfouten rechtzetten */
function cleanLine(line: string): string {
  return line
    .replace(/[|]/g, 'l')
    .replace(/\bl\/2\b/g, '1/2')
    .replace(/\bl\/4\b/g, '1/4')
    .replace(/\s+/g, ' ')
    .trim();
}

const BULLET = /^\s*([•·*\-–—▢□○●◦o]|\[\s?\])\s+/;
const NUMBERED = /^\s*(stap\s*)?(\d{1,2})\s*(?:[.):]\s*|,\s+)(?=[^\d\s])/i; // "3, Doe" = misgelezen "3." maar "1,5 l" niet
const QTY_START = /^(ca\.?\s*|circa\s*|±\s*)?(\d+[.,]?\d*\s*[-–]\s*\d+[.,]?\d*|\d+\s+\d\/\d|\d+\/\d+|\d*[½¼¾⅓⅔]|\d+[.,]?\d*)(?=\s|[a-zA-Z]|$)/;

/** "200 g bloem, gezeefd" → { quantity: 200, unit: 'g', name: 'Bloem', note: 'gezeefd' } */
export function parseIngredientLine(raw: string): DraftIngredient | null {
  let line = cleanLine(raw).replace(BULLET, '').trim();
  if (!line || line.length > 90) return null;

  let quantity: number | null = null;
  let unit: string | null = null;

  const q = line.match(QTY_START);
  if (q) {
    let qtyText = q[2];
    const range = qtyText.match(/^(\d+[.,]?\d*)\s*[-–]\s*\d+/);
    if (range) qtyText = range[1]; // "2-3" → 2
    qtyText = qtyText.replace(/(\d)([½¼¾⅓⅔])/, '$1 $2');
    quantity = parseQuantity(qtyText);
    line = line.slice(q[0].length).trim();
  }

  // Eenheid: los woord ("200 gram") of vastgeplakt ("200g")
  const u = line.match(/^([a-zA-Zé]+\.?)(\s+|$)/);
  if (u) {
    const norm = normalizeUnit(u[1]);
    // Zonder getal alleen 'vage' eenheden: "snufje zout", "handvol rucola"
    const vague = ['snufje', 'scheutje', 'handvol', 'takje', 'blaadje'].includes(norm ?? '');
    if (norm && (quantity != null || vague) && line.length > u[0].length) {
      unit = norm;
      line = line.slice(u[0].length).trim();
    }
  }
  line = line.replace(/^(van de|van|aan)\s+/i, '');

  // Opmerking: tussen haakjes of na een komma
  let note: string | null = null;
  const paren = line.match(/\(([^)]*)\)/);
  if (paren) {
    note = paren[1].trim();
    line = line.replace(paren[0], '').trim();
  }
  const comma = line.indexOf(',');
  if (comma > 0) {
    const rest = line.slice(comma + 1).trim();
    note = [note, rest].filter(Boolean).join(', ');
    line = line.slice(0, comma).trim();
  }

  const name = line.replace(/[.;:]+$/, '').trim();
  if (!name || !/[a-zA-Zà-ÿ]{2}/.test(name)) return null;
  return { name: name.charAt(0).toUpperCase() + name.slice(1), quantity, unit, note: note || null };
}

function looksLikeIngredient(line: string): boolean {
  const l = cleanLine(line);
  if (l.length > 70) return false;
  if (/[.!?]$/.test(l) && l.split(' ').length > 6) return false;
  const words = l.replace(BULLET, '').split(' ').length;
  if (QTY_START.test(l.replace(BULLET, ''))) return true;
  if (BULLET.test(l) && words <= 8) return true;
  // Korte regel zonder leesteken op het eind: "snufje zout", "peper en zout"
  return words <= 4 && !/[.!?:]$/.test(l);
}

/** Losse regels (afgebroken door de foto) samenvoegen tot stappen */
function linesToSteps(lines: string[]): string[] {
  const steps: string[] = [];
  for (const raw of lines) {
    const line = cleanLine(raw);
    if (!line) continue;
    const numbered = NUMBERED.test(line) || BULLET.test(line);
    const text = line.replace(NUMBERED, '').replace(BULLET, '').trim();
    if (!text) continue;
    const prev = steps[steps.length - 1];
    const newStep = numbered || !prev || (/[.!?]$/.test(prev) && /^[A-ZÀ-Ý]/.test(text) && !/^[a-z]/.test(text));
    if (newStep) steps.push(text);
    else steps[steps.length - 1] = `${prev} ${text}`.replace(/(\w)- (\w)/g, '$1$2'); // afgebroken woorden
  }
  return steps;
}

export function parseRecipeText(text: string): RecipeDraft {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 1 || /\d/.test(l));

  let servings: number | undefined;
  let prep: number | null = null;
  const sv = text.match(/(?:voor\s+)?(\d{1,2})\s*(personen|persoon|pers\.?|porties|portie|people|servings)\b/i);
  if (sv) servings = Number(sv[1]);
  const pt = text.match(/(?:bereidingstijd|bereiding|tijd|klaar in|totaal)[^\d\n]{0,15}(\d{1,3})\s*(min|minuten)/i) ?? text.match(/\b(\d{1,3})\s*(min\.?|minuten)\b/i);
  if (pt) prep = Number(pt[1]);
  const isMeta = (l: string) =>
    /^(voor\s+)?\d{1,2}\s*(personen|persoon|pers\.?|porties)\b/i.test(l) || /^(bereidingstijd|tijd|klaar in)\b/i.test(l) || /^\d{1,3}\s*min(uten)?\.?$/i.test(l);

  // Titel: eerste korte regel die geen kopje, hoeveelheid of metadata is
  const titleIdx = lines.findIndex(
    (l) => l.length <= 70 && !INGREDIENT_HEADING.test(l) && !STEPS_HEADING.test(l) && !QTY_START.test(l) && !isMeta(l) && /[a-zA-Z]{3}/.test(l),
  );
  const title = titleIdx >= 0 ? cleanLine(lines[titleIdx]).replace(/[.:]+$/, '') : '';

  const ingLines: string[] = [];
  const stepLines: string[] = [];
  const otherLines: string[] = [];
  const hasHeadings = lines.some((l) => INGREDIENT_HEADING.test(l)) || lines.some((l) => STEPS_HEADING.test(l));
  let mode: 'intro' | 'ing' | 'steps' | 'other' = 'intro';

  lines.forEach((l, i) => {
    if (i === titleIdx) return;
    if (INGREDIENT_HEADING.test(l)) {
      mode = 'ing';
      const rest = l.replace(INGREDIENT_HEADING, '').trim();
      if (rest && !isMeta(rest) && !/^\(?voor/i.test(rest)) ingLines.push(rest);
      return;
    }
    if (STEPS_HEADING.test(l)) {
      mode = 'steps';
      const rest = l.replace(STEPS_HEADING, '').trim();
      if (rest.length > 3) stepLines.push(rest);
      return;
    }
    if (OTHER_HEADING.test(l)) {
      mode = 'other';
      otherLines.push(l);
      return;
    }
    if (isMeta(l)) return;
    if (!hasHeadings) {
      (looksLikeIngredient(l) ? ingLines : stepLines).push(l);
    } else if (mode === 'ing') {
      // Lange zin midden in ingrediënten = waarschijnlijk al bereiding
      if (!looksLikeIngredient(l) && l.length > 70) stepLines.push(l);
      else ingLines.push(l);
    } else if (mode === 'steps') stepLines.push(l);
    else if (mode === 'intro') {
      if (looksLikeIngredient(l)) ingLines.push(l);
      else otherLines.push(l);
    } else otherLines.push(l);
  });

  const ingredients = ingLines.map(parseIngredientLine).filter((x): x is DraftIngredient => x != null);
  const steps = linesToSteps(stepLines);
  const intro = otherLines.filter((l) => !OTHER_HEADING.test(l)).join(' ').trim();

  return {
    title,
    description: intro.length > 0 && intro.length < 300 ? intro : undefined,
    servings: servings ?? 4,
    prep_minutes: prep,
    steps: steps.length ? steps : [''],
    ingredients,
  };
}
