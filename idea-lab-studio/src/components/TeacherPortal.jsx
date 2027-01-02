import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Check,
  RefreshCw,
  LogOut,
  Loader2,
  AlertCircle,
  Lock,
  Unlock,
  Shuffle,
  Plus,
  Mail,
  Users,
  Settings,
  LayoutGrid,
  Snowflake,
  KeyRound,
  Zap,
  Clock,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { validatePersonName, validateWorkshopTitle } from '../utils/security';
import { normalizeWorkspace } from '../utils/swapLogic';
import { GM_TWISTS } from '../utils/gameEngine';
import {
  HAS_SUPA_AUTH,
  ensureFreshAuth,
  signInWithPassword,
  requestPasswordReset,
  fetchMyProfile,
  signOutSupabase,
} from '../services/supabaseAuth';
import {
  HAS_SUPABASE,
  listTeacherRooms,
  createWorkshopRoom,
  updateWorkshopRoom,
  deleteWorkshopRoom,
  triggerRoomSwap,
  getTeacherRoomGroups,
} from '../services/classroomService';
import ThemeToggle from './ThemeToggle';

const GM_NAME_KEY = 'gridwork-gm-name-v1';

function loadSavedGmName() {
  try {
    return localStorage.getItem(GM_NAME_KEY) || '';
  } catch {
    return '';
  }
}

function saveGmName(name) {
  try {
    if (name) localStorage.setItem(GM_NAME_KEY, name);
  } catch {
    // ignore storage errors
  }
}

const LEVEL_META = {
  brief: { label: 'Level 1 · Client Briefs', nextAction: 'swap', buttonText: 'Swap Teams / Trigger Next Level' },
  swapped: { label: 'Level 2 · Swapped Build', nextAction: 'return', buttonText: 'Swap Teams / Trigger Next Level' },
  returned: { label: 'Level 3 · Final Review', nextAction: 'complete', buttonText: 'Complete Session' },
  completed: { label: 'Session Completed', nextAction: null, buttonText: 'All Levels Complete' },
};

function getTeamStatus(group, swapPhase, swapMap, groupMap) {
  const ws = normalizeWorkspace(group.workspace_state);

  if (swapPhase === 'brief') {
    return {
      problem: ws.client?.sub?.trim() || 'Not chosen yet',
      completed: Boolean(ws.readyToSwap),
    };
  }

  if (swapPhase === 'swapped') {
    const assignedId = swapMap[group.id];
    const assignedGroup = assignedId ? groupMap[assignedId] : null;
    const assignedWs = assignedGroup ? normalizeWorkspace(assignedGroup.workspace_state) : null;
    const hasBuild = Boolean(ws.awards?.build);
    return {
      problem: assignedWs?.client?.sub?.trim() || ws.organiser?.understanding?.trim() || 'Assigned brief',
      completed: hasBuild,
    };
  }

  if (swapPhase === 'returned') {
    return {
      problem: ws.client?.sub?.trim() || 'Original brief',
      completed: Boolean(ws.review?.completed),
    };
  }

  return {
    problem: ws.client?.sub?.trim() || 'Completed',
    completed: true,
  };
}

const inputCls =
  'w-full rounded-xl border border-white/15 bg-[#07120e] px-4 py-3 text-base text-[#f4f2ea] placeholder:text-[#8ea39a]/50 outline-none transition focus:border-amber-400';

export default function TeacherPortal({ session, onBack, onCreated, onLogout }) {
  const [authReady, setAuthReady] = useState(!HAS_SUPA_AUTH);
  const [supaSession, setSupaSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authMode, setAuthMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authInfo, setAuthInfo] = useState('');

  const [rooms, setRooms] = useState([]);
  const [room, setRoom] = useState(session?.room || null);
  const [roomsLoaded, setRoomsLoaded] = useState(!HAS_SUPABASE || Boolean(session?.room));
  const [showCreate, setShowCreate] = useState(false);
  const [activeTab, setActiveTab] = useState('teams'); // 'teams' | 'settings'
  const [teacherName, setTeacherName] = useState(() => loadSavedGmName());
  const [title, setTitle] = useState('');
  const [editTitle, setEditTitle] = useState('');

  const [groups, setGroups] = useState([]);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const isTeacher = !HAS_SUPABASE || profile?.role === 'teacher';
  const accessToken = supaSession?.access_token || '';

  const applyValidProfileName = (rawName) => {
    const check = validatePersonName(rawName || '');
    if (!check.error && check.value) {
      setTeacherName((prev) => prev || check.value);
    }
  };

  useEffect(() => {
    if (room?.title) setEditTitle(room.title);
    if (room?.teacher_name && !teacherName) {
      const check = validatePersonName(room.teacher_name);
      if (!check.error) setTeacherName(check.value);
    }
  }, [room?.id]);

  useEffect(() => {
    if (!HAS_SUPA_AUTH) return;
    let alive = true;
    (async () => {
      const fresh = await ensureFreshAuth();
      if (!alive) return;
      if (fresh?.access_token && fresh?.user?.id) {
        const res = await fetchMyProfile(fresh.access_token, fresh.user.id);
        if (!alive) return;
        setSupaSession(fresh);
        setProfile(res.profile || { id: fresh.user.id, email: res.user.email, role: 'student' });
        applyValidProfileName(res.profile?.full_name);
      }
      setAuthReady(true);
    })();
    return () => { alive = false; };
  }, []);

  const refreshRooms = async (tokOverride = null) => {
    const tok = tokOverride ?? accessToken;
    const res = await listTeacherRooms(tok);
    if (res?.error) {
      setRoomsLoaded(true);
      return;
    }
    const list = res.rooms || [];
    setRooms(list);
    if (room?.id) {
      const match = list.find((r) => r.id === room.id);
      if (match) setRoom(match);
    } else if (list.length > 0 && !session?.room) {
      setRoom(list[0]);
      setShowCreate(false);
    } else if (list.length === 0 && !session?.room) {
      setShowCreate(true);
    }
    setRoomsLoaded(true);
  };

  useEffect(() => {
    if (!authReady || !isTeacher) return;
    if (HAS_SUPABASE && !supaSession) return;
    refreshRooms(accessToken);
  }, [authReady, isTeacher, supaSession?.access_token]);

  const getFreshToken = async () => {
    if (!HAS_SUPABASE) return '';
    const fresh = await ensureFreshAuth();
    if (fresh?.access_token) {
      if (fresh.access_token !== supaSession?.access_token) setSupaSession(fresh);
      return fresh.access_token;
    }
    setSupaSession(null);
    return '';
  };

  const fetchGroups = async (silent = false) => {
    if (!room?.id) return;
    const tok = await getFreshToken();
    if (HAS_SUPABASE && (!isTeacher || !tok)) return;
    if (!silent) setSyncing(true);
    const res = await getTeacherRoomGroups(tok, room.id);
    if (!silent) setSyncing(false);
    if (res?.error) {
      setError(res.error);
      return;
    }
    setGroups(res.groups || []);
  };

  useEffect(() => {
    if (!room?.id || !isTeacher) return;
    if (HAS_SUPABASE && !accessToken) return;
    fetchGroups(false);
    const timer = setInterval(() => fetchGroups(true), 3000);
    return () => clearInterval(timer);
  }, [room?.id, isTeacher, accessToken]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthBusy(true);
    setError('');
    setAuthInfo('');
    if (authMode === 'reset') {
      const res = await requestPasswordReset(email);
      setAuthBusy(false);
      if (res.error) { setError(res.error); return; }
      setAuthInfo(res.message);
      setAuthMode('signin');
      return;
    }

    if (teacherName.trim()) {
      const checkName = validatePersonName(teacherName, 'Your name');
      if (checkName.error) {
        setAuthBusy(false);
        setError(checkName.error);
        return;
      }
      saveGmName(checkName.value);
      setTeacherName(checkName.value);
    }

    const res = await signInWithPassword(email, password);
    if (res.error) {
      setAuthBusy(false);
      setError(res.error);
      return;
    }
    const prof = await fetchMyProfile(res.session.access_token, res.session.user.id);
    const nextProfile = prof.profile || { id: res.session.user.id, email: res.session.user.email, role: 'student' };
    if (!teacherName.trim()) {
      applyValidProfileName(nextProfile.full_name);
    }
    if (!HAS_SUPABASE || nextProfile.role === 'teacher') {
      setRoomsLoaded(false);
      await refreshRooms(res.session.access_token);
    } else {
      setRoomsLoaded(true);
    }
    setAuthBusy(false);
    setSupaSession(res.session);
    setProfile(nextProfile);
    setPassword('');
  };

  const handleSignOut = async () => {
    await signOutSupabase(accessToken);
    setSupaSession(null);
    setProfile(null);
    setRoom(null);
    setRooms([]);
    setRoomsLoaded(!HAS_SUPABASE);
    setShowCreate(false);
    setGroups([]);
    onLogout();
  };

  const handleCreateRoom = async (e) => {
    e?.preventDefault?.();
    const rawName = teacherName.trim() || (validatePersonName(profile?.full_name || '').value) || '';
    const checkName = validatePersonName(rawName, 'Teacher name');
    if (checkName.error) {
      setError(checkName.error);
      setShowCreate(true);
      return;
    }
    const rawTitle = title.trim() || `Workshop ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`;
    const checkTitle = validateWorkshopTitle(rawTitle);
    if (checkTitle.error) { setError(checkTitle.error); return; }

    saveGmName(checkName.value);
    setTeacherName(checkName.value);
    setBusy(true);
    setError('');
    setNotice('');
    const tok = await getFreshToken();
    const res = await createWorkshopRoom(tok, {
      title: checkTitle.value,
      teacherName: checkName.value,
      userId: supaSession?.user?.id || 'local-teacher',
    });
    setBusy(false);
    if (res?.error) { setError(res.error); return; }
    setTitle('');
    setGroups([]);
    setRoom(res.room);
    setRooms((prev) => [res.room, ...prev.filter((r) => r.id !== res.room.id)]);
    setShowCreate(false);
    setActiveTab('teams');
    onCreated({ role: 'teacher', room: res.room, teacherToken: res.teacherToken || null });
  };

  const handleOpenCreateRoom = () => {
    setError('');
    setNotice('');
    setShowCreate(true);
  };

  const handlePatchRoom = async (patch, successMsg = 'Settings updated.') => {
    if (!room) return;
    setBusy(true);
    setError('');
    setNotice('');
    const tok = await getFreshToken();
    const nextPatch = { ...patch };
    if (patch.gm_state) {
      nextPatch.gm_state = { ...(room.gm_state || {}), ...patch.gm_state };
    }
    const res = await updateWorkshopRoom(tok, room.id, nextPatch);
    setBusy(false);
    if (res?.error) { setError(res.error); return; }
    if (res?.room) {
      setRoom(res.room);
      setRooms((prev) => prev.map((r) => (r.id === res.room.id ? res.room : r)));
    }
    if (successMsg) setNotice(successMsg);
  };

  const handleSaveSettingsProfile = async (e) => {
    e.preventDefault();
    const checkName = validatePersonName(teacherName, 'Teacher name');
    if (checkName.error) { setError(checkName.error); return; }
    const checkTitle = validateWorkshopTitle(editTitle);
    if (checkTitle.error) { setError(checkTitle.error); return; }
    saveGmName(checkName.value);
    setTeacherName(checkName.value);
    await handlePatchRoom({ title: checkTitle.value }, 'Display name and room title saved.');
  };

  const handleResetSwap = async () => {
    if (!room || !window.confirm('Reset this room back to Level 1? Teams keep their briefs, and the swap map clears.')) return;
    setBusy(true);
    setError('');
    setNotice('');
    const tok = await getFreshToken();
    const res = await triggerRoomSwap(tok, room.id, 'reset');
    setBusy(false);
    if (res?.error) { setError(res.error); return; }
    if (res?.room) {
      setRoom(res.room);
      setRooms((prev) => prev.map((r) => (r.id === res.room.id ? res.room : r)));
    }
    setNotice('Room reset to Level 1.');
    fetchGroups(true);
  };

  const handleDeleteRoom = async () => {
    if (!room || !window.confirm(`Delete room "${room.title}" (${room.code}) permanently? This removes all teams inside it.`)) return;
    setBusy(true);
    setError('');
    setNotice('');
    const tok = await getFreshToken();
    const res = await deleteWorkshopRoom(tok, room.id);
    setBusy(false);
    if (res?.error) { setError(res.error); return; }
    const remaining = rooms.filter((r) => r.id !== room.id);
    setRooms(remaining);
    setGroups([]);
    setActiveTab('teams');
    if (remaining.length > 0) {
      setRoom(remaining[0]);
    } else {
      setRoom(null);
      setShowCreate(true);
    }
  };

  const handleSwapNextLevel = async () => {
    if (!room) return;
    const swapPhase = room.swap_phase || 'brief';
    const meta = LEVEL_META[swapPhase] || LEVEL_META.brief;
    if (!meta.nextAction) return;
    setBusy(true);
    setError('');
    const tok = await getFreshToken();
    const res = await triggerRoomSwap(tok, room.id, meta.nextAction);
    setBusy(false);
    if (res?.error) { setError(res.error); return; }
    if (res?.room) setRoom(res.room);
    fetchGroups(true);
  };

  const copyCode = async () => {
    if (!room?.code) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* ignore */ }
  };

  if (!authReady || (HAS_SUPABASE && supaSession && isTeacher && !roomsLoaded && !room)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07120e] text-sm text-[#8ea39a]">
        <Loader2 size={18} className="mr-2 animate-spin text-amber-400" />
        Loading workspace...
      </div>
    );
  }

  // ---------- AUTH GATE (Supabase only) ----------
  if (HAS_SUPABASE && !supaSession) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#07120e] px-5 py-10 text-[#f4f2ea]">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center justify-between">
            <button onClick={onBack} className="inline-flex items-center gap-2 text-sm text-[#8ea39a] hover:text-[#f4f2ea]">
              <ArrowLeft size={16} />
              Back
            </button>
            <ThemeToggle compact />
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0d1f18] p-6 sm:p-8">
            <h1 className="font-display text-3xl text-[#f4f2ea]">
              {authMode === 'reset' ? 'Reset Password' : 'Game Master Sign In'}
            </h1>
            <p className="mt-1.5 text-sm text-[#8ea39a]">
              {authMode === 'reset'
                ? 'Enter your Game Master email to receive a reset link.'
                : 'Sign in with your administrator-provisioned account.'}
            </p>

            <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
              {authMode === 'signin' && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#8ea39a]">
                    Your Name
                  </label>
                  <input
                    required
                    maxLength={80}
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    placeholder="Prof. R. Verma"
                    className={inputCls}
                  />
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#8ea39a]">Email</label>
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="faculty@college.edu" className={inputCls} />
              </div>
              {authMode !== 'reset' && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#8ea39a]">Password</label>
                  <input required type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className={inputCls} />
                </div>
              )}

              <div className="text-right">
                {authMode === 'signin' ? (
                  <button
                    type="button"
                    onClick={() => { setAuthMode('reset'); setError(''); setAuthInfo(''); }}
                    className="inline-flex min-h-[44px] items-center text-xs text-[#8ea39a] underline-offset-4 hover:text-amber-300 hover:underline"
                  >
                    Forgot password?
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => { setAuthMode('signin'); setError(''); setAuthInfo(''); }}
                    className="inline-flex min-h-[44px] items-center text-xs text-[#8ea39a] underline-offset-4 hover:text-amber-300 hover:underline"
                  >
                    Back to Sign In
                  </button>
                )}
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              {authInfo && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
                  <Mail size={16} className="mt-0.5 shrink-0" />
                  <span>{authInfo}</span>
                </div>
              )}

              <button disabled={authBusy} type="submit" className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3.5 text-base font-bold text-[#07120e] hover:bg-amber-300 disabled:opacity-40">
                {authBusy && <Loader2 size={16} className="animate-spin" />}
                {authMode === 'reset' ? 'Send Reset Link' : 'Sign In'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ---------- RBAC CHECK ----------
  if (HAS_SUPABASE && !isTeacher) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#07120e] px-5 py-10 text-[#f4f2ea]">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0d1f18] p-8 text-center">
          <h1 className="font-display text-2xl">Teacher access required</h1>
          <p className="mt-2 text-sm text-[#8ea39a]">
            Signed in as <b className="text-[#f4f2ea]">{profile?.email || supaSession?.user?.email}</b> (role: {profile?.role || 'student'}).
          </p>
          <pre className="mt-4 overflow-x-auto rounded-xl bg-[#07120e] p-3 text-left font-mono text-xs text-amber-300">
{`update public.profiles
set role = 'teacher'
where email = '${profile?.email || supaSession?.user?.email}';`}
          </pre>
          <div className="mt-6 flex justify-center gap-3">
            <button onClick={onBack} className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold">Back</button>
            <button onClick={handleSignOut} className="rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-semibold text-white">Sign Out</button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- CREATE ROOM FORM ----------
  if (!room || showCreate) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#07120e] px-5 py-10 text-[#f4f2ea]">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center justify-between">
            <button
              onClick={() => (room ? setShowCreate(false) : onBack())}
              className="inline-flex items-center gap-2 text-sm text-[#8ea39a] hover:text-[#f4f2ea]"
            >
              <ArrowLeft size={16} />
              {room ? 'Back to Room' : 'Back'}
            </button>
            <ThemeToggle compact />
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0d1f18] p-6 sm:p-8">
            <h1 className="font-display text-3xl text-[#f4f2ea]">Create Room</h1>
            <p className="mt-1.5 text-sm text-[#8ea39a]">Generate a 6-character code for teams to join.</p>

            <form onSubmit={handleCreateRoom} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#8ea39a]">Teacher Name</label>
                <input required value={teacherName} onChange={(e) => { setTeacherName(e.target.value); setError(''); }} placeholder="Prof. R. Verma" className={inputCls} />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#8ea39a]">Room Title (Optional)</label>
                <input value={title} onChange={(e) => { setTitle(e.target.value); setError(''); }} placeholder="Batch A Workshop" className={inputCls} />
              </div>
              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <button disabled={busy} type="submit" className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3.5 text-base font-bold text-[#07120e] hover:bg-amber-300 disabled:opacity-40">
                {busy && <Loader2 size={16} className="animate-spin" />}
                Generate Room Code
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ---------- GAME MASTER DASHBOARD (TEAMS + SETTINGS) ----------
  const swapPhase = room.swap_phase || 'brief';
  const swapMap = room.swap_map && typeof room.swap_map === 'object' ? room.swap_map : {};
  const gmState = room.gm_state && typeof room.gm_state === 'object' ? room.gm_state : {};
  const levelMeta = LEVEL_META[swapPhase] || LEVEL_META.brief;
  const groupMap = Object.fromEntries(groups.map((g) => [g.id, g]));

  const evaluated = groups.map((g) => ({
    group: g,
    ...getTeamStatus(g, swapPhase, swapMap, groupMap),
  }));

  const completedCount = evaluated.filter((t) => t.completed).length;
  const inProgressCount = evaluated.length - completedCount;

  const needsTwoTeams = swapPhase === 'brief' && evaluated.length < 2;
  const allCompleted = evaluated.length > 0 && inProgressCount === 0;
  const canSwap = Boolean(levelMeta.nextAction) && allCompleted && !needsTwoTeams && !busy;

  let gateHint = '';
  if (!levelMeta.nextAction) {
    gateHint = 'All levels completed.';
  } else if (evaluated.length === 0) {
    gateHint = 'Waiting for teams to join...';
  } else if (needsTwoTeams) {
    gateHint = 'Need at least 2 teams to swap.';
  } else if (inProgressCount > 0) {
    gateHint = `Waiting for ${inProgressCount} team${inProgressCount === 1 ? '' : 's'} to finish...`;
  } else {
    gateHint = 'All teams ready.';
  }

  return (
    <div className="min-h-screen bg-[#07120e] text-[#f4f2ea]">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-8 sm:px-8 sm:py-10">
        {/* 1. TOP BAR */}
        <header className="flex flex-wrap items-center justify-between gap-6 border-b border-white/10 pb-6">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8ea39a]">
              {room.title} · {levelMeta.label}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <span className="font-mono text-4xl font-bold tracking-[0.18em] text-amber-300 sm:text-5xl">
                {room.code}
              </span>
              <button
                onClick={copyCode}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0d1f18] px-4 py-2 text-sm font-semibold text-[#f4f2ea] transition hover:border-white/35"
              >
                {copied ? <Check size={16} className="text-emerald-300" /> : <Copy size={16} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex rounded-xl border border-white/15 bg-[#0d1f18] p-1 text-sm font-semibold">
              <button
                type="button"
                onClick={() => { setActiveTab('teams'); setError(''); setNotice(''); }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                  activeTab === 'teams' ? 'bg-amber-400 text-[#07120e]' : 'text-[#8ea39a] hover:text-[#f4f2ea]'
                }`}
              >
                <LayoutGrid size={15} />
                Teams
              </button>
              <button
                type="button"
                onClick={() => { setActiveTab('settings'); setError(''); setNotice(''); }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                  activeTab === 'settings' ? 'bg-amber-400 text-[#07120e]' : 'text-[#8ea39a] hover:text-[#f4f2ea]'
                }`}
              >
                <Settings size={15} />
                Settings
              </button>
            </div>

            <button
              onClick={handleOpenCreateRoom}
              disabled={busy}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#0d1f18] px-4 py-2 text-sm font-semibold text-[#f4f2ea] transition hover:border-amber-400/50"
            >
              <Plus size={16} />
              New Room
            </button>
            <button
              onClick={() => fetchGroups(false)}
              title="Refresh teams"
              className="grid h-11 w-11 place-items-center rounded-xl border border-white/15 bg-[#0d1f18] text-[#8ea39a] transition hover:text-[#f4f2ea]"
            >
              <RefreshCw size={16} className={syncing ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={handleSignOut}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0d1f18] px-4 py-2 text-sm font-semibold text-[#8ea39a] transition hover:text-[#f4f2ea]"
            >
              <LogOut size={16} />
              Exit
            </button>
          </div>
        </header>

        {error && (
          <div className="mt-6 flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            <AlertCircle size={16} className="shrink-0" />
            {error}
          </div>
        )}
        {notice && (
          <div className="mt-6 flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            <Check size={16} className="shrink-0" />
            {notice}
          </div>
        )}

        {activeTab === 'teams' ? (
          <>
            {/* 2. TEAMS & LEVEL COMPLETION GRID */}
            <section className="flex-1 py-8">
              <div className="mb-5 flex items-baseline justify-between">
                <h2 className="font-display text-2xl text-[#f4f2ea]">
                  Teams ({evaluated.length})
                </h2>
                <span className="text-sm font-medium text-[#8ea39a]">
                  {completedCount} of {evaluated.length} completed
                </span>
              </div>

              {evaluated.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#0d1f18]/50 px-6 py-20 text-center">
                  <Users size={28} className="mb-3 text-[#8ea39a]" />
                  <div className="text-lg font-semibold text-[#f4f2ea]">No teams joined yet</div>
                  <p className="mt-1 text-sm text-[#8ea39a]">
                    Share code <span className="font-mono font-bold text-amber-300">{room.code}</span> to begin.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {evaluated.map(({ group, problem, completed }) => (
                    <div
                      key={group.id}
                      className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0d1f18] p-6"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-xl font-bold text-[#f4f2ea]">{group.name}</h3>
                          <span
                            className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                              completed
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-amber-400/15 text-amber-300'
                            }`}
                          >
                            {completed ? 'Completed' : 'In Progress'}
                          </span>
                        </div>
                        <div className="mt-1 text-sm text-[#8ea39a]">
                          {(group.members || []).length} member{(group.members || []).length === 1 ? '' : 's'}
                        </div>
                      </div>

                      <div className="mt-5 border-t border-white/10 pt-4">
                        <div className="text-xs font-semibold uppercase tracking-wider text-[#8ea39a]">
                          Current Problem
                        </div>
                        <p className="mt-1 text-base leading-snug text-[#f4f2ea]">
                          {problem}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 3. GATE-LOCKED SWAP CONTROL */}
            <footer className="flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-7 sm:flex-row">
              <div className="flex items-center gap-2 text-sm font-medium text-[#8ea39a]">
                {!canSwap && levelMeta.nextAction && <Lock size={15} className="text-[#8ea39a]" />}
                <span>{gateHint}</span>
              </div>

              <button
                disabled={!canSwap}
                onClick={handleSwapNextLevel}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl bg-amber-400 px-8 py-4 text-base font-bold text-[#07120e] transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#8ea39a] sm:w-auto"
              >
                {busy ? <Loader2 size={18} className="animate-spin" /> : canSwap ? <Shuffle size={18} /> : <Lock size={18} />}
                {levelMeta.buttonText}
              </button>
            </footer>
          </>
        ) : (
          /* 4. SETTINGS TAB */
          <section className="flex-1 space-y-6 py-8">
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Profile & Room Details */}
              <form onSubmit={handleSaveSettingsProfile} className="space-y-4 rounded-2xl border border-white/10 bg-[#0d1f18] p-6">
                <h2 className="font-display text-2xl text-[#f4f2ea]">Host &amp; Room Settings</h2>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#8ea39a]">
                    Your Display Name
                  </label>
                  <input
                    required
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    placeholder="Prof. R. Verma"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#8ea39a]">
                    Room Title
                  </label>
                  <input
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="Batch A Workshop"
                    className={inputCls}
                  />
                </div>
                {rooms.length > 1 && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#8ea39a]">
                      Switch Active Room
                    </label>
                    <select
                      value={room.id}
                      onChange={(e) => {
                        const chosen = rooms.find((r) => r.id === e.target.value);
                        if (chosen) {
                          setRoom(chosen);
                          setNotice('');
                          setError('');
                        }
                      }}
                      className={inputCls}
                    >
                      {rooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.code} — {r.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <button
                  disabled={busy}
                  type="submit"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-amber-400 px-6 py-2.5 text-sm font-bold text-[#07120e] hover:bg-amber-300 disabled:opacity-40"
                >
                  Save Details
                </button>
              </form>

              {/* Live Workshop Controls */}
              <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0d1f18] p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-2xl text-[#f4f2ea]">Workshop Controls</h2>
                  <ThemeToggle />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handlePatchRoom({ is_locked: !room.is_locked }, room.is_locked ? 'Room unlocked for joins.' : 'Room locked.')}
                    className={`flex min-h-[44px] items-center justify-between rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                      room.is_locked
                        ? 'border-amber-400/50 bg-amber-400/15 text-amber-200'
                        : 'border-white/15 bg-[#07120e] text-[#f4f2ea]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {room.is_locked ? <Lock size={16} /> : <Unlock size={16} />}
                      Lock Room Joins
                    </span>
                    <span className="text-xs">{room.is_locked ? 'ON' : 'OFF'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handlePatchRoom({ gm_state: { frozen: !gmState.frozen } }, gmState.frozen ? 'Room unfrozen.' : 'Freeze & Audit active.')}
                    className={`flex min-h-[44px] items-center justify-between rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                      gmState.frozen
                        ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                        : 'border-white/15 bg-[#07120e] text-[#f4f2ea]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Snowflake size={16} />
                      Freeze &amp; Audit
                    </span>
                    <span className="text-xs">{gmState.frozen ? 'ON' : 'OFF'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    handlePatchRoom(
                      { gm_state: { unlockAllSectors: !gmState.unlockAllSectors } },
                      gmState.unlockAllSectors ? 'Vault keys required again.' : 'All Empathy Vault sectors unlocked!'
                    )
                  }
                  className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                    gmState.unlockAllSectors
                      ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/15 bg-[#07120e] text-[#f4f2ea]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <KeyRound size={16} />
                    Unlock All Empathy Vault Sectors Free
                  </span>
                  <span className="text-xs">{gmState.unlockAllSectors ? 'ON' : 'OFF'}</span>
                </button>

                {/* Live Surprise Twist */}
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#8ea39a]">
                    <Zap size={13} />
                    Live Surprise Twist
                  </label>
                  <select
                    disabled={busy}
                    value={gmState.twist || ''}
                    onChange={(e) => handlePatchRoom({ gm_state: { twist: e.target.value || null } }, e.target.value ? 'Surprise twist triggered!' : 'Surprise twist cleared.')}
                    className={inputCls}
                  >
                    <option value="">None</option>
                    {GM_TWISTS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Countdown Timer */}
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#8ea39a]">
                    <Clock size={13} />
                    Squad Countdown Timer
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[5, 10, 15].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        disabled={busy}
                        onClick={() => handlePatchRoom({ gm_state: { timerEnd: Date.now() + mins * 60 * 1000 } }, `${mins}-minute timer started.`)}
                        className="min-h-[44px] rounded-xl border border-white/15 bg-[#07120e] px-4 py-2 text-xs font-semibold text-[#f4f2ea] hover:border-amber-400/50"
                      >
                        {mins} min
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handlePatchRoom({ gm_state: { timerEnd: null } }, 'Timer cleared.')}
                      className="min-h-[44px] rounded-xl border border-white/15 bg-[#07120e] px-4 py-2 text-xs font-semibold text-[#8ea39a] hover:text-[#f4f2ea]"
                    >
                      Clear Timer
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Danger / Reset Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-400/25 bg-[#0d1f18] p-6">
              <div>
                <h3 className="text-base font-bold text-[#f4f2ea]">Session Reset &amp; Cleanup</h3>
                <p className="text-sm text-[#8ea39a]">Reset swap progress back to Level 1 or delete this room permanently.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResetSwap}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-400/20"
                >
                  <RotateCcw size={15} />
                  Reset Swap to Level 1
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDeleteRoom}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2 text-sm font-semibold text-rose-200 hover:bg-rose-500/25"
                >
                  <Trash2 size={15} />
                  Delete Room
                </button>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
