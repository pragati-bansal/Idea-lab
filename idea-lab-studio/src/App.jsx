import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Backpack, Clock, Lock } from 'lucide-react';
import { INITIAL_WORKSPACE, normalizeWorkspace } from './utils/swapLogic';
import { GM_TWIST_MAP, getCheckpoint } from './utils/gameEngine';
import Atmosphere from './components/Atmosphere';
import ForestMap from './components/ForestMap';
import ExplorerPack from './components/ExplorerPack';
import StoryOverlay from './components/StoryOverlay';
import ThemeToggle from './components/ThemeToggle';
import {
  Phase0Camp,
  Phase1Brief,
  Phase2Solve,
  Phase3Build,
  Phase4Review,
  Phase5Summit,
} from './components/PhaseViews';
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

const SOLO_KEY = 'gridwork-forest-solo-v1';

function loadSolo() {
  try {
    return normalizeWorkspace(JSON.parse(localStorage.getItem(SOLO_KEY)));
  } catch {
    return INITIAL_WORKSPACE;
  }
}

function formatCountdown(ms) {
  if (ms <= 0) return '00:00';
  const total = Math.ceil(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export default function App() {
  const [session, setSession] = useState(() => {
    const saved = loadSession();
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

  // Game screen state: 'world' (full-screen illustrated map) vs 'mission' (dedicated scene)
  const [screen, setScreen] = useState('world');
  const [ws, setWs] = useState(() => loadSolo());
  const [assignedClient, setAssignedClient] = useState(null);
  const [returnedSolution, setReturnedSolution] = useState(null);
  const [packOpen, setPackOpen] = useState(false);
  const [packPing, setPackPing] = useState(false);
  const [toast, setToast] = useState('');
  const [storyEvent, setStoryEvent] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hydratedRef = useRef(false);
  const saveTimerRef = useRef(null);
  const dirtyRef = useRef(false);
  const skipNextSaveRef = useRef(false);
  const lastRevRef = useRef(0);
  const toastTimerRef = useRef(null);
  const clientIdRef = useRef('c_' + Math.random().toString(36).slice(2, 10));

  const isTeam = session?.role === 'student';
  const swapPhase = isTeam ? session?.room?.swap_phase || 'brief' : 'brief';
  const gmState =
    isTeam && session?.room?.gm_state && typeof session.room.gm_state === 'object'
      ? session.room.gm_state
      : {};
  const roomCompleted = isTeam && swapPhase === 'completed';
  const isFrozen = isTeam && Boolean(gmState.frozen);
  const unlockAllSectors = isTeam && Boolean(gmState.unlockAllSectors);
  const activeTwistId = isTeam ? gmState.twist || null : null;
  const timerEndMs = gmState.timerEnd ? Number(gmState.timerEnd) : 0;
  const timerLeft = timerEndMs > 0 ? Math.max(0, timerEndMs - nowMs) : 0;
  const timerLabel = timerEndMs > 0 && timerLeft > 0 ? formatCountdown(timerLeft) : '';
  const isLocked = roomCompleted || isFrozen;

  const showToast = (msg) => {
    clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = setTimeout(() => setToast(''), 3400);
  };

  const updateWs = (patch) => {
    setWs((prev) => {
      const next = typeof patch === 'function' ? patch(prev) : { ...prev, ...patch };
      const phase = Math.min(5, Math.max(0, Number(next.phase ?? prev.phase) || 0));
      const maxPhase = Math.min(5, Math.max(prev.maxPhase || 0, next.maxPhase || 0, phase));
      return { ...next, phase, maxPhase };
    });
  };

  const grantReward = (awardKey, addSparks = 0, addKeys = 0, msg = '') => {
    if (!awardKey) return;
    let granted = false;
    setWs((prev) => {
      if (prev.awards?.[awardKey]) return prev;
      granted = true;
      return {
        ...prev,
        sparks: Math.max(0, (Number(prev.sparks) || 0) + (Number(addSparks) || 0)),
        vaultKeys: Math.max(0, (Number(prev.vaultKeys) || 0) + (Number(addKeys) || 0)),
        awards: { ...(prev.awards || {}), [awardKey]: Date.now() },
      };
    });
    if (granted) {
      setPackPing(true);
      if (msg) showToast(msg);
    }
  };

  const unlockSector = (side, sectorKey, cost = 1) => {
    if (side !== 'client' && side !== 'organiser') return;
    const effectiveCost = unlockAllSectors ? 0 : Math.max(0, Number(cost) || 0);
    let outcome = '';
    setWs((prev) => {
      const emp = prev[side]?.empathy || { unlocked: ['says', 'does'] };
      const unlocked = Array.isArray(emp.unlocked) ? emp.unlocked : ['says', 'does'];
      if (unlocked.includes(sectorKey)) return prev;
      if ((Number(prev.vaultKeys) || 0) < effectiveCost) {
        outcome = 'insufficient';
        return prev;
      }
      outcome = 'unlocked';
      return {
        ...prev,
        vaultKeys: Math.max(0, (Number(prev.vaultKeys) || 0) - effectiveCost),
        [side]: {
          ...prev[side],
          empathy: {
            ...emp,
            unlocked: Array.from(new Set([...unlocked, sectorKey])),
          },
        },
      };
    });
    if (outcome === 'insufficient') {
      showToast('Need a Vault Key — earn one ahead or ask your Game Master.');
    } else if (outcome === 'unlocked') {
      setPackPing(true);
      const label = sectorKey === 'hiddenTruth' ? 'The Hidden Truth' : sectorKey.toUpperCase();
      showToast(effectiveCost > 0 ? `Unlocked ${label}` : `Unlocked ${label} (GM Free)`);
    }
  };

  // STRICT PROGRESSIVE MISSION UNLOCK (Fog of War!)
  const completedPhases = useMemo(() => {
    const done = [];
    if (ws.persona?.title && ws.survival?.locked) done.push(0);
    if (ws.readyToSwap) done.push(1);
    if ((ws.organiser?.solutionPoints || []).some((p) => p && p.trim())) done.push(2);
    if (ws.awards?.build) done.push(3);
    if (ws.review?.completed) done.push(4);
    if (ws.summit?.completed) done.push(5);
    return done;
  }, [ws]);

  const unlockedPhase = useMemo(() => {
    let max = 0;
    if (ws.survival?.locked) max = 1;

    const swapAllowed = isTeam
      ? swapPhase === 'swapped' || swapPhase === 'returned' || swapPhase === 'completed'
      : Boolean(ws.readyToSwap);
    if (max >= 1 && ws.readyToSwap && swapAllowed) max = 2;
    else if (isTeam && (swapPhase === 'swapped' || swapPhase === 'returned' || swapPhase === 'completed')) max = Math.max(max, 2);

    const hasPlan = (ws.organiser?.solutionPoints || []).some((p) => p && p.trim());
    if (max >= 2 && hasPlan) max = 3;

    const returnAllowed = isTeam
      ? swapPhase === 'returned' || swapPhase === 'completed'
      : Boolean(ws.awards?.build);
    if (max >= 3 && returnAllowed) max = 4;
    else if (isTeam && (swapPhase === 'returned' || swapPhase === 'completed')) max = Math.max(max, 4);

    if (max >= 4 && ws.review?.completed) max = 5;
    return max;
  }, [ws, isTeam, swapPhase]);

  // Evocative zero-spoiler waiting state when squad is ahead of the Game Master
  const waitingMessage = useMemo(() => {
    if (!isTeam) return '';
    if (ws.readyToSwap && unlockedPhase < 2) {
      return 'Your lantern brief is sealed. Wait in the clearing — the Game Master will shift the forest when all squads are ready.';
    }
    if (ws.awards?.build && unlockedPhase < 4) {
      return 'Your prototype rests at the forge. Wait quietly — something you built earlier is about to return.';
    }
    return '';
  }, [isTeam, ws.readyToSwap, ws.awards?.build, unlockedPhase]);

  const enterMission = (phaseId) => {
    if (phaseId > unlockedPhase) {
      showToast('That trail is still veiled in mist.');
      return;
    }
    updateWs({ phase: phaseId });
    setScreen('mission');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const triggerChapterComplete = (fromPhase) => {
    const nextId = fromPhase + 1;
    setScreen('world');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Compute whether next mission opens right away or waits in mystery
    if (fromPhase === 0) {
      const cp = getCheckpoint(1);
      setStoryEvent({
        kicker: 'Path Revealed',
        title: cp.revealHeadline,
        message: cp.revealLine,
        tone: 'emerald',
        cta: 'Step onto the Map',
      });
    } else if (fromPhase === 1 && !isTeam) {
      const cp = getCheckpoint(2);
      setStoryEvent({
        kicker: 'A Sudden Shift',
        title: cp.revealHeadline,
        message: cp.revealLine,
        tone: 'gold',
        cta: 'See What Changed',
      });
    } else if (fromPhase === 2) {
      const cp = getCheckpoint(3);
      setStoryEvent({
        kicker: 'Trail Ignited',
        title: cp.revealHeadline,
        message: cp.revealLine,
        tone: 'gold',
        cta: 'View the Map',
      });
    } else if (fromPhase === 3 && !isTeam) {
      const cp = getCheckpoint(4);
      setStoryEvent({
        kicker: 'Something Returns',
        title: cp.revealHeadline,
        message: cp.revealLine,
        tone: 'gold',
        cta: 'Return to Map',
      });
    } else if (fromPhase === 4 && nextId === 5) {
      const cp = getCheckpoint(5);
      setStoryEvent({
        kicker: 'Final Ascent',
        title: cp.revealHeadline,
        message: cp.revealLine,
        tone: 'emerald',
        cta: 'Ascend to the Map',
      });
    }
  };

  const applySession = (next) => {
    setSession(next);
    saveSession(next);
    setScreen('world');
    if (!next) {
      window.location.hash = '#/';
      setRoute('home');
      setAssignedClient(null);
      setReturnedSolution(null);
      setStoryEvent(null);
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

  const exitSession = () => {
    clearTimeout(saveTimerRef.current);
    if (isTeam && session.sessionToken) {
      leaveGroup(session.sessionToken).catch(() => {});
    }
    setPackOpen(false);
    applySession(null);
  };

  useEffect(() => {
    if (!timerEndMs || timerEndMs <= Date.now()) return;
    setNowMs(Date.now());
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [timerEndMs]);

  // Hash route guard (strict student isolation)
  useEffect(() => {
    const check = () => {
      const h = window.location.hash || '#/';
      if (session?.role === 'student' && session.group?.id) {
        const expected = `#/team/${session.group.id}`;
        if ((h.startsWith('#/team/') && h !== expected) || h.startsWith('#/teacher')) {
          showToast('Access blocked — stay inside your own squad expedition.');
          window.location.hash = expected;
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
          if (session) { setSession(null); saveSession(null); }
          setRoute('teacher');
        } else if (h.startsWith('#/student')) {
          if (session) { setSession(null); saveSession(null); }
          setRoute('student');
        } else if (!session) {
          setRoute('home');
        }
      }
    };
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
  }, [session]);

  // Hydrate student workspace on join / refresh
  useEffect(() => {
    if (!isTeam || !session.sessionToken) {
      hydratedRef.current = false;
      return;
    }
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      const incoming = normalizeWorkspace(session.group?.workspace_state);
      lastRevRef.current = Number(incoming._rev) || 0;
      skipNextSaveRef.current = true;
      setWs(incoming);
    }
  }, [isTeam, session?.sessionToken, session?.group?.id]);

  // Live poll for teammate edits, GM awards, surprises & swaps
  useEffect(() => {
    if (!isTeam || !session.sessionToken) return;
    let active = true;

    const poll = async () => {
      const res = await getMyGroup(session.sessionToken);
      if (!active || res?.error || !res.room) return;

      setAssignedClient(res.assignedClient || null);
      setReturnedSolution(res.returnedSolution || null);

      const remoteWs = res.group?.workspace_state;
      const remoteRev = Number(remoteWs?._rev) || 0;
      const fromOther = remoteWs?._clientId && remoteWs._clientId !== clientIdRef.current;

      if (remoteWs && !dirtyRef.current && remoteRev > lastRevRef.current && fromOther) {
        lastRevRef.current = remoteRev;
        skipNextSaveRef.current = true;
        const normalized = normalizeWorkspace(remoteWs);
        setWs((prev) => ({ ...normalized, phase: prev.phase, maxPhase: Math.max(prev.maxPhase || 0, normalized.maxPhase || 0) }));
        if (remoteWs._clientId === 'game_master') {
          setPackPing(true);
          showToast('The Game Master gifted Sparks or Vault Keys — open your Pack!');
        }
      }

      const prevGm = JSON.stringify(session.room?.gm_state || {});
      const nextGm = JSON.stringify(res.room.gm_state || {});
      const gmChanged = prevGm !== nextGm;
      const phaseChanged = res.room.swap_phase !== session.room?.swap_phase;
      const lockChanged = res.room.is_locked !== session.room?.is_locked;
      const membersChanged =
        (res.group?.members || []).length !== (session.group?.members || []).length;

      if (phaseChanged || lockChanged || membersChanged || gmChanged) {
        const oldGm = session.room?.gm_state || {};
        const newGm = res.room.gm_state || {};
        const updated = {
          ...session,
          room: res.room,
          group: { ...session.group, members: res.group?.members || session.group?.members },
        };
        setSession(updated);
        saveSession(updated);

        if (phaseChanged) {
          setScreen('world');
          if (res.room.swap_phase === 'swapped') {
            const cp = getCheckpoint(2);
            setStoryEvent({ kicker: 'Surprise Event', title: cp.revealHeadline, message: cp.revealLine, tone: 'gold', cta: 'Enter the Forest' });
          } else if (res.room.swap_phase === 'returned') {
            const cp = getCheckpoint(4);
            setStoryEvent({ kicker: 'Surprise Event', title: cp.revealHeadline, message: cp.revealLine, tone: 'gold', cta: 'See What Returned' });
          } else if (res.room.swap_phase === 'completed') {
            setStoryEvent({ kicker: 'Expedition Complete', title: 'The Lanterns Rest', message: 'The Game Master has sealed this workshop. Your journey is preserved.', tone: 'emerald', cta: 'View Archive' });
          }
        } else if (gmChanged) {
          if (newGm.twist && newGm.twist !== oldGm.twist) {
            const tw = GM_TWIST_MAP[newGm.twist];
            if (tw) {
              setStoryEvent({
                kicker: 'Surprise Twist',
                title: tw.name,
                message: tw.msg,
                tone: 'danger',
                cta: 'Face the Twist',
              });
            }
          } else if (newGm.unlockAllSectors && !oldGm.unlockAllSectors) {
            setStoryEvent({
              kicker: 'Ancient Seal Broken',
              title: 'All Vaults Unlocked',
              message: 'The Game Master opened every Empathy Vault sector for free.',
              tone: 'emerald',
              cta: 'Explore Now',
            });
          } else if (newGm.timerEnd && newGm.timerEnd !== oldGm.timerEnd) {
            showToast('A countdown timer has begun!');
          }
        }
      }
    };

    poll();
    const timer = setInterval(poll, 3500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [isTeam, session?.sessionToken, session?.room?.swap_phase, session?.room?.is_locked, session?.room?.gm_state]);

  // Auto-save team workspace
  useEffect(() => {
    if (!isTeam || !session.sessionToken || !hydratedRef.current) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    dirtyRef.current = true;
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      const rev = Date.now();
      const payload = {
        ...ws,
        _rev: rev,
        _clientId: clientIdRef.current,
        _updatedBy: ws.persona?.title || session.member?.student_name || 'Teammate',
      };
      const res = await saveGroupWorkspace(session.sessionToken, ws.phase, payload);
      dirtyRef.current = false;
      if (!res?.error) lastRevRef.current = rev;
    }, 800);
    return () => clearTimeout(saveTimerRef.current);
  }, [ws, isTeam, session?.sessionToken]);

  // Persist solo preview cleanly
  useEffect(() => {
    if (isTeam) return;
    try {
      localStorage.setItem(SOLO_KEY, JSON.stringify(ws));
    } catch {
      // ignore quota error
    }
  }, [ws, isTeam]);

  // ---------- ROUTE SWITCH ----------
  if (route === 'preview' && previewCode) {
    return (
      <RoomPreview
        code={previewCode}
        onBack={() => { window.location.hash = '#/'; setRoute('home'); }}
        onJoinStudent={() => { window.location.hash = '#/student'; setRoute('student'); }}
      />
    );
  }

  if (!session && route === 'teacher') {
    return (
      <TeacherPortal
        session={null}
        onBack={() => { window.location.hash = '#/'; setRoute('home'); }}
        onCreated={(sess) => applySession(sess)}
        onLogout={exitSession}
      />
    );
  }

  if (session?.role === 'teacher') {
    return (
      <TeacherPortal
        session={session}
        onBack={exitSession}
        onCreated={(sess) => applySession(sess)}
        onLogout={exitSession}
      />
    );
  }

  if (!session && route === 'student') {
    return (
      <StudentJoin
        onBack={() => { window.location.hash = '#/'; setRoute('home'); }}
        onJoined={(data) =>
          applySession({
            role: 'student',
            room: data.room,
            group: data.group,
            member: data.member,
            sessionToken: data.sessionToken,
          })
        }
      />
    );
  }

  if (!session) {
    return (
      <RoleGate
        onPickTeacher={() => { window.location.hash = '#/teacher'; setRoute('teacher'); }}
        onPickStudent={() => { window.location.hash = '#/student'; setRoute('student'); }}
        onSoloPreview={() => applySession({ role: 'solo' })}
      />
    );
  }

  const currentPhase = Math.min(5, Math.max(0, Number(ws.phase) || 0));
  const activeCp = getCheckpoint(currentPhase);

  return (
    <div className="relative min-h-screen text-[#f7f4eb]">
      {/* Collectible Reward Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="noprint fixed left-1/2 top-6 z-50 max-w-[90vw] -translate-x-1/2 rounded-full border border-amber-400/60 bg-[#071510]/95 px-6 py-3 text-sm font-bold text-amber-200 shadow-2xl backdrop-blur-md"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-Screen Cinematic Freeze & Audit Lock Overlay */}
      <StoryOverlay
        event={
          isFrozen
            ? {
                kicker: 'Game Master Call',
                title: 'Freeze & Audit',
                message: 'Hands off! The Game Master is inspecting assumptions across the forest right now.',
                tone: 'danger',
                locked: true,
              }
            : storyEvent
        }
        onDismiss={isFrozen ? null : () => setStoryEvent(null)}
      />

      {/* Explorer's Pack / Inventory Drawer */}
      <ExplorerPack
        open={packOpen}
        onClose={() => setPackOpen(false)}
        ws={ws}
        isTeam={isTeam}
        session={session}
      />

      <AnimatePresence mode="wait">
        {screen === 'world' ? (
          <motion.div
            key="screen-world"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.35 }}
          >
            <ForestMap
              unlockedPhase={unlockedPhase}
              completedPhases={completedPhases}
              personaTitle={ws.persona?.title || ''}
              waitingMessage={waitingMessage}
              onEnterMission={enterMission}
              onOpenPack={() => {
                setPackOpen(true);
                setPackPing(false);
              }}
              onExit={exitSession}
              packPing={packPing}
              timerLabel={timerLabel}
            />
          </motion.div>
        ) : (
          <motion.div
            key={`mission-${currentPhase}`}
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="relative min-h-screen overflow-hidden"
          >
            {/* Dedicated full-screen atmospheric scene backdrop */}
            <Atmosphere src={activeCp.bg} dim={currentPhase === 3 ? 0.66 : 0.56} />

            {/* Minimal Floating Controls — NO dashboard navbar, NO overlapping footer */}
            <header className="noprint relative z-20 flex items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
              <button
                onClick={() => setScreen('world')}
                className="forest-pill inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-base font-semibold text-[#f7f4eb] transition hover:border-amber-300/60"
              >
                <ArrowLeft size={18} />
                Forest Map
              </button>

              <div className="flex items-center gap-3">
                {timerLabel && (
                  <span className="forest-pill inline-flex items-center gap-2 rounded-full px-4 py-2.5 font-mono text-base font-bold text-amber-300">
                    <Clock size={17} />
                    {timerLabel}
                  </span>
                )}
                {roomCompleted && (
                  <span className="forest-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-bold text-amber-200">
                    <Lock size={15} />
                    Archived
                  </span>
                )}
                <ThemeToggle compact />
                <button
                  onClick={() => {
                    setPackOpen(true);
                    setPackPing(false);
                  }}
                  className="forest-pill relative inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-base font-semibold text-[#f7f4eb] transition hover:border-amber-300/60"
                >
                  <Backpack size={18} className="text-amber-300" />
                  <span className="hidden sm:inline">Pack</span>
                  {packPing && (
                    <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_10px_#f5b942]" />
                  )}
                </button>
              </div>
            </header>

            {/* Dedicated Mission Content — Spacious, Readable, Zero Overlapping Bars */}
            <main className="relative z-10 px-5 pb-16 pt-8 sm:px-8 sm:pt-10">
              {currentPhase === 0 && (
                <Phase0Camp
                  ws={ws}
                  updateWs={updateWs}
                  grantReward={grantReward}
                  locked={isLocked}
                  defaultName={isTeam ? session.member?.student_name || '' : ''}
                  onComplete={() => triggerChapterComplete(0)}
                />
              )}
              {currentPhase === 1 && (
                <Phase1Brief
                  ws={ws}
                  updateWs={updateWs}
                  grantReward={grantReward}
                  unlockSector={unlockSector}
                  unlockAllSectors={unlockAllSectors}
                  locked={isLocked}
                  onComplete={() => triggerChapterComplete(1)}
                />
              )}
              {currentPhase === 2 && (
                <Phase2Solve
                  ws={ws}
                  updateWs={updateWs}
                  grantReward={grantReward}
                  unlockSector={unlockSector}
                  unlockAllSectors={unlockAllSectors}
                  isTeamMode={isTeam}
                  assignedClient={assignedClient}
                  activeTwistId={activeTwistId}
                  locked={isLocked}
                  onComplete={() => triggerChapterComplete(2)}
                />
              )}
              {currentPhase === 3 && (
                <Phase3Build
                  ws={ws}
                  updateWs={updateWs}
                  grantReward={grantReward}
                  locked={isLocked}
                  onComplete={() => triggerChapterComplete(3)}
                />
              )}
              {currentPhase === 4 && (
                <Phase4Review
                  ws={ws}
                  updateWs={updateWs}
                  grantReward={grantReward}
                  isTeamMode={isTeam}
                  returnedSolution={returnedSolution}
                  locked={isLocked}
                  onComplete={() => triggerChapterComplete(4)}
                />
              )}
              {currentPhase === 5 && (
                <Phase5Summit
                  ws={ws}
                  updateWs={updateWs}
                  locked={isLocked}
                  onComplete={() => setScreen('world')}
                />
              )}
            </main>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
