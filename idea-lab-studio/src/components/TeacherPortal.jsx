import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Copy,
  Check,
  Lock,
  Unlock,
  RefreshCw,
  Users,
  X,
  LogOut,
  Loader2,
  AlertCircle,
  Clock,
  ShieldCheck,
  ShieldAlert,
  Eye,
  Trash2,
  Plus,
  Mail,
  Shuffle,
  Undo2,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  KeyRound,
  Timer,
  Trees,
  Mountain,
} from 'lucide-react';
import { validatePersonName, validateWorkshopTitle } from '../utils/security';
import { normalizeWorkspace } from '../utils/swapLogic';
import { GM_TWISTS, GM_TWIST_MAP, SURVIVAL_ITEMS } from '../utils/gameEngine';
import EmpathyMap from './EmpathyMap';
import FigmaEmbed from './FigmaEmbed';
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
  updateWorkshopRoom,
  deleteWorkshopRoom,
  triggerRoomSwap,
  awardGroupReward,
  getTeacherRoomGroups,
} from '../services/classroomService';

const SWAP_PHASE_META = {
  brief: { label: '00–01 · Camp & Client Briefs', cls: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200' },
  swapped: { label: '02–03 · Swapped & Building', cls: 'border-amber-400/40 bg-amber-400/15 text-amber-200' },
  returned: { label: '04 · Echo Valley Review', cls: 'border-rose-400/40 bg-rose-500/15 text-rose-200' },
  completed: { label: '05 · Summit Locked', cls: 'border-emerald-400/50 bg-emerald-400/20 text-emerald-100' },
};

const inputCls = 'forest-input mt-1 w-full rounded-xl px-4 py-2.5 text-sm placeholder:text-[#9DB5AA]/45';

function formatAgo(iso) {
  if (!iso) return 'Just now';
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

function formatStamp(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
}

function formatCountdown(ms) {
  if (ms <= 0) return '00:00';
  const total = Math.ceil(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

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

  const [rooms, setRooms] = useState([]);
  const [room, setRoom] = useState(session?.room || null);
  const [showCreateForm, setShowCreateForm] = useState(!session?.room);
  const [teacherName, setTeacherName] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [groups, setGroups] = useState([]);
  const [copied, setCopied] = useState(false);
  const [previewCopied, setPreviewCopied] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [inspect, setInspect] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isTeacher = !HAS_SUPABASE || profile?.role === 'teacher';
  const accessToken = supaSession?.access_token || '';
  const gmState = room?.gm_state && typeof room.gm_state === 'object' ? room.gm_state : {};
  const timerEndMs = gmState.timerEnd ? Number(gmState.timerEnd) : 0;
  const timerLeft = timerEndMs > 0 ? Math.max(0, timerEndMs - nowMs) : 0;

  const flashNotice = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 2600);
  };

  useEffect(() => {
    if (!timerEndMs || timerEndMs <= Date.now()) return;
    setNowMs(Date.now());
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [timerEndMs]);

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

  const loadRooms = async (tok = accessToken) => {
    if (HAS_SUPABASE && !tok) return;
    const res = await listTeacherRooms(tok);
    if (res?.error) {
      setError(res.error);
      return;
    }
    const list = res.rooms || [];
    setRooms(list);
    if (room?.id) {
      const match = list.find((r) => r.id === room.id);
      if (match) setRoom(match);
    } else if (list.length > 0 && !session?.room) {
      setRoom(list[0]);
      setShowCreateForm(false);
    }
  };

  useEffect(() => {
    if (!authReady || !isTeacher) return;
    if (HAS_SUPABASE && !supaSession) return;
    loadRooms(accessToken);
  }, [authReady, isTeacher, supaSession?.access_token]);

  const fetchGroups = async (silent = false) => {
    if (!room?.id) return;
    if (HAS_SUPABASE && (!isTeacher || !accessToken)) return;
    if (!silent) setSyncing(true);
    const res = await getTeacherRoomGroups(accessToken, room.id);
    if (!silent) setSyncing(false);
    if (res?.error) {
      setError(res.error);
      return;
    }
    const nextGroups = res.groups || [];
    setGroups(nextGroups);
    if (inspect) {
      const updated = nextGroups.find((g) => g.id === inspect.id);
      if (updated) setInspect(updated);
    }
  };

  useEffect(() => {
    if (!room?.id || !isTeacher) return;
    if (HAS_SUPABASE && !accessToken) return;
    fetchGroups(false);
    const t = setInterval(() => fetchGroups(true), 3500);
    return () => clearInterval(t);
  }, [room?.id, isTeacher, accessToken]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthBusy(true);
    setError('');
    setAuthInfo('');
    if (authMode === 'signup') {
      const nameCheck = validatePersonName(fullName, 'Full name');
      if (nameCheck.error) { setAuthBusy(false); setError(nameCheck.error); return; }
      const res = await signUpWithEmail(email, password, nameCheck.value);
      setAuthBusy(false);
      if (res.error) { setError(res.error); return; }
      if (res.needsConfirm) {
        setAuthInfo('Account created! Confirm email, then ask admin to set role = "teacher".');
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
    setRooms([]);
    setRoom(null);
    setGroups([]);
    onLogout();
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const checkName = validatePersonName(teacherName, 'Faculty name');
    if (checkName.error) { setError(checkName.error); return; }
    const checkTitle = validateWorkshopTitle(title);
    if (checkTitle.error) { setError(checkTitle.error); return; }
    setBusy(true);
    setError('');
    const res = await createWorkshopRoom(accessToken, {
      title: checkTitle.value,
      teacherName: checkName.value,
      userId: supaSession?.user?.id || 'local-teacher',
    });
    setBusy(false);
    if (res?.error) { setError(res.error); return; }
    setTitle('');
    setRoom(res.room);
    setRooms((prev) => [res.room, ...prev]);
    setShowCreateForm(false);
    onCreated({ role: 'teacher', room: res.room, teacherToken: res.teacherToken || null });
  };

  const handleToggleLock = async () => {
    if (!room) return;
    setError('');
    const res = await updateWorkshopRoom(accessToken, room.id, { is_locked: !room.is_locked });
    if (res?.error) { setError(res.error); return; }
    setRoom(res.room);
    setRooms((prev) => prev.map((r) => (r.id === res.room.id ? res.room : r)));
  };

  const patchGmState = async (delta, msg = '') => {
    if (!room) return;
    setError('');
    const nextGm = { ...(room.gm_state || {}), ...delta };
    const res = await updateWorkshopRoom(accessToken, room.id, { gm_state: nextGm });
    if (res?.error) { setError(res.error); return; }
    setRoom(res.room);
    setRooms((prev) => prev.map((r) => (r.id === res.room.id ? res.room : r)));
    if (msg) flashNotice(msg);
  };

  const handleAward = async (e, groupId, groupName, addSparks, addKeys) => {
    e?.stopPropagation?.();
    if (!room) return;
    setError('');
    const res = await awardGroupReward(accessToken, room.id, groupId, addSparks, addKeys);
    if (res?.error) { setError(res.error); return; }
    const label = addSparks ? `+${addSparks} Sparks` : `+${addKeys} Vault Key`;
    flashNotice(`Awarded ${label} to ${groupName}`);
    fetchGroups(true);
  };

  const handleSwapAction = async (action) => {
    if (!room) return;
    if (action === 'reset' && !window.confirm('Reset swap state back to Checkpoint 01?')) return;
    if (action === 'complete' && !window.confirm('Complete and lock this Summit session for all squads?')) return;
    setError('');
    setBusy(true);
    const res = await triggerRoomSwap(accessToken, room.id, action);
    setBusy(false);
    if (res?.error) { setError(res.error); return; }
    if (res?.room) {
      setRoom(res.room);
      setRooms((prev) => prev.map((r) => (r.id === res.room.id ? res.room : r)));
    }
    fetchGroups(true);
  };

  const handleDeleteRoom = async () => {
    if (!room) return;
    if (!window.confirm(`Delete "${room.title}" (${room.code}) and its squads?`)) return;
    const res = await deleteWorkshopRoom(accessToken, room.id);
    if (res?.error) { setError(res.error); return; }
    const remaining = rooms.filter((r) => r.id !== room.id);
    setRooms(remaining);
    setRoom(remaining[0] || null);
    setGroups([]);
    if (!remaining.length) setShowCreateForm(true);
  };

  const copyCode = async () => {
    if (!room?.code) return;
    try { await navigator.clipboard.writeText(room.code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  };

  const copyPreviewLink = async () => {
    if (!room?.code) return;
    const url = `${window.location.origin}${window.location.pathname}#/preview/${room.code}`;
    try { await navigator.clipboard.writeText(url); setPreviewCopied(true); setTimeout(() => setPreviewCopied(false), 2000); } catch { /* ignore */ }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm font-medium text-[#9DB5AA]">
        <Loader2 size={18} className="mr-2 animate-spin text-amber-300" />
        Checking Game Master session...
      </div>
    );
  }

  // ---------- SUPABASE AUTH GATE ----------
  if (HAS_SUPABASE && !supaSession) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-5 py-10 text-[#F4F2EA]">
        <div className="w-full max-w-md">
          <button onClick={onBack} className="forest-pill mb-5 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#9DB5AA] hover:text-[#F4F2EA]">
            <ArrowLeft size={14} />
            Back
          </button>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="forest-card rounded-[26px] p-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
              <ShieldCheck size={12} />
              Game Master Auth
            </span>
            <h1 className="font-display mt-3 text-3xl text-[#F4F2EA]">
              {authMode === 'signin' ? 'Faculty Sign In' : 'Create Faculty Account'}
            </h1>
            <p className="mt-1 text-xs text-[#9DB5AA]">Protected workshop control console.</p>

            <div className="mt-5 grid grid-cols-2 gap-1 rounded-full border border-white/10 bg-[#07120E] p-1 text-xs font-bold">
              <button type="button" onClick={() => { setAuthMode('signin'); setError(''); setAuthInfo(''); }} className={`rounded-full py-1.5 ${authMode === 'signin' ? 'bg-amber-400 text-[#07120E]' : 'text-[#9DB5AA]'}`}>Sign In</button>
              <button type="button" onClick={() => { setAuthMode('signup'); setError(''); setAuthInfo(''); }} className={`rounded-full py-1.5 ${authMode === 'signup' ? 'bg-amber-400 text-[#07120E]' : 'text-[#9DB5AA]'}`}>Sign Up</button>
            </div>

            <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
              {authMode === 'signup' && (
                <div>
                  <label className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">Full Name *</label>
                  <input required maxLength={80} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Prof. R. Verma" className={inputCls} />
                </div>
              )}
              <div>
                <label className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">Email *</label>
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="faculty@college.edu" className={inputCls} />
              </div>
              <div>
                <label className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">Password *</label>
                <input required type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimum 6 characters" className={inputCls} />
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/10 p-3 text-xs font-medium text-rose-200">
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              {authInfo && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-200">
                  <Mail size={14} className="mt-0.5 shrink-0" />
                  <span>{authInfo}</span>
                </div>
              )}

              <button disabled={authBusy} type="submit" className="flex w-full items-center justify-center gap-2 rounded-full bg-amber-400 py-3 text-sm font-bold text-[#07120E] transition hover:bg-amber-300 disabled:opacity-40">
                {authBusy && <Loader2 size={15} className="animate-spin" />}
                {authMode === 'signin' ? 'Enter Console' : 'Sign Up'}
              </button>
            </form>
          </motion.div>
        </div>
      </div>
    );
  }

  // ---------- RBAC BLOCK ----------
  if (HAS_SUPABASE && !isTeacher) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-5 py-10 text-[#F4F2EA]">
        <div className="forest-card w-full max-w-md rounded-[26px] p-7 text-center">
          <ShieldCheck size={34} className="mx-auto mb-3 text-rose-400" />
          <h1 className="font-display text-2xl">Teacher role required</h1>
          <p className="mt-2 text-sm text-[#9DB5AA]">
            Signed in as <b className="text-[#F4F2EA]">{profile?.email || supaSession?.user?.email}</b> (role: <code>{profile?.role || 'student'}</code>).
          </p>
          <pre className="mt-4 overflow-x-auto rounded-xl border border-white/10 bg-[#050D0A] p-3 text-left font-mono text-[10px] text-amber-300">
{`update public.profiles
set role = 'teacher'
where email = '${profile?.email || supaSession?.user?.email}';`}
          </pre>
          <div className="mt-5 flex justify-center gap-2">
            <button onClick={onBack} className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-[#F4F2EA]">Back</button>
            <button onClick={handleSignOut} className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-4 py-2 text-xs font-bold text-white">
              <LogOut size={13} />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- CREATE ROOM FORM ----------
  if (!room || showCreateForm) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-5 py-10 text-[#F4F2EA]">
        <div className="w-full max-w-md">
          <div className="mb-5 flex items-center justify-between">
            <button onClick={() => (room ? setShowCreateForm(false) : onBack())} className="forest-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#9DB5AA] hover:text-[#F4F2EA]">
              <ArrowLeft size={14} />
              {room ? 'Back to Console' : 'Back'}
            </button>
            {HAS_SUPABASE && <button onClick={handleSignOut} className="text-xs font-semibold text-rose-300">Sign Out</button>}
          </div>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="forest-card rounded-[26px] p-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              <ShieldCheck size={12} />
              Verified Game Master
            </span>
            <h1 className="font-display mt-3 text-3xl">Launch Forest Expedition</h1>

            <form onSubmit={handleCreate} className="mt-6 space-y-4">
              <div>
                <label className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">Game Master Name *</label>
                <input required minLength={2} maxLength={80} value={teacherName} onChange={(e) => { setTeacherName(e.target.value); setError(''); }} placeholder="e.g. Prof. R. Verma" className={inputCls} />
              </div>
              <div>
                <label className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">Expedition / Batch Title *</label>
                <input required minLength={3} maxLength={120} value={title} onChange={(e) => { setTitle(e.target.value); setError(''); }} placeholder="e.g. Gridwork – Batch A" className={inputCls} />
              </div>
              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/10 p-3 text-xs font-medium text-rose-200">
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <button disabled={busy} type="submit" className="flex w-full items-center justify-center gap-2 rounded-full bg-amber-400 py-3 text-sm font-bold text-[#07120E] transition hover:bg-amber-300 disabled:opacity-40">
                {busy && <Loader2 size={15} className="animate-spin" />}
                Generate Room Code
              </button>
            </form>
          </motion.div>
        </div>
      </div>
    );
  }

  // ---------- LIVE GAME MASTER DASHBOARD ----------
  const swapPhase = room?.swap_phase || 'brief';
  const swapMap = room?.swap_map && typeof room.swap_map === 'object' ? room.swap_map : {};
  const phaseInfo = SWAP_PHASE_META[swapPhase] || SWAP_PHASE_META.brief;
  const readyCount = groups.filter((g) => g.workspace_state?.readyToSwap).length;
  const groupNameById = Object.fromEntries(groups.map((g) => [g.id, g.name]));
  const activeTwist = gmState.twist ? GM_TWIST_MAP[gmState.twist] : null;

  return (
    <div className="min-h-screen text-[#F4F2EA]">
      {/* Subtle GM toast */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-full border border-emerald-400/50 bg-[#0D1F18]/95 px-4 py-2 text-xs font-semibold text-emerald-200 shadow-xl"
          >
            {notice}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top console header */}
      <header className="sticky top-0 z-30 border-b border-emerald-300/15 bg-[#07120E]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-amber-400/40 bg-amber-400/15 text-amber-300">
              <Trees size={18} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#9DB5AA]">
                <span>Game Master · {room?.teacher_name}</span>
                {HAS_SUPABASE && profile?.email && (
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <ShieldCheck size={12} />
                    {profile.email}
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <h1 className="font-display truncate text-xl text-[#F4F2EA] sm:text-2xl">{room?.title}</h1>
                {rooms.length > 1 && (
                  <select value={room.id} onChange={(e) => { const n = rooms.find((r) => r.id === e.target.value); if (n) setRoom(n); }} className="forest-input rounded-full px-2.5 py-0.5 text-[11px]">
                    {rooms.map((r) => <option key={r.id} value={r.id}>{r.code} · {r.title}</option>)}
                  </select>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-1.5">
              <span className="font-mono text-lg font-bold tracking-[0.18em] text-amber-300">{room?.code}</span>
              <button onClick={copyCode} title="Copy Room Code" className="rounded-lg border border-white/10 bg-[#07120E] p-1 text-[#F4F2EA]">
                {copied ? <Check size={13} className="text-emerald-300" /> : <Copy size={13} />}
              </button>
            </div>

            <button onClick={copyPreviewLink} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-[#F4F2EA]">
              {previewCopied ? <Check size={13} className="text-emerald-300" /> : <Eye size={13} />}
              {previewCopied ? 'Copied' : 'Preview'}
            </button>

            <button onClick={handleToggleLock} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-bold ${room?.is_locked ? 'border-rose-400/50 bg-rose-500/20 text-rose-200' : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'}`}>
              {room?.is_locked ? <Lock size={13} /> : <Unlock size={13} />}
              {room?.is_locked ? 'Locked' : 'Open'}
            </button>

            <button onClick={() => setShowCreateForm(true)} title="New room" className="rounded-full border border-white/15 bg-white/[0.04] p-2 text-[#F4F2EA]"><Plus size={14} /></button>
            <button onClick={() => fetchGroups(false)} title="Refresh" className="rounded-full border border-white/15 bg-white/[0.04] p-2 text-[#F4F2EA]"><RefreshCw size={14} className={syncing ? 'animate-spin' : ''} /></button>
            <button onClick={handleSignOut} className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-[#9DB5AA] hover:border-rose-400/40 hover:text-rose-200"><LogOut size={13} />Exit</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Audit Strip */}
        <div className="forest-card flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs text-[#9DB5AA]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>Created by <b className="font-mono text-[#F4F2EA]">{room?.created_by || room?.teacher_name}</b></span>
            <span className="flex items-center gap-1"><Clock size={12} />{formatStamp(room?.created_at)}</span>
            <span>Updated {formatStamp(room?.updated_at)}</span>
          </div>
          <button onClick={handleDeleteRoom} className="inline-flex items-center gap-1 font-semibold text-rose-300 hover:underline">
            <Trash2 size={12} />
            Delete Room
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/10 p-3.5 text-xs font-medium text-rose-200">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Game Master Live Controls: Timer, Freeze, Vault Unlock, Twists */}
        <section className="forest-card space-y-5 rounded-[26px] p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                <Sparkles size={11} />
                Live Game Master Events
              </span>
              <h2 className="font-display mt-2 text-2xl">Control the Forest</h2>
            </div>

            {timerEndMs > 0 && timerLeft > 0 && (
              <div className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 font-mono text-sm font-bold ${timerLeft < 60000 ? 'border-rose-400/50 bg-rose-500/20 text-rose-200' : 'border-amber-400/50 bg-amber-400/15 text-amber-200'}`}>
                <Timer size={15} />
                {formatCountdown(timerLeft)}
              </div>
            )}
          </div>

          {/* Row 1: Timer, Freeze & Audit, Unlock All Vault Sectors */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#9DB5AA]">Timer:</span>
            {[5, 10, 15].map((mins) => (
              <button
                key={mins}
                onClick={() => patchGmState({ timerEnd: Date.now() + mins * 60000 }, `Started ${mins}-minute timer`)}
                className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 font-mono text-xs font-bold text-[#F4F2EA] hover:border-amber-400/50 hover:text-amber-200"
              >
                {mins}m
              </button>
            ))}
            {timerEndMs > 0 && (
              <button onClick={() => patchGmState({ timerEnd: null }, 'Timer cleared')} className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-[#9DB5AA] hover:text-[#F4F2EA]">
                Clear Timer
              </button>
            )}

            <div className="mx-2 hidden h-5 w-px bg-white/10 sm:block" />

            <button
              onClick={() => patchGmState({ frozen: !gmState.frozen }, gmState.frozen ? 'Squads unfrozen' : 'FREEZE & AUDIT triggered!')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-bold transition ${
                gmState.frozen
                  ? 'border-rose-400 bg-rose-500 text-white'
                  : 'border-rose-400/35 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20'
              }`}
            >
              <ShieldAlert size={13} />
              {gmState.frozen ? 'Unfreeze Squads' : 'Freeze & Audit'}
            </button>

            <button
              onClick={() => patchGmState({ unlockAllSectors: !gmState.unlockAllSectors }, gmState.unlockAllSectors ? 'Vault sectors require Keys again' : 'All Vault sectors unlocked free!')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-bold transition ${
                gmState.unlockAllSectors
                  ? 'border-emerald-400 bg-emerald-400 text-[#07120E]'
                  : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
              }`}
            >
              <KeyRound size={13} />
              {gmState.unlockAllSectors ? 'Vault Unlocked (Free)' : 'Unlock All Vaults'}
            </button>
          </div>

          {/* Row 2: Surprise Twists */}
          <div className="border-t border-white/10 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#9DB5AA]">
                Surprise Mission Twist {activeTwist ? `· Active: ${activeTwist.name}` : ''}
              </span>
              {activeTwist && (
                <button onClick={() => patchGmState({ twist: null }, 'Twist cleared')} className="text-[11px] font-semibold text-[#9DB5AA] hover:text-[#F4F2EA]">
                  Clear Twist
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {GM_TWISTS.map((tw) => {
                const active = gmState.twist === tw.id;
                return (
                  <button
                    key={tw.id}
                    onClick={() => patchGmState({ twist: active ? null : tw.id }, active ? 'Twist cleared' : `Pushed twist: ${tw.name}`)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-amber-400 bg-amber-400 text-[#07120E]'
                        : 'border-white/15 bg-white/[0.03] text-[#F4F2EA] hover:border-amber-400/45 hover:text-amber-200'
                    }`}
                  >
                    {tw.name}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Peer-Swap & Checkpoint Controls */}
        <section className="forest-card rounded-[26px] p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className={`inline-block rounded-full border px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${phaseInfo.cls}`}>
                {phaseInfo.label}
              </span>
              <h2 className="font-display mt-2 text-2xl">The Great Swap Controls</h2>
              <p className="text-xs text-[#9DB5AA]">
                <b className="text-[#F4F2EA]">{readyCount}/{groups.length}</b> squads marked Ready to Swap.
              </p>
            </div>
            {swapPhase !== 'brief' && (
              <button disabled={busy} onClick={() => handleSwapAction('reset')} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9DB5AA] hover:text-[#F4F2EA]">
                <RotateCcw size={12} />
                Reset swap
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button disabled={busy || groups.length < 2} onClick={() => handleSwapAction('swap')} className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-5 py-2.5 text-xs font-bold text-[#07120E] hover:bg-amber-300 disabled:opacity-35">
              <Shuffle size={14} />
              Random Swap Squads
            </button>
            <button disabled={busy || !Object.keys(swapMap).length || swapPhase === 'completed'} onClick={() => handleSwapAction('return')} className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/50 bg-rose-500/20 px-5 py-2.5 text-xs font-bold text-rose-100 hover:bg-rose-500/30 disabled:opacity-35">
              <Undo2 size={14} />
              Back-Swap (Echo Valley)
            </button>
            <button disabled={busy || swapPhase === 'completed'} onClick={() => handleSwapAction('complete')} className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-400 px-5 py-2.5 text-xs font-bold text-[#07120E] hover:bg-emerald-300 disabled:opacity-35">
              <CheckCircle2 size={14} />
              {swapPhase === 'completed' ? 'Summit Locked' : 'Lock Summit'}
            </button>
          </div>

          {Object.keys(swapMap).length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-4">
              {Object.entries(swapMap).map(([orgId, clientId]) => (
                <span key={orgId} className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 font-mono text-[11px] font-semibold text-amber-200">
                  {groupNameById[orgId] || 'Squad'} → {groupNameById[clientId] || 'Brief'}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Live Squads */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl">Explorer Squads ({groups.length})</h2>
            <span className="text-xs text-[#9DB5AA]">Click any squad to inspect · Award Sparks &amp; Keys live</span>
          </div>

          {groups.length === 0 ? (
            <div className="forest-card rounded-[26px] border-dashed p-14 text-center">
              <Users size={28} className="mx-auto mb-3 text-emerald-300" />
              <div className="font-display text-xl">Waiting for squads</div>
              <p className="mt-1 text-sm text-[#9DB5AA]">
                Share Room Code <span className="font-mono font-bold text-amber-300">{room?.code}</span>
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {groups.map((g) => {
                const ws = normalizeWorkspace(g.workspace_state);
                const pairedName = swapMap[g.id] ? groupNameById[swapMap[g.id]] : null;
                return (
                  <motion.div
                    key={g.id}
                    whileHover={{ y: -2 }}
                    onClick={() => setInspect(g)}
                    className="forest-card flex cursor-pointer flex-col rounded-2xl p-5 text-left transition hover:border-amber-400/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display text-xl text-[#F4F2EA]">{g.name}</div>
                        <div className="mt-0.5 font-mono text-[11px] text-[#9DB5AA]">
                          PIN: {g.join_pin} {ws.persona?.title ? `· ${ws.persona.title}` : ''}
                        </div>
                      </div>
                      <span className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold ${ws.summit?.completed || ws.review?.completed ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200' : ws.readyToSwap ? 'border-amber-400/45 bg-amber-400/15 text-amber-200' : 'border-white/15 bg-white/[0.04] text-[#9DB5AA]'}`}>
                        {ws.summit?.completed ? 'Summit' : ws.review?.completed ? 'Reviewed' : ws.readyToSwap ? 'Ready' : `0${ws.phase}`}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-2 font-mono text-[11px] font-bold">
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-amber-300">
                        <Sparkles size={10} />
                        {ws.sparks}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-300">
                        <KeyRound size={10} />
                        {ws.vaultKeys}
                      </span>
                      {ws.survival?.locked && (
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[#9DB5AA]">
                          Survival {ws.survival.pct}%
                        </span>
                      )}
                    </div>

                    <div className="mt-3 text-xs text-[#F4F2EA]/90">
                      <span className="text-[#9DB5AA]">Brief:</span> {ws.client.sub || 'Camp / drafting…'}
                    </div>
                    {pairedName && <div className="mt-1 text-xs font-semibold text-amber-300">Solving: {pairedName}</div>}

                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {(g.members || []).map((mem) => (
                        <span key={mem.id} className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-[#9DB5AA]">
                          {mem.student_name}
                        </span>
                      ))}
                    </div>

                    {/* Quick GM Award Buttons */}
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={(e) => handleAward(e, g.id, g.name, 25, 0)}
                          className="rounded-full border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 font-mono text-[10px] font-bold text-amber-200 hover:bg-amber-400/25"
                        >
                          +25 Sparks
                        </button>
                        <button
                          onClick={(e) => handleAward(e, g.id, g.name, 0, 1)}
                          className="rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                        >
                          +1 Key
                        </button>
                      </div>
                      <span className="flex items-center gap-1 font-mono text-[10px] text-[#9DB5AA]"><Clock size={10} />{formatAgo(g.updated_at)}</span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Read-Only Squad Inspect Modal */}
      <AnimatePresence>
        {inspect && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setInspect(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.97, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: 8 }} onClick={(e) => e.stopPropagation()} className="forest-card max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-[26px] bg-[#091712] p-6 sm:p-7">
              {(() => {
                const ws = normalizeWorkspace(inspect.workspace_state);
                const pickedNames = (ws.survival?.picked || [])
                  .map((id) => SURVIVAL_ITEMS.find((it) => it.id === id)?.name)
                  .filter(Boolean);
                return (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                      <div>
                        <span className="rounded-full border border-amber-400/40 bg-amber-400/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-300">
                          Read-Only · Checkpoint 0{ws.phase}
                        </span>
                        <h3 className="font-display mt-2 text-3xl text-[#F4F2EA]">{inspect.name}</h3>
                        <p className="mt-0.5 text-xs text-[#9DB5AA]">
                          PIN: {inspect.join_pin} {ws.persona?.title ? `· ${ws.persona.title}` : ''} · {(inspect.members || []).map((m) => m.student_name).join(', ')}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={(e) => handleAward(e, inspect.id, inspect.name, 25, 0)}
                          className="rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-1.5 font-mono text-xs font-bold text-amber-200 hover:bg-amber-400/25"
                        >
                          +25 Sparks ({ws.sparks})
                        </button>
                        <button
                          onClick={(e) => handleAward(e, inspect.id, inspect.name, 0, 1)}
                          className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 font-mono text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
                        >
                          +1 Key ({ws.vaultKeys})
                        </button>
                        <button onClick={() => setInspect(null)} className="rounded-full border border-white/15 bg-white/[0.04] p-1.5 text-[#F4F2EA]"><X size={16} /></button>
                      </div>
                    </div>

                    {/* Checkpoint 00 — Survival */}
                    <div className="space-y-2">
                      <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-300">00 · Trailhead Camp &amp; Survival</div>
                      <div className="text-sm text-[#F4F2EA]/90">
                        {ws.survival?.locked ? (
                          <>
                            <span className="font-mono font-bold text-amber-300">{ws.survival.pct}%</span> — {ws.survival.verdict}
                            {pickedNames.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {pickedNames.map((n) => (
                                  <span key={n} className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-[#9DB5AA]">{n}</span>
                                ))}
                              </div>
                            )}
                          </>
                        ) : 'Not completed yet.'}
                      </div>
                    </div>

                    {/* Checkpoint 01 — Client Brief */}
                    <div className="space-y-3 border-t border-white/10 pt-5">
                      <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-300">01 · Whispering Ridge (Client Brief)</div>
                      <div className="text-lg font-bold text-[#F4F2EA]">{ws.client.sub || '—'}</div>
                      {ws.client.ownWords && <p className="text-sm text-[#9DB5AA]">{ws.client.ownWords}</p>}
                      {ws.client.pointers.filter((p) => p.trim()).map((p, i) => <div key={i} className="text-sm text-[#F4F2EA]/90">• {p}</div>)}
                      <EmpathyMap centerLabel="CLIENT" value={ws.client.empathy} readOnly compact unlockAll />
                    </div>

                    {/* Checkpoint 02–03 — Organiser */}
                    <div className="space-y-3 border-t border-white/10 pt-5">
                      <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-300">02–03 · The Great Swap &amp; Arena (Organiser)</div>
                      {ws.organiser.understanding && <p className="text-sm text-[#F4F2EA]/90"><b>Redefined:</b> {ws.organiser.understanding}</p>}
                      {ws.organiser.initialIdea && <p className="text-sm text-[#9DB5AA]"><b>First Idea:</b> {ws.organiser.initialIdea}</p>}
                      {ws.organiser.twistResponse && <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100"><b>Twist Adaptation:</b> {ws.organiser.twistResponse}</p>}
                      {ws.organiser.solutionPoints.filter((p) => p.trim()).map((p, i) => <div key={i} className="text-sm text-[#F4F2EA]/90">• {p}</div>)}
                      <EmpathyMap centerLabel="ORGANISER" value={ws.organiser.empathy} readOnly compact unlockAll />
                      {ws.organiser.figmaUrl && <FigmaEmbed url={ws.organiser.figmaUrl} notes={ws.organiser.figmaNotes} readOnly />}
                      <div className="font-mono text-[11px] text-[#9DB5AA]">
                        3D Arena items: {(ws.organiser.model3d?.sceneObjects?.length || 0) + (ws.organiser.model3d?.elecObjects?.length || 0)}
                      </div>
                    </div>

                    {/* Checkpoint 04 — Echo Valley Review */}
                    {(ws.review.feedback || ws.review.mistakes.some((m) => m.trim()) || ws.review.completed) && (
                      <div className="space-y-2 border-t border-white/10 pt-5">
                        <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-rose-300">04 · Echo Valley (Back-Swap Review)</div>
                        {ws.review.mistakes.filter((m) => m.trim()).map((m, i) => <div key={i} className="text-sm text-[#F4F2EA]/90">• {m}</div>)}
                        {ws.review.feedback && <p className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-sm text-[#F4F2EA]/90">{ws.review.feedback}</p>}
                      </div>
                    )}

                    {/* Checkpoint 05 — Summit */}
                    {(ws.summit?.evolution || ws.summit?.defense) && (
                      <div className="space-y-2 border-t border-white/10 pt-5">
                        <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-300">
                          <Mountain size={13} />
                          05 · The Summit Defense
                        </div>
                        {ws.summit.evolution && <p className="text-sm text-[#F4F2EA]/90"><b>How it evolved:</b> {ws.summit.evolution}</p>}
                        {ws.summit.defense && <p className="text-sm text-[#9DB5AA]"><b>Final defense:</b> {ws.summit.defense}</p>}
                      </div>
                    )}
                  </div>
                );
              })()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
