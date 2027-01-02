// Auth client using /api/auth (HttpOnly; Secure; SameSite=Lax refresh cookies + server rate limiting).
// Access tokens stay strictly in memory (never localStorage) to prevent persistent XSS token theft.
import { isValidUuid } from '../utils/security';

const SUPA_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPA_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
const LEGACY_AUTH_STORAGE_KEY = 'gridwork-supa-auth-v1';

const IS_SAFE_SUPA_URL =
  /^https:\/\//i.test(SUPA_URL) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(SUPA_URL);

export const HAS_SUPA_AUTH = Boolean(SUPA_URL && SUPA_KEY && IS_SAFE_SUPA_URL);

// In-memory short-lived access token + user info only (refresh token lives in HttpOnly cookie)
let memorySession = null;

// Purge any legacy tokens previously persisted to localStorage
try {
  localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
} catch {
  // ignore storage errors
}

function baseHeaders(accessToken = '') {
  const h = {
    'Content-Type': 'application/json',
    apikey: SUPA_KEY,
  };
  if (accessToken) {
    h.Authorization = `Bearer ${accessToken}`;
  } else if (SUPA_KEY.startsWith('eyJ')) {
    h.Authorization = `Bearer ${SUPA_KEY}`;
  }
  return h;
}

export function loadStoredAuth() {
  if (!memorySession?.access_token || !memorySession?.user?.id) return null;
  const now = Math.floor(Date.now() / 1000);
  if (memorySession.expires_at && Number(memorySession.expires_at) <= now) {
    return null;
  }
  return memorySession;
}

export function saveStoredAuth(session) {
  memorySession = session && session.access_token && session.user?.id ? session : null;
  try {
    localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
  } catch {
    // ignore
  }
}

async function callAuthProxy(payload, accessToken = '') {
  const headers = { 'Content-Type': 'application/json' };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  try {
    const res = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify(payload),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { _proxyUnavailable: true };
    }
    const data = await res.json().catch(() => ({}));
    return { status: res.status, ok: res.ok, data };
  } catch {
    return { _proxyUnavailable: true };
  }
}

export async function signInWithPassword(email, password) {
  if (!HAS_SUPA_AUTH) return { error: 'Supabase is not configured.' };

  const proxied = await callAuthProxy({
    action: 'signin',
    email: email.trim().toLowerCase(),
    password,
  });

  if (!proxied._proxyUnavailable) {
    if (!proxied.ok || !proxied.data?.access_token || !proxied.data?.user?.id) {
      return { error: proxied.data?.error || 'Invalid email or password.' };
    }
    const stored = {
      access_token: proxied.data.access_token,
      expires_at: proxied.data.expires_at,
      user: proxied.data.user,
    };
    saveStoredAuth(stored);
    return { session: stored };
  }

  // Fallback ONLY for plain `vite` local dev without `vercel dev`
  if (!import.meta.env.DEV) {
    return { error: 'Authentication service is unavailable.' };
  }
  try {
    const res = await fetch(`${SUPA_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: baseHeaders(),
      body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: res.status === 429 ? 'Too many attempts. Please wait a minute.' : 'Invalid email or password.' };
    }
    const stored = {
      access_token: data.access_token,
      expires_at: Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600),
      user: data.user,
    };
    saveStoredAuth(stored);
    return { session: stored };
  } catch {
    return { error: 'Unable to reach authentication server.' };
  }
}

export async function requestPasswordReset(email) {
  if (!HAS_SUPA_AUTH) return { error: 'Supabase is not configured.' };
  const cleanEmail = String(email || '').trim().toLowerCase();

  const proxied = await callAuthProxy({ action: 'reset', email: cleanEmail });
  if (!proxied._proxyUnavailable) {
    if (!proxied.ok) {
      return { error: proxied.data?.error || 'Could not process password reset.' };
    }
    return { ok: true, message: proxied.data?.message || 'If an account exists for that email, a reset link has been sent.' };
  }

  if (!import.meta.env.DEV) {
    return { error: 'Authentication service is unavailable.' };
  }
  try {
    await fetch(`${SUPA_URL}/auth/v1/recover`, {
      method: 'POST',
      headers: baseHeaders(),
      body: JSON.stringify({ email: cleanEmail }),
    });
    return { ok: true, message: 'If an account exists for that email, a reset link has been sent.' };
  } catch {
    return { error: 'Unable to reach authentication server.' };
  }
}

export async function refreshAuthSession() {
  if (!HAS_SUPA_AUTH) return null;
  const proxied = await callAuthProxy({ action: 'refresh' });
  if (!proxied._proxyUnavailable) {
    if (!proxied.ok || !proxied.data?.access_token || !proxied.data?.user?.id) {
      saveStoredAuth(null);
      return null;
    }
    const stored = {
      access_token: proxied.data.access_token,
      expires_at: proxied.data.expires_at,
      user: proxied.data.user,
    };
    saveStoredAuth(stored);
    return stored;
  }
  return null;
}

export async function ensureFreshAuth() {
  const cur = loadStoredAuth();
  const now = Math.floor(Date.now() / 1000);
  if (cur?.access_token && cur.expires_at && cur.expires_at - now >= 90) {
    return cur;
  }
  return refreshAuthSession();
}

export async function fetchMyProfile(accessToken, userId) {
  if (!HAS_SUPA_AUTH || !accessToken || !isValidUuid(userId)) return { error: 'Not signed in.' };
  try {
    const res = await fetch(
      `${SUPA_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=id,email,full_name,role,created_at,updated_at`,
      { headers: baseHeaders(accessToken) }
    );
    if (!res.ok) {
      return { error: 'Unable to verify account role.' };
    }
    const rows = await res.json();
    if (!Array.isArray(rows) || !rows.length) {
      return { profile: { id: userId, role: 'student' } };
    }
    return { profile: rows[0] };
  } catch {
    return { error: 'Unable to reach profile service.' };
  }
}

export async function signOutSupabase(accessToken = '') {
  saveStoredAuth(null);
  if (!HAS_SUPA_AUTH) return;
  const proxied = await callAuthProxy({ action: 'signout' }, accessToken);
  if (!proxied._proxyUnavailable) return;

  if (!accessToken) return;
  try {
    await fetch(`${SUPA_URL}/auth/v1/logout`, {
      method: 'POST',
      headers: baseHeaders(accessToken),
    });
  } catch {
    // ignore network error on logout
  }
}
