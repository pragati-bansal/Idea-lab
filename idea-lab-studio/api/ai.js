// Vercel Serverless Function — Secure Server-Side Gemini AI Proxy
// Reads GEMINI_API_KEY (server-only, NEVER prefixed with VITE_) so no secret ever ships in the client bundle.

const ALLOWED_TONES = new Set(['roast', 'coach']);
const ALLOWED_ROLES = new Set(['Source', 'Processor', 'Sensor', 'Actuator', 'Interface', 'Enclosure', 'Service']);
const MAX_BODY_BYTES = 16 * 1024; // 16 KB
const RATE_LIMIT_MAX = 20; // requests
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // per minute

const buckets = new Map();

function cleanStr(v, max = 300) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}

function getAllowedOrigins() {
  const raw = process.env.ALLOWED_ORIGINS || '';
  return raw
    .split(',')
    .map((x) => x.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

function applyCors(req, res) {
  const origin = (req.headers.origin || '').replace(/\/+$/, '');
  const host = req.headers.host || '';
  const allowed = getAllowedOrigins();

  res.setHeader('Vary', 'Origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (!origin) return true; // same-origin / non-CORS request
  const isSameHost = origin === `https://${host}` || origin === `http://${host}`;
  if (isSameHost || allowed.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return true;
  }
  return false;
}

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = buckets.get(ip) || [];
  const fresh = entry.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (fresh.length >= RATE_LIMIT_MAX) {
    buckets.set(ip, fresh);
    return false;
  }
  fresh.push(now);
  buckets.set(ip, fresh);
  // Prevent unbounded memory growth across warm invocations
  if (buckets.size > 5000) {
    const oldest = buckets.keys().next().value;
    if (oldest) buckets.delete(oldest);
  }
  return true;
}

export default async function handler(req, res) {
  const corsOk = applyCors(req, res);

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

  const contentType = String(req.headers['content-type'] || '');
  if (!contentType.includes('application/json')) {
    return res.status(415).json({ error: 'Content-Type must be application/json.' });
  }

  const contentLength = Number(req.headers['content-length'] || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return res.status(413).json({ error: 'Request payload too large.' });
  }

  const clientIp =
    String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'unknown';

  if (!checkRateLimit(clientIp)) {
    res.setHeader('Retry-After', '60');
    return res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const model = cleanStr(process.env.GEMINI_MODEL || 'gemini-2.0-flash', 48);

  if (!apiKey) {
    return res.status(503).json({ error: 'AI service is not configured on the server.' });
  }

  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Invalid request body.' });
  }

  if (JSON.stringify(body).length > MAX_BODY_BYTES) {
    return res.status(413).json({ error: 'Request payload too large.' });
  }

  const action = body.action;
  let prompt = '';

  if (action === 'mentor') {
    const domain = cleanStr(body.domain, 80);
    const sub = cleanStr(body.sub, 160);
    const pain = cleanStr(body.pain, 200);
    const hmw = cleanStr(body.hmw, 240);
    const empathyNote = cleanStr(body.empathyNote, 320);
    const idea = cleanStr(body.idea, 800);
    const tone = ALLOWED_TONES.has(body.tone) ? body.tone : 'roast';
    const chips = Array.isArray(body.chips)
      ? body.chips.slice(0, 8).map((c) => cleanStr(c, 40)).filter(Boolean)
      : [];
    const requirements = Array.isArray(body.requirements)
      ? body.requirements.slice(0, 6).map((r) => cleanStr(r, 120)).filter(Boolean)
      : [];
    const hmwLine = hmw ? ` Team HMW mission: "${hmw}".` : '';
    const empLine = empathyNote ? ` Team empathy studio notes: ${empathyNote}.` : '';
    const reqLine = requirements.length
      ? ` Unlocked Step 3 design requirements the solution MUST address: ${requirements.join('; ')}. Explicitly call out in flaw if the student's idea ignores any of these requirements.`
      : '';

    if (!domain || !sub || idea.length < 10) {
      return res.status(400).json({ error: 'Please select a topic and write your idea.' });
    }

    const chipText = chips.length ? chips.join(', ') : 'general';
    prompt =
      tone === 'roast'
        ? `You are a sharp, witty, slightly blunt Shark Tank judge & senior engineering mentor in India roasting a 1st-year B.Tech student's idea (be playful, never cruel). Call out lazy tropes like "just build an app" or vague "AI" buzzwords. Domain: ${domain}. Problem: ${sub}. Core user pain: ${pain || 'unspecified'}.${hmwLine}${empLine}${reqLine} Approaches: ${chipText}. Idea: ${idea}. Reply ONLY as JSON with string keys flaw, exists (name real Indian or global similar solutions), twist. Max 2 crisp sentences each.`
        : `You are a kind, practical design mentor for a 1st-year engineering student in India. Domain: ${domain}. Problem: ${sub}. Core user pain: ${pain || 'unspecified'}.${hmwLine}${empLine}${reqLine} Approaches: ${chipText}. Idea: ${idea}. Reply ONLY as JSON with string keys flaw, exists (name real Indian or global similar solutions), twist. Max 2 clear sentences each.`;
  } else if (action === 'parts') {
    const goal = cleanStr(body.goal, 240);
    const existingNames = Array.isArray(body.existingNames)
      ? body.existingNames.slice(0, 20).map((n) => cleanStr(n, 48)).filter(Boolean)
      : [];

    if (goal.length < 4) {
      return res.status(400).json({ error: 'Please describe what you are building.' });
    }

    prompt = `Suggest exactly 4 practical, low-cost engineering components for an Indian 1st-year college prototype matching: "${goal}". Avoid duplicating: ${existingNames.join(', ')}. Reply ONLY as JSON array of objects with keys: name (string, max 4 words), cat (integer 0=Hardware & Sensors, 1=Microcontrollers & Power, 2=Software & Cloud, 3=Physical & Enclosure), cost (integer INR estimate, realistic Indian retail), role (one of Source, Processor, Sensor, Actuator, Interface, Enclosure, Service), cx (integer 1-3), io (short power/IO spec string), desc (1 short sentence).`;
  } else {
    return res.status(400).json({ error: 'Unsupported action.' });
  }

  try {
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    );

    if (!upstream.ok) {
      // Log status only — never log request body/secrets/PII
      console.error('Gemini upstream error:', { status: upstream.status, action });
      return res.status(502).json({ error: 'AI service temporarily unavailable. Please try again.' });
    }

    const data = await upstream.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    const parsed = JSON.parse(cleaned);

    if (action === 'mentor') {
      if (!parsed?.flaw || !parsed?.exists || !parsed?.twist) {
        return res.status(502).json({ error: 'Unexpected AI response. Please try again.' });
      }
      return res.status(200).json({
        flaw: cleanStr(parsed.flaw, 500),
        exists: cleanStr(parsed.exists, 500),
        twist: cleanStr(parsed.twist, 500),
        source: 'gemini',
      });
    }

    if (!Array.isArray(parsed) || !parsed.length) {
      return res.status(502).json({ error: 'No components returned. Try rephrasing.' });
    }

    const safeParts = parsed.slice(0, 4).map((p) => ({
      name: cleanStr(p?.name || 'Custom Part', 42),
      cat: Math.min(3, Math.max(0, Math.round(Number(p?.cat) || 0))),
      cost: Math.min(500000, Math.max(0, Math.round(Number(p?.cost) || 0))),
      role: ALLOWED_ROLES.has(p?.role) ? p.role : 'Sensor',
      cx: Math.min(3, Math.max(1, Math.round(Number(p?.cx) || 1))),
      io: cleanStr(p?.io || '', 40),
      desc: cleanStr(p?.desc || '', 120),
    }));

    return res.status(200).json({ source: 'gemini', parts: safeParts });
  } catch (err) {
    console.error('AI proxy handler failure:', { action, code: err?.name || 'Error' });
    return res.status(502).json({ error: 'Could not reach AI service. Please try again.' });
  }
}
