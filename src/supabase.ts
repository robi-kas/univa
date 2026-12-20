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
