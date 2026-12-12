// Plaatjes maken (OpenAI) en bewaren in de openbare bucket 'recept-plaatjes'.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

export const BUCKET = 'recept-plaatjes';
export const AI_MODEL = Deno.env.get('OPENAI_IMAGE_MODEL') || 'gpt-image-1-mini';

export class PlaatjeFout extends Error {
  constructor(message: string, public blocked = false) {
    super(message);
  }
}

/** Een AI-plaatje (webp, liggend) laten maken. */
export async function maakAiPlaatje(openaiKey: string, prompt: string): Promise<Uint8Array> {
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: AI_MODEL, prompt, n: 1, size: '1536x1024', quality: 'low', output_format: 'webp', output_compression: 75 }),
    signal: AbortSignal.timeout(90_000),
  });
  const out = await res.json().catch(() => null);
  const b64 = out?.data?.[0]?.b64_json;
  if (!res.ok || typeof b64 !== 'string') {
    console.error('OpenAI', res.status, JSON.stringify(out?.error ?? out).slice(0, 500));
    throw new PlaatjeFout('OpenAI gaf geen plaatje', out?.error?.code === 'moderation_blocked');
  }
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/** Plaatje in de bucket zetten; geeft het openbare adres en het pad terug. */
export async function bewaarPlaatje(admin: SupabaseClient, householdId: string, naam: string, bytes: Uint8Array, contentType: string) {
  const ext = contentType === 'image/webp' ? 'webp' : contentType === 'image/png' ? 'png' : 'jpg';
  const path = `${householdId}/${naam}-${crypto.randomUUID()}.${ext}`;
  const { error } = await admin.storage.from(BUCKET).upload(path, bytes, { contentType, cacheControl: '31536000' });
  if (error) throw error;
  return { url: admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl, path };
}

/** Een plaatje van internet ophalen (bv. van Instagram, waar links verlopen) en zelf bewaren. */
export async function kopieerPlaatje(admin: SupabaseClient, householdId: string, naam: string, url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    const type = (res.headers.get('Content-Type') ?? '').split(';')[0].trim();
    if (!res.ok || !['image/jpeg', 'image/webp', 'image/png'].includes(type)) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length > 3 * 1024 * 1024) return null;
    return (await bewaarPlaatje(admin, householdId, naam, bytes, type)).url;
  } catch (e) {
    console.error('Plaatje kopiëren', e);
    return null;
  }
}
