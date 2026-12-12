// Supabase Edge Function: een AI-plaatje maken bij een recept (als Pexels niets leuks had).
// Telt als AI-gebruik (soort 'recipe_image', limiet plans.daily_ai_images). Het plaatje komt in de
// openbare bucket 'recept-plaatjes' en wordt meteen bij het recept bewaard.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { taalVan, vertaalAntwoord } from '../_shared/taal.ts';
import { plaatjePrompt } from '../_shared/plaatjes.ts';

const BUCKET = 'recept-plaatjes';
const MODEL = Deno.env.get('OPENAI_IMAGE_MODEL') || 'gpt-image-1-mini';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Alleen POST' }, 405);

  const openaiKey = Deno.env.get('OPENAI_API_KEY');
  if (!openaiKey) return json({ error: 'AI-plaatjes zijn nog niet ingesteld.', code: 'unavailable' }, 503);
  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  const authHeader = req.headers.get('Authorization') ?? '';
  const userDb = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: { user } } = await userDb.auth.getUser(authHeader.replace(/^Bearer\s+/i, ''));
  if (!user) return json({ error: 'Niet ingelogd' }, 401);
  const { data: member } = await userDb.from('household_members').select('household_id').eq('user_id', user.id).maybeSingle();
  if (!member) return json({ error: 'Je hoort nog niet bij een huishouden' }, 403);
  const householdId = member.household_id as string;

  const body = await req.json().catch(() => null);
  const recipeId = typeof body?.recipe_id === 'string' ? body.recipe_id : '';
  const extra = typeof body?.prompt === 'string' ? body.prompt : null;
  // Via de gebruiker opzoeken: zo weten we zeker dat het recept van dit huishouden is
  const { data: recipe } = await userDb.from('recipes').select('id,title,image_url').eq('id', recipeId).maybeSingle();
  if (!recipe) return json({ error: 'Dat recept bestaat niet (meer).' }, 404);

  const admin = createClient(url, serviceKey);
  const { data: usageId, error: quotaError } = await admin.rpc('reserve_ai', { p_household: householdId, p_user: user.id, p_kind: 'recipe_image' });
  if (quotaError) {
    const limit = /DAGLIMIET|GEENTOEGANG/.test(quotaError.message);
    return json({ error: quotaError.message.replace(/^.*(DAGLIMIET|GEENTOEGANG):\s*/, ''), code: limit ? 'limit' : 'quota_error' }, limit ? 429 : 500);
  }
  const cancel = () => admin.from('ai_usage').delete().eq('id', usageId);

  try {
    const res = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        prompt: plaatjePrompt(recipe.title, extra),
        n: 1,
        size: '1536x1024',
        quality: 'low',
        output_format: 'webp',
        output_compression: 75,
      }),
      signal: AbortSignal.timeout(90_000),
    });
    const out = await res.json().catch(() => null);
    const b64 = out?.data?.[0]?.b64_json;
    if (!res.ok || typeof b64 !== 'string') {
      console.error('OpenAI', res.status, JSON.stringify(out?.error ?? out).slice(0, 500));
      await cancel();
      const blocked = out?.error?.code === 'moderation_blocked';
      return json({ error: blocked ? 'De AI wilde dit plaatje niet maken.' : 'Het maken van het plaatje lukte niet. Probeer het nog eens.', code: 'ai_error' }, 502);
    }
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const path = `${householdId}/${recipe.id}-${crypto.randomUUID()}.webp`;
    const { error: upError } = await admin.storage.from(BUCKET).upload(path, bytes, { contentType: 'image/webp', cacheControl: '31536000' });
    if (upError) throw upError;
    const imageUrl = admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

    const { error: updError } = await userDb.from('recipes').update({ image_url: imageUrl, image_credit: 'AI' }).eq('id', recipe.id);
    if (updError) {
      await admin.storage.from(BUCKET).remove([path]);
      throw updError;
    }
    // Het vorige AI-plaatje van dit recept opruimen
    const marker = `/storage/v1/object/public/${BUCKET}/`;
    const old = typeof recipe.image_url === 'string' && recipe.image_url.includes(marker) ? recipe.image_url.split(marker)[1] : null;
    if (old && old.startsWith(`${householdId}/`)) await admin.storage.from(BUCKET).remove([decodeURIComponent(old)]);

    await admin.from('ai_usage').update({ model: MODEL }).eq('id', usageId);
    const { data: quota } = await userDb.rpc('ai_quota');
    return json({ image_url: imageUrl, quota });
  } catch (e) {
    console.error(e);
    await cancel();
    return json({ error: 'Het maken van het plaatje lukte niet. Probeer het nog eens.', code: 'ai_error' }, 502);
  }
}

Deno.serve(async (req) => {
  const lang = await taalVan(req); // vóór handle(), die de body leest
  return vertaalAntwoord(await handle(req), lang);
});
