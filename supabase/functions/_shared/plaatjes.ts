// Plaatjes bij recepten: foto's zoeken bij Pexels en een opdracht maken voor de beeld-AI.
// Geen Deno-specifieke code, zodat de tests (vitest) dit bestand ook kunnen laden.

export interface PexelsFoto {
  /** Grote versie, die we bij het recept bewaren (Pexels staat rechtstreeks linken toe) */
  url: string;
  /** Kleine versie voor het kaartje in de chat */
  thumb: string;
  photographer: string;
  photographer_url: string;
  /** Pagina van de foto op Pexels */
  link: string;
  alt: string;
}

const PEXELS_HOST = /^https:\/\/(images\.|www\.)?pexels\.com\//;

/** Zet het antwoord van de Pexels-zoek-API om naar wat de app nodig heeft (en controleert de adressen). */
export function pexelsFotos(body: unknown, max = 3): PexelsFoto[] {
  const photos = (body as { photos?: unknown })?.photos;
  if (!Array.isArray(photos)) return [];
  const out: PexelsFoto[] = [];
  for (const p of photos) {
    const src = p?.src ?? {};
    const url = String(src.landscape ?? src.large ?? '');
    const thumb = String(src.medium ?? src.small ?? url);
    if (!PEXELS_HOST.test(url) || !PEXELS_HOST.test(thumb)) continue;
    out.push({
      url,
      thumb,
      photographer: String(p.photographer ?? 'Pexels').slice(0, 80),
      photographer_url: PEXELS_HOST.test(String(p.photographer_url)) ? String(p.photographer_url) : 'https://www.pexels.com/',
      link: PEXELS_HOST.test(String(p.url)) ? String(p.url) : 'https://www.pexels.com/',
      alt: String(p.alt ?? '').slice(0, 200),
    });
    if (out.length >= max) break;
  }
  return out;
}

/** Zoek foto's bij Pexels. Zonder sleutel of bij een fout: geen foto's (dan kan de AI er nog een maken). */
export async function zoekPexels(query: string, apiKey: string | undefined, max = 3): Promise<PexelsFoto[]> {
  const q = query.trim().slice(0, 100);
  if (!apiKey || !q) return [];
  try {
    const url = `https://api.pexels.com/v1/search?${new URLSearchParams({ query: q, per_page: String(max + 3), orientation: 'landscape' })}`;
    const res = await fetch(url, { headers: { Authorization: apiKey }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) {
      console.error('Pexels', res.status);
      return [];
    }
    return pexelsFotos(await res.json(), max);
  } catch (e) {
    console.error('Pexels', e);
    return [];
  }
}

/** Opdracht voor de beeld-AI: altijd een foto van eten, zonder tekst of mensen. */
export function plaatjePrompt(title: string, beschrijving: string | null | undefined): string {
  const clean = (s: string, n: number) => s.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const dish = clean(title, 120);
  const extra = beschrijving ? clean(beschrijving, 300) : '';
  return [
    `Appetizing, realistic food photograph of the dish "${dish}".`,
    extra && `Details: ${extra}.`,
    'Served on a plate on a kitchen table, natural daylight, shallow depth of field, landscape composition.',
    'No text, no letters, no logos, no people, no hands.',
  ].filter(Boolean).join(' ');
}
