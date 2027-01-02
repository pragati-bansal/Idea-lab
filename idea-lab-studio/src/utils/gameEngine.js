// Pure game engine for Gridwork — Immersive Dark-Forest Design Thinking Adventure.
// Handles persona generation, forest survival challenge, Spark Points, Vault Keys,
// GM twists, and progressive mission backdrops / mystery states.

export const PERSONALITY_TRAITS = [
  { id: 'Analytical', desc: 'Breaks chaos into sharp logic', symbol: '◇', color: '#38bdf8' },
  { id: 'Curious', desc: 'Asks the question everyone skipped', symbol: '✦', color: '#f5b942' },
  { id: 'Perfectionist', desc: 'Spots the 1mm flaw immediately', symbol: '◈', color: '#34d399' },
  { id: 'Bold', desc: 'Pitches the daring pivot first', symbol: '▲', color: '#fb7185' },
  { id: 'Resourceful', desc: 'Builds magic with half the budget', symbol: '❖', color: '#a3e635' },
  { id: 'Simple', desc: 'Cuts noise down to what works', symbol: '○', color: '#e2e8f0' },
  { id: 'Mindful', desc: 'Hears the quietest user in the room', symbol: '☾', color: '#c084fc' },
  { id: 'Strategic', desc: 'Thinks three checkpoints ahead', symbol: '⬡', color: '#fbbf24' },
];

export function getTraitMeta(traitId) {
  return PERSONALITY_TRAITS.find((t) => t.id === traitId) || PERSONALITY_TRAITS[1];
}

export function buildPersonaTitle(rawName = '', trait = '') {
  const clean = String(rawName || 'Explorer').trim().split(/\s+/)[0] || 'Explorer';
  const safeName = clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
  if (trait && PERSONALITY_TRAITS.some((t) => t.id === trait)) {
    return `${trait} ${safeName}`;
  }
  const first = safeName.charAt(0).toUpperCase();
  const byLetter = {
    P: 'Perfectionist',
    S: 'Simple',
    A: 'Analytical',
    C: 'Curious',
    R: 'Resourceful',
    M: 'Mindful',
    B: 'Bold',
    K: 'Curious',
    I: 'Strategic',
  };
  if (byLetter[first]) return `${byLetter[first]} ${safeName}`;
  const hash = Array.from(safeName).reduce((a, ch) => a + ch.charCodeAt(0), 0);
  return `${PERSONALITY_TRAITS[hash % PERSONALITY_TRAITS.length].id} ${safeName}`;
}

// Chapter 00 — Forest Survival Icebreaker (Pick EXACTLY 5 from 12!)
export const SURVIVAL_LIMIT = 5;
export const SURVIVAL_ITEMS = [
  { id: 'filter', name: 'Water Purifier Straw', tag: 'Hydration', score: 25, desc: 'Clean drinking water from any stream.' },
  { id: 'ferro', name: 'Fire Starter Rod', tag: 'Warmth', score: 22, desc: 'Sparks even in damp forest rain.' },
  { id: 'medkit', name: 'First Aid Kit', tag: 'Safety', score: 22, desc: 'Stops bleeding and treats infections.' },
  { id: 'tarp', name: 'Waterproof Tarp', tag: 'Shelter', score: 20, desc: 'Blocks rain, wind, and ground dampness.' },
  { id: 'knife', name: 'Folding Utility Knife', tag: 'Tool', score: 20, desc: 'Cuts cord, branches, and repairs gear.' },
  { id: 'rope', name: 'Paracord (50 ft)', tag: 'Utility', score: 16, desc: 'Rig shelter, traps, or splint gear.' },
  { id: 'blanket', name: 'Thermal Blanket', tag: 'Warmth', score: 15, desc: 'Traps 90% body heat at night.' },
  { id: 'mirror', name: 'Signal Mirror', tag: 'Rescue', score: 14, desc: 'Flashes rescuers miles away.' },
  { id: 'whistle', name: 'Storm Whistle', tag: 'Rescue', score: 13, desc: 'Calls out when voice gives up.' },
  { id: 'torch', name: 'Solar Torch', tag: 'Light', score: 12, desc: 'Recharges by day, lights camp at night.' },
  { id: 'salt', name: 'Electrolytes Pack', tag: 'Health', score: 11, desc: 'Prevents dehydration fatigue.' },
  { id: 'book', name: 'Notebook & Pencil', tag: 'Strategy', score: 8, desc: 'Maps trails and tracks decisions.' },
];

export function scoreSurvivalPick(ids = []) {
  const picked = SURVIVAL_ITEMS.filter((it) => ids.includes(it.id));
  const rawScore = picked.reduce((sum, it) => sum + it.score, 0);
  const categories = new Set(picked.map((it) => it.tag));
  const diversityBonus = categories.size >= 4 ? 12 : categories.size === 3 ? 6 : 0;
  const pct = Math.min(100, Math.round(((rawScore + diversityBonus) / 118) * 100));
  const sparks = Math.max(20, Math.round(pct * 0.6));
  const keys = pct >= 70 ? 2 : 1;
  return {
    pct,
    sparks,
    keys,
    tags: Array.from(categories),
    verdict:
      pct >= 85
        ? 'Elite Survival Squad — balanced water, shelter, warmth & rescue.'
        : pct >= 68
        ? 'Strong Camp Plan — solid priorities with one small gap.'
        : 'Risky Loadout — talk about what your squad left behind.',
  };
}

// Game Master Live Twists / Events
export const GM_TWISTS = [
  { id: 'budget30', name: 'Budget Cut (−30%)', msg: 'Your prototype budget just dropped by 30%. Cut or simplify one feature.' },
  { id: 'offline', name: 'Dead Signal Zone', msg: 'No internet in the forest. Make your solution work completely offline.' },
  { id: 'rotate', name: 'Member Rotation', msg: 'Send one teammate to scout another squad for 2 minutes.' },
  { id: 'audit', name: 'Freeze & Audit', msg: 'Hands off keyboards. The Game Master is auditing assumptions right now.' },
  { id: 'time', name: 'Storm Incoming', msg: 'Time crunch! Cut your pitch down to 60 seconds sharp.' },
  { id: 'power', name: 'Power Outage', msg: 'The grid just died. Show how your solution handles a 6-hour blackout.' },
];

export const GM_TWIST_MAP = Object.fromEntries(GM_TWISTS.map((t) => [t.id, t]));

// 6 Progressive Adventure Checkpoints — names & details stay hidden behind mist until unlocked!
export const CHECKPOINTS = [
  {
    id: 0,
    code: 'I',
    name: 'Trailhead Camp',
    short: 'Camp',
    mysteryTitle: 'Veiled Clearing',
    x: 14,
    y: 64,
    sub: 'Forge your explorer identity & survive dusk.',
    bg: '/images/forest-camp.jpg',
    revealHeadline: 'Welcome to the Clearing',
    revealLine: 'Before the trail opens, prove your squad can survive the night.',
  },
  {
    id: 1,
    code: 'II',
    name: 'Whispering Ridge',
    short: 'Discover',
    mysteryTitle: 'Hidden Ridge',
    x: 30,
    y: 40,
    sub: 'Uncover a real challenge & seal your brief.',
    bg: '/images/forest-ridge.jpg',
    revealHeadline: 'Whispering Ridge Opens',
    revealLine: 'A stone lantern ignites above the mist. Speak the problem clearly.',
  },
  {
    id: 2,
    code: 'III',
    name: 'The Great Swap',
    short: 'Swap',
    mysteryTitle: '???',
    x: 46,
    y: 58,
    sub: 'Another squad’s fate now rests in your hands.',
    bg: '/images/forest-ridge.jpg',
    revealHeadline: 'The Forest Shifts Your Fate',
    revealLine: 'Briefs have been exchanged in the dark. Step into a stranger’s shoes.',
    surprise: true,
  },
  {
    id: 3,
    code: 'IV',
    name: 'Prototype Arena',
    short: 'Arena',
    mysteryTitle: '???',
    x: 62,
    y: 32,
    sub: 'Forge your solution in 3D & Figma.',
    bg: '/images/forest-world.jpg',
    revealHeadline: 'Enter the Prototype Arena',
    revealLine: 'Ideas mean nothing until built. Bring the solution to life.',
  },
  {
    id: 4,
    code: 'V',
    name: 'Echo Valley',
    short: 'Return',
    mysteryTitle: '???',
    x: 76,
    y: 50,
    sub: 'Your original challenge returns transformed.',
    bg: '/images/forest-ridge.jpg',
    revealHeadline: 'Your Challenge Returns',
    revealLine: 'Inspect what the other squad built for you — hold nothing back.',
    surprise: true,
  },
  {
    id: 5,
    code: 'VI',
    name: 'The Summit',
    short: 'Summit',
    mysteryTitle: '???',
    x: 88,
    y: 20,
    sub: 'Defend how your journey reshaped the solution.',
    bg: '/images/forest-summit.jpg',
    revealHeadline: 'You Reached the Summit',
    revealLine: 'Above the clouds, stand before the lanterns and defend what you forged.',
  },
];

export function getCheckpoint(id) {
  return CHECKPOINTS.find((c) => c.id === id) || CHECKPOINTS[0];
}
