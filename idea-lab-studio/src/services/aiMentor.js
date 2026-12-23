const KEY = (import.meta.env.VITE_GEMINI_API_KEY || '').trim();
const MODEL = (import.meta.env.VITE_GEMINI_MODEL || 'gemini-2.0-flash').trim();

export const HAS_GEMINI_KEY = Boolean(KEY);
export const GEMINI_MODEL = MODEL;

export function detectCliches(idea = '', chips = []) {
  const txt = idea.toLowerCase();
  const hits = [];
  if (/\b(just (an |build an |make an )?app|build an app|create an app|mobile app)\b/.test(txt) || (chips.includes('Mobile App') && txt.length < 45)) {
    hits.push('Classic trap: "just build an app" — why would tired users install one more app?');
  }
  if (/\b(use ai|using ai|smart ai|blockchain|metaverse)\b/.test(txt) && txt.split(/\s+/).length < 18) {
    hits.push('Buzzword alert: say exactly WHAT data enters and WHAT action happens.');
  }
  if (/\b(everyone will|everybody will|100%|all people)\b/.test(txt)) {
    hits.push('Careful: "everyone will use it" is never true on day one — pick one beachhead group.');
  }
  return hits;
}

// Requires VITE_GEMINI_API_KEY in .env (from Google AI Studio). No fake fallback responses.
const PROMPT = (s, tone) =>
  tone === 'roast'
    ? `You are a sharp, witty, slightly blunt Shark Tank judge & senior engineering mentor in India roasting a 1st-year B.Tech student's idea (be playful, never cruel). Call out lazy tropes like "just build an app" or vague "AI" buzzwords. Domain: ${s.domain}. Problem: ${s.sub}. Core user pain: ${s.pain || 'unspecified'}. Approaches: ${s.chips.join(', ')}. Idea: ${s.idea}. Reply ONLY as JSON with string keys flaw, exists (name real Indian or global similar solutions), twist. Max 2 crisp sentences each.`
    : `You are a kind, practical design mentor for a 1st-year engineering student in India. Domain: ${s.domain}. Problem: ${s.sub}. Core user pain: ${s.pain || 'unspecified'}. Approaches: ${s.chips.join(', ')}. Idea: ${s.idea}. Reply ONLY as JSON with string keys flaw, exists (name real Indian or global similar solutions), twist. Max 2 clear sentences each.`;

export async function askMentor(s, tone = 'roast') {
  if (!KEY) {
    return {
      error: 'Gemini API key is missing. Add VITE_GEMINI_API_KEY in your .env file and restart npm run dev.',
    };
  }
  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: PROMPT(s, tone) }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    );
    if (!r.ok) {
      let detail = '';
      try {
        const errBody = await r.json();
        detail = errBody?.error?.message || '';
      } catch {
        // ignore parse error
      }
      return {
        error: `Gemini API error (HTTP ${r.status})${detail ? `: ${detail}` : ''}`,
      };
    }
    const data = await r.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    const m = JSON.parse(cleaned);
    if (m.flaw && m.exists && m.twist) {
      return { flaw: m.flaw, exists: m.exists, twist: m.twist, source: 'gemini', tone };
    }
    return { error: 'Gemini returned an unexpected response format. Please try again.' };
  } catch (e) {
    return { error: `Could not reach Gemini API: ${e?.message || 'Network error'}` };
  }
}

export const defaultFlow = (s) => [
  { id: 'f1', t: 'Input', d: `${s.chips?.[0] || 'The system'} captures what is happening with "${s.sub}" on the ground.` },
  { id: 'f2', t: 'Processing', d: 'The controller filters the data and decides when action is needed.' },
  { id: 'f3', t: 'Action', d: 'The system alerts the right person or triggers the fix automatically.' },
  {
    id: 'f4',
    t: 'User benefit',
    d: s.pain ? `Addresses: ${s.pain.charAt(0).toLowerCase() + s.pain.slice(1)}.` : 'The user gets a faster, clearer outcome.',
  },
];

export const summary = (s, sc, v, cost) =>
  `This project tackles "${s.sub}" in ${s.domain} with ${s.parts.length} components for about ₹${cost.toLocaleString('en-IN')}, aimed at a core pain: ${s.pain.charAt(0).toLowerCase() + s.pain.slice(1)}. It holds up on ${sc.res}% of four Indian field stress tests, so ${v[1]}.`;

export const pitchCopy = (s, sc, v, cost, level) =>
  `${s.title ? s.title + ' — ' : ''}${s.sub} (${s.domain})\n` +
  `Pain: ${s.pain}\n` +
  `Solution: ${s.idea}\n` +
  `Approaches: ${s.chips.join(', ')}\n` +
  `Prototype: ₹${cost.toLocaleString('en-IN')} · ${level} · ${sc.res}% field resilience\n` +
  `Verdict: ${v[0]}\n` +
  `${summary(s, sc, v, cost)}` +
  (s.team ? `\nTeam: ${s.team}` : '');

export async function generateParts(goal, existingNames = []) {
  if (!KEY) {
    return {
      source: null,
      parts: [],
      error: 'Gemini API key is missing. Add VITE_GEMINI_API_KEY in .env to use AI suggestions, or add parts manually below.',
    };
  }
  const prompt = `Suggest exactly 4 practical, low-cost engineering components for an Indian 1st-year college prototype matching: "${goal}". Avoid duplicating: ${existingNames.slice(0, 10).join(', ')}. Reply ONLY as JSON array of objects with keys: name (string, max 4 words), cat (integer 0=Hardware & Sensors, 1=Microcontrollers & Power, 2=Software & Cloud, 3=Physical & Enclosure), cost (integer INR estimate, realistic Indian retail), role (one of Source, Processor, Sensor, Actuator, Interface, Enclosure, Service), cx (integer 1-3), io (short power/IO spec string), desc (1 short sentence).`;
  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    );
    if (!r.ok) {
      let detail = '';
      try {
        const errBody = await r.json();
        detail = errBody?.error?.message || '';
      } catch {
        // ignore parse error
      }
      return {
        source: null,
        parts: [],
        error: `Gemini API error (HTTP ${r.status})${detail ? `: ${detail}` : ''}`,
      };
    }
    const data = await r.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    const arr = JSON.parse(cleaned);
    if (Array.isArray(arr) && arr.length) {
      return {
        source: 'gemini',
        error: '',
        parts: arr.slice(0, 4).map((p) => ({
          name: String(p.name || 'Custom Part').slice(0, 42),
          cat: Math.min(3, Math.max(0, Number(p.cat) || 0)),
          cost: Math.max(0, Math.round(Number(p.cost) || 0)),
          role: p.role || 'Sensor',
          cx: Math.min(3, Math.max(1, Number(p.cx) || 1)),
          io: String(p.io || '').slice(0, 40),
          desc: String(p.desc || '').slice(0, 120),
        })),
      };
    }
    return { source: null, parts: [], error: 'Gemini returned no parts. Try rephrasing your goal.' };
  } catch (e) {
    return { source: null, parts: [], error: `Could not reach Gemini API: ${e?.message || 'Network error'}` };
  }
}
