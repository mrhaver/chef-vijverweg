import { capitalize } from '../lib/text';
import type { DraftIngredient, RecipeDraft } from './types';
import { parseQuantity } from '../lib/quantity';

// Zet ruwe tekst (uit tekstherkenning of geplakt) om naar een receptopzet.
// Werkt met kopjes als "Ingrediënten" / "Bereiding", en valt zonder kopjes terug op slim raden.

// Kopjes (ook met vraagteken, emoji of "(voor 4 personen)" erachter)
const INGREDIENT_HEADING =
  /^(ingredi[eëé]+nten( voor)?|ingredients|benodigdheden|benodigd|(wat|dit) heb je nodig|je hebt nodig|nodig|boodschappen(lijst)?|zo(veel)? heb je nodig)\b[\s:?!.]*/i;
const STEPS_HEADING =
  /^(bereiding(swijze)?|werkwijze|(hoe|zo) maak je (het|dit|ze|deze \w+)|zo maak je|instructies|methode|aan de slag|zo doe je (het|dat)|stappen|stap voor stap|bereiden|preparation|method|directions|instructions)\b[\s:?!.]*/i;
const OTHER_HEADING = /^(tip|tips|variatie|serveertip|voedingswaarde|per portie|nb|let op)\b[\s:?!.]*/i;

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
    .replace(/[‘’`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

// Opsommingstekens, ook emoji die als rommel worden gelezen (✨ → "*+", "‘+", "’+")
const LEAD_JUNK = /^[^\p{L}\p{N}½¼¾⅓⅔(]+/u;
const NUMBERED = /^\s*(stap\s*)?(\d{1,2})\s*(?:[.):]\s*|,\s+)(?=[^\d\s])/i; // "3, Doe" = misgelezen "3." maar "1,5 l" niet
const QTY_START = /^(ca\.?\s*|circa\s*|±\s*)?(\d+[.,]?\d*\s*[-–]\s*\d+[.,]?\d*|\d+\s+\d\/\d|\d+\/\d+|\d*[½¼¾⅓⅔]|\d+[.,]?\d*)(?=\s|[a-zA-Z]|$)/;

// Schermteksten van apps (Instagram, Pinterest, TikTok …) en statusbalk
const UI_LINE =
  /(vinden dit leuk|vindt dit leuk|vind-ik-leuks?|likes?\b|opgeslagen|meer weergeven|bekijk (alle )?\d* ?reacties|reacties bekijken|antwoorden|volgen\b|gesponsord|origineel geluid|vertaling bekijken|\d+ (uur|dagen|weken|min) geleden|^\d{1,2}:\d{2}\b)/i;
const SHORT_WORDS = new Set(['de', 'en', 'in', 'op', 'met', 'een', 'je', 'ik', 'is', 'zo', 'of', 'te', 'af', 'al', 'om', 'na', 'ui', 'el', 'tl', 'g', 'kg', 'ml', 'dl', 'l', 'cl']);

function isWord(t: string): boolean {
  const w = t.replace(/^[("']+|[)"'.,!?:;-]+$/g, ''); // "paprika-" (afgebroken) telt ook
  if (/^\d+([.,/-]\d+)*$/.test(w) || /^\d*[½¼¾⅓⅔]$/.test(w)) return true;
  if (SHORT_WORDS.has(w.toLowerCase())) return true;
  return /^[\p{L}][\p{L}'-]*[\p{L}]$/u.test(w) && w.replace(/[^\p{L}]/gu, '').length >= 3;
}

/** Rommel aan begin en eind weghalen; null als de regel zelf rommel is */
function tidyLine(raw: string): { text: string; bullet: boolean } | null {
  let line = cleanLine(raw);
  const bullet = LEAD_JUNK.test(line) && !/^[-–]?\d/.test(line);
  line = line.replace(LEAD_JUNK, '');
  if (!line || line.startsWith('#') || UI_LINE.test(line)) return null;
  // Losse tekens aan het eind ("roomsaus B Î &")
  const tokens = line.split(' ');
  while (tokens.length > 1 && !isWord(tokens[tokens.length - 1]) && !/[.!?:,)]$/.test(tokens[tokens.length - 1])) tokens.pop();
  line = tokens.join(' ');
  const words = tokens.filter(isWord).length;
  if (words / tokens.length < 0.5 || !/\p{L}{2}/u.test(line)) return null;
  if (tokens.length > 3 && tokens.filter((t) => t.startsWith('#')).length > tokens.length / 2) return null;
  return { text: line, bullet };
}

/** "200 g bloem, gezeefd" → { quantity: 200, unit: 'g', name: 'Bloem', note: 'gezeefd' } */
export function parseIngredientLine(raw: string): DraftIngredient | null {
  let line = cleanLine(raw).replace(LEAD_JUNK, '').trim();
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
    // Zonder getal alleen 'vage' eenheden: "snufje zout", "handje basilicum"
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
  return { name: capitalize(name), quantity, unit, note: note || null };
}

function looksLikeIngredient(l: string, bullet: boolean): boolean {
  if (l.length > 70) return false;
  const words = l.split(' ').length;
  if (/[.!?]$/.test(l) && words > 6) return false;
  if (NUMBERED.test(l) && words > 5) return false;
  if (QTY_START.test(l)) return true;
  if (bullet && words <= 8) return true;
  // Korte regel zonder leesteken op het eind: "snufje zout", "peper en zout"
  return words <= 4 && !/[.!?:]$/.test(l);
}

/** Losse regels (afgebroken door de foto) samenvoegen tot stappen */
function linesToSteps(lines: { text: string; bullet: boolean }[]): string[] {
  // Genummerde stappen? Dan begint alleen een nieuw nummer een nieuwe stap.
  const numberedList = lines.filter((l) => NUMBERED.test(l.text)).length >= 2;
  const steps: string[] = [];
  for (const { text: line, bullet } of lines) {
    const numbered = NUMBERED.test(line);
    const text = line.replace(NUMBERED, '').trim();
    if (!text) continue;
    const prev = steps[steps.length - 1];
    const newStep = numberedList
      ? numbered || !prev
      : numbered || bullet || !prev || (/[.!?]$/.test(prev) && /^[A-ZÀ-Ý]/.test(text));
    if (newStep) steps.push(text);
    else steps[steps.length - 1] = `${prev} ${text}`.replace(/(\p{L})- (\p{Ll})/gu, '$1$2'); // afgebroken woorden
  }
  return steps;
}

export function parseRecipeText(text: string): RecipeDraft {
  const lines = text
    .split(/\r?\n/)
    .map(tidyLine)
    .filter((l): l is { text: string; bullet: boolean } => l != null);

  // Gebruikersnaam voor de titel weghalen ("marijepeek_ De krokante gnocchi")
  for (const l of lines.slice(0, 8)) {
    const m = l.text.match(/^([a-z0-9]+[._][a-z0-9._]*)\s+(?=\p{Lu})/u);
    if (m) l.text = l.text.slice(m[0].length);
  }

  let servings: number | undefined;
  const sv = text.match(/(?:voor\s+)?(\d{1,2})\s*(personen|persoon|pers\.?|porties|portie|people|servings)\b/i);
  if (sv) servings = Number(sv[1]);
  // Alleen een tijd die er expliciet als bereidingstijd bij staat (niet "15 minuten in de oven")
  const pt = text.match(/(?:bereidingstijd|bereiden|tijd|klaar in|totaal|kooktijd)[^\d\n]{0,15}(\d{1,3})\s*(min|minuten)/i);
  // …of een losse tijd in de kop van het recept, vóór de ingrediënten ("4 personen | 35 minuten")
  const firstHeading = text.search(new RegExp(`^\\s*(${INGREDIENT_HEADING.source.slice(1)})`, 'im'));
  const header = firstHeading > 0 ? text.slice(0, firstHeading) : '';
  const ph = header.match(/\b(\d{1,3})\s*(min\.?|minuten)\b/i);
  const prep = pt ? Number(pt[1]) : ph ? Number(ph[1]) : null;
  const isMeta = (l: string) =>
    /^(voor\s+)?\d{1,2}\s*(personen|persoon|pers\.?|porties)\b/i.test(l) || /^(bereidingstijd|tijd|klaar in|kooktijd)\b/i.test(l) || /^\d{1,3}\s*min(uten)?\.?$/i.test(l);
  const isHeading = (l: string) => INGREDIENT_HEADING.test(l) || STEPS_HEADING.test(l);

  // Titel: eerste korte regel vóór de ingrediënten; doorlopen als de volgende regel ermee verder gaat
  let titleEnd = -1;
  let title = '';
  const titleStart = lines.findIndex(
    (l, i) =>
      i < 12 && l.text.length <= 80 && !isHeading(l.text) && !QTY_START.test(l.text) && !isMeta(l.text) && /\p{L}{3}/u.test(l.text),
  );
  if (titleStart >= 0) {
    title = lines[titleStart].text;
    titleEnd = titleStart;
    const next = lines[titleStart + 1];
    if (next && (/-$/.test(title) || /^\p{Ll}/u.test(next.text)) && next.text.length < 50 && !isHeading(next.text) && !/[.!?]$/.test(title)) {
      title = /-$/.test(title) ? title + next.text : `${title} ${next.text}`;
      titleEnd = titleStart + 1;
    }
    title = title.replace(/[.:]+$/, '').replace(/\s+[\p{Extended_Pictographic}\s]+$/u, '').trim();
  }

  const ingLines: string[] = [];
  const stepLines: { text: string; bullet: boolean }[] = [];
  const otherLines: string[] = [];
  const hasHeadings = lines.some((l) => isHeading(l.text));
  let mode: 'intro' | 'ing' | 'steps' | 'other' = 'intro';

  lines.forEach((line, i) => {
    if (i >= titleStart && i <= titleEnd) return;
    const l = line.text;
    if (INGREDIENT_HEADING.test(l)) {
      mode = 'ing';
      const rest = l.replace(INGREDIENT_HEADING, '').trim();
      if (rest && !isMeta(rest) && !/^\(?\s*voor/i.test(rest)) ingLines.push(rest);
      return;
    }
    if (STEPS_HEADING.test(l)) {
      mode = 'steps';
      const rest = l.replace(STEPS_HEADING, '').trim();
      if (rest.length > 3) stepLines.push({ text: rest, bullet: false });
      return;
    }
    if (OTHER_HEADING.test(l)) {
      mode = 'other';
      otherLines.push(l);
      return;
    }
    if (isMeta(l)) return;
    if (!hasHeadings) {
      if (looksLikeIngredient(l, line.bullet)) ingLines.push(l);
      else stepLines.push(line);
    } else if (mode === 'ing') {
      // Genummerde zin of lange zin = de bereiding is begonnen (ook zonder kopje)
      if (!looksLikeIngredient(l, line.bullet) && (NUMBERED.test(l) || l.length > 60)) {
        mode = 'steps';
        stepLines.push(line);
      } else ingLines.push(l);
    } else if (mode === 'steps') stepLines.push(line);
    else if (mode === 'intro') {
      if (line.bullet && looksLikeIngredient(l, true)) ingLines.push(l);
      else otherLines.push(l);
    } else otherLines.push(l);
  });

  const ingredients = ingLines.map(parseIngredientLine).filter((x): x is DraftIngredient => x != null);
  const steps = linesToSteps(stepLines);
  const intro = otherLines
    .filter((l) => !OTHER_HEADING.test(l))
    .join(' ')
    .replace(/(\p{L})- (\p{Ll})/gu, '$1$2')
    .trim();

  return {
    title,
    description: intro.length > 0 && intro.length < 400 ? intro : undefined,
    servings: servings ?? 4,
    prep_minutes: prep,
    steps: steps.length ? steps : [''],
    ingredients,
  };
}
