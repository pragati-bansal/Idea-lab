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
  Shuffle,
  Plus,
  Mail,
  Users,
} from 'lucide-react';
import { validatePersonName, validateWorkshopTitle } from '../utils/security';
import { normalizeWorkspace } from '../utils/swapLogic';
import {
  HAS_SUPA_AUTH,
  ensureFreshAuth,
  signInWithPassword,
  signUpWithEmail,
  fetchMyProfile,
  signOutSupabase,
} from '../services/supabaseAuth';
import {
  HAS_SUPABASE,
  listTeacherRooms,
  createWorkshopRoom,
  triggerRoomSwap,
  getTeacherRoomGroups,
} from '../services/classroomService';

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
  const [fullName, setFullName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authInfo, setAuthInfo] = useState('');

  const [room, setRoom] = useState(session?.room || null);
  const [showCreate, setShowCreate] = useState(!session?.room);
  const [teacherName, setTeacherName] = useState('');
  const [title, setTitle] = useState('');

  const [groups, setGroups] = useState([]);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');

  const isTeacher = !HAS_SUPABASE || profile?.role === 'teacher';
  const accessToken = supaSession?.access_token || '';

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
        setProfile(res.profile || { id: fresh.user.id, email: fresh.user.email, role: 'student' });
        if (res.profile?.full_name) setTeacherName((prev) => prev || res.profile.full_name);
      }
      setAuthReady(true);
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!authReady || !isTeacher) return;
    if (HAS_SUPABASE && !supaSession) return;
    listTeacherRooms(accessToken).then((res) => {
      if (res?.error) return;
      const list = res.rooms || [];
      if (room?.id) {
        const match = list.find((r) => r.id === room.id);
        if (match) setRoom(match);
      } else if (list.length > 0 && !session?.room) {
        setRoom(list[0]);
        setShowCreate(false);
      }
    });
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
    if (authMode === 'signup') {
      const nameCheck = validatePersonName(fullName, 'Full name');
      if (nameCheck.error) { setAuthBusy(false); setError(nameCheck.error); return; }
      if (password.length < 8) { setAuthBusy(false); setError('Password must be at least 8 characters.'); return; }
      const res = await signUpWithEmail(email, password, nameCheck.value);
      setAuthBusy(false);
      if (res.error) { setError(res.error); return; }
      if (res.needsConfirm) {
        setAuthInfo('Account created. Confirm your email, then set role = "teacher" in Supabase.');
        setAuthMode('signin');
        return;
      }
      const prof = await fetchMyProfile(res.session.access_token, res.session.user.id);
      setSupaSession(res.session);
      setProfile(prof.profile || { id: res.session.user.id, email: res.session.user.email, role: 'student' });
      setTeacherName(nameCheck.value);
    } else {
      const res = await signInWithPassword(email, password);
      setAuthBusy(false);
      if (res.error) { setError(res.error); return; }
      const prof = await fetchMyProfile(res.session.access_token, res.session.user.id);
      setSupaSession(res.session);
      setProfile(prof.profile || { id: res.session.user.id, email: res.session.user.email, role: 'student' });
      if (prof.profile?.full_name) setTeacherName((prev) => prev || prof.profile.full_name);
    }
    setPassword('');
  };

  const handleSignOut = async () => {
    await signOutSupabase(accessToken);
    setSupaSession(null);
    setProfile(null);
    setRoom(null);
    setGroups([]);
    onLogout();
  };

  const handleCreateRoom = async (e) => {
    e?.preventDefault?.();
    const fallbackName = teacherName.trim() || profile?.full_name || 'Faculty';
    const checkName = validatePersonName(fallbackName, 'Teacher name');
    if (checkName.error) { setError(checkName.error); return; }
    const rawTitle = title.trim() || `Workshop ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`;
    const checkTitle = validateWorkshopTitle(rawTitle);
    if (checkTitle.error) { setError(checkTitle.error); return; }

    setBusy(true);
    setError('');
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
    setShowCreate(false);
    onCreated({ role: 'teacher', room: res.room, teacherToken: res.teacherToken || null });
  };

  const handleQuickNewRoom = async () => {
    if (room && !window.confirm('Generate a new Room Code? Current room stays saved in the database.')) return;
    await handleCreateRoom();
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

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07120e] text-sm text-[#8ea39a]">
        <Loader2 size={18} className="mr-2 animate-spin text-amber-400" />
        Checking session...
      </div>
    );
  }

  // ---------- AUTH GATE (Supabase only) ----------
  if (HAS_SUPABASE && !supaSession) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#07120e] px-5 py-10 text-[#f4f2ea]">
        <div className="w-full max-w-md">
          <button onClick={onBack} className="mb-6 inline-flex items-center gap-2 text-sm text-[#8ea39a] hover:text-[#f4f2ea]">
            <ArrowLeft size={16} />
            Back
          </button>

          <div className="rounded-2xl border border-white/10 bg-[#0d1f18] p-8">
            <h1 className="font-display text-3xl text-[#f4f2ea]">
              {authMode === 'signin' ? 'Teacher Sign In' : 'Create Faculty Account'}
            </h1>
            <p className="mt-1.5 text-sm text-[#8ea39a]">Sign in to create rooms and manage swaps.</p>

            <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl bg-[#07120e] p-1 text-sm font-semibold">
              <button
                type="button"
                onClick={() => { setAuthMode('signin'); setError(''); setAuthInfo(''); }}
                className={`rounded-lg py-2 transition ${authMode === 'signin' ? 'bg-amber-400 text-[#07120e]' : 'text-[#8ea39a]'}`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setAuthMode('signup'); setError(''); setAuthInfo(''); }}
                className={`rounded-lg py-2 transition ${authMode === 'signup' ? 'bg-amber-400 text-[#07120e]' : 'text-[#8ea39a]'}`}
              >
                Sign Up
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
              {authMode === 'signup' && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#8ea39a]">Full Name</label>
                  <input required maxLength={80} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Prof. R. Verma" className={inputCls} />
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#8ea39a]">Email</label>
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="faculty@college.edu" className={inputCls} />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#8ea39a]">Password</label>
                <input required type="password" minLength={authMode === 'signup' ? 8 : 6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={authMode === 'signup' ? 'Minimum 8 characters' : 'Password'} className={inputCls} />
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

              <button disabled={authBusy} type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3.5 text-base font-bold text-[#07120e] hover:bg-amber-300 disabled:opacity-40">
                {authBusy && <Loader2 size={16} className="animate-spin" />}
                {authMode === 'signin' ? 'Sign In' : 'Sign Up'}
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

  // ---------- CREATE FIRST ROOM ----------
  if (!room || showCreate) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#07120e] px-5 py-10 text-[#f4f2ea]">
        <div className="w-full max-w-md">
          <button
            onClick={() => (room ? setShowCreate(false) : onBack())}
            className="mb-6 inline-flex items-center gap-2 text-sm text-[#8ea39a] hover:text-[#f4f2ea]"
          >
            <ArrowLeft size={16} />
            {room ? 'Back to Room' : 'Back'}
          </button>

          <div className="rounded-2xl border border-white/10 bg-[#0d1f18] p-8">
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
              <button disabled={busy} type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3.5 text-base font-bold text-[#07120e] hover:bg-amber-300 disabled:opacity-40">
                {busy && <Loader2 size={16} className="animate-spin" />}
                Generate Room Code
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ---------- CLEAN ONE-SCREEN TEACHER DASHBOARD ----------
  const swapPhase = room.swap_phase || 'brief';
  const swapMap = room.swap_map && typeof room.swap_map === 'object' ? room.swap_map : {};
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
        {/* 1. TOP BAR: Room Code + Copy + Generate New Room */}
        <header className="flex flex-wrap items-center justify-between gap-6 border-b border-white/10 pb-8">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8ea39a]">
              Room Code · {levelMeta.label}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <span className="font-mono text-4xl font-bold tracking-[0.18em] text-amber-300 sm:text-5xl">
                {room.code}
              </span>
              <button
                onClick={copyCode}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0d1f18] px-4 py-2.5 text-sm font-semibold text-[#f4f2ea] transition hover:border-white/35"
              >
                {copied ? <Check size={16} className="text-emerald-300" /> : <Copy size={16} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleQuickNewRoom}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#0d1f18] px-4 py-2.5 text-sm font-semibold text-[#f4f2ea] transition hover:border-amber-400/50"
            >
              <Plus size={16} />
              New Room
            </button>
            <button
              onClick={() => fetchGroups(false)}
              title="Refresh teams"
              className="grid h-10 w-10 place-items-center rounded-xl border border-white/15 bg-[#0d1f18] text-[#8ea39a] transition hover:text-[#f4f2ea]"
            >
              <RefreshCw size={16} className={syncing ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0d1f18] px-4 py-2.5 text-sm font-semibold text-[#8ea39a] transition hover:text-[#f4f2ea]"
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
            className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl bg-amber-400 px-8 py-4 text-base font-bold text-[#07120e] transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#8ea39a] sm:w-auto"
          >
            {busy ? <Loader2 size={18} className="animate-spin" /> : canSwap ? <Shuffle size={18} /> : <Lock size={18} />}
            {levelMeta.buttonText}
          </button>
        </footer>
      </div>
    </div>
  );
}
