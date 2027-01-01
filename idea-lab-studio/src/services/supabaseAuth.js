// Lightweight Supabase Auth (GoTrue) + Profile RBAC client using standard fetch.
// Zero extra npm packages required. Never trusts client-supplied roles — always reads public.profiles.

const SUPA_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPA_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
const AUTH_STORAGE_KEY = 'gridwork-supa-auth-v1';

const IS_SAFE_SUPA_URL =
  /^https:\/\//i.test(SUPA_URL) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(SUPA_URL);

export const HAS_SUPA_AUTH = Boolean(SUPA_URL && SUPA_KEY && IS_SAFE_SUPA_URL);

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
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.access_token || !parsed?.user?.id) return null;
    // Drop completely expired sessions with no refresh token
    const now = Math.floor(Date.now() / 1000);
    if (parsed.expires_at && Number(parsed.expires_at) <= now && !parsed.refresh_token) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredAuth(session) {
  try {
    if (!session) localStorage.removeItem(AUTH_STORAGE_KEY);
    else localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // ignore quota errors
  }
}

export async function signInWithPassword(email, password) {
  if (!HAS_SUPA_AUTH) return { error: 'Supabase is not configured.' };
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
      refresh_token: data.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600),
      user: data.user,
    };
    saveStoredAuth(stored);
    return { session: stored };
  } catch {
    return { error: 'Unable to reach authentication server.' };
  }
}

export async function signUpWithEmail(email, password, fullName = '') {
  if (!HAS_SUPA_AUTH) return { error: 'Supabase is not configured.' };
  try {
    const res = await fetch(`${SUPA_URL}/auth/v1/signup`, {
      method: 'POST',
      headers: baseHeaders(),
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password,
        data: { full_name: fullName.trim().slice(0, 80) },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: res.status === 429 ? 'Too many requests. Please wait a minute.' : 'Unable to create account with these details.' };
    }
    // If email confirmation is disabled, Supabase returns an access_token immediately
    if (data?.access_token && data?.user?.id) {
      const stored = {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_at: Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600),
        user: data.user,
      };
      saveStoredAuth(stored);
      return { session: stored, needsConfirm: false };
    }
    return { session: null, needsConfirm: true };
  } catch {
    return { error: 'Unable to reach authentication server.' };
  }
}

export async function refreshAuthSession(refreshToken) {
  if (!HAS_SUPA_AUTH || !refreshToken) return null;
  try {
    const res = await fetch(`${SUPA_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: baseHeaders(),
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) {
      saveStoredAuth(null);
      return null;
    }
    const data = await res.json();
    const stored = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600),
      user: data.user,
    };
    saveStoredAuth(stored);
    return stored;
  } catch {
    return null;
  }
}

export async function ensureFreshAuth() {
  const cur = loadStoredAuth();
  if (!cur) return null;
  const now = Math.floor(Date.now() / 1000);
  if (cur.expires_at && cur.expires_at - now < 90) {
    return refreshAuthSession(cur.refresh_token);
  }
  return cur;
}

export async function fetchMyProfile(accessToken, userId) {
  if (!HAS_SUPA_AUTH || !accessToken || !userId) return { error: 'Not signed in.' };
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
  if (!HAS_SUPA_AUTH || !accessToken) return;
  try {
    await fetch(`${SUPA_URL}/auth/v1/logout`, {
      method: 'POST',
      headers: baseHeaders(accessToken),
    });
  } catch {
    // ignore network error on logout
  }
}
