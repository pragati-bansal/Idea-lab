import { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react';
import { motion, Reorder, AnimatePresence } from 'framer-motion';
import * as L from 'lucide-react';
import {
  DOMAINS,
  GROUPS,
  GROUP_IMG,
  CATS,
  PARTS,
  PM,
  CHIPS,
  FIXES,
  FM,
  TESTS,
  STEPS,
  SCENES,
  PAIN,
  MSG,
  KITS,
  CHAOS_MODES,
  CM,
  evalTests,
  checkChaos,
  diagnoseCanvas,
  resolveCatalog,
  validateBuild,
  nextActions,
  metrics,
  scoresOf,
  verdictOf,
  empathyReqs,
  checkIdeaEmpathy,
  evaluateEmpathyAlignment,
  buildUserPersona,
  generateHmw,
} from './data';
import { askMentor, detectCliches, defaultFlow, summary, pitchCopy } from './services/aiMentor';
import { sfx } from './utils/sound';
import {
  SparkBurst,
  AiBadge,
  ScoreBar,
  AmbientBackdrop,
  SpotlightHandlers,
  VisualBanner,
} from './components/Effects';
const Prototype3D = lazy(() => import('./components/Prototype3D'));
import ModularBuilder from './components/ModularBuilder';
import EmpathySim from './components/EmpathySim';
import BlueprintCanvas from './components/BlueprintCanvas';
import { makeTopicKey, isTwistCovered } from './utils/empathySim';
import { GoogleSignInModal, AccountButton } from './components/GoogleAuth';
import RoleGate from './components/RoleGate';
import StudentJoin from './components/StudentJoin';
import TeacherPortal from './components/TeacherPortal';
import RoomPreview from './components/RoomPreview';
import {
  loadSession,
  saveSession,
  getMyGroup,
  saveGroupWorkspace,
  leaveGroup,
} from './services/classroomService';
import { isSessionExpired } from './utils/security';

const KEY = 'idea-lab-studio-v1';
const AUTH_KEY = 'idea-lab-studio-auth';

const keyForUser = (user) => (user?.email ? `${KEY}-${user.email.toLowerCase()}` : KEY);

function loadProjectState(storageKey) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey)) || {};
    const merged = { ...init, ...saved };
    if (!DOMAINS.some((d) => d.name === merged.domain)) {
      merged.domain = null;
      merged.step = 1;
      merged.max = 1;
    }
    if (merged.chaos && !CM[merged.chaos]) merged.chaos = null;
    merged.customParts = Array.isArray(merged.customParts) ? merged.customParts : [];
    merged.catalogEdits = merged.catalogEdits && typeof merged.catalogEdits === 'object' ? merged.catalogEdits : {};
    merged.savedTemplates = Array.isArray(merged.savedTemplates) ? merged.savedTemplates : [];
    merged.partQty = merged.partQty && typeof merged.partQty === 'object' ? merged.partQty : {};
    merged.sceneObjects = Array.isArray(merged.sceneObjects) ? merged.sceneObjects : [];
    merged.elecObjects = Array.isArray(merged.elecObjects) ? merged.elecObjects : [];
    merged.workbenchMode = ['flow', 'electrical', 'creativity'].includes(merged.workbenchMode) ? merged.workbenchMode : 'flow';
    merged.sceneTheme = typeof merged.sceneTheme === 'string' ? merged.sceneTheme : 'grid';
    merged.partOffsets = merged.partOffsets && typeof merged.partOffsets === 'object' ? merged.partOffsets : {};
    merged.partScales = merged.partScales && typeof merged.partScales === 'object' ? merged.partScales : {};
    merged.showWires = merged.showWires !== false;
    merged.assemblyMode = ['sealed', 'exploded', 'xray'].includes(merged.assemblyMode) ? merged.assemblyMode : 'sealed';
    merged.blueprint = merged.blueprint && typeof merged.blueprint === 'object' ? merged.blueprint : {};
    const liveMap = resolveCatalog(merged.customParts, merged.catalogEdits).map;
    merged.parts = Array.isArray(merged.parts) ? merged.parts.filter((id) => liveMap[id]) : [];
    merged.fixes = Array.isArray(merged.fixes) ? merged.fixes.filter((id) => FM[id]) : [];
    merged.picks = Array.isArray(merged.picks) ? merged.picks : [];
    merged.customReqs = Array.isArray(merged.customReqs) ? merged.customReqs.filter((r) => r && typeof r.text === 'string').slice(0, 6) : [];
    merged.priorityTag = typeof merged.priorityTag === 'string' ? merged.priorityTag : null;
    merged.hmw = typeof merged.hmw === 'string' ? merged.hmw : '';
    merged.hmwEdited = Boolean(merged.hmwEdited);
    const expectedTopicKey = makeTopicKey(merged.domain, merged.sub, merged.custom);
    merged.empathyProfile =
      merged.empathyProfile &&
      typeof merged.empathyProfile === 'object' &&
      merged.empathyProfile.topicKey === expectedTopicKey
        ? merged.empathyProfile
        : {};
    merged.empathyTeamVotes = Array.isArray(merged.empathyTeamVotes)
      ? merged.empathyTeamVotes.filter((v) => v?.topicKey === expectedTopicKey).slice(0, 12)
      : [];
    // If saved profile didn't match active topicKey, clear derived Step 3 fields so zero bleed persists
    if (!merged.empathyProfile.topicKey) {
      merged.picks = [];
      merged.pain = '';
      merged.priorityTag = null;
      merged.hmw = '';
      merged.hmwEdited = false;
    }
    merged.chips = Array.isArray(merged.chips) ? merged.chips : [];
    merged.flow = Array.isArray(merged.flow) ? merged.flow : [];
    merged.step = Math.min(10, Math.max(1, Number(merged.step) || 1));
    merged.max = Math.min(10, Math.max(merged.step, Number(merged.max) || 1));
    return merged;
  } catch {
    return init;
  }
}

const init = {
  step: 1,
  max: 1,
  domain: null,
  sub: '',
  custom: false,
  picks: [],
  pain: '',
  priorityTag: null,
  customReqs: [],
  hmw: '',
  hmwEdited: false,
  empathyProfile: {},
  empathyTeamVotes: [],
  chips: [],
  idea: '',
  mentor: null,
  mentorTone: 'roast',
  flow: [],
  parts: [],
  partQty: {},
  customParts: [],
  catalogEdits: {},
  savedTemplates: [],
  fixes: [],
  chassis: 'box',
  finish: 'carbon',
  sceneTheme: 'grid',
  sceneObjects: [],
  elecObjects: [],
  partOffsets: {},
  partScales: {},
  showWires: true,
  assemblyMode: 'sealed',
  blueprint: {},
  workbenchMode: 'flow',
  snapshotElec: null,
  snapshot3d: null,
  chaos: null,
  sound: false,
  title: '',
  team: '',
};

const Ic = ({ n, ...p }) => {
  const C = L[n] || L.Circle;
  return <C {...p} />;
};

const card = 'rounded-2xl card-glass';
const btn = 'rounded-full px-5 py-2.5 text-sm font-medium transition active:scale-[0.98] disabled:opacity-35 disabled:pointer-events-none';
const inr = (v) => '₹' + v.toLocaleString('en-IN');
const COL = { pass: '#10B981', warn: '#F59E0B', fail: '#EF4444' };
const LAB = { pass: 'Pass', warn: 'Warning', fail: 'Fail' };
const PAIN_KEYS = Object.keys(PAIN);
const LANE_LABELS = ['Sense', 'Compute & Power', 'Cloud & UI', 'Housing'];

const top = (p) =>
  Object.entries(p.reduce((a, t) => ({ ...a, [t]: (a[t] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])[0][0];

const HeaderText = ({ t, sub, center = false, right }) => (
  <div className={`mb-8 flex flex-wrap items-end justify-between gap-4 ${center ? 'flex-col items-center text-center' : ''}`}>
    <div className={center ? 'max-w-xl' : 'max-w-2xl'}>
      <h1 className="font-display text-3xl leading-[1.12] md:text-[42px]">{t}</h1>
      {sub && <p className="mt-2.5 text-[15px] leading-relaxed text-mut">{sub}</p>}
    </div>
    {right}
  </div>
);

export default function App() {
  const [session, setSession] = useState(() => {
    const saved = loadSession();
    // Keep Teacher & Student sessions across refreshes, but always show RoleGate on fresh load instead of sticking in Solo Demo.
    if (saved?.role === 'solo' && window.location.hash !== '#/solo') {
      saveSession(null);
      return null;
    }
    return saved;
  });
  const [route, setRoute] = useState(() => {
    const h = window.location.hash || '#/';
    if (h.startsWith('#/teacher')) return 'teacher';
    if (h.startsWith('#/student')) return 'student';
    if (h.startsWith('#/preview/')) return 'preview';
    return 'home';
  });
  const [previewCode, setPreviewCode] = useState(() => {
    const h = window.location.hash || '';
    return h.startsWith('#/preview/') ? h.replace('#/preview/', '').trim().toUpperCase().slice(0, 8) : '';
  });
  const [syncStatus, setSyncStatus] = useState(''); // '' | 'saving' | 'saved' | 'error'
  const [syncNote, setSyncNote] = useState('');
  const [teamOpen, setTeamOpen] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [securityToast, setSecurityToast] = useState('');
  const [chaosToast, setChaosToast] = useState('');
  const saveTimerRef = useRef(null);
  const lastRemoteChaosRef = useRef(null);
  const clientIdRef = useRef('c_' + Math.random().toString(36).slice(2, 10));
  const lastRevRef = useRef(0);
  const dirtyRef = useRef(false);
  const skipNextSaveRef = useRef(false);

  const [authUser, setAuthUser] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(AUTH_KEY));
      if (!saved?.email || isSessionExpired(saved)) {
        localStorage.removeItem(AUTH_KEY);
        return null;
      }
      return saved;
    } catch {
      return null;
    }
  });
  const [authOpen, setAuthOpen] = useState(false);

  const [s, setS] = useState(() => loadProjectState(keyForUser(
    (() => {
      try {
        const saved = JSON.parse(localStorage.getItem(AUTH_KEY));
        return saved?.email ? saved : null;
      } catch {
        return null;
      }
    })()
  )));
  const [menuOpen, setMenuOpen] = useState(false);
  const [present, setPresent] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);

  const catalog = useMemo(
    () => resolveCatalog(s.customParts, s.catalogEdits),
    [s.customParts, s.catalogEdits]
  );

  const set = (p) => setS((o) => ({ ...o, ...p }));

  // Update active session & hash cleanly
  const applySession = (next) => {
    setSession(next);
    saveSession(next);
    if (!next) {
      window.location.hash = '#/';
      setRoute('home');
    } else if (next.role === 'teacher') {
      window.location.hash = '#/teacher';
      setRoute('teacher');
    } else if (next.role === 'student') {
      window.location.hash = `#/team/${next.group?.id || ''}`;
      setRoute('workspace');
    } else if (next.role === 'solo') {
      window.location.hash = '#/solo';
      setRoute('workspace');
    }
  };

  const leaveClassroom = () => {
    sfx.click(s.sound);
    clearTimeout(saveTimerRef.current);
    if (session?.role === 'student' && session.sessionToken) {
      leaveGroup(session.sessionToken).catch(() => { });
    }
    applySession(null);
  };

  // Strict URL Tampering Protection: students cannot open #/teacher or another group's ID
  useEffect(() => {
    const checkHashAndQuery = () => {
      const h = window.location.hash || '#/';
      const params = new URLSearchParams(window.location.search);
      const qGroup = params.get('group');

      if (session?.role === 'student' && session.group?.id) {
        const expected = `#/team/${session.group.id}`;
        const tamperedGroup =
          (h.startsWith('#/team/') && h !== expected) ||
          (qGroup && qGroup !== session.group.id);
        const tamperedTeacher = h.startsWith('#/teacher');

        if (tamperedGroup || tamperedTeacher) {
          setSecurityToast('Access blocked — you can only view your own team workspace.');
          setTimeout(() => setSecurityToast(''), 4000);
          if (qGroup) {
            params.delete('group');
            const qs = params.toString();
            window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : '') + expected);
          } else {
            window.location.hash = expected;
          }
        }
        return;
      }

      if (session?.role === 'teacher' && h !== '#/teacher') {
        window.location.hash = '#/teacher';
        setRoute('teacher');
        return;
      }

      if (!session || session.role === 'solo') {
        if (h.startsWith('#/preview/')) {
          setPreviewCode(h.replace('#/preview/', '').trim().toUpperCase().slice(0, 8));
          setRoute('preview');
        } else if (h.startsWith('#/teacher')) {
          if (session) {
            setSession(null);
            saveSession(null);
          }
          setRoute('teacher');
        } else if (h.startsWith('#/student')) {
          if (session) {
            setSession(null);
            saveSession(null);
          }
          setRoute('student');
        } else if (!session) {
          setRoute('home');
        }
      }
    };

    checkHashAndQuery();
    window.addEventListener('hashchange', checkHashAndQuery);
    return () => window.removeEventListener('hashchange', checkHashAndQuery);
  }, [session]);

  // Hydrate student workspace on refresh / join
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (session?.role !== 'student' || !session.sessionToken) {
      hydratedRef.current = false;
      return;
    }
    const ws = session.group?.workspace_state;
    if (!hydratedRef.current && ws && typeof ws === 'object' && Object.keys(ws).length > 0) {
      hydratedRef.current = true;
      lastRevRef.current = Number(ws._rev) || 0;
      skipNextSaveRef.current = true;
      setS((prev) => ({
        ...init,
        ...prev,
        ...ws,
        team: ws.team || session.group?.name || '',
        chaos: session.room?.active_constraint || ws.chaos || null,
      }));
    } else if (!hydratedRef.current) {
      hydratedRef.current = true;
      lastRevRef.current = 0;
      setS((prev) => ({
        ...init,
        sound: prev.sound,
        team: session.group?.name || '',
        chaos: session.room?.active_constraint || null,
      }));
    }
    lastRemoteChaosRef.current = session.room?.active_constraint || null;
  }, [session?.role, session?.sessionToken, session?.group?.id]);

  // Live multi-member collaboration poll: pulls teammates' edits + roster + teacher Chaos broadcasts
  useEffect(() => {
    if (session?.role !== 'student' || !session.sessionToken) return;
    let active = true;

    const poll = async () => {
      const res = await getMyGroup(session.sessionToken);
      if (!active || res?.error || !res.room) return;

      // 1. Live Teacher Chaos Mode broadcast
      const incomingChaos = res.room.active_constraint || null;
      if (incomingChaos !== lastRemoteChaosRef.current) {
        lastRemoteChaosRef.current = incomingChaos;
        skipNextSaveRef.current = true;
        setS((prev) => ({ ...prev, chaos: incomingChaos }));
        if (incomingChaos && CM[incomingChaos]) {
          sfx.warn(s.sound);
          setChaosToast(`Teacher triggered: ${CM[incomingChaos].name}`);
        } else {
          setChaosToast('Teacher cleared the active constraint.');
        }
        setTimeout(() => setChaosToast(''), 4500);
      }

      // 2. Pull teammate workspace edits when another member saved a newer revision
      const remoteWs = res.group?.workspace_state;
      const remoteRev = Number(remoteWs?._rev) || 0;
      const fromOther = remoteWs?._clientId && remoteWs._clientId !== clientIdRef.current;
      if (remoteWs && typeof remoteWs === 'object' && !dirtyRef.current && remoteRev > lastRevRef.current && fromOther) {
        lastRevRef.current = remoteRev;
        skipNextSaveRef.current = true;
        setS((prev) => ({
          ...prev,
          ...remoteWs,
          // Keep each teammate's active step view independent while unlocking furthest shared progress
          step: prev.step,
          max: Math.max(prev.max, Number(remoteWs.max) || 1, Number(remoteWs.step) || 1),
          chaos: lastRemoteChaosRef.current ?? remoteWs.chaos ?? prev.chaos,
        }));
        const who = remoteWs._updatedBy || 'teammate';
        setSyncNote(`Synced from ${who}`);
        setTimeout(() => setSyncNote(''), 3000);
      }

      // 3. Keep live teammate roster fresh inside session
      const curMembers = session.group?.members || [];
      const nextMembers = res.group?.members || [];
      const rosterChanged =
        nextMembers.length !== curMembers.length ||
        nextMembers.some((m, i) => m.id !== curMembers[i]?.id);
      if (rosterChanged) {
        const updated = { ...session, room: res.room, group: { ...session.group, members: nextMembers } };
        setSession(updated);
        saveSession(updated);
      }
    };

    const interval = setInterval(poll, 3500);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [session?.role, session?.sessionToken, s.sound]);

  // Auto-save student group workspace to Supabase / Local Adapter (debounced with revision metadata)
  useEffect(() => {
    if (session?.role !== 'student' || !session.sessionToken || !hydratedRef.current) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    dirtyRef.current = true;
    clearTimeout(saveTimerRef.current);
    setSyncStatus('saving');
    saveTimerRef.current = setTimeout(async () => {
      const { snapshot3d: _s1, snapshotElec: _s2, ...persistable } = s;
      const rev = Date.now();
      const payload = {
        ...persistable,
        _rev: rev,
        _clientId: clientIdRef.current,
        _updatedBy: session.member?.student_name || authUser?.name || 'Teammate',
      };
      const res = await saveGroupWorkspace(session.sessionToken, Math.max(s.step, s.max), payload);
      dirtyRef.current = false;
      if (!res?.error) {
        lastRevRef.current = rev;
        setSyncStatus('saved');
      } else {
        setSyncStatus('error');
      }
    }, 850);
    return () => clearTimeout(saveTimerRef.current);
  }, [s, session?.role, session?.sessionToken]);

  useEffect(() => {
    try {
      const { snapshot3d: _s1, snapshotElec: _s2, ...persistable } = s;
      localStorage.setItem(keyForUser(authUser), JSON.stringify(persistable));
    } catch {
      // ignore storage quota errors
    }
  }, [s, authUser]);

  const handleSignInSuccess = (profile) => {
    sfx.chime(s.sound);
    setAuthUser(profile);
    try {
      localStorage.setItem(AUTH_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
    const loaded = loadProjectState(keyForUser(profile));
    if (!loaded.team && profile.name) loaded.team = profile.name;
    setS(loaded);
  };

  const handleSignOut = () => {
    sfx.click(s.sound);
    try {
      window.google?.accounts?.id?.disableAutoSelect?.();
      localStorage.removeItem(AUTH_KEY);
    } catch {
      // ignore
    }
    setAuthUser(null);
    setS(loadProjectState(KEY));
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setTeamOpen(false);
        setPresent(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const go = (n) => {
    sfx.click(s.sound);
    setMenuOpen(false);
    setS((o) => ({
      ...o,
      step: n,
      max: Math.max(o.max, n),
      flow: n === 5 && !o.flow.length ? defaultFlow(o) : o.flow,
    }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const triggerChaos = (id) => {
    set({ chaos: id });
    setMenuOpen(false);
    if (id) sfx.warn(s.sound);
    else sfx.chime(s.sound);
  };

  const randomChaos = () => {
    const pool = CHAOS_MODES.filter((c) => c.id !== s.chaos);
    triggerChaos(pool[Math.floor(Math.random() * pool.length)].id);
  };

  const resetAll = () => {
    sfx.click(s.sound);
    localStorage.removeItem(keyForUser(authUser));
    setMenuOpen(false);
    setPresent(false);
    setS({ ...init, sound: s.sound, team: authUser?.name || '' });
  };

  const ok =
    {
      2: s.sub.trim().length > 3,
      3: !!(s.empathyProfile?.completed || s.pain),
      4: (typeof s.idea === 'string' ? s.idea.trim().length : 0) > 10,
      5: s.flow.length >= 3,
      6: s.parts.length >= 2,
    }[s.step] ?? true;

  const unlockHint = useMemo(() => {
    if (ok) return '';
    if (s.step === 2) return 'Pick a sub-problem above or write at least 4 characters.';
    if (s.step === 3) return 'Finish Stage 1 → Plot Twist to unlock your Empathy Profile.';
    if (s.step === 4) {
      return 'Write a quick 1–2 line idea description (10+ characters) to unlock.';
    }
    if (s.step === 5) return 'Keep at least 3 stages in your plan.';
    if (s.step === 6) return 'Select at least 2 components to build your prototype.';
    return '';
  }, [ok, s.step, s.chips, s.idea]);

  const budgetCap = s.chaos === 'budget30' ? 3500 : 5000;
  const m = metrics(s, catalog.map);
  const sc = scoresOf(s, catalog.map);
  const chaosInfo = checkChaos(s, s.chaos, catalog.map);
  const buildWarnings = useMemo(() => validateBuild(s.parts, s.fixes, catalog.map), [s.parts, s.fixes, catalog.map]);
  const P = { s, set, go, present, setPresent, catalog, session, authUser };
  const View = [S1, S1, S2, S3, S4, S5, S6, S7, S8, S9, S10][s.step];

  const autoBalance = () => {
    const adds = Array.from(new Set(buildWarnings.map((w) => w.suggest).filter((id) => id && catalog.map[id] && !s.parts.includes(id))));
    if (!adds.length) return;
    sfx.chime(s.sound);
    const nextQty = { ...(s.partQty || {}) };
    adds.forEach((id) => {
      nextQty[id] = 1;
    });
    set({ parts: [...s.parts, ...adds], partQty: nextQty });
  };

  const dockQty = (id, delta) => {
    sfx.click(s.sound);
    const qMap = s.partQty || {};
    const next = Math.max(0, (qMap[id] || 1) + delta);
    if (next <= 0) {
      const nq = { ...qMap };
      delete nq[id];
      set({ parts: s.parts.filter((x) => x !== id), partQty: nq });
    } else {
      set({ partQty: { ...qMap, [id]: next } });
    }
  };

  return (
    <AnimatePresence mode="wait">
      {route === 'preview' && previewCode ? (
        <RoomPreview
          key={`preview-${previewCode}`}
          code={previewCode}
          onBack={() => { window.location.hash = '#/'; setRoute('home'); }}
          onJoinStudent={() => { window.location.hash = '#/student'; setRoute('student'); }}
        />
      ) : !session && route === 'teacher' ? (
        <TeacherPortal
          key="teacher-create"
          session={null}
          onBack={() => { window.location.hash = '#/'; setRoute('home'); }}
          onCreated={(sess) => applySession(sess)}
          onLogout={leaveClassroom}
        />
      ) : !session && route === 'student' ? (
        <StudentJoin
          key="student-join"
          defaultName={authUser?.name || ''}
          onBack={() => { window.location.hash = '#/'; setRoute('home'); }}
          onJoined={(res) => {
            hydratedRef.current = false;
            applySession({
              role: 'student',
              sessionToken: res.sessionToken,
              room: res.room,
              group: res.group,
              member: res.member,
            });
          }}
        />
      ) : !session ? (
        <RoleGate
          key="role-gate"
          onPickTeacher={() => { window.location.hash = '#/teacher'; setRoute('teacher'); }}
          onPickStudent={() => { window.location.hash = '#/student'; setRoute('student'); }}
          onSoloPreview={() => applySession({ role: 'solo' })}
        />
      ) : session.role === 'teacher' ? (
        <TeacherPortal
          key="teacher-dash"
          session={session}
          onBack={leaveClassroom}
          onCreated={(sess) => applySession(sess)}
          onLogout={leaveClassroom}
        />
      ) : (
        <motion.div
          key="studio"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          className="relative min-h-screen"
        >
          <AmbientBackdrop />

          {/* Security / Tamper, Live Chaos & Team Sync Toasts */}
          <AnimatePresence>
            {(securityToast || chaosToast || syncNote) && (
              <motion.div
                initial={{ opacity: 0, y: -16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                className={`noprint fixed left-1/2 top-20 z-50 max-w-[92vw] -translate-x-1/2 truncate rounded-full border px-4 py-2 text-xs font-medium shadow-2xl backdrop-blur-xl ${
                  securityToast
                    ? 'border-red-400/50 bg-[#16161A]/95 text-red-200'
                    : chaosToast
                    ? 'border-amber-400/50 bg-[#16161A]/95 text-amber-200'
                    : 'border-emerald-400/40 bg-[#16161A]/95 text-emerald-200'
                }`}
              >
                {securityToast || chaosToast || syncNote}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Balanced, responsive top bar (clean on 360px phone, tablet & desktop) */}
          {!present && (
            <header className="noprint sticky top-0 z-30 border-b border-white/[0.06] bg-ink/85 backdrop-blur-xl">
              <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5 sm:flex-nowrap sm:gap-4 sm:px-5 sm:py-3">
                <button onClick={() => go(1)} className="flex shrink-0 items-center gap-2 whitespace-nowrap">
                  <span className="grid h-8 w-8 place-items-center rounded-lg border border-acc/30 bg-acc/10 text-acc">
                    <L.Lightbulb size={15} />
                  </span>
                  <span className="font-display text-[16px] tracking-tight sm:text-[17px]">Gridwork</span>
                </button>

                {/* Sleek dot stepper (drops cleanly to compact row on phone, centered on tablet/desktop) */}
                <div className="order-3 flex w-full flex-col items-center gap-1 sm:order-2 sm:w-auto sm:flex-1 sm:gap-1.5">
                  <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-medium tracking-wide text-mut">
                    <span>
                      <span className="tabular-nums text-tx">{String(s.step).padStart(2, '0')}</span> / 10 · {STEPS[s.step - 1]}
                    </span>
                    {session?.role === 'student' && syncStatus && (
                      <span className={`inline-flex items-center gap-1 text-[10px] ${syncStatus === 'error' ? 'text-red-300' : syncStatus === 'saving' ? 'text-mut' : 'text-emerald-300'}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${syncStatus === 'error' ? 'bg-red-400' : syncStatus === 'saving' ? 'animate-pulse bg-amber-400' : 'bg-emerald-400'}`} />
                        {syncStatus === 'saving' ? 'Syncing…' : syncStatus === 'error' ? 'Offline' : 'Saved'}
                      </span>
                    )}
                  </div>
                  <div className="flex w-full max-w-[280px] items-center gap-1">
                    {STEPS.map((n, i) => {
                      const k = i + 1;
                      const can = k <= s.max;
                      const cur = k === s.step;
                      const done = k < s.step;
                      return (
                        <button
                          key={n}
                          disabled={!can}
                          onClick={() => go(k)}
                          title={`${k}. ${n}`}
                          className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10 transition disabled:cursor-default"
                        >
                          <motion.div
                            className={`h-full rounded-full ${cur ? 'bg-acc' : done ? 'bg-acc/60' : ''}`}
                            initial={false}
                            animate={{ width: cur || done ? '100%' : '0%' }}
                            transition={{ type: 'spring', stiffness: 220, damping: 28 }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right controls: Live Team Roster Pill / Teacher-Student switch + Account + Menu */}
                <div className="relative order-2 flex shrink-0 items-center gap-1.5 sm:order-3 sm:gap-2">
                  {session?.role === 'student' && session.room?.code && (
                    <button
                      onClick={() => {
                        sfx.click(s.sound);
                        setMenuOpen(false);
                        setTeamOpen((o) => !o);
                      }}
                      title="Team members & invite code"
                      className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 font-mono text-[10px] font-medium text-amber-300 transition hover:bg-amber-500/20"
                    >
                      <L.Users size={12} />
                      <span className="max-w-[78px] truncate sm:max-w-[110px]">{session.group?.name || 'Team'}</span>
                      <span className="hidden opacity-70 md:inline">· {(session.group?.members || []).length}/5</span>
                    </button>
                  )}
                  {session?.role === 'solo' && (
                    <button
                      onClick={leaveClassroom}
                      title="Switch to Teacher or Student classroom mode"
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-300 transition hover:bg-amber-500 hover:text-[#0E0E10] sm:px-3"
                    >
                      <L.Users size={12} />
                      <span className="hidden sm:inline">Teacher / Student</span>
                      <span className="sm:hidden">Class</span>
                    </button>
                  )}
                  <AccountButton
                    user={authUser}
                    onOpenSignIn={() => {
                      sfx.click(s.sound);
                      setAuthOpen(true);
                    }}
                    onSignOut={handleSignOut}
                  />

                  <button
                    onClick={() => {
                      sfx.click(s.sound);
                      setTeamOpen(false);
                      setMenuOpen((o) => !o);
                    }}
                    aria-label="Workshop tools"
                    className={`grid h-8 w-8 place-items-center rounded-full border transition ${s.chaos
                      ? 'border-red-400/50 bg-red-500/15 text-red-300'
                      : 'border-white/10 text-mut hover:border-white/25 hover:text-tx'
                      }`}
                  >
                    <L.SlidersHorizontal size={14} />
                  </button>

                  {/* Live Team Collaboration Popover */}
                  <AnimatePresence>
                    {teamOpen && session?.role === 'student' && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.97 }}
                        transition={{ duration: 0.16 }}
                        className="absolute right-0 top-11 z-40 w-[290px] rounded-2xl border border-white/[0.12] bg-[#141418] p-4 shadow-[0_24px_60px_rgba(0,0,0,0.75)]"
                      >
                        <div className="flex items-start justify-between gap-2 border-b border-white/[0.08] pb-3">
                          <div>
                            <div className="text-[10px] font-medium uppercase tracking-wider text-acc">Live Team Workspace</div>
                            <div className="mt-0.5 text-sm font-semibold text-tx">{session.group?.name}</div>
                          </div>
                          <button onClick={() => setTeamOpen(false)} className="text-mut hover:text-tx">
                            <L.X size={14} />
                          </button>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                          <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-2">
                            <div className="text-[9px] uppercase tracking-wider text-mut">Room Code</div>
                            <div className="mt-0.5 font-mono text-sm font-bold tracking-widest text-amber-400">{session.room?.code}</div>
                          </div>
                          <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-2">
                            <div className="text-[9px] uppercase tracking-wider text-mut">Team PIN</div>
                            <div className="mt-0.5 font-mono text-sm font-bold tracking-widest text-tx">{session.group?.join_pin || '—'}</div>
                          </div>
                        </div>

                        <button
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(
                                `Join "${session.group?.name}" in Gridwork\nRoom Code: ${session.room?.code}\nGroup PIN: ${session.group?.join_pin}`
                              );
                              sfx.chime(s.sound);
                              setInviteCopied(true);
                              setTimeout(() => setInviteCopied(false), 1800);
                            } catch { /* ignore */ }
                          }}
                          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-full bg-acc py-2 text-xs font-semibold text-ink hover:brightness-110"
                        >
                          {inviteCopied ? <L.Check size={13} /> : <L.Copy size={13} />}
                          {inviteCopied ? 'Invite Copied!' : 'Copy Team Invite'}
                        </button>

                        <div className="mt-3">
                          <div className="mb-1.5 flex items-center justify-between text-[10px] uppercase tracking-wider text-mut">
                            <span>Teammates</span>
                            <span>{(session.group?.members || []).length}/5</span>
                          </div>
                          <div className="max-h-36 space-y-1 overflow-y-auto">
                            {(session.group?.members || []).map((mem) => (
                              <div key={mem.id} className="flex items-center justify-between rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-xs">
                                <span className="flex items-center gap-2 truncate">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                  <span className="truncate text-tx/90">{mem.student_name}</span>
                                </span>
                                <span className="text-[10px] text-mut">{mem.is_leader ? 'Lead' : mem.roll_no || ''}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        <p className="mt-2.5 text-[10px] leading-relaxed text-mut">
                          All teammates see live edits automatically every few seconds while staying on their own step view.
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <AnimatePresence>
                    {menuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.97 }}
                        transition={{ duration: 0.16 }}
                        className="absolute right-0 top-11 w-72 rounded-2xl border border-white/[0.12] bg-[#141418] p-4 shadow-[0_24px_60px_rgba(0,0,0,0.7)]"
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <span className="text-xs font-medium text-tx">Workshop Controls</span>
                          <AiBadge compact />
                        </div>

                        <div className="mb-3 flex items-center justify-between rounded-xl border border-white/[0.08] px-3 py-2">
                          <span className="text-xs text-mut">Workbench sounds</span>
                          <button
                            onClick={() => {
                              const next = !s.sound;
                              set({ sound: next });
                              if (next) sfx.chime(true);
                            }}
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${s.sound ? 'bg-acc text-ink' : 'bg-white/10 text-mut'
                              }`}
                          >
                            {s.sound ? 'On' : 'Off'}
                          </button>
                        </div>

                        <div className="mb-2 flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-acc">
                            <L.Zap size={12} />
                            Faculty Chaos Mode
                          </span>
                          {s.chaos && (
                            <button onClick={() => triggerChaos(null)} className="text-[11px] text-mut underline hover:text-tx">
                              Clear
                            </button>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          {CHAOS_MODES.map((c) => {
                            const on = s.chaos === c.id;
                            return (
                              <button
                                key={c.id}
                                onClick={() => triggerChaos(on ? null : c.id)}
                                className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition ${on
                                  ? 'border-red-400/50 bg-red-500/10 text-red-200'
                                  : 'border-white/[0.07] text-tx/85 hover:border-acc/40'
                                  }`}
                              >
                                <Ic n={c.icon} size={13} className={on ? 'text-red-300' : 'text-acc'} />
                                <span>{c.name}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-3 flex gap-2">
                          <button
                            onClick={randomChaos}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-acc px-3 py-1.5 text-xs font-medium text-ink"
                          >
                            <L.Shuffle size={12} />
                            Random twist
                          </button>
                          <button
                            onClick={resetAll}
                            className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-mut hover:text-tx"
                          >
                            Reset
                          </button>
                        </div>

                        <button
                          onClick={leaveClassroom}
                          className="mt-2.5 w-full rounded-full border border-white/10 py-1.5 text-[11px] text-mut transition hover:border-amber-400/40 hover:text-tx"
                        >
                          {session?.role === 'student' ? 'Leave Team / Switch Room' : 'Back to Role Selection'}
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Slim live Chaos banner only when active */}
              <AnimatePresence>
                {s.chaos && CM[s.chaos] && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden border-t border-white/[0.06]"
                  >
                    <div
                      className={`mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-5 py-2 text-xs ${chaosInfo.ok ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/[0.12] text-red-200'
                        }`}
                    >
                      <span className="flex items-center gap-2">
                        <Ic n={CM[s.chaos].icon} size={13} />
                        <b>{CM[s.chaos].name}:</b> {chaosInfo.msg}
                      </span>
                      <button onClick={() => triggerChaos(null)} className="underline opacity-75 hover:opacity-100">
                        Dismiss
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </header>
          )}

          {present && (
            <button
              onClick={() => setPresent(false)}
              className="noprint fixed right-5 top-5 z-40 flex items-center gap-1.5 rounded-full border border-white/15 bg-ink/85 px-4 py-2 text-xs font-medium text-tx backdrop-blur hover:border-acc/50"
            >
              <L.Minimize2 size={14} />
              Exit Present
            </button>
          )}

          <main className={`mx-auto max-w-5xl px-4 sm:px-5 ${present ? 'py-8 sm:py-10' : 'pb-36 pt-6 sm:pb-40 sm:pt-10 md:pt-12'}`}>
            <motion.div
              key={s.step}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <View {...P} />
            </motion.div>
          </main>

          {/* Collapsible Build Tray + floating bottom dock */}
          {!present && s.step > 1 && (
            <div className="noprint safe-bottom fixed inset-x-0 bottom-3 z-30 flex flex-col items-center gap-2 px-3 sm:bottom-5 sm:gap-2.5 sm:px-4">
              <AnimatePresence>
                {trayOpen && s.step >= 6 && s.step <= 9 && (
                  <motion.div
                    initial={{ opacity: 0, y: 14, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.98 }}
                    transition={{ type: 'spring', stiffness: 280, damping: 26 }}
                    className="w-full max-w-2xl rounded-3xl border border-white/[0.12] bg-[#141418]/95 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.7)] backdrop-blur-xl"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="text-xs font-medium uppercase tracking-wider text-acc">
                        Build Tray · {m.count} items · {m.level}
                      </div>
                      <button onClick={() => setTrayOpen(false)} className="text-mut hover:text-tx">
                        <L.X size={15} />
                      </button>
                    </div>

                    {/* Live validation warnings + Auto-Balance */}
                    {buildWarnings.length > 0 && (
                      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/30 bg-amber-400/[0.07] px-3.5 py-2.5 text-xs">
                        <div className="space-y-0.5 text-amber-200">
                          {buildWarnings.map((w) => (
                            <div key={w.id}>• {w.msg}</div>
                          ))}
                        </div>
                        <button
                          onClick={autoBalance}
                          className="flex shrink-0 items-center gap-1.5 rounded-full bg-acc px-3 py-1.5 font-medium text-ink hover:brightness-110"
                        >
                          <L.Wand2 size={12} />
                          Auto-Balance
                        </button>
                      </div>
                    )}

                    {/* Selected component chips with qty controls */}
                    <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
                      {s.parts.filter((id) => catalog.map[id]).map((id) => {
                        const p = catalog.map[id];
                        const q = (s.partQty || {})[id] || 1;
                        return (
                          <div
                            key={id}
                            className="flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.04] pl-3 pr-1.5 py-1 text-xs"
                          >
                            <span className="max-w-[140px] truncate text-tx">{p.name}</span>
                            <button onClick={() => dockQty(id, -1)} className="rounded-full p-0.5 text-mut hover:bg-white/10 hover:text-tx">
                              <L.Minus size={11} />
                            </button>
                            <span className="tabular-nums text-acc">×{q}</span>
                            <button onClick={() => dockQty(id, 1)} className="rounded-full p-0.5 text-mut hover:bg-white/10 hover:text-tx">
                              <L.Plus size={11} />
                            </button>
                          </div>
                        );
                      })}
                      {!s.parts.length && (
                        <span className="text-xs text-mut">No parts selected yet. Add a custom part or hit Auto-Balance.</span>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {unlockHint && (
                <div className="rounded-full border border-amber-400/35 bg-[#141418]/95 px-4 py-1.5 text-center text-[11px] font-medium text-amber-200 shadow-lg backdrop-blur-xl">
                  {unlockHint}
                </div>
              )}

              <div className="flex w-full max-w-xl items-center justify-between gap-2 rounded-full border border-white/[0.12] bg-[#141418]/90 px-2.5 py-2 shadow-[0_18px_50px_rgba(0,0,0,0.6)] backdrop-blur-xl sm:gap-3 sm:px-3">
                <button
                  onClick={() => go(s.step - 1)}
                  className="flex items-center gap-1.5 rounded-full px-4 py-2 text-sm text-mut transition hover:bg-white/5 hover:text-tx"
                >
                  <L.ArrowLeft size={15} />
                  Back
                </button>

                {s.step >= 6 && s.step <= 9 && (
                  <button
                    onClick={() => {
                      sfx.click(s.sound);
                      setTrayOpen((o) => !o);
                    }}
                    className="flex items-center gap-2 rounded-full px-3 py-1.5 text-xs transition hover:bg-white/5 sm:text-sm"
                  >
                    <span className="tabular-nums">
                      <b className={m.cost > budgetCap ? 'text-red-300' : 'text-acc'}>{inr(m.cost)}</b>
                      <span className="hidden text-mut sm:inline"> · {sc.res}% fit</span>
                    </span>
                    {buildWarnings.length > 0 && (
                      <span className="h-2 w-2 rounded-full bg-amber-400" title={`${buildWarnings.length} warning(s)`} />
                    )}
                    <L.ChevronUp size={14} className={`text-mut transition ${trayOpen ? 'rotate-180' : ''}`} />
                  </button>
                )}

                {s.step < 10 ? (
                  <button
                    disabled={!ok}
                    onClick={() => go(s.step + 1)}
                    className="sheen-btn flex items-center gap-1.5 rounded-full bg-acc px-5 py-2 text-sm font-medium text-ink transition hover:brightness-110 disabled:pointer-events-none disabled:opacity-35"
                  >
                    Continue
                    <L.ArrowRight size={15} />
                  </button>
                ) : (
                  <button
                    onClick={() => setPresent(true)}
                    className="flex items-center gap-1.5 rounded-full bg-acc px-5 py-2 text-sm font-medium text-ink"
                  >
                    <L.Maximize2 size={14} />
                    Present
                  </button>
                )}
              </div>
            </div>
          )}
          <GoogleSignInModal
            open={authOpen}
            onClose={() => setAuthOpen(false)}
            onSuccess={handleSignInSuccess}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* STEP 1: Spacious Hero + Clean 3-Column Domain Grid */
function S1({ s, set, go }) {
  const [g, setG] = useState('All');
  const [q, setQ] = useState('');
  const spot = SpotlightHandlers();
  const gridRef = useRef(null);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return DOMAINS.filter((d) => {
      if (g !== 'All' && d.group !== g) return false;
      if (!query) return true;
      return (
        d.name.toLowerCase().includes(query) ||
        d.desc.toLowerCase().includes(query) ||
        d.subs.some((x) => x.toLowerCase().includes(query))
      );
    });
  }, [g, q]);

  const surpriseMe = () => {
    sfx.pop(s.sound);
    const d = DOMAINS[Math.floor(Math.random() * DOMAINS.length)];
    const sub = d.subs[Math.floor(Math.random() * d.subs.length)];
    set({
      domain: d.name,
      sub,
      custom: false,
      picks: [],
      pain: '',
      priorityTag: null,
      customReqs: [],
      hmw: '',
      hmwEdited: false,
      empathyProfile: {},
      empathyTeamVotes: [],
      mentor: null,
    });
    go(2);
  };

  return (
    <>
      <div className="mb-12">
        <VisualBanner
          src="/images/hero-lab.jpg"
          alt="Modern engineering makerspace desk"
          eyebrow="Gridwork"
          title="Ditch the cardboard. Build like a founder."
          subtitle="Pick a real problem, survive a field scenario, get roasted by an AI mentor, wire your system, and pitch a real prototype."
        >
          <button
            onClick={() => gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className={`${btn} sheen-btn flex items-center gap-2 bg-acc text-ink shadow-[0_8px_28px_rgba(245,158,11,0.3)] hover:brightness-110`}
          >
            Start building
            <L.ArrowDown size={15} />
          </button>
          <button
            onClick={surpriseMe}
            className={`${btn} flex items-center gap-2 border border-white/20 bg-ink/55 text-tx backdrop-blur-md hover:border-acc/50`}
          >
            <L.Shuffle size={14} />
            Surprise me
          </button>
        </VisualBanner>
      </div>

      {/* Single calm filter row (scrollable on phone, wrapped on tablet/desktop) */}
      <div ref={gridRef} className="mb-7 flex scroll-mt-24 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
        <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {['All', ...GROUPS].map((x) => (
            <button
              key={x}
              onClick={() => {
                sfx.click(s.sound);
                setG(x);
              }}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm transition ${g === x
                ? 'bg-tx font-medium text-ink'
                : 'border border-white/[0.08] text-mut hover:border-white/20 hover:text-tx'
                }`}
            >
              {x}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-56">
          <L.Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mut" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search 25 challenges..."
            className="w-full rounded-full border border-white/[0.08] bg-surf/70 py-1.5 pl-9 pr-4 text-sm outline-none transition placeholder:text-mut/60 focus:border-acc/50"
          />
        </div>
      </div>

      {/* Airy 3-column grid */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((d, i) => (
          <motion.button
            layoutId={'d-' + d.name}
            key={d.name}
            {...spot}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i * 0.025, 0.25) }}
            whileHover={{ y: -5 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              sfx.snap(s.sound);
              set({ domain: d.name, sub: '', custom: false, picks: [], pain: '', priorityTag: null, customReqs: [], hmw: '', hmwEdited: false, empathyProfile: {}, empathyTeamVotes: [] });
              go(2);
            }}
            className={`${card} spotlight-card group flex flex-col overflow-hidden text-left transition hover:border-acc/45 hover:shadow-[0_18px_46px_rgba(0,0,0,0.4)] ${s.domain === d.name ? '!border-acc/80' : ''
              }`}
          >
            <div className="relative h-28 w-full overflow-hidden">
              <img
                src={GROUP_IMG[d.group]}
                alt={d.group}
                className="h-full w-full object-cover opacity-75 transition duration-700 group-hover:scale-105 group-hover:opacity-100"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#16161A] via-[#16161A]/35 to-transparent" />
              <div className="absolute bottom-3 left-5 grid h-10 w-10 place-items-center rounded-xl border border-acc/30 bg-ink/85 text-acc backdrop-blur transition group-hover:bg-acc group-hover:text-ink">
                <Ic n={d.icon} size={19} />
              </div>
              <L.ArrowUpRight
                size={16}
                className="absolute right-4 top-4 text-tx/50 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-acc"
              />
            </div>

            <div className="p-5 pt-3">
              <div className="font-display text-xl leading-snug">{d.name}</div>
              <p className="mt-1.5 text-sm leading-relaxed text-mut">{d.desc}</p>
            </div>
          </motion.button>
        ))}
      </div>

      {!filtered.length && (
        <div className="mt-8 rounded-2xl border border-white/[0.08] p-12 text-center text-mut">
          Nothing matched "{q}". Try another word or hit <b className="text-acc">Surprise me</b>.
        </div>
      )}
    </>
  );
}

/* STEP 2: Focused Sub-problem Picker */
function S2({ s, set, go }) {
  const d = DOMAINS.find((x) => x.name === s.domain);
  const spot = SpotlightHandlers();
  if (!d) {
    return (
      <div className={`${card} mx-auto max-w-md p-10 text-center`}>
        <p className="text-mut">Pick a problem area first.</p>
        <button onClick={() => go(1)} className={`${btn} mt-5 bg-acc text-ink`}>
          Go to Step 1
        </button>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-10">
        <VisualBanner
          compact
          src={GROUP_IMG[d.group]}
          alt={d.group}
          eyebrow={d.group}
          title={d.name}
          subtitle="Pick one real issue you have actually seen — or write your own."
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {d.subs.map((x, i) => {
          const active = s.sub === x && !s.custom;
          return (
            <motion.button
              key={x}
              {...spot}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.04 * i }}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                sfx.snap(s.sound);
                set({ sub: x, custom: false, picks: [], pain: '', priorityTag: null, customReqs: [], hmw: '', hmwEdited: false, empathyProfile: {}, empathyTeamVotes: [] });
              }}
              className={`${card} spotlight-card flex items-center justify-between gap-4 p-6 text-left transition ${active ? '!border-acc bg-acc/10' : 'hover:border-white/25'
                }`}
            >
              <span className="text-lg font-medium">{x}</span>
              <span
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border transition ${active ? 'border-acc bg-acc text-ink' : 'border-white/15 text-transparent'
                  }`}
              >
                <L.Check size={14} />
              </span>
            </motion.button>
          );
        })}

        <motion.div layout className="rounded-2xl border border-dashed border-acc/50 bg-acc/[0.04] p-6">
          {s.custom ? (
            <>
              <label className="text-xs font-medium uppercase tracking-wider text-acc">Your observation</label>
              <textarea
                autoFocus
                rows={2}
                value={s.sub}
                onChange={(e) => set({ sub: e.target.value, picks: [], pain: '', priorityTag: null, hmw: '', hmwEdited: false, empathyProfile: {}, empathyTeamVotes: [] })}
                placeholder="Example: Water tank on our hostel roof overflows every night"
                className="mt-2 w-full bg-transparent text-sm outline-none placeholder:text-mut/60"
              />
            </>
          ) : (
            <button
              onClick={() => {
                sfx.click(s.sound);
                set({ custom: true, sub: '', picks: [], pain: '', priorityTag: null, customReqs: [], hmw: '', hmwEdited: false, empathyProfile: {}, empathyTeamVotes: [] });
              }}
              className="flex h-full min-h-[28px] w-full items-center gap-2 font-medium text-acc"
            >
              <L.Plus size={18} />
              Write your own problem
            </button>
          )}
        </motion.div>
      </div>
    </div>
  );
}

/* STEP 3: Dynamic 3-Format Team Empathy Challenge */
function S3({ s, set, session, authUser }) {
  const topicKey = makeTopicKey(s.domain, s.sub, s.custom);
  return <EmpathySim key={topicKey} s={s} set={set} session={session} authUser={authUser} />;
}

/* STEP 4: Clean Solution Studio + "Roast My Idea" */
function S4({ s, set }) {
  const [busy, setB] = useState(false);
  const [phase, setPhase] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [mentorError, setMentorError] = useState('');
  const phaseTimer = useRef(null);
  const aliveRef = useRef(true);
  const tone = s.mentorTone || 'roast';
  const ideaText = typeof s.idea === 'string' ? s.idea : '';
  const chipsList = Array.isArray(s.chips) ? s.chips : [];
  const picksList = Array.isArray(s.picks) ? s.picks : [];
  const prof = s.empathyProfile && typeof s.empathyProfile === 'object' ? s.empathyProfile : {};
  const cliches = useMemo(() => detectCliches(ideaText, chipsList), [ideaText, chipsList]);
  const empathyCheck = useMemo(() => checkIdeaEmpathy(ideaText, chipsList, picksList, s.priorityTag), [ideaText, chipsList, picksList, s.priorityTag]);
  const missionHmw = (typeof s.hmw === 'string' && s.hmw.trim()) || (picksList.length ? generateHmw(s.domain, s.sub, picksList, s.priorityTag, s.chaos) : '');

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      clearInterval(phaseTimer.current);
    };
  }, []);

  const PHASES =
    tone === 'roast'
      ? ['Sharpening the red pen...', 'Checking what already exists...', 'Finding a smarter twist...']
      : ['Scanning for blind spots...', 'Checking real-world solutions...', 'Crafting a creative twist...'];

  const ask = async () => {
    sfx.pop(s.sound);
    setB(true);
    setMentorError('');
    setPhase(0);
    clearInterval(phaseTimer.current);
    phaseTimer.current = setInterval(() => setPhase((p) => (p + 1) % PHASES.length), 650);
    const m = await askMentor(s, tone);
    clearInterval(phaseTimer.current);
    if (!aliveRef.current) return;
    if (m?.error) {
      setMentorError(m.error);
      set({ mentor: null });
      sfx.warn(s.sound);
    } else {
      set({ mentor: m });
      setBurstKey((k) => k + 1);
      sfx.chime(s.sound);
    }
    setB(false);
  };

  const applyTwist = () => {
    if (!s.mentor?.twist) return;
    sfx.snap(s.sound);
    if (ideaText.includes(s.mentor.twist)) return;
    set({ idea: `${ideaText.trim()} Twist: ${s.mentor.twist}` });
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-8 flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-[42px]">Pitch your idea</h1>
          <p className="mt-2 text-[15px] text-mut">Mix a few approaches, describe it in two lines, and get an honest reality check.</p>
        </div>
        <div className="relative hidden h-20 w-20 shrink-0 sm:block">
          <motion.div
            className="absolute inset-0 rounded-full bg-acc/25 blur-xl"
            animate={busy ? { scale: [1, 1.4, 1], opacity: [0.5, 0.95, 0.5] } : { opacity: 0.35 }}
            transition={{ repeat: Infinity, duration: 1 }}
          />
          <img
            src="/images/mentor-orb.jpg"
            alt="AI Mentor"
            className="animate-float-slow relative z-10 h-full w-full rounded-full border border-acc/30 object-cover"
          />
        </div>
      </div>

      {/* Minimal Step 3 Empathy Profile whisper carried into Step 4 */}
      {(prof.completed || empathyCheck.reqs.length > 0) && (
        <div className="mb-7 border-l-2 border-acc/60 pl-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-mut">
            <span className="font-medium uppercase tracking-[0.14em] text-acc">From Step 3</span>
            {prof.squeezedLabel && (
              <span>Felt the squeeze: <b className="font-medium text-amber-300">{prof.squeezedLabel}</b></span>
            )}
            {prof.twistIgnored && (
              <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-medium text-red-300">
                Skipped twist: {prof.twistHeadline}
              </span>
            )}
            {prof.move && !prof.twistIgnored && (
              <span className="text-emerald-300">· {prof.playStyle || 'Adapted'} ({prof.impactFinal}/100)</span>
            )}
          </div>
          {(prof.teamNote || prof.observation) ? (
            <p className="font-display mt-1 text-base italic leading-snug text-tx/95">
              “{prof.teamNote || prof.observation}”
            </p>
          ) : prof.moveLabel ? (
            <p className="mt-1 text-xs text-tx/90">{prof.moveLabel}</p>
          ) : missionHmw ? (
            <p className="mt-1 text-xs text-tx/90">{missionHmw}</p>
          ) : null}
          {prof.groundHack?.title && !ideaText.includes(prof.groundHack.title) && (
            <button
              onClick={() => {
                sfx.snap(s.sound);
                const h = prof.groundHack;
                set({ idea: ideaText.trim() ? `${ideaText.trim()} Using Ground Hack: ${h.title}.` : `Build ${s.sub} with ${h.title} — ${h.desc}` });
              }}
              className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-acc/40 bg-acc/10 px-3 py-1 text-[11px] font-medium text-acc transition hover:bg-acc hover:text-ink"
            >
              <L.Sparkles size={11} />
              + Add Ground Hack: {prof.groundHack.title}
            </button>
          )}
        </div>
      )}

      {/* Approach chips (optional tags to sharpen feedback) */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="text-mut">
          {chipsList.length ? `✓ ${chipsList.length} approach${chipsList.length === 1 ? '' : 'es'} selected` : 'Optional: pick approaches that fit'}
        </span>
        <span className={ideaText.trim().length > 10 ? 'text-emerald-400' : 'text-amber-300 font-medium'}>
          {ideaText.trim().length > 10 ? '✓ Idea ready' : 'Write 10+ characters below to unlock'}
        </span>
      </div>
      <div className="mb-5 flex flex-wrap gap-2">
        {CHIPS.map((c) => {
          const on = chipsList.includes(c);
          return (
            <motion.button
              whileTap={{ scale: 0.95 }}
              key={c}
              onClick={() => {
                sfx.click(s.sound);
                set({ chips: on ? chipsList.filter((x) => x !== c) : [...chipsList, c], mentor: null });
              }}
              className={`rounded-full border px-4 py-2 text-sm transition ${on ? 'border-acc bg-acc font-medium text-ink' : 'border-white/[0.08] text-mut hover:border-white/25 hover:text-tx'
                }`}
            >
              {c}
            </motion.button>
          );
        })}
      </div>

      <textarea
        rows={4}
        value={ideaText}
        onChange={(e) => set({ idea: e.target.value, mentor: null })}
        placeholder={`How will you solve "${s.sub}"?`}
        className="w-full rounded-2xl border border-white/[0.1] bg-surf/85 p-5 text-base leading-relaxed outline-none transition placeholder:text-mut/55 focus:border-acc/60"
      />

      {cliches.length > 0 && (
        <div className="mt-3 flex items-center gap-2 text-xs text-amber-300">
          <L.AlertCircle size={14} className="shrink-0" />
          {cliches[0]}
        </div>
      )}

      {ideaText.trim().length > 15 && empathyCheck.missing.length > 0 && (
        <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-3.5 py-2.5 text-xs text-amber-200">
          <L.Target size={14} className="mt-0.5 shrink-0 text-acc" />
          <span>
            Your pitch doesn&apos;t mention your Step 3 need yet:{' '}
            <b className="text-tx">{empathyCheck.missing[0].need}</b>. Add how your solution tackles it — or let the AI Mentor roast this blind spot.
          </span>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto sm:gap-3">
          <button
            disabled={busy || ideaText.trim().length <= 10}
            onClick={ask}
            className={`${btn} sheen-btn flex items-center gap-2 bg-acc text-ink shadow-[0_8px_28px_rgba(245,158,11,0.28)] hover:brightness-110`}
          >
            {busy ? <L.Loader2 size={15} className="animate-spin" /> : tone === 'roast' ? <L.Flame size={15} /> : <L.Sparkles size={15} />}
            {busy ? PHASES[phase] : tone === 'roast' ? 'Roast My Idea' : 'Ask Mentor'}
          </button>

          <div className="flex rounded-full border border-white/10 bg-surf p-0.5 text-xs">
            {[
              ['roast', 'Brutal Senior'],
              ['coach', 'Helpful Coach'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  sfx.click(s.sound);
                  set({ mentorTone: id, mentor: null });
                }}
                className={`rounded-full px-3 py-1 transition ${
                  tone === id ? 'bg-white/[0.12] font-medium text-tx' : 'text-mut hover:text-tx'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {mentorError && (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-xs text-amber-200">
          <L.AlertCircle size={15} className="mt-0.5 shrink-0 text-acc" />
          <span>{mentorError}</span>
        </div>
      )}

      {s.mentor && (
        <div className="relative mt-9">
          {burstKey > 0 && <SparkBurst triggerKey={burstKey} />}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-mut">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-surf px-2.5 py-0.5 font-medium text-tx/90">
              {s.mentor.source === 'gemini' ? (
                <>
                  <L.Sparkles size={11} className="text-emerald-400" />
                  Live Gemini AI
                </>
              ) : (
                <>
                  <L.Zap size={11} className="text-acc" />
                  Instant Judge Check
                </>
              )}
            </span>
            {s.mentor.source === 'local' && (
              <span className="text-[11px] text-mut/75">
                Deploy to Vercel with <code className="text-tx/80">GEMINI_API_KEY</code> for live Gemini critiques.
              </span>
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              ['Blind spot', 'AlertTriangle', s.mentor.flaw, 'text-amber-400'],
              ['Already exists', 'Search', s.mentor.exists, 'text-tx'],
              ['Creative twist', 'Sparkles', s.mentor.twist, 'text-emerald-400'],
            ].map(([t, ic, b, colorCls], i) => (
              <motion.div
                key={t}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.12, type: 'spring', stiffness: 220, damping: 22 }}
                className={`${card} flex flex-col p-6`}
              >
                <div className={`mb-3 flex items-center gap-2 text-sm font-medium ${colorCls}`}>
                  <Ic n={ic} size={16} />
                  {t}
                </div>
                <p className="flex-1 text-sm leading-relaxed text-tx/85">{b}</p>
                {t === 'Creative twist' && (
                  <button
                    onClick={applyTwist}
                    className="mt-4 w-fit text-xs font-medium text-emerald-300 underline underline-offset-4 hover:text-emerald-200"
                  >
                    + Add to my idea
                  </button>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* STEP 5: Clean Implementation Plan */
function S5({ s, set }) {
  const upd = (id, p) => set({ flow: s.flow.map((f) => (f.id === id ? { ...f, ...p } : f)) });
  return (
    <div className="mx-auto max-w-2xl">
      <HeaderText
        t="How it works"
        sub="Drag to reorder stages from input to real-world impact."
        right={
          <button
            onClick={() => set({ flow: defaultFlow(s) })}
            className="text-xs text-mut underline underline-offset-4 hover:text-tx"
          >
            Reset
          </button>
        }
      />

      <div className="relative">
        <div className="pointer-events-none absolute bottom-6 left-7 top-6 w-px bg-gradient-to-b from-acc/50 via-white/15 to-transparent" />
        <Reorder.Group axis="y" values={s.flow} onReorder={(flow) => set({ flow })} className="space-y-4">
          {s.flow.map((f, i) => (
            <Reorder.Item
              key={f.id}
              value={f}
              whileDrag={{ scale: 1.02, boxShadow: '0 22px 48px rgba(0,0,0,0.55)' }}
              className={`${card} relative flex cursor-grab gap-4 p-5 active:cursor-grabbing`}
            >
              <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border border-acc/40 bg-acc/10 text-xs font-medium text-acc">
                {i + 1}
              </span>
              <div className="flex-1">
                <input
                  value={f.t}
                  onChange={(e) => upd(f.id, { t: e.target.value })}
                  className="w-full bg-transparent text-base font-medium text-tx outline-none"
                />
                <textarea
                  rows={2}
                  value={f.d}
                  onChange={(e) => upd(f.id, { d: e.target.value })}
                  className="mt-1 w-full resize-none bg-transparent text-sm leading-relaxed text-mut outline-none"
                />
              </div>
              <button
                aria-label="Remove"
                onClick={() => set({ flow: s.flow.filter((x) => x.id !== f.id) })}
                className="self-start p-1 text-mut/60 hover:text-tx"
              >
                <L.X size={16} />
              </button>
            </Reorder.Item>
          ))}
        </Reorder.Group>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {(() => {
          const MAX_STAGES = 8;
          const atMax = s.flow.length >= MAX_STAGES;
          const hasBackup = s.flow.some((f) => f.isBackup || f.t.toLowerCase().includes('backup'));
          return (
            <>
              <button
                disabled={atMax}
                onClick={() => {
                  sfx.snap(s.sound);
                  set({ flow: [...s.flow, { id: 'f' + Date.now(), t: 'New stage', d: 'What happens here?' }] });
                }}
                className={`${btn} flex items-center gap-2 border border-white/[0.12] hover:border-acc/50 hover:text-acc`}
              >
                <L.Plus size={15} />
                {atMax ? `Max ${MAX_STAGES} stages` : 'Add stage'}
              </button>
              <button
                disabled={hasBackup || atMax}
                onClick={() => {
                  sfx.snap(s.sound);
                  set({
                    flow: [
                      ...s.flow,
                      {
                        id: 'fb_' + Date.now(),
                        isBackup: true,
                        t: 'Backup if it fails',
                        d: 'What happens if power cuts, Wi-Fi dies, or a sensor jams?',
                      },
                    ],
                  });
                }}
                className={`${btn} flex items-center gap-2 border ${
                  hasBackup
                    ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300'
                    : 'border-amber-400/30 bg-amber-400/[0.06] text-amber-200 hover:border-acc/60'
                }`}
              >
                {hasBackup ? <L.Check size={15} /> : <L.ShieldAlert size={15} />}
                {hasBackup ? 'Failure backup added' : 'Add failure backup'}
              </button>
              <span className="ml-auto text-xs text-mut tabular-nums">
                {s.flow.length} / {MAX_STAGES} stages
              </span>
            </>
          );
        })()}
      </div>
    </div>
  );
}

/* STEP 6: Open-Ended Modular Sandbox Component Builder */
function S6({ s, set, catalog }) {
  return <ModularBuilder s={s} set={set} catalog={catalog} />;
}

/* STEP 7: 3-Mode Workbench (Flow · Electrical 3D · Creativity & World) */
function S7({ s, set, go, catalog }) {
  const mode = ['flow', 'electrical', 'creativity'].includes(s.workbenchMode) ? s.workbenchMode : 'flow';
  const setMode = (next) => set({ workbenchMode: next });
  const flowDiag = s.blueprint?.diagnostics;
  const elecCount = (Array.isArray(s.parts) ? s.parts.length : 0) + (Array.isArray(s.elecObjects) ? s.elecObjects.length : 0);
  const worldCount = Array.isArray(s.sceneObjects) ? s.sceneObjects.length : 0;

  const MODES = [
    {
      id: 'flow',
      label: 'Flow',
      desc: 'Signal & logic wiring',
      Icon: L.Network,
      badge: flowDiag?.totalElec ? `${flowDiag.readinessPct}%` : null,
    },
    {
      id: 'electrical',
      label: 'Electrical',
      desc: '3D electronic parts & shapes',
      Icon: L.Cpu,
      badge: elecCount ? `${elecCount}` : null,
    },
    {
      id: 'creativity',
      label: 'Creativity & World',
      desc: 'City, farm, tyres & shapes',
      Icon: L.Shapes,
      badge: worldCount ? `${worldCount}` : null,
    },
  ];

  const meta = {
    flow: {
      title: 'Flow blueprint',
      sub: 'Wire real signal and logic paths, trigger spikes, or group zones. Kept exactly as your system map.',
    },
    electrical: {
      title: 'Electrical components',
      sub: 'Place and inspect 3D electronic parts, add your own custom parts, and mix in shapes around your hardware.',
    },
    creativity: {
      title: 'Creativity & world',
      sub: 'Build vehicles, kiosks, or scenes using tyres, triangles, pentagons, cylinders, tubes, City & Farm objects — resize, thicken & recolor anything.',
    },
  }[mode];

  return (
    <div className="pb-28 pt-3">
      <div className="mb-6">
        <h1 className="font-display text-3xl leading-[1.12] md:text-[42px]">{meta.title}</h1>
        <p className="mt-2 max-w-2xl text-[15px] text-mut">{meta.sub}</p>

        {/* Crisp 3-Column Mode Switcher — each layer stays completely separate */}
        <div className="mt-5 grid max-w-2xl gap-2 rounded-2xl border border-white/[0.1] bg-[#121216] p-1.5 sm:grid-cols-3">
          {MODES.map(({ id, label, desc, Icon, badge }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                onClick={() => {
                  sfx.snap(s.sound);
                  setMode(id);
                }}
                className={`relative flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left transition ${
                  active ? 'text-ink' : 'text-tx/85 hover:bg-white/[0.04]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="s7-workbench-mode"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-acc shadow-[0_6px_24px_rgba(245,158,11,0.28)]"
                  />
                )}
                <span className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-lg ${active ? 'bg-ink/15 text-ink' : 'bg-white/[0.06] text-acc'}`}>
                  <Icon size={16} />
                </span>
                <span className="relative min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-1.5">
                    <span className="truncate text-sm font-bold tracking-tight">{label}</span>
                    {badge && (
                      <span className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-semibold ${active ? 'bg-ink/15 text-ink' : 'bg-white/10 text-acc'}`}>
                        {badge}
                      </span>
                    )}
                  </span>
                  <span className={`block truncate text-[10px] ${active ? 'text-ink/75' : 'text-mut'}`}>{desc}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {mode === 'flow' ? (
        <BlueprintCanvas s={s} set={set} go={go} catalog={catalog} />
      ) : (
        <Suspense
          fallback={
            <div className="grid h-[500px] place-items-center rounded-3xl border border-white/[0.08] bg-[#141418] text-sm text-mut">
              <div className="flex items-center gap-2.5">
                <L.Loader2 size={16} className="animate-spin text-acc" />
                Loading {mode === 'electrical' ? 'Electrical 3D Studio' : 'Creativity & World Studio'}...
              </div>
            </div>
          }
        >
          <Prototype3D key={mode} variant={mode} s={s} set={set} catalog={catalog} />
        </Suspense>
      )}
    </div>
  );
}

/* STEP 8: Calm Stress Test */
function S8({ s, catalog }) {
  const partMap = catalog?.map || PM;
  const r = evalTests(s.parts, s.fixes, s.chaos, partMap);
  const [n, setN] = useState(0);
  const [runId, setRunId] = useState(0);

  useEffect(() => {
    setN(0);
    const t = setInterval(() => setN((x) => Math.min(x + 1, 4)), 620);
    return () => clearInterval(t);
  }, [runId, s.chaos]);

  const passed = r.filter(([k]) => k === 'pass').length;

  return (
    <div className="mx-auto max-w-2xl">
      <HeaderText
        center
        t="Real-world stress test"
        sub="Let’s see how your build survives four harsh Indian field conditions."
      />

      {/* Step 3 Plot Twist Callback — verifies whether Step 6 parts & Step 9 fixes actually solved the twist */}
      {s.empathyProfile?.completed && s.empathyProfile?.twistHeadline && (() => {
        const covered = isTwistCovered(s.empathyProfile, s.parts, s.fixes, partMap);
        const good = covered || !s.empathyProfile.twistIgnored;
        return (
          <div
            className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-3.5 text-xs ${
              covered
                ? 'border-emerald-400/45 bg-emerald-500/[0.1] text-emerald-200'
                : good
                ? 'border-amber-400/40 bg-amber-500/[0.08] text-amber-200'
                : 'border-red-400/40 bg-red-500/[0.08] text-red-200'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <L.Zap size={15} className="mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold">
                  {covered
                    ? `Twist Solved in Build: “${s.empathyProfile.twistHeadline}”`
                    : s.empathyProfile.twistIgnored
                    ? `Step 3 Twist Still Unfixed: “${s.empathyProfile.twistHeadline}”`
                    : `Protect Against Twist: “${s.empathyProfile.twistHeadline}”`}
                </div>
                <p className="mt-0.5 text-[11px] opacity-85">
                  {covered
                    ? `Your components/fixes actively cover ${s.empathyProfile.squeezedLabel} (${s.empathyProfile.groundHack?.title || 'twist addressed'}).`
                    : `Recommended Ground Hack: ${s.empathyProfile.groundHack?.title || 'Add matching protection'} — add it in Step 6 or Step 9.`}
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full border border-current/35 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
              {covered ? 'Solved ✓' : 'Add fix'}
            </span>
          </div>
        );
      })()}

      {/* Step 7 Workbench Mode Summary (Flow / Electrical / Creativity) */}
      {(s.blueprint?.diagnostics || (s.elecObjects?.length > 0) || (s.sceneObjects?.length > 0)) && (() => {
        const fd = s.blueprint?.diagnostics;
        const elecShapes = Array.isArray(s.elecObjects) ? s.elecObjects.length : 0;
        const worldItems = Array.isArray(s.sceneObjects) ? s.sceneObjects.length : 0;
        return (
          <div className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#121215] px-4 py-3 text-[11px]">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-mut">Step 7:</span>
            {fd && (
              <span className={`rounded-full border px-2.5 py-0.5 font-mono ${fd.powerOk && fd.dataPathOk ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300' : 'border-amber-400/35 bg-amber-500/10 text-amber-300'}`}>
                Flow {fd.readinessPct}%{!fd.powerOk ? ' · No Power' : !fd.dataPathOk ? ' · Broken Data' : ''}
              </span>
            )}
            {(s.parts.length > 0 || elecShapes > 0) && (
              <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-amber-200">
                Electrical {s.parts.length}p{elecShapes ? ` + ${elecShapes} shapes` : ''}
              </span>
            )}
            {worldItems > 0 && (
              <span className="rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-0.5 font-mono text-tx/85">
                World {worldItems} items
              </span>
            )}
          </div>
        );
      })()}

      <div className="space-y-3.5">
        {TESTS.map(([t, ic], i) => {
          const done = n > i;
          const status = r[i][0];
          return (
            <div
              key={`${runId}-${t}`}
              className={`${card} flex items-center gap-4 p-5 transition`}
              style={done ? { borderColor: `${COL[status]}45` } : undefined}
            >
              <div
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/5"
                style={done ? { color: COL[status], backgroundColor: `${COL[status]}18` } : { color: '#9A9890' }}
              >
                <Ic n={ic} size={20} />
              </div>
              <div className="flex-1">
                <div className="font-medium">{t}</div>
                {done && (
                  <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-0.5 text-sm text-mut">
                    {r[i][1]}
                  </motion.p>
                )}
              </div>
              {done ? (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="rounded-full px-3 py-1 text-xs font-medium text-ink"
                  style={{ background: COL[status] }}
                >
                  {LAB[status]}
                </motion.span>
              ) : (
                <L.Loader2 size={18} className="animate-spin text-mut" />
              )}
            </div>
          );
        })}
      </div>

      {n === 4 && (
        <div className="mt-6 flex items-center justify-between text-sm text-mut">
          <span>
            <b className="text-tx">{passed} / 4</b> checks passed.
          </span>
          <button onClick={() => setRunId((x) => x + 1)} className="underline underline-offset-4 hover:text-tx">
            Re-run tests
          </button>
        </div>
      )}
    </div>
  );
}

/* STEP 9: Calm Upgrade Studio */
function S9({ s, set, catalog }) {
  const partMap = catalog?.map || PM;
  const sc = scoresOf(s, partMap);
  const m = metrics(s, partMap);
  const tog = (id) => {
    sfx.snap(s.sound);
    set({ fixes: s.fixes.includes(id) ? s.fixes.filter((x) => x !== id) : [...s.fixes, id] });
  };
  const weakIds = FIXES.filter((f) => evalTests(s.parts, s.fixes, s.chaos, partMap)[f.test][0] !== 'pass').map((f) => f.id);

  return (
    <div className="mx-auto max-w-3xl">
      <HeaderText
        t="Fix what broke"
        sub="Toggle one-click upgrades and watch your score respond live."
        right={
          weakIds.length > 0 && (
            <button
              onClick={() => {
                sfx.chime(s.sound);
                set({ fixes: Array.from(new Set([...s.fixes, ...weakIds])) });
              }}
              className="text-xs font-medium text-acc underline underline-offset-4 hover:brightness-110"
            >
              Fix all weak spots
            </button>
          )
        }
      />

      <div className={`${card} relative mb-7 grid gap-6 overflow-hidden p-6 sm:grid-cols-[170px_1fr]`}>
        {sc.res === 100 && <SparkBurst triggerKey="res100" />}
        <div className="flex flex-col items-center justify-center sm:border-r sm:border-white/[0.08] sm:pr-6">
          <Ring v={sc.res} l="Resilience %" color={sc.res >= 75 ? '#10B981' : '#F59E0B'} />
          <div className="tabular-nums mt-2 text-xs text-mut">{inr(m.cost)} total</div>
        </div>
        <div className="grid content-center gap-3.5">
          <ScoreBar label="Innovation" value={sc.innovation} color="#F59E0B" />
          <ScoreBar label="Feasibility" value={sc.feasibility} color="#D6D3CD" />
          <ScoreBar label="Real-world fit" value={sc.fit} color="#10B981" />
          <ScoreBar label="Cost efficiency" value={sc.cost} color="#E5A93B" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {FIXES.map((f) => {
          const on = s.fixes.includes(f.id);
          return (
            <motion.button
              layout
              key={f.id}
              onClick={() => tog(f.id)}
              className={`rounded-2xl border p-6 text-left transition ${on ? 'border-emerald-400/55 bg-emerald-400/[0.07]' : 'border-white/[0.08] bg-surf/80 hover:border-acc/40'
                }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-medium">{f.name}</span>
                <span className={`tabular-nums text-xs font-medium ${on ? 'text-emerald-300' : 'text-acc'}`}>
                  {on ? 'Added ✓' : `+ ${inr(f.cost)}`}
                </span>
              </div>
              <p className="mt-1.5 text-sm text-mut">{f.desc}</p>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

const Ring = ({ v, l, color = '#F59E0B' }) => (
  <div className="text-center">
    <div className="relative mx-auto h-24 w-24">
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
        <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="6" />
        <motion.circle
          cx="40"
          cy="40"
          r="34"
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: v / 100 }}
          transition={{ duration: 1, ease: 'easeOut' }}
        />
      </svg>
      <div className="font-display tabular-nums absolute inset-0 grid place-items-center text-xl">{v}</div>
    </div>
    <div className="mt-2 text-xs text-mut">{l}</div>
  </div>
);

/* STEP 10: Magazine-Grade Faculty Pitch Card */
function S10({ s, set, present, setPresent, catalog }) {
  const partMap = catalog?.map || PM;
  const qtyMap = s.partQty || {};
  const [copied, setCopied] = useState(false);
  const m = metrics(s, partMap);
  const sc = scoresOf(s, partMap);
  const chaosInfo = checkChaos(s, s.chaos, partMap);
  const v = verdictOf(sc, chaosInfo);
  const actions = nextActions(s, sc, partMap);
  const alignment = evaluateEmpathyAlignment(s, partMap);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pitchCopy(s, sc, v, m.cost, m.level, alignment));
      sfx.chime(s.sound);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      {!present && (
        <div className="noprint mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl md:text-[42px]">Faculty pitch card</h1>
            <p className="mt-1.5 text-sm text-mut">Click the title to rename. Ready to project or print as PDF.</p>
          </div>
          <div className="flex gap-2">
            <button onClick={handleCopy} className={`${btn} border border-white/15 bg-surf hover:border-acc/40`}>
              {copied ? 'Copied!' : 'Copy pitch'}
            </button>
            <button onClick={() => window.print()} className={`${btn} sheen-btn bg-acc text-ink`}>
              Print / PDF
            </button>
          </div>
        </div>
      )}

      <div id="pitch" className={`${card} relative space-y-6 overflow-hidden rounded-3xl p-5 sm:space-y-8 sm:p-7 md:p-10`}>
        <SparkBurst triggerKey="pitch" />

        <div className="noprint relative -mx-5 -mt-5 h-32 overflow-hidden sm:-mx-7 sm:-mt-7 sm:h-36 md:-mx-10 md:-mt-10">
          <img
            src={GROUP_IMG[DOMAINS.find((d) => d.name === s.domain)?.group] || '/images/hero-lab.jpg'}
            alt={s.domain || 'Project banner'}
            className="h-full w-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#16161A] via-[#16161A]/50 to-transparent" />
          <img
            src="/images/mentor-orb.jpg"
            alt="Gridwork badge"
            className="animate-float-slow absolute bottom-4 right-8 h-12 w-12 rounded-full border border-acc/40 object-cover shadow-[0_0_24px_rgba(245,158,11,0.35)]"
          />
        </div>

        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div className="flex-1">
            <div className="text-xs uppercase tracking-[0.14em] text-acc">{s.domain}</div>
            <input
              value={s.title}
              onChange={(e) => set({ title: e.target.value })}
              placeholder={s.sub || 'Name your project...'}
              className="font-display mt-1.5 w-full bg-transparent text-3xl outline-none placeholder:text-tx/80 md:text-4xl"
            />
            <p className="mt-2 text-sm text-mut">{s.pain}</p>
            {s.empathyProfile?.completed && (
              <div className="mt-3 space-y-1 border-l-2 border-acc/50 pl-3.5 text-xs text-mut">
                {s.empathyProfile.squeezedLabel && (
                  <p><span className="text-amber-300">Who felt the squeeze:</span> {s.empathyProfile.squeezedLabel}</p>
                )}
                {(s.empathyProfile.moveLabel || s.empathyProfile.mindsetShift) && (
                  <p>
                    <span className={s.empathyProfile.twistIgnored ? 'text-red-300' : 'text-emerald-300'}>
                      {s.empathyProfile.playStyle ? `${s.empathyProfile.playStyle} (${s.empathyProfile.impactAfterTwist} → ${s.empathyProfile.impactFinal}/100):` : 'How mind changed:'}
                    </span>{' '}
                    {s.empathyProfile.moveLabel || s.empathyProfile.mindsetShift}
                  </p>
                )}
                {s.empathyProfile.blindSpot && (
                  <p><span className="text-red-300">Watch out for:</span> {s.empathyProfile.blindSpot}</p>
                )}
                {s.empathyProfile.groundHack?.title && (
                  <p>
                    <span className="text-acc">{s.empathyProfile.hackUnlocked ? 'Earned Ground Hack:' : 'Suggested Ground Hack:'}</span>{' '}
                    {s.empathyProfile.groundHack.title}
                  </p>
                )}
              </div>
            )}
            {(s.hmw?.trim() || (s.picks?.length > 0)) && (
              <p className="mt-2.5 rounded-xl border border-acc/25 bg-acc/[0.06] px-3.5 py-2 text-xs leading-relaxed text-tx/90">
                <span className="mr-1.5 font-semibold uppercase tracking-wider text-acc">Mission:</span>
                {s.hmw?.trim() || generateHmw(s.domain, s.sub, s.picks, s.priorityTag, s.chaos)}
              </p>
            )}
          </div>
          <input
            value={s.team}
            onChange={(e) => set({ team: e.target.value })}
            placeholder="Team name"
            className="w-full rounded-lg border border-white/10 bg-ink/40 px-3 py-1.5 text-sm outline-none focus:border-acc/50 sm:w-44"
          />
        </div>

        <p className="text-[15px] leading-relaxed text-tx/90">{s.idea}</p>

        {(s.snapshot3d || s.snapshotElec) && (
          <div className="grid gap-3">
            {s.snapshot3d && (
              <div className="overflow-hidden rounded-2xl border border-white/[0.1] bg-[#101014]">
                <img src={s.snapshot3d} alt="3D prototype snapshot" className="max-h-72 w-full object-contain" />
              </div>
            )}
            {s.snapshotElec && s.snapshotElec !== s.snapshot3d && (
              <div className="overflow-hidden rounded-2xl border border-white/[0.1] bg-[#101014]">
                <img src={s.snapshotElec} alt="Electrical 3D snapshot" className="max-h-72 w-full object-contain" />
              </div>
            )}
          </div>
        )}

        {/* Step 7 Workbench Layers Summary */}
        {(s.blueprint?.diagnostics || (s.elecObjects?.length > 0) || (s.sceneObjects?.length > 0)) && (() => {
          const fd = s.blueprint?.diagnostics;
          const elecShapes = Array.isArray(s.elecObjects) ? s.elecObjects.length : 0;
          const worldItems = Array.isArray(s.sceneObjects) ? s.sceneObjects.length : 0;
          return (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono text-[10px] uppercase tracking-wider text-mut">Workbench:</span>
              {fd && (
                <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 font-mono text-[11px] text-amber-300">
                  Flow · {fd.readinessPct}% ready
                </span>
              )}
              {(s.parts.length > 0 || elecShapes > 0) && (
                <span className="rounded-full border border-amber-500/25 bg-amber-500/[0.07] px-3 py-1 font-mono text-[11px] text-amber-200">
                  Electrical · {s.parts.length} parts{elecShapes ? ` + ${elecShapes} shapes` : ''}
                </span>
              )}
              {worldItems > 0 && (
                <span className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 font-mono text-[11px] text-tx/85">
                  Creativity &amp; World · {worldItems} items
                </span>
              )}
            </div>
          );
        })()}

        {/* Glowing hardware flow */}
        <div className="flex items-center gap-2.5 overflow-x-auto py-1">
          {s.parts.filter((id) => partMap[id]).map((id, i, arr) => (
            <div key={id} className="flex items-center gap-2.5">
              <motion.div
                animate={{ boxShadow: ['0 0 0 0 rgba(245,158,11,.4)', '0 0 0 7px rgba(245,158,11,0)'] }}
                transition={{ repeat: Infinity, duration: 1.9, delay: i * 0.25 }}
                className="whitespace-nowrap rounded-xl border border-acc/40 bg-acc/[0.06] px-3.5 py-2 text-xs font-medium"
              >
                {partMap[id].name}
                {(qtyMap[id] || 1) > 1 ? ` ×${qtyMap[id]}` : ''}
              </motion.div>
              {i < arr.length - 1 && <span className="h-px w-5 bg-acc/60" />}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
          <Ring v={sc.innovation} l="Innovation" color="#F59E0B" />
          <Ring v={sc.feasibility} l="Feasibility" color="#D6D3CD" />
          <Ring v={sc.fit} l="Real-world fit" color="#10B981" />
          <Ring v={sc.cost} l="Cost efficiency" color="#E5A93B" />
        </div>

        {/* Step 3 -> Step 10 Empathy Alignment Check */}
        {alignment.hasEmpathy && (
          <div className="border-t border-white/[0.08] pt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-acc">
                <L.Target size={13} />
                Empathy Alignment (Step 3 Check)
              </div>
              <span
                className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                style={{
                  borderColor: alignment.scorePct >= 75 ? '#10B98166' : alignment.scorePct >= 40 ? '#F59E0B66' : '#EF444466',
                  color: alignment.scorePct >= 75 ? '#6EE7B7' : alignment.scorePct >= 40 ? '#FCD34D' : '#FCA5A5',
                  backgroundColor: alignment.scorePct >= 75 ? 'rgba(16,185,129,0.1)' : alignment.scorePct >= 40 ? 'rgba(245,158,11,0.1)' : 'rgba(239,68,68,0.1)',
                }}
              >
                {alignment.solvedCount}/{alignment.totalCount} solved · {alignment.scorePct}% aligned
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {alignment.items.map((item) => {
                const stColor = item.status === 'solved' ? '#10B981' : item.status === 'partial' ? '#F59E0B' : '#EF4444';
                const stLabel = item.status === 'solved' ? 'Solved' : item.status === 'partial' ? 'Partial' : 'Missed';
                return (
                  <div
                    key={item.tag}
                    className="rounded-2xl border bg-ink/45 p-4"
                    style={{ borderColor: `${stColor}40` }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-tx">{item.need}</span>
                      <span
                        className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold text-ink"
                        style={{ background: stColor }}
                      >
                        {stLabel}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-mut">{item.reason}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid gap-6 border-t border-white/[0.08] pt-6 text-sm sm:grid-cols-2">
          <div>
            <div className="mb-2.5 text-xs uppercase tracking-wider text-mut">Estimated Cost · {inr(m.cost)}</div>
            <div className="space-y-1.5 text-tx/80">
              {s.parts.filter((id) => partMap[id]).map((id) => {
                const q = Math.max(1, Number(qtyMap[id]) || 1);
                const p = partMap[id];
                return (
                  <div key={id} className="flex justify-between">
                    <span>
                      {p.name}
                      {q > 1 ? ` ×${q}` : ''}
                    </span>
                    <span className="tabular-nums text-mut">{p.cost ? inr(p.cost * q) : 'Free'}</span>
                  </div>
                );
              })}
              {s.fixes.filter((id) => FM[id]).map((id) => (
                <div key={id} className="flex justify-between text-emerald-300">
                  <span>+ {FM[id].name}</span>
                  <span className="tabular-nums">{inr(FM[id].cost)}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-2.5 text-xs uppercase tracking-wider text-mut">Next steps</div>
            <ul className="space-y-2 text-tx/80">
              {actions.map((a, idx) => (
                <li key={idx} className="flex gap-2">
                  <span className="text-acc">{idx + 1}.</span>
                  <span>{a}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-2xl border p-6" style={{ borderColor: v[2], backgroundColor: `${v[2]}12` }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-display text-2xl" style={{ color: v[2] }}>
              {v[0]}
            </div>
            {chaosInfo.active && CM[s.chaos] && (
              <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-[11px]">
                {CM[s.chaos].short}: {chaosInfo.ok ? 'Passed' : 'Failed'}
              </span>
            )}
          </div>
          <p className="mt-2 text-sm leading-relaxed text-tx/85">{summary(s, sc, v, m.cost)}</p>
        </div>
      </div>

      {!present && (
        <div className="noprint mt-8 text-center">
          <button
            onClick={() => {
              let storageKey = KEY;
              try {
                const u = JSON.parse(localStorage.getItem(AUTH_KEY));
                if (u?.email) storageKey = `${KEY}-${u.email.toLowerCase()}`;
              } catch {
                // ignore
              }
              localStorage.removeItem(storageKey);
              location.reload();
            }}
            className="text-xs text-mut underline underline-offset-4 hover:text-tx"
          >
            Start a new project
          </button>
        </div>
      )}
    </div>
  );
}
