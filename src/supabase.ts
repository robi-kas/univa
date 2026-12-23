/** Minimal zero-dependency Supabase Auth REST helper (strict-CSP friendly, runs server-side only). */
import { config } from './config.ts';

export const supabaseAuthReady = () => !!(config.supabaseUrl && config.supabasePublishableKey);
export const supabaseAdminReady = () => !!(config.supabaseUrl && config.supabaseSecretKey);

function authHeaders(key = config.supabasePublishableKey): Record<string, string> {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  };
}

/** Sends a 6-digit email verification OTP / magic link via Supabase Auth. */
export async function supabaseSendEmailOtp(email: string, emailRedirectTo?: string): Promise<boolean> {
  if (!supabaseAuthReady()) return false;
  const res = await fetch(`${config.supabaseUrl}/auth/v1/otp`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({
      email,
      create_user: true,
      ...(emailRedirectTo ? { options: { email_redirect_to: emailRedirectTo } } : {}),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  return res.ok;
}

/** Sends a password-recovery email (6-digit OTP or link depending on Supabase email template). */
export async function supabaseSendRecovery(email: string, redirectTo?: string): Promise<boolean> {
  if (!supabaseAuthReady()) return false;
  const url = redirectTo
    ? `${config.supabaseUrl}/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`
    : `${config.supabaseUrl}/auth/v1/recover`;
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ email }),
    signal: AbortSignal.timeout(10_000),
  });
  return res.ok;
}

/** Verifies an email or recovery OTP token directly with Supabase Auth. */
export async function supabaseVerifyOtp(email: string, token: string, type: 'email' | 'recovery'): Promise<{ ok: boolean; email?: string }> {
  if (!supabaseAuthReady()) return { ok: false };
  const clean = token.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9_-]{6,128}$/.test(clean)) return { ok: false };
  const res = await fetch(`${config.supabaseUrl}/auth/v1/verify`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ email, token: clean, type }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return { ok: false };
  const data = (await res.json().catch(() => null)) as { user?: { email?: string } } | null;
  const verifiedEmail = data?.user?.email?.toLowerCase();
  if (!verifiedEmail || verifiedEmail !== email.toLowerCase()) return { ok: false };
  return { ok: true, email: verifiedEmail };
}

/** Builds the Supabase Auth Google OAuth PKCE redirect URL. */
export function supabaseGoogleUrl(redirectTo: string, codeChallenge: string): string {
  const params = new URLSearchParams({
    provider: 'google',
    redirect_to: redirectTo,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  });
  return `${config.supabaseUrl}/auth/v1/authorize?${params.toString()}`;
}

/** Exchanges a Supabase OAuth PKCE authorization code for verified user identity server-side. */
export async function supabaseExchangePkce(
  authCode: string,
  codeVerifier: string,
): Promise<{ ok: boolean; email?: string; name?: string; emailVerified?: boolean }> {
  if (!supabaseAuthReady() || !authCode || !codeVerifier) return { ok: false };
  const res = await fetch(`${config.supabaseUrl}/auth/v1/token?grant_type=pkce`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ auth_code: authCode, code_verifier: codeVerifier }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res?.ok) return { ok: false };
  const data = (await res.json().catch(() => null)) as {
    user?: {
      email?: string;
      email_confirmed_at?: string | null;
      confirmed_at?: string | null;
      user_metadata?: { full_name?: string; name?: string; email_verified?: boolean };
    };
  } | null;
  const u = data?.user;
  const email = u?.email?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false };
  const emailVerified = !!(u?.email_confirmed_at || u?.confirmed_at || u?.user_metadata?.email_verified);
  const rawName = (u?.user_metadata?.full_name || u?.user_metadata?.name || '').trim();
  return { ok: true, email, name: rawName, emailVerified };
}

/** Verifies a Supabase Storage bucket exists (requires secret key). */
export async function supabaseEnsureBucket(id: string, isPublic: boolean): Promise<{ ok: boolean; note: string }> {
  if (!supabaseAdminReady()) return { ok: false, note: 'SUPABASE_SECRET_KEY not set in .env' };
  const res = await fetch(`${config.supabaseUrl}/storage/v1/bucket`, {
    method: 'POST',
    headers: authHeaders(config.supabaseSecretKey),
    body: JSON.stringify({ id, name: id, public: isPublic }),
    signal: AbortSignal.timeout(10_000),
  });
  if (res.ok) return { ok: true, note: 'created' };
  const txt = await res.text().catch(() => '');
  if (/already exists|Duplicate/i.test(txt)) return { ok: true, note: 'exists' };
  return { ok: false, note: `${res.status} ${txt.slice(0, 120)}` };
}

/** Uploads a file to Supabase Storage (upsert=true). Safe for both public and private buckets. */
export async function storagePut(bucket: string, key: string, data: Buffer, contentType: string): Promise<boolean> {
  if (!supabaseAdminReady()) return false;
  const safeKey = key.replace(/^\/+/, '');
  const res = await fetch(`${config.supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${safeKey}`, {
    method: 'POST',
    headers: {
      apikey: config.supabaseSecretKey,
      Authorization: `Bearer ${config.supabaseSecretKey}`,
      'Content-Type': contentType,
      'x-upsert': 'true',
    },
    body: new Uint8Array(data),
    signal: AbortSignal.timeout(25_000),
  }).catch(() => null);
  return !!res?.ok;
}

/** Downloads a file from Supabase Storage (works for both public and private buckets via secret key). */
export async function storageGet(bucket: string, key: string): Promise<Buffer | null> {
  if (!supabaseAdminReady()) return null;
  const safeKey = key.replace(/^\/+/, '');
  const res = await fetch(`${config.supabaseUrl}/storage/v1/object/authenticated/${encodeURIComponent(bucket)}/${safeKey}`, {
    headers: {
      apikey: config.supabaseSecretKey,
      Authorization: `Bearer ${config.supabaseSecretKey}`,
    },
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!res || !res.ok) return null;
  return Buffer.from(await res.arrayBuffer());
}

/** Deletes one or more files from a Supabase Storage bucket. */
export async function storageDel(bucket: string, keys: string[]): Promise<boolean> {
  if (!supabaseAdminReady() || !keys.length) return false;
  const res = await fetch(`${config.supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}`, {
    method: 'DELETE',
    headers: authHeaders(config.supabaseSecretKey),
    body: JSON.stringify({ prefixes: keys.map((k) => k.replace(/^\/+/, '')) }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  return !!res?.ok;
}
