// Vercel Serverless Function — Secure Server-Side Gemini AI Proxy
// Reads GEMINI_API_KEY (server-only, NEVER prefixed with VITE_) so no secret ever ships in the client bundle.

import {
  applyCors,
  cleanStr,
  enforceRateLimits,
  getClientIp,
  hashIdentifier,
  parseJsonBody,
  validateStrictObject,
} from './_security.js';

const ALLOWED_TONES = new Set(['roast', 'coach']);
const ALLOWED_ROLES = new Set(['Source', 'Processor', 'Sensor', 'Actuator', 'Interface', 'Enclosure', 'Service']);
const MAX_BODY_BYTES = 16 * 1024; // 16 KB
const WINDOW_MS = 60 * 1000; // 1 minute

const MENTOR_SCHEMA = {
  action: { type: 'string', required: true, enum: new Set(['mentor']) },
  tone: { type: 'string', default: 'roast', enum: ALLOWED_TONES },
  domain: { type: 'string', required: true, min: 2, max: 80 },
  sub: { type: 'string', required: true, min: 2, max: 160 },
  pain: { type: 'string', default: '', max: 200 },
  hmw: { type: 'string', default: '', max: 240 },
  empathyNote: { type: 'string', default: '', max: 320 },
  idea: { type: 'string', required: true, min: 10, max: 800 },
  chips: { type: 'stringArray', default: [], maxItems: 8, itemMax: 40 },
  requirements: { type: 'stringArray', default: [], maxItems: 6, itemMax: 120 },
};

const PARTS_SCHEMA = {
  action: { type: 'string', required: true, enum: new Set(['parts']) },
  goal: { type: 'string', required: true, min: 4, max: 240 },
  existingNames: { type: 'stringArray', default: [], maxItems: 20, itemMax: 48 },
};

async function resolveCallerIdentity(req) {
  const authHeader = cleanStr(req.headers.authorization || '', 4096);
  const supaUrl = cleanStr(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '', 240).replace(/\/+$/, '');
  const supaKey = cleanStr(process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '', 300);

  if (authHeader.toLowerCase().startsWith('bearer ') && supaUrl && supaKey) {
    const token = authHeader.slice(7).trim();
    if (token.length >= 20) {
      try {
        const res = await fetch(`${supaUrl}/auth/v1/user`, {
          headers: { apikey: supaKey, Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(2500),
        });
        if (res.ok) {
          const user = await res.json().catch(() => null);
          if (user?.id) return { kind: 'user', key: `user:${hashIdentifier(user.id)}` };
        }
      } catch {
        // Fall through to session/IP check
      }
    }
  }

  const sessToken = cleanStr(req.headers['x-session-token'] || '', 160);
  if (/^[a-f0-9]{48,128}$/i.test(sessToken)) {
    if (supaUrl && supaKey && process.env.REQUIRE_AI_AUTH === 'true') {
      try {
        const res = await fetch(`${supaUrl}/rest/v1/rpc/get_my_group`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: supaKey,
            Authorization: `Bearer ${supaKey}`,
          },
          body: JSON.stringify({ p_session_token: sessToken }),
          signal: AbortSignal.timeout(2500),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.group?.id) {
          return { kind: 'squad', key: `squad:${hashIdentifier(data.group.id)}` };
        }
      } catch {
        return null;
      }
      return null;
    }
    return { kind: 'squad', key: `sess:${hashIdentifier(sessToken)}` };
  }

  return null;
}

export default async function handler(req, res) {
  const corsOk = applyCors(req, res, {
    methods: 'POST, OPTIONS',
    allowHeaders: 'Content-Type, Authorization, X-Session-Token',
    allowCredentials: false,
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

  const parsedBody = parseJsonBody(req, MAX_BODY_BYTES);
  if (parsedBody.error) {
    return res.status(parsedBody.status).json({ error: parsedBody.error });
  }

  const clientIp = getClientIp(req);
  const caller = await resolveCallerIdentity(req);

  if (process.env.REQUIRE_AI_AUTH === 'true' && !caller) {
    return res.status(401).json({ error: 'Active workshop or faculty session required.' });
  }

  const rateChecks = caller
    ? [
        { key: `rl:ai:ip:${hashIdentifier(clientIp)}`, limit: 60, windowMs: WINDOW_MS },
        { key: `rl:ai:${caller.key}`, limit: 15, windowMs: WINDOW_MS },
      ]
    : [{ key: `rl:ai:anon:${hashIdentifier(clientIp)}`, limit: 10, windowMs: WINDOW_MS }];

  const rl = await enforceRateLimits(res, rateChecks);
  if (!rl.allowed) {
    return res.status(429).json({
      error: `Too many requests. Please wait ${rl.retryAfterSec} seconds and try again.`,
    });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const rawModel = cleanStr(process.env.GEMINI_MODEL || 'gemini-2.0-flash', 48);
  const model = /^[a-zA-Z0-9._-]{1,48}$/.test(rawModel) ? rawModel : 'gemini-2.0-flash';

  if (!apiKey) {
    return res.status(503).json({ error: 'AI service is not configured on the server.' });
  }

  const body = parsedBody.body;
  const action = typeof body.action === 'string' ? body.action.trim() : '';
  let prompt = '';

  if (action === 'mentor') {
    const validated = validateStrictObject(body, MENTOR_SCHEMA);
    if (validated.error) {
      return res.status(400).json({ error: 'Please select a topic and write your idea.' });
    }
    const v = validated.data;
    const hmwLine = v.hmw ? ` Team HMW mission: "${v.hmw}".` : '';
    const empLine = v.empathyNote ? ` Team empathy studio notes: ${v.empathyNote}.` : '';
    const reqLine = v.requirements.length
      ? ` Unlocked Step 3 design requirements the solution MUST address: ${v.requirements.join('; ')}. Explicitly call out in flaw if the student's idea ignores any of these requirements.`
      : '';
    const chipText = v.chips.length ? v.chips.join(', ') : 'general';

    prompt =
      v.tone === 'roast'
        ? `You are a sharp, witty, slightly blunt Shark Tank judge & senior engineering mentor in India roasting a 1st-year B.Tech student's idea (be playful, never cruel). Call out lazy tropes like "just build an app" or vague "AI" buzzwords. Domain: ${v.domain}. Problem: ${v.sub}. Core user pain: ${v.pain || 'unspecified'}.${hmwLine}${empLine}${reqLine} Approaches: ${chipText}. Idea: ${v.idea}. Reply ONLY as JSON with string keys flaw, exists (name real Indian or global similar solutions), twist. Max 2 crisp sentences each.`
        : `You are a kind, practical design mentor for a 1st-year engineering student in India. Domain: ${v.domain}. Problem: ${v.sub}. Core user pain: ${v.pain || 'unspecified'}.${hmwLine}${empLine}${reqLine} Approaches: ${chipText}. Idea: ${v.idea}. Reply ONLY as JSON with string keys flaw, exists (name real Indian or global similar solutions), twist. Max 2 clear sentences each.`;
  } else if (action === 'parts') {
    const validated = validateStrictObject(body, PARTS_SCHEMA);
    if (validated.error) {
      return res.status(400).json({ error: 'Please describe what you are building.' });
    }
    const v = validated.data;
    prompt = `Suggest exactly 4 practical, low-cost engineering components for an Indian 1st-year college prototype matching: "${v.goal}". Avoid duplicating: ${v.existingNames.join(', ')}. Reply ONLY as JSON array of objects with keys: name (string, max 4 words), cat (integer 0=Hardware & Sensors, 1=Microcontrollers & Power, 2=Software & Cloud, 3=Physical & Enclosure), cost (integer INR estimate, realistic Indian retail), role (one of Source, Processor, Sensor, Actuator, Interface, Enclosure, Service), cx (integer 1-3), io (short power/IO spec string), desc (1 short sentence).`;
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
        signal: AbortSignal.timeout(12000),
      }
    );

    if (!upstream.ok) {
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
