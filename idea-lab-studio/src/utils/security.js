// Shared client-side security helpers: URL validation, sanitization, and prototype-pollution guards.

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ALLOWED_ROLES = new Set(['Source', 'Processor', 'Sensor', 'Actuator', 'Interface', 'Enclosure', 'Service']);

export function safeUrl(raw, { requireHttps = false } = {}) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (requireHttps && parsed.protocol !== 'https:') return '';
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function sanitizeText(value, maxLen = 200) {
  if (typeof value !== 'string') return '';
  // Strip ASCII control characters (except standard space/tab/newline if needed)
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function escapeHtml(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isValidUuid(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim());
}

// Strict validation for human names (blocks gibberish like "123456789ghj")
export function validatePersonName(raw, label = 'Name') {
  const clean = sanitizeText(String(raw || ''), 80);
  if (clean.length < 2) return { error: `${label} must be at least 2 characters.` };
  if (!/^[A-Za-z][A-Za-z .'-]{1,79}$/.test(clean)) {
    return { error: `${label} should start with a letter and contain only letters, spaces, dots, or hyphens.` };
  }
  return { value: clean };
}

export function validateWorkshopTitle(raw) {
  const clean = sanitizeText(String(raw || ''), 120);
  if (clean.length < 3) return { error: 'Workshop title must be at least 3 characters.' };
  const letters = (clean.match(/[A-Za-z]/g) || []).length;
  if (letters < 3) return { error: 'Please enter a descriptive workshop title.' };
  return { value: clean };
}

export function safeNumber(value, min = 0, max = 1000000, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

// Strict allowlist sanitizer for imported JSON custom parts & BOM files
export function sanitizePart(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
  const id = sanitizeText(String(p.id || ''), 64).replace(/[^a-zA-Z0-9_-]/g, '');
  const name = sanitizeText(String(p.name || ''), 60);
  if (!id || !name || FORBIDDEN_KEYS.has(id)) return null;
  const role = ALLOWED_ROLES.has(p.role) ? p.role : 'Sensor';
  return {
    id,
    name,
    cat: safeNumber(p.cat, 0, 3, 0),
    catLabel: sanitizeText(String(p.catLabel || ''), 32) || undefined,
    cost: safeNumber(p.cost, 0, 500000, 0),
    role,
    cx: safeNumber(p.cx, 1, 3, 1),
    io: sanitizeText(String(p.io || ''), 48),
    desc: sanitizeText(String(p.desc || ''), 160),
    custom: true,
  };
}

export function sanitizeImportPayload(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { error: 'Invalid JSON build format.' };
  }
  const hasParts = Array.isArray(data.parts);
  const hasCustom = Array.isArray(data.customParts);
  if (!hasParts && !hasCustom) {
    return { error: 'JSON file must contain parts or customParts.' };
  }

  const customParts = hasCustom
    ? data.customParts.slice(0, 100).map(sanitizePart).filter(Boolean)
    : null;

  const parts = hasParts
    ? data.parts
        .slice(0, 100)
        .filter((id) => typeof id === 'string' && !FORBIDDEN_KEYS.has(id))
        .map((id) => sanitizeText(id, 64).replace(/[^a-zA-Z0-9_-]/g, ''))
        .filter(Boolean)
    : null;

  let partQty = null;
  if (data.partQty && typeof data.partQty === 'object' && !Array.isArray(data.partQty)) {
    partQty = {};
    for (const [k, v] of Object.entries(data.partQty).slice(0, 100)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      const cleanKey = sanitizeText(k, 64).replace(/[^a-zA-Z0-9_-]/g, '');
      if (cleanKey) partQty[cleanKey] = safeNumber(v, 1, 99, 1);
    }
  }

  let catalogEdits = null;
  if (data.catalogEdits && typeof data.catalogEdits === 'object' && !Array.isArray(data.catalogEdits)) {
    catalogEdits = {};
    for (const [k, ed] of Object.entries(data.catalogEdits).slice(0, 50)) {
      if (FORBIDDEN_KEYS.has(k) || !ed || typeof ed !== 'object' || Array.isArray(ed)) continue;
      const cleanKey = sanitizeText(k, 32).replace(/[^a-zA-Z0-9_-]/g, '');
      if (!cleanKey) continue;
      const cleanEd = { hidden: Boolean(ed.hidden) };
      if (typeof ed.name === 'string') cleanEd.name = sanitizeText(ed.name, 60);
      if (ed.cat !== undefined) cleanEd.cat = safeNumber(ed.cat, 0, 3, 0);
      if (typeof ed.catLabel === 'string') cleanEd.catLabel = sanitizeText(ed.catLabel, 32);
      if (ed.cost !== undefined) cleanEd.cost = safeNumber(ed.cost, 0, 500000, 0);
      if (ALLOWED_ROLES.has(ed.role)) cleanEd.role = ed.role;
      if (ed.cx !== undefined) cleanEd.cx = safeNumber(ed.cx, 1, 3, 1);
      if (typeof ed.io === 'string') cleanEd.io = sanitizeText(ed.io, 48);
      if (typeof ed.desc === 'string') cleanEd.desc = sanitizeText(ed.desc, 160);
      catalogEdits[cleanKey] = cleanEd;
    }
  }

  return {
    project: sanitizeText(String(data.project || ''), 80),
    customParts,
    parts,
    partQty,
    catalogEdits,
  };
}

// Client-side structural & claim verification for Google Identity Services ID token.
// Note: For privileged backend endpoints, always verify the raw JWT signature server-side.
export function decodeAndValidateGoogleJwt(token, expectedClientId) {
  try {
    if (typeof token !== 'string' || token.split('.').length !== 3) return null;
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const p = JSON.parse(json);

    // Check issuer, audience, and expiration claims
    const validIss = p.iss === 'https://accounts.google.com' || p.iss === 'accounts.google.com';
    if (!validIss) return null;
    if (expectedClientId && p.aud !== expectedClientId) return null;
    if (p.email_verified !== true) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!p.exp || Number(p.exp) <= nowSec) return null;
    if (!p.email || typeof p.email !== 'string') return null;

    return {
      sub: sanitizeText(String(p.sub || p.email), 120),
      email: sanitizeText(p.email, 160).toLowerCase(),
      name: sanitizeText(String(p.name || p.given_name || p.email.split('@')[0]), 80),
      picture: safeUrl(p.picture, { requireHttps: true }),
      exp: Number(p.exp),
    };
  } catch {
    return null;
  }
}

export function isSessionExpired(user) {
  if (!user || !user.email) return true;
  if (!user.exp) return false;
  return Number(user.exp) <= Math.floor(Date.now() / 1000);
}
