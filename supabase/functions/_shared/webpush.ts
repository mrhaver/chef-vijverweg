// Web Push zonder extra bibliotheek: alleen WebCrypto (werkt in Deno en in Node voor de tests).
// - Versleutelen volgens RFC 8291 (aes128gcm, RFC 8188), zodat alleen het toestel de melding kan lezen.
// - Aanmelden bij de pushdienst met VAPID (RFC 8292): een JWT die we tekenen met onze privésleutel.
// De sleutels staan als Edge Function-secrets VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY (base64url), aangemaakt door
// supabase/meldingen-instellen.sh. De publieke sleutel gaat ook naar de app (pushManager.subscribe).

const enc = new TextEncoder();
const subtle = globalThis.crypto.subtle;
const buf = (b: Uint8Array) => b as unknown as BufferSource;

export function b64url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromB64url(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) {
    out.set(p, i);
    i += p.length;
  }
  return out;
}

export async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const key = await subtle.importKey('raw', buf(ikm), 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: buf(salt), info: buf(info) }, key, length * 8));
}

/** Versleutelt de melding voor één toestel (p256dh en auth komen uit de PushSubscription van de browser). */
export async function versleutel(
  payload: Uint8Array,
  p256dh: string,
  auth: string,
  test?: { salt: Uint8Array; keys: CryptoKeyPair },
): Promise<Uint8Array> {
  const uaPublic = fromB64url(p256dh);
  const authSecret = fromB64url(auth);
  const salt = test?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const keys = test?.keys ?? ((await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair);
  const asPublic = new Uint8Array(await subtle.exportKey('raw', keys.publicKey));
  const uaKey = await subtle.importKey('raw', buf(uaPublic), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: uaKey }, keys.privateKey, 256));

  const ikm = await hkdf(authSecret, shared, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);

  const aes = await subtle.importKey('raw', buf(cek), 'AES-GCM', false, ['encrypt']);
  // Eén record: inhoud + 0x02 (laatste record)
  const cipher = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: buf(nonce) }, aes, buf(concat(payload, new Uint8Array([2])))));
  const rs = new Uint8Array([0, 0, 0x10, 0]); // recordgrootte 4096
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
}

export interface Vapid {
  publicKey: string; // base64url, 65 bytes (0x04 || x || y)
  privateKey: string; // base64url, 32 bytes (d)
  subject: string; // mailto: of https:
}

async function tekenSleutel(v: Vapid): Promise<CryptoKey> {
  const pub = fromB64url(v.publicKey);
  return await subtle.importKey(
    'jwk',
    { kty: 'EC', crv: 'P-256', d: v.privateKey, x: b64url(pub.slice(1, 33)), y: b64url(pub.slice(33, 65)), ext: true },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
}

/** Authorization-header voor de pushdienst van dit endpoint. */
export async function vapidHeader(endpoint: string, v: Vapid, now = Date.now()): Promise<string> {
  const header = b64url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64url(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: v.subject })));
  const unsigned = `${header}.${claims}`;
  const sig = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await tekenSleutel(v), buf(enc.encode(unsigned))));
  return `vapid t=${unsigned}.${b64url(sig)}, k=${v.publicKey}`;
}

export interface Abonnement {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Verstuurt één melding. Geeft de HTTP-status van de pushdienst terug (404/410 = toestel afgemeld). */
export async function verstuur(
  sub: Abonnement,
  bericht: unknown,
  v: Vapid,
  opties: { ttl?: number; topic?: string; urgency?: 'low' | 'normal' | 'high' } = {},
): Promise<number> {
  const body = await versleutel(enc.encode(JSON.stringify(bericht)), sub.p256dh, sub.auth);
  const headers: Record<string, string> = {
    Authorization: await vapidHeader(sub.endpoint, v),
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    TTL: String(opties.ttl ?? 24 * 3600),
    Urgency: opties.urgency ?? 'normal',
  };
  if (opties.topic) headers.Topic = opties.topic.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
  const res = await fetch(sub.endpoint, { method: 'POST', headers, body: buf(body) });
  await res.body?.cancel();
  return res.status;
}
