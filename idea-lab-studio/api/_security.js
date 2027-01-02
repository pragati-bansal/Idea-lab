// Shared server-side security utilities for Vercel Serverless Functions:
// - Distributed Upstash Redis (REST) + in-memory sliding-window rate limiter
// - Strict schema & payload validation (prototype-pollution safe)
// - Explicit CORS allowlist (never '*' with credentials) + CSRF Origin check
// - HttpOnly / Secure / SameSite cookie helpers & standard security headers

import crypto from 'node:crypto';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_LOCAL_BUCKETS = 10000;
const localBuckets = new Map();

export function cleanStr(v, max = 300) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}

export function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function hasForbiddenKeys(obj, depth = 0) {
  if (depth > 8 || !obj || typeof obj !== 'object') return false;
  if (Array.isArray(obj)) {
    return obj.some((item) => hasForbiddenKeys(item, depth + 1));
  }
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_KEYS.has(key)) return true;
    if (hasForbiddenKeys(obj[key], depth + 1)) return true;
  }
  return false;
}

export function isValidEmail(email) {
  if (typeof email !== 'string') return false;
  const e = email.trim().toLowerCase();
  return e.length >= 5 && e.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
}

export function isValidUuid(id) {
  return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id.trim());
}

export function hashIdentifier(value) {
  return crypto.createHash('sha256').update(String(value || '')).digest('hex').slice(0, 32);
}

export function getClientIp(req) {
  // Prefer edge-verified headers set by Vercel/reverse proxy before falling back
  const vercelFwd = cleanStr(req.headers['x-vercel-forwarded-for'] || '', 120);
  if (vercelFwd) return vercelFwd.split(',')[0].trim();

  const realIp = cleanStr(req.headers['x-real-ip'] || '', 80);
  if (realIp) return realIp;

  const xff = cleanStr(req.headers['x-forwarded-for'] || '', 200);
  if (xff) {
    const parts = xff.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length) return parts[parts.length - 1];
  }

  return cleanStr(req.socket?.remoteAddress || 'unknown', 80) || 'unknown';
}

export function isHttpsRequest(req) {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  if (proto === 'https') return true;
  if (process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') {
    const host = String(req.headers.host || '').toLowerCase();
    if (!host.startsWith('localhost') && !host.startsWith('127.0.0.1')) return true;
  }
  return false;
}

export function getAllowedOrigins() {
  const raw = process.env.ALLOWED_ORIGINS || '';
  return raw
    .split(',')
    .map((x) => x.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
}

export function applyCors(req, res, { methods = 'POST, OPTIONS', allowHeaders = 'Content-Type', allowCredentials = false } = {}) {
  const origin = cleanStr(req.headers.origin || '', 200).replace(/\/+$/, '');
  const host = cleanStr(req.headers.host || '', 120);
  const allowed = getAllowedOrigins();

  res.setHeader('Vary', 'Origin');
  applySecurityHeaders(res);

  if (!origin) {
    // Reject cross-site fetch metadata for credentialed endpoints when Origin is omitted
    const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
    if (allowCredentials && fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
      return false;
    }
    return true;
  }

  const isLocalHost = /^localhost(:\d+)?$/i.test(host) || /^127\.0\.0\.1(:\d+)?$/.test(host);
  const isSameHost =
    Boolean(host) &&
    (origin === `https://${host}` || (isLocalHost && origin === `http://${host}`));

  if (isSameHost || allowed.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', methods);
    res.setHeader('Access-Control-Allow-Headers', allowHeaders);
    if (allowCredentials) {
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
    return true;
  }

  return false;
}

export function parseJsonBody(req, maxBytes = 16 * 1024) {
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return { error: 'Content-Type must be application/json.', status: 415 };
  }
  const contentLength = Number(req.headers['content-length'] || 0);
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return { error: 'Request payload too large.', status: 413 };
  }

  let body = req.body;
  if (typeof body === 'string') {
    if (Buffer.byteLength(body, 'utf8') > maxBytes) {
      return { error: 'Request payload too large.', status: 413 };
    }
    try {
      body = JSON.parse(body);
    } catch {
      return { error: 'Malformed JSON body.', status: 400 };
    }
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Invalid request body.', status: 400 };
  }

  if (Buffer.byteLength(JSON.stringify(body), 'utf8') > maxBytes) {
    return { error: 'Request payload too large.', status: 413 };
  }

  if (hasForbiddenKeys(body)) {
    return { error: 'Invalid payload keys.', status: 400 };
  }

  return { body };
}

export function validateStrictObject(obj, schema) {
  const allowedKeys = new Set(Object.keys(schema));
  for (const key of Object.keys(obj)) {
    if (!allowedKeys.has(key)) {
      return { error: `Unexpected field: ${key}` };
    }
  }
  const out = {};
  for (const [key, rule] of Object.entries(schema)) {
    const val = obj[key];
    if (val === undefined || val === null) {
      if (rule.required) return { error: `${key} is required.` };
      out[key] = rule.default !== undefined ? rule.default : undefined;
      continue;
    }
    if (rule.type === 'string') {
      if (typeof val !== 'string') return { error: `${key} must be a string.` };
      const cleaned = cleanStr(val, rule.max || 300);
      if (rule.min && cleaned.length < rule.min) return { error: `${key} is too short.` };
      if (rule.enum && !rule.enum.has(cleaned)) return { error: `Invalid ${key}.` };
      if (rule.pattern && !rule.pattern.test(cleaned)) return { error: `Invalid ${key} format.` };
      out[key] = cleaned;
    } else if (rule.type === 'stringArray') {
      if (!Array.isArray(val)) return { error: `${key} must be an array.` };
      const maxItems = rule.maxItems || 20;
      const itemMax = rule.itemMax || 100;
      const arr = [];
      for (const item of val.slice(0, maxItems)) {
        if (typeof item !== 'string') return { error: `${key} items must be strings.` };
        const cleaned = cleanStr(item, itemMax);
        if (cleaned) arr.push(cleaned);
      }
      out[key] = arr;
    }
  }
  return { data: out };
}

// ---------- Rate Limiting (Upstash Redis REST + In-Memory Sliding Window Fallback) ----------
function checkMemoryLimit(key, limit, windowMs) {
  const now = Date.now();
  const entry = localBuckets.get(key) || [];
  const fresh = entry.filter((t) => now - t < windowMs);

  if (fresh.length >= limit) {
    localBuckets.set(key, fresh);
    const oldest = fresh[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, limit, remaining: 0, retryAfterSec };
  }

  fresh.push(now);
  localBuckets.set(key, fresh);

  if (localBuckets.size > MAX_LOCAL_BUCKETS) {
    const oldestKey = localBuckets.keys().next().value;
    if (oldestKey) localBuckets.delete(oldestKey);
  }

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - fresh.length),
    retryAfterSec: 0,
  };
}

async function checkUpstashLimit(key, limit, windowMs) {
  const url = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (!url || !token) return null;

  try {
    const res = await fetch(`${url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', key],
        ['PTTL', key],
      ]),
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const count = Number(data?.[0]?.result);
    let pttl = Number(data?.[1]?.result);

    if (!Number.isFinite(count)) return null;
    if (!Number.isFinite(pttl) || pttl < 0) {
      await fetch(`${url}/pexpire/${encodeURIComponent(key)}/${windowMs}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(1500),
      }).catch(() => {});
      pttl = windowMs;
    }

    if (count > limit) {
      return {
        allowed: false,
        limit,
        remaining: 0,
        retryAfterSec: Math.max(1, Math.ceil(pttl / 1000)),
      };
    }

    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - count),
      retryAfterSec: 0,
    };
  } catch {
    return null;
  }
}

export async function enforceRateLimits(res, checks) {
  let minRemaining = Infinity;
  let maxLimit = 0;

  for (const { key, limit, windowMs } of checks) {
    const redisResult = await checkUpstashLimit(key, limit, windowMs);
    const result = redisResult || checkMemoryLimit(key, limit, windowMs);

    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSec));
      res.setHeader('X-RateLimit-Limit', String(result.limit));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('X-RateLimit-Reset', String(Math.floor(Date.now() / 1000) + result.retryAfterSec));
      return { allowed: false, retryAfterSec: result.retryAfterSec };
    }

    if (result.remaining < minRemaining) {
      minRemaining = result.remaining;
      maxLimit = result.limit;
    }
  }

  if (maxLimit > 0) {
    res.setHeader('X-RateLimit-Limit', String(maxLimit));
    res.setHeader('X-RateLimit-Remaining', String(minRemaining));
  }
  return { allowed: true };
}

// ---------- Cookie Helpers ----------
export function parseCookies(req) {
  const header = String(req.headers.cookie || '');
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!name || FORBIDDEN_KEYS.has(name)) continue;
    try {
      out[name] = decodeURIComponent(rawVal);
    } catch {
      out[name] = rawVal;
    }
  }
  return out;
}

export function buildRefreshCookie(req, token, maxAgeSec = 60 * 60 * 24 * 30) {
  const attrs = [
    `gw_rt=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/api/auth',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`,
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}
