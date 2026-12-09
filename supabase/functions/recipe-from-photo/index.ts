// Supabase Edge Function: recept uit foto('s) halen met Claude Haiku 5.5.
// Geheimen (Supabase > Edge Functions > Secrets): ANTHROPIC_API_KEY.
// SUPABASE_URL, SUPABASE_ANON_KEY en SUPABASE_SERVICE_ROLE_KEY zet Supabase zelf.
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';

const MODEL = 'claude-haiku-5-5';
const MAX_IMAGES = 4;

const CATEGORIES = ['Groente & fruit', 'Vlees & vis', 'Zuivel & eieren', 'Brood & bakkerij', 'Droge waren',
  'Kruiden & specerijen', 'Conserven & sauzen', 'Diepvries', 'Dranken', 'Overig'];
const UNITS = ['', 'g', 'kg', 'ml', 'cl', 'dl', 'l', 'el', 'tl', 'snufje', 'scheutje', 'stuk', 'teen', 'blik', 'pak',
  'zak', 'pot', 'fles', 'bos', 'takje', 'plak', 'kopje', 'handvol'];

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const nullable = (type: string) => ({ anyOf: [{ type }, { type: 'null' }] });

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['is_recipe', 'title', 'description', 'servings', 'prep_minutes', 'tags', 'ingredients', 'steps'],
  properties: {
    is_recipe: { type: 'boolean' },
    title: { type: 'string' },
    description: nullable('string'),
    servings: nullable('integer'),
    prep_minutes: nullable('integer'),
    tags: { type: 'array', items: { type: 'string' } },
    ingredients: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['existing_ingredient_id', 'name', 'quantity', 'unit', 'note', 'category'],
        properties: {
          existing_ingredient_id: nullable('string'),
          name: { type: 'string' },
          quantity: nullable('number'),
          unit: { type: 'string', enum: UNITS },
          note: nullable('string'),
          category: { type: 'string', enum: CATEGORIES },
        },
      },
    },
    steps: { type: 'array', items: { type: 'string' } },
  },
};

const SYSTEM = `Je leest recepten uit foto's (kookboek, tijdschrift, receptkaart, screenshot van Instagram of een website) en zet ze om naar gestructureerde data in het Nederlands.

Regels:
- Negeer alles wat niet bij het recept hoort: app-knoppen, gebruikersnamen, likes, hashtags, reclame, tijden in de statusbalk.
- Staat het recept in een andere taal, vertaal het dan naar het Nederlands.
- title: korte, duidelijke receptnaam. description: één zin of null.
- servings: aantal personen/porties als dat vermeld staat, anders null. prep_minutes: totale bereidingstijd in minuten als die vermeld staat, anders null.
- tags: 0-4 korte labels in kleine letters (bv. "vegetarisch", "pasta", "soep"). Hergebruik waar mogelijk de bestaande labels die je krijgt.
- ingredients: één regel per ingrediënt.
  - name: de enkelvoudige basisnaam zonder hoeveelheid of bereiding ("ui", niet "2 grote uien, gesnipperd").
  - quantity: getal (½ = 0.5) of null als er geen hoeveelheid staat.
  - unit: kies uit de toegestane eenheden. "eetlepel" = el, "theelepel" = tl, "teentje" = teen, stuks = stuk. Lege string als er geen eenheid is (bv. "2 eieren"). Andere eenheden omrekenen of in note zetten.
  - note: bereiding of toelichting ("gesnipperd", "in blokjes", "naar smaak") of null.
  - category: de supermarktafdeling.
  - existing_ingredient_id: als het ingrediënt al in de lijst met bestaande ingrediënten staat (ook bij een synoniem, meervoud of andere schrijfwijze, bv. "uien" → "ui", "knoflookteentjes" → "knoflook"), geef dan exact dat id en gebruik die naam en afdeling. Anders null. Koppel alleen als het echt hetzelfde product is ("rode ui" is niet "ui").
- steps: de bereidingsstappen als losse, volledige zinnen, zonder nummering. Splits niet midden in een zin, voeg afgebroken regels samen.
- Als de foto geen recept bevat: is_recipe = false en laat de rest leeg.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Alleen POST' }, 405);

  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  if (!apiKey) return json({ error: 'ANTHROPIC_API_KEY ontbreekt in de Edge Function secrets.' }, 500);

  // Gebruiker controleren via zijn eigen token; queries met dat token volgen RLS.
  const authHeader = req.headers.get('Authorization') ?? '';
  const userDb = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: { user } } = await userDb.auth.getUser(authHeader.replace(/^Bearer\s+/i, ''));
  if (!user) return json({ error: 'Niet ingelogd' }, 401);

  const { data: member } = await userDb.from('household_members').select('household_id').eq('user_id', user.id).maybeSingle();
  if (!member) return json({ error: 'Je hoort nog niet bij een huishouden' }, 403);
  const householdId = member.household_id as string;

  let images: { data: string; media_type: string }[];
  try {
    const body = await req.json();
    images = (body.images ?? []).slice(0, MAX_IMAGES);
  } catch {
    return json({ error: 'Ongeldige aanvraag' }, 400);
  }
  if (!images.length) return json({ error: "Geen foto's ontvangen" }, 400);
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (images.some((i) => !allowed.includes(i.media_type) || typeof i.data !== 'string')) {
    return json({ error: 'Ongeldig fotoformaat' }, 400);
  }

  // Plek binnen de daglimiet reserveren (service role: gebruikers kunnen hier zelf niet bij)
  const admin = createClient(url, serviceKey);
  const { data: usageId, error: quotaError } = await admin.rpc('reserve_ai_photo', { p_household: householdId, p_user: user.id });
  if (quotaError) {
    const limit = quotaError.message.includes('DAGLIMIET');
    return json({ error: quotaError.message.replace(/^.*DAGLIMIET:\s*/, ''), code: limit ? 'limit' : 'quota_error' }, limit ? 429 : 500);
  }
  const cancel = () => admin.from('ai_usage').delete().eq('id', usageId);

  try {
    const [{ data: ingredients }, { data: recipes }] = await Promise.all([
      userDb.from('ingredients').select('id,name,category,default_unit').order('name'),
      userDb.from('recipes').select('tags'),
    ]);
    const tags = [...new Set((recipes ?? []).flatMap((r: { tags: string[] }) => r.tags ?? []))];
    const list = (ingredients ?? [])
      .map((i: { id: string; name: string; category: string; default_unit: string | null }) =>
        `${i.id} | ${i.name} | ${i.category} | ${i.default_unit ?? ''}`)
      .join('\n');

    const client = new Anthropic({ apiKey });
    const message = await client.messages.create({
      model: MODEL,
      max_tokens: 8000,
      system: SYSTEM,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{
        role: 'user',
        content: [
          ...images.map((i) => ({
            type: 'image' as const,
            source: { type: 'base64' as const, media_type: i.media_type as 'image/jpeg', data: i.data },
          })),
          {
            type: 'text' as const,
            text: `Bestaande ingrediënten (id | naam | afdeling | eenheid):\n${list || '(nog geen)'}\n\n` +
              `Bestaande labels: ${tags.join(', ') || '(nog geen)'}\n\n` +
              `Haal het recept uit ${images.length > 1 ? "deze foto's (samen één recept)" : 'deze foto'}.`,
          },
        ],
      }],
    });

    if (message.stop_reason === 'refusal') throw new Error('De AI kon deze foto niet verwerken.');
    if (message.stop_reason === 'max_tokens') throw new Error('Het recept was te lang om in één keer te lezen.');
    const text = message.content.find((b) => b.type === 'text');
    if (!text || text.type !== 'text') throw new Error('Geen antwoord van de AI.');
    const recipe = JSON.parse(text.text);

    // Alleen echte id's uit dit huishouden doorlaten
    const known = new Map((ingredients ?? []).map((i: { id: string; name: string }) => [i.id, i.name]));
    for (const ing of recipe.ingredients ?? []) {
      if (ing.existing_ingredient_id && known.has(ing.existing_ingredient_id)) ing.name = known.get(ing.existing_ingredient_id);
      else ing.existing_ingredient_id = null;
    }

    if (!recipe.is_recipe) {
      await cancel();
      return json({ error: 'Er is geen recept op de foto gevonden.', code: 'no_recipe' }, 422);
    }

    await admin.from('ai_usage').update({
      model: MODEL,
      input_tokens: message.usage.input_tokens,
      output_tokens: message.usage.output_tokens,
    }).eq('id', usageId);

    const { data: quota } = await userDb.rpc('ai_quota');
    return json({ recipe, quota });
  } catch (e) {
    await cancel();
    console.error(e);
    return json({ error: (e as Error).message || 'AI-fout', code: 'ai_error' }, 502);
  }
});
