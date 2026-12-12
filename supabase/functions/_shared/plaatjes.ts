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

const decode = (s: string) =>
  s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x2F;/gi, '/');

/** Waarde van een meta-tag (property of name), in welke volgorde de attributen ook staan. */
function metaContent(html: string, name: string): string | null {
  const re = new RegExp(`<meta\\b[^>]*(?:property|name|itemprop)=["']${name.replace(/[.:]/g, '\\$&')}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0];
  const content = tag?.match(/content=["']([^"']+)["']/i)?.[1];
  return content ? decode(content).trim() : null;
}

/** Alle plekken waar een receptsite zijn hoofdfoto noemt, in volgorde van voorkeur. */
function imageFromJsonLd(v: unknown): string | null {
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) {
    for (const x of v) {
      const found = imageFromJsonLd(x);
      if (found) return found;
    }
    return null;
  }
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return imageFromJsonLd(o.url ?? o.contentUrl ?? null);
  }
  return null;
}

/** Hoofdfoto van een receptpagina: schema.org, Open Graph, Twitter of image_src; relatieve links worden volledig. */
export function siteAfbeelding(html: string, jsonLdImage: unknown, base: string): string | null {
  const candidates = [
    imageFromJsonLd(jsonLdImage),
    metaContent(html, 'og:image:secure_url'),
    metaContent(html, 'og:image'),
    metaContent(html, 'og:image:url'),
    metaContent(html, 'twitter:image'),
    metaContent(html, 'twitter:image:src'),
    metaContent(html, 'image'),
    html.match(/<link\b[^>]*rel=["']image_src["'][^>]*href=["']([^"']+)["']/i)?.[1] ?? null,
  ];
  for (const c of candidates) {
    if (!c || /^data:/i.test(c.trim())) continue;
    try {
      const url = new URL(decode(c.trim()), base);
      if (url.protocol === 'https:' || url.protocol === 'http:') return url.toString();
    } catch {
      /* ongeldige link: volgende proberen */
    }
  }
  return null;
}

/** Foto en maker uit de embed-pagina van een Instagram-bericht. */
export function instagramAfbeelding(html: string): { url: string; user: string | null } | null {
  const tag = html.match(/<img\b[^>]*class=["'][^"']*EmbeddedMediaImage[^"']*["'][^>]*>/i)?.[0];
  const src = tag?.match(/\bsrc=["']([^"']+)["']/i)?.[1];
  if (!src) return null;
  const url = decode(src);
  if (!/^https:\/\/[^/]*(cdninstagram\.com|fbcdn\.net)\//i.test(url)) return null;
  const user = html.match(/class=["'][^"']*(?:UsernameText|CaptionUsername)[^"']*["'][^>]*>\s*([\w.]{1,30})\s*</i)?.[1] ?? null;
  return { url, user };
}
