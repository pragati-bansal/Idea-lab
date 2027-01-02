// Calls the secure server-side Vercel proxy (/api/ai) so NO Gemini API key ever ships in the browser bundle.
// In local Vite dev without `vercel dev`, returns a clear setup message instead of bundling secrets client-side.

import { empathyReqs, generateHmw } from '../data';
import { loadSession } from './classroomService';
import { loadStoredAuth } from './supabaseAuth';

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
    const headers = { 'Content-Type': 'application/json' };
    const sess = loadSession();
    if (sess?.sessionToken) headers['X-Session-Token'] = sess.sessionToken;
    const auth = loadStoredAuth();
    if (auth?.access_token) headers.Authorization = `Bearer ${auth.access_token}`;

    const r = await fetch('/api/ai', {
      method: 'POST',
      headers,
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

const DOMAIN_COMPETITORS = {
  'Smart City': 'Swachhata App, ICCC Smart City dashboards, and municipal grievance portals',
  'Waste Management': 'Swachhata App, Kabadiwala Connect, and Recykal',
  'Urban Mobility': 'Chalo, Namma Yatri, Google Maps live transit, and Rapido',
  'AgriTech': 'DeHaat, KisanSuvidha, Plantix, and Fasal sensors',
  'Clean Water': 'Jal Jeevan Mission dashboards, DrinkPrime, and TankAI level alerts',
  'Rural Healthcare': 'eSanjeevani, 108 Ambulance tracking, and mSehat',
  "Women's Safety": '112 India app, SafetiPin, and Himmat Plus',
  'Cyber Safety': 'Chakshu / Sanchar Saathi portal, 1930 helpline, and Truecaller scam alerts',
  'Road Safety': 'Mappls hazard alerts, iRAD crash logging, and basic solar road studs',
  'Elderly Care': 'Emoha, Khyaal, and basic GSM SOS pendants',
  EdTech: 'DIKSHA, SWAYAM, PhysicsWallah, and YouTube playlists',
  Accessibility: 'Be My Eyes, Seeing AI, and standard campus ramp retrofits',
};

// Honest rule-based Ideathon judge used ONLY when /api/ai isn't reachable (e.g., plain `vite` dev mode).
// Clearly labeled source: 'local' so it is never confused with Gemini AI.
export function localJudgeCritique(s, tone = 'roast') {
  const idea = String(s.idea || '');
  const low = idea.toLowerCase();
  const chips = Array.isArray(s.chips) ? s.chips : [];
  const prof = s.empathyProfile || {};
  const cliches = detectCliches(idea, chips);

  let flaw = '';
  if (prof.twistIgnored && prof.twistHeadline) {
    flaw =
      tone === 'roast'
        ? `You literally skipped the Step 3 twist (“${prof.twistHeadline}”) and kept your first pick — judges will eat that alive in 10 seconds! Show how you protect ${prof.squeezedLabel || 'that ignored group'}.`
        : `Your team stayed with your first pick despite “${prof.twistHeadline}”. Try adding one backup step for ${prof.squeezedLabel || 'the people left out'}.`;
  } else if (cliches.length) {
    flaw = cliches[0] + ' Explain the exact moment a real person uses it without being forced.';
  } else if (!/\b(offline|sms|voice|hindi|regional|solar|battery|low[- ]cost|₹|ip65|rain|dust|buzzer)\b/.test(low)) {
    flaw =
      tone === 'roast'
        ? `Reads like a clean AC-room demo — what happens to "${s.sub}" when Wi-Fi dies, power cuts for 6 hours, or someone doesn't read English?`
        : `Good start! Strengthen it by specifying how it survives weak signal, power cuts, or non-English users.`;
  } else if (chips.includes('AI Computer Vision') && !/\b(light|camera|cost|dataset|night|rain)\b/.test(low)) {
    flaw =
      tone === 'roast'
        ? `Throwing "AI Computer Vision" at "${s.sub}" sounds cool until monsoon darkness and a ₹5,500 Raspberry Pi blow your budget. Say what exact image enters and why a simpler sensor won't work.`
        : `Check whether a cheaper sensor works before paying for Computer Vision — judges love frugal proof.`;
  } else {
    flaw =
      tone === 'roast'
        ? `Sharp idea, now prove adoption: after week two, why will tired users still bother with "${s.sub}" once the novelty wears off?`
        : `Strong core direction! Next, define the one daily habit or trigger that keeps people using it after week two.`;
  }

  const existsBase = DOMAIN_COMPETITORS[s.domain] || 'existing municipal portals, WhatsApp groups, and manual paper logs';
  const exists = `Similar attempts already exist: ${existsBase}. Tell judges in one line why yours beats them on the street/campus — faster, cheaper, or offline-first.`;

  const hack = prof.groundHack?.title;
  const twist = hack
    ? `Build your pitch around “${hack}” — demo the failure moment first (not the dashboard!) so judges immediately feel why your version matters.`
    : `Flip the pitch: skip the app signup completely and add a zero-tap physical cue (LED, buzzer, or missed-call SMS) that works on day one for anyone.`;

  return { flaw, exists, twist, source: 'local', tone };
}

export async function askMentor(s, tone = 'roast') {
  const autoReqs = empathyReqs(s.picks || [], s.priorityTag || null).map((r) => `${r.tag}${r.isCore ? ' (#1 PRIORITY)' : ''}: ${r.need}`);
  const customReqs = Array.isArray(s.customReqs) ? s.customReqs.map((r) => `Custom: ${r.text}`).slice(0, 3) : [];
  const prof = s.empathyProfile || {};
  const empathyNote = [
    prof.formatLabel ? `Activity: ${prof.formatLabel}` : '',
    prof.initialPick ? `First pick: ${prof.initialPick}` : '',
    prof.twistHeadline ? `Twist hit: ${prof.twistHeadline}` : '',
    prof.twistIgnored ? 'WARNING: Team IGNORED the twist and stuck with their first pick — roast them directly on this!' : '',
    prof.groundHack?.title ? `Suggested Ground Hack: ${prof.groundHack.title} (${prof.hackUnlocked ? 'unlocked' : 'missed'})` : '',
    prof.squeezedLabel ? `Felt the squeeze: ${prof.squeezedLabel}` : '',
    prof.moveLabel ? `After twist: ${prof.moveLabel}` : '',
    (prof.teamNote || prof.observation) ? `Team note: "${prof.teamNote || prof.observation}"` : '',
  ].filter(Boolean).join(' | ');
  const hmw = s.hmw?.trim() || (s.picks?.length ? generateHmw(s.domain, s.sub, s.picks, s.priorityTag, s.chaos) : '');
  const data = await callAiProxy({
    action: 'mentor',
    tone: tone === 'coach' ? 'coach' : 'roast',
    domain: s.domain || '',
    sub: s.sub || '',
    pain: s.pain || '',
    hmw,
    empathyNote,
    requirements: [...autoReqs, ...customReqs].slice(0, 6),
    chips: Array.isArray(s.chips) ? s.chips.slice(0, 8) : [],
    idea: s.idea || '',
  });
  if (data?.flaw && data?.exists && data?.twist) {
    return { flaw: data.flaw, exists: data.exists, twist: data.twist, source: 'gemini', tone };
  }
  // Fall back transparently to the honest Instant Judge Check when /api/ai isn't available locally
  return { ...localJudgeCritique(s, tone), notice: data?.error || '' };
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

export const defaultFlow = (s) => {
  const prof = s.empathyProfile || {};
  const hack = prof.groundHack?.title;
  return [
    { id: 'f1', t: 'Spot the problem', d: `${s.chips?.[0] || 'The system'} detects what happens with "${s.sub}" right away.` },
    { id: 'f2', t: 'Smart check', d: hack ? `Applies Ground Hack: ${hack} (${prof.groundHack.desc}).` : 'Filters the reading and decides when to act.' },
    { id: 'f3', t: 'Reach the user', d: prof.squeezedLabel ? `Alerts and protects ${prof.squeezedLabel} first — not just a dashboard.` : 'Alerts the right person or triggers the fix automatically.' },
    {
      id: 'f4',
      t: 'Real impact',
      d: s.pain ? `Fixes: ${s.pain.trim().replace(/[.!?]+$/, '').charAt(0).toLowerCase() + s.pain.trim().replace(/[.!?]+$/, '').slice(1)}.` : 'Saves time, money, or prevents harm.',
    },
  ];
};

export const summary = (s, sc, v, cost) =>
  `This project tackles "${s.sub}" in ${s.domain} with ${s.parts.length} components for about ₹${cost.toLocaleString('en-IN')}, aimed at a core pain: ${s.pain.charAt(0).toLowerCase() + s.pain.slice(1)}. It holds up on ${sc.res}% of four Indian field stress tests, so ${v[1]}.`;

export const pitchCopy = (s, sc, v, cost, level, alignment = null) =>
  `${s.title ? s.title + ' — ' : ''}${s.sub} (${s.domain})\n` +
  (s.empathyProfile?.squeezedLabel ? `Who felt the squeeze: ${s.empathyProfile.squeezedLabel}\n` : '') +
  (s.empathyProfile?.moveLabel ? `After twist: ${s.empathyProfile.moveLabel}\n` : '') +
  (s.empathyProfile?.blindSpot ? `Watch out for: ${s.empathyProfile.blindSpot}\n` : '') +
  (s.empathyProfile?.groundHack?.title ? `Step 3 Ground Hack: ${s.empathyProfile.groundHack.title}\n` : '') +
  (s.hmw?.trim() ? `Mission (HMW): ${s.hmw.trim()}\n` : '') +
  `Pain: ${s.pain}\n` +
  (alignment?.hasEmpathy
    ? `Empathy Alignment: ${alignment.scorePct}% (${alignment.solvedCount}/${alignment.totalCount} solved — ${alignment.items.map((x) => `${x.tag}: ${x.status}`).join(', ')})\n`
    : '') +
  `Solution: ${s.idea}\n` +
  `Approaches: ${s.chips.join(', ')}\n` +
  `Prototype: ₹${cost.toLocaleString('en-IN')} · ${level} · ${sc.res}% field resilience\n` +
  `Verdict: ${v[0]}\n` +
  `${summary(s, sc, v, cost)}` +
  (s.team ? `\nTeam: ${s.team}` : '');
