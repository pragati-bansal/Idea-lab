// Vercel Serverless Function — Rate-Limited Auth Proxy with HttpOnly Refresh Cookies
// Proxies Supabase GoTrue auth (signin, signup, reset, refresh, signout) so:
// 1. Auth endpoints enforce strict IP + email rate limits (HTTP 429 + Retry-After)
// 2. Refresh tokens live strictly in HttpOnly; Secure; SameSite=Lax cookies (never localStorage)
// 3. Zero service_role keys are used — only the public anon key

import {
  applyCors,
  buildRefreshCookie,
  cleanStr,
  enforceRateLimits,
  getClientIp,
  hashIdentifier,
  isValidEmail,
  parseCookies,
  parseJsonBody,
  validateStrictObject,
} from './_security.js';

const MAX_BODY_BYTES = 4096;
const AUTH_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const REFRESH_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

const SIGNIN_SCHEMA = {
  action: { type: 'string', required: true, enum: new Set(['signin']) },
  email: { type: 'string', required: true, min: 5, max: 160 },
  password: { type: 'string', required: true, min: 6, max: 128 },
};

const RESET_SCHEMA = {
  action: { type: 'string', required: true, enum: new Set(['reset']) },
  email: { type: 'string', required: true, min: 5, max: 160 },
};

const SIMPLE_ACTION_SCHEMA = {
  action: { type: 'string', required: true, enum: new Set(['refresh', 'signout']) },
};

function getSupabaseConfig() {
  const url = cleanStr(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '', 240).replace(/\/+$/, '');
  const key = cleanStr(process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '', 300);
  const safeUrl =
    /^https:\/\//i.test(url) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(url);
  if (!url || !key || !safeUrl) return null;
  return { url, key };
}

function supaHeaders(anonKey, accessToken = '') {
  const h = { 'Content-Type': 'application/json', apikey: anonKey };
  if (accessToken) h.Authorization = `Bearer ${accessToken}`;
  else if (anonKey.startsWith('eyJ')) h.Authorization = `Bearer ${anonKey}`;
  return h;
}

export default async function handler(req, res) {
  const corsOk = applyCors(req, res, {
    methods: 'POST, OPTIONS',
    allowHeaders: 'Content-Type, Authorization',
    allowCredentials: true,
  });

  if (req.method === 'OPTIONS') {
    if (!corsOk) return res.status(403).json({ error: 'Origin not allowed.' });
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  if (!corsOk) {
    return res.status(403).json({ error: 'Origin not allowed.' });
  }

  const supa = getSupabaseConfig();
  if (!supa) {
    return res.status(503).json({ error: 'Authentication service is not configured.' });
  }

  const parsed = parseJsonBody(req, MAX_BODY_BYTES);
  if (parsed.error) {
    return res.status(parsed.status).json({ error: parsed.error });
  }

  const body = parsed.body;
  const action = typeof body.action === 'string' ? body.action.trim() : '';
  const clientIp = getClientIp(req);
  const ipHash = hashIdentifier(clientIp);

  try {
    if (action === 'signin') {
      const v = validateStrictObject(body, SIGNIN_SCHEMA);
      if (v.error || !isValidEmail(v.data?.email)) {
        return res.status(400).json({ error: 'Enter a valid email and password.' });
      }
      const email = v.data.email.toLowerCase();
      const rl = await enforceRateLimits(res, [
        { key: `rl:auth:signin:ip:${ipHash}`, limit: 10, windowMs: AUTH_WINDOW_MS },
        { key: `rl:auth:signin:email:${hashIdentifier(email)}`, limit: 5, windowMs: AUTH_WINDOW_MS },
      ]);
      if (!rl.allowed) {
        return res.status(429).json({
          error: `Too many sign-in attempts. Please wait ${rl.retryAfterSec} seconds.`,
        });
      }

      const up = await fetch(`${supa.url}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: supaHeaders(supa.key),
        body: JSON.stringify({ email, password: v.data.password }),
        signal: AbortSignal.timeout(8000),
      });
      const data = await up.json().catch(() => ({}));
      if (!up.ok || !data?.access_token || !data?.refresh_token || !data?.user?.id) {
        return res.status(up.status === 429 ? 429 : 401).json({
          error: up.status === 429 ? 'Too many attempts. Please wait a minute.' : 'Invalid email or password.',
        });
      }

      res.setHeader('Set-Cookie', buildRefreshCookie(req, data.refresh_token));
      return res.status(200).json({
        access_token: data.access_token,
        expires_at: Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600),
        user: { id: data.user.id, email: data.user.email },
      });
    }

    if (action === 'signup') {
      return res.status(403).json({
        error: 'Public Game Master signup is disabled. Ask an administrator to create your account.',
      });
    }

    if (action === 'reset') {
      const v = validateStrictObject(body, RESET_SCHEMA);
      if (v.error || !isValidEmail(v.data?.email)) {
        return res.status(400).json({ error: 'Enter a valid email address.' });
      }
      const email = v.data.email.toLowerCase();
      const rl = await enforceRateLimits(res, [
        { key: `rl:auth:reset:ip:${ipHash}`, limit: 5, windowMs: AUTH_WINDOW_MS },
        { key: `rl:auth:reset:email:${hashIdentifier(email)}`, limit: 3, windowMs: AUTH_WINDOW_MS },
      ]);
      if (!rl.allowed) {
        return res.status(429).json({
          error: `Too many password reset requests. Please wait ${rl.retryAfterSec} seconds.`,
        });
      }

      await fetch(`${supa.url}/auth/v1/recover`, {
        method: 'POST',
        headers: supaHeaders(supa.key),
        body: JSON.stringify({ email }),
        signal: AbortSignal.timeout(8000),
      }).catch(() => {});

      // Constant-outcome response prevents account enumeration
      return res.status(200).json({
        ok: true,
        message: 'If an account exists for that email, a password reset link has been sent.',
      });
    }

    if (action === 'refresh') {
      const v = validateStrictObject(body, SIMPLE_ACTION_SCHEMA);
      if (v.error) return res.status(400).json({ error: 'Invalid request.' });

      const cookies = parseCookies(req);
      const rt = cleanStr(cookies.gw_rt || '', 512);
      if (!rt) {
        return res.status(401).json({ error: 'No active session.' });
      }

      const rl = await enforceRateLimits(res, [
        { key: `rl:auth:refresh:ip:${ipHash}`, limit: 30, windowMs: REFRESH_WINDOW_MS },
        { key: `rl:auth:refresh:tok:${hashIdentifier(rt)}`, limit: 15, windowMs: REFRESH_WINDOW_MS },
      ]);
      if (!rl.allowed) {
        return res.status(429).json({ error: 'Too many refresh requests. Please wait.' });
      }

      const up = await fetch(`${supa.url}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: supaHeaders(supa.key),
        body: JSON.stringify({ refresh_token: rt }),
        signal: AbortSignal.timeout(8000),
      });
      const data = await up.json().catch(() => ({}));
      if (!up.ok || !data?.access_token || !data?.refresh_token || !data?.user?.id) {
        res.setHeader('Set-Cookie', buildRefreshCookie(req, '', 0));
        return res.status(401).json({ error: 'Session expired. Please sign in again.' });
      }

      res.setHeader('Set-Cookie', buildRefreshCookie(req, data.refresh_token));
      return res.status(200).json({
        access_token: data.access_token,
        expires_at: Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600),
        user: { id: data.user.id, email: data.user.email },
      });
    }

    if (action === 'signout') {
      const v = validateStrictObject(body, SIMPLE_ACTION_SCHEMA);
      if (v.error) return res.status(400).json({ error: 'Invalid request.' });

      const authHeader = cleanStr(req.headers.authorization || '', 4096);
      const accessToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
      if (accessToken) {
        await fetch(`${supa.url}/auth/v1/logout`, {
          method: 'POST',
          headers: supaHeaders(supa.key, accessToken),
          signal: AbortSignal.timeout(4000),
        }).catch(() => {});
      }

      res.setHeader('Set-Cookie', buildRefreshCookie(req, '', 0));
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'Unsupported action.' });
  } catch (err) {
    console.error('Auth proxy error:', { action, code: err?.name || 'Error' });
    return res.status(502).json({ error: 'Authentication service temporarily unavailable.' });
  }
}
