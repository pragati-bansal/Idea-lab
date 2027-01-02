// Pure deterministic swap/derangement logic, workspace schema & Figma URL validator.
// Zero React dependencies — directly testable in Node.

export const EMPTY_EMPATHY = {
  says: '',
  thinks: '',
  does: '',
  feels: '',
  pains: '',
  gains: '',
  hiddenTruth: '',
  unlocked: ['says', 'does'],
};

export const INITIAL_WORKSPACE = {
  phase: 0,
  maxPhase: 0,
  readyToSwap: false,
  sparks: 10,
  vaultKeys: 2,
  awards: {},
  persona: {
    name: '',
    trait: 'Curious',
    title: '',
  },
  survival: {
    picked: [],
    locked: false,
    pct: 0,
    verdict: '',
  },
  client: {
    domain: '',
    sub: '',
    custom: false,
    ownWords: '',
    pointers: [''],
    empathy: { ...EMPTY_EMPATHY },
    submittedAt: null,
  },
  organiser: {
    forGroupId: null,
    understanding: '',
    initialIdea: '',
    empathy: { ...EMPTY_EMPATHY },
    solutionPoints: [''],
    twistResponse: '',
    figmaUrl: '',
    figmaNotes: '',
    model3d: {
      sceneTheme: 'grid',
      chassis: 'none',
      finish: 'carbon',
      parts: [],
      customParts: [],
      partQty: {},
      partOffsets: {},
      partScales: {},
      elecObjects: [],
      sceneObjects: [],
      showWires: true,
      mode3d: 'creativity',
    },
  },
  review: {
    pointerStatus: {}, // { [index]: 'solved' | 'partial' | 'missed' }
    mistakes: [''],
    feedback: '',
    completed: false,
  },
  summit: {
    defense: '',
    evolution: '',
    completed: false,
  },
};

function normEmpathy(raw) {
  const e = raw && typeof raw === 'object' ? raw : {};
  const unlocked = Array.isArray(e.unlocked)
    ? Array.from(new Set(['says', 'does', ...e.unlocked.filter(Boolean)]))
    : ['says', 'does'];
  return {
    says: typeof e.says === 'string' ? e.says : '',
    thinks: typeof e.thinks === 'string' ? e.thinks : '',
    does: typeof e.does === 'string' ? e.does : '',
    feels: typeof e.feels === 'string' ? e.feels : '',
    pains: typeof e.pains === 'string' ? e.pains : '',
    gains: typeof e.gains === 'string' ? e.gains : '',
    hiddenTruth: typeof e.hiddenTruth === 'string' ? e.hiddenTruth : '',
    unlocked,
  };
}

function safePlainMap(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    out[k] = v;
  }
  return out;
}

export function normalizeWorkspace(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const client = src.client && typeof src.client === 'object' ? src.client : {};
  const organiser = src.organiser && typeof src.organiser === 'object' ? src.organiser : {};
  const model3d = organiser.model3d && typeof organiser.model3d === 'object' ? organiser.model3d : {};
  const review = src.review && typeof src.review === 'object' ? src.review : {};
  const persona = src.persona && typeof src.persona === 'object' ? src.persona : {};
  const survival = src.survival && typeof src.survival === 'object' ? src.survival : {};
  const summit = src.summit && typeof src.summit === 'object' ? src.summit : {};

  const phase = Math.min(5, Math.max(0, Number.isFinite(Number(src.phase)) ? Number(src.phase) : 0));
  const maxPhase = Math.min(5, Math.max(phase, Number.isFinite(Number(src.maxPhase)) ? Number(src.maxPhase) : phase));

  return {
    phase,
    maxPhase,
    readyToSwap: Boolean(src.readyToSwap),
    sparks: Math.max(0, Math.min(2000, Number(src.sparks ?? 10) || 0)),
    vaultKeys: Math.max(0, Math.min(50, Number(src.vaultKeys ?? 2) || 0)),
    awards: safePlainMap(src.awards),
    persona: {
      name: typeof persona.name === 'string' ? persona.name : '',
      trait: typeof persona.trait === 'string' ? persona.trait : 'Curious',
      title: typeof persona.title === 'string' ? persona.title : '',
    },
    survival: {
      picked: Array.isArray(survival.picked) ? survival.picked.slice(0, 5) : [],
      locked: Boolean(survival.locked),
      pct: Number(survival.pct) || 0,
      verdict: typeof survival.verdict === 'string' ? survival.verdict : '',
    },
    client: {
      domain: typeof client.domain === 'string' ? client.domain : '',
      sub: typeof client.sub === 'string' ? client.sub : '',
      custom: Boolean(client.custom),
      ownWords: typeof client.ownWords === 'string' ? client.ownWords : '',
      pointers: Array.isArray(client.pointers) && client.pointers.length ? client.pointers.map(String) : [''],
      empathy: normEmpathy(client.empathy),
      submittedAt: client.submittedAt || null,
    },
    organiser: {
      forGroupId: organiser.forGroupId || null,
      understanding: typeof organiser.understanding === 'string' ? organiser.understanding : '',
      initialIdea: typeof organiser.initialIdea === 'string' ? organiser.initialIdea : '',
      empathy: normEmpathy(organiser.empathy),
      solutionPoints: Array.isArray(organiser.solutionPoints) && organiser.solutionPoints.length ? organiser.solutionPoints.map(String) : [''],
      twistResponse: typeof organiser.twistResponse === 'string' ? organiser.twistResponse : '',
      figmaUrl: typeof organiser.figmaUrl === 'string' ? organiser.figmaUrl : '',
      figmaNotes: typeof organiser.figmaNotes === 'string' ? organiser.figmaNotes : '',
      model3d: {
        ...INITIAL_WORKSPACE.organiser.model3d,
        ...safePlainMap(model3d),
        parts: Array.isArray(model3d.parts) ? model3d.parts : [],
        customParts: Array.isArray(model3d.customParts) ? model3d.customParts : [],
        elecObjects: Array.isArray(model3d.elecObjects) ? model3d.elecObjects : [],
        sceneObjects: Array.isArray(model3d.sceneObjects) ? model3d.sceneObjects : [],
        partQty: safePlainMap(model3d.partQty),
        partOffsets: safePlainMap(model3d.partOffsets),
        partScales: safePlainMap(model3d.partScales),
      },
    },
    review: {
      pointerStatus: safePlainMap(review.pointerStatus),
      mistakes: Array.isArray(review.mistakes) && review.mistakes.length ? review.mistakes.map(String) : [''],
      feedback: typeof review.feedback === 'string' ? review.feedback : '',
      completed: Boolean(review.completed),
    },
    summit: {
      defense: typeof summit.defense === 'string' ? summit.defense : '',
      evolution: typeof summit.evolution === 'string' ? summit.evolution : '',
      completed: Boolean(summit.completed),
    },
    _rev: src._rev,
    _clientId: src._clientId,
    _updatedBy: src._updatedBy,
  };
}

// Guaranteed O(n) random derangement: NO team ever gets its own problem when n >= 2.
export function computeDerangement(teamIds = []) {
  const unique = Array.from(new Set(teamIds.filter(Boolean)));
  if (unique.length < 2) return {};

  const shuffled = [...unique];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  for (let i = 0; i < shuffled.length; i++) {
    if (shuffled[i] === unique[i]) {
      const swapWith = (i + 1) % shuffled.length;
      [shuffled[i], shuffled[swapWith]] = [shuffled[swapWith], shuffled[i]];
    }
  }
  const map = {};
  unique.forEach((orgId, i) => {
    map[orgId] = shuffled[i];
  });
  return map;
}

export function findSolverForClient(swapMap = {}, clientGroupId) {
  if (!swapMap || !clientGroupId) return null;
  for (const [orgId, cId] of Object.entries(swapMap)) {
    if (cId === clientGroupId) return orgId;
  }
  return null;
}

export function parseFigmaEmbed(raw = '') {
  const trimmed = String(raw || '').replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!trimmed) return { valid: false, empty: true, embedUrl: '', openUrl: '' };
  if (trimmed.length > 2048) return { valid: false, empty: false, error: 'URL is too long.' };
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:') return { valid: false, empty: false, error: 'Use an https:// Figma link.' };
    if (u.username || u.password) return { valid: false, empty: false, error: 'URL must not contain credentials.' };
    const host = u.hostname.toLowerCase();
    const isFigmaHost = host === 'www.figma.com' || host === 'figma.com' || host === 'embed.figma.com';
    if (!isFigmaHost) return { valid: false, empty: false, error: 'Link must be from figma.com.' };
    const pathOk = /^\/(file|design|proto|board|deck|embed|make)\//.test(u.pathname);
    if (!pathOk && host !== 'embed.figma.com') {
      return { valid: false, empty: false, error: 'Paste a Figma file, design, proto, or board link.' };
    }
    const cleanUrl = u.toString();
    const embedUrl =
      host === 'embed.figma.com'
        ? cleanUrl
        : `https://www.figma.com/embed?embed_host=gridwork&url=${encodeURIComponent(cleanUrl)}`;
    return { valid: true, empty: false, embedUrl, openUrl: cleanUrl };
  } catch {
    return { valid: false, empty: false, error: 'Enter a valid Figma URL (https://www.figma.com/...).' };
  }
}

export const PHASE_LABELS = [
  { id: 0, title: 'Trailhead Camp', short: 'Camp' },
  { id: 1, title: 'Discover & Define', short: 'Discover' },
  { id: 2, title: 'The Great Swap', short: 'Swap' },
  { id: 3, title: 'Prototype Arena', short: 'Arena' },
  { id: 4, title: 'The Back Swap', short: 'Review' },
  { id: 5, title: 'The Summit', short: 'Summit' },
];
