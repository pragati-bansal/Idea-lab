// Calls the secure server-side Vercel proxy (/api/ai) so NO Gemini API key ever ships in the browser bundle.
// In local Vite dev without `vercel dev`, returns a clear setup message instead of bundling secrets client-side.

export const HAS_GEMINI_KEY = true;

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

async function callAiProxy(payload) {
  try {
    const r = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const contentType = r.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        error: 'AI proxy (/api/ai) is only available when deployed on Vercel or run with `vercel dev`.',
      };
    }
    const data = await r.json();
    if (!r.ok) {
      return { error: data?.error || 'AI service is temporarily unavailable. Please try again.' };
    }
    return data;
  } catch {
    return { error: 'Could not reach AI service. Please check your connection and try again.' };
  }
}

export async function askMentor(s, tone = 'roast') {
  const data = await callAiProxy({
    action: 'mentor',
    tone: tone === 'coach' ? 'coach' : 'roast',
    domain: s.domain || '',
    sub: s.sub || '',
    pain: s.pain || '',
    chips: Array.isArray(s.chips) ? s.chips.slice(0, 8) : [],
    idea: s.idea || '',
  });
  if (data?.error) return { error: data.error };
  if (data?.flaw && data?.exists && data?.twist) {
    return { flaw: data.flaw, exists: data.exists, twist: data.twist, source: 'gemini', tone };
  }
  return { error: 'Unexpected AI response. Please try again.' };
}

export async function generateParts(goal, existingNames = []) {
  const data = await callAiProxy({
    action: 'parts',
    goal: goal || '',
    existingNames: Array.isArray(existingNames) ? existingNames.slice(0, 20) : [],
  });
  if (data?.error) return { source: null, parts: [], error: data.error };
  if (Array.isArray(data?.parts) && data.parts.length) {
    return { source: 'gemini', error: '', parts: data.parts };
  }
  return { source: null, parts: [], error: 'No components returned. Try rephrasing your goal.' };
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
