import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Copy,
  Check,
  Lock,
  Unlock,
  Zap,
  RefreshCw,
  Users,
  X,
  LogOut,
  Loader2,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { CHAOS_MODES, STEPS, resolveCatalog, calcMetrics, scoresOf, verdictOf } from '../data';
import {
  HAS_SUPABASE,
  createRoom,
  getTeacherDashboard,
  setRoomLocked,
  setRoomConstraint,
} from '../services/classroomService';

const inr = (v) => '₹' + (Number(v) || 0).toLocaleString('en-IN');

function formatAgo(iso) {
  if (!iso) return 'Just now';
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

export default function TeacherPortal({ session, onBack, onCreated, onLogout }) {
  // If no active teacher session yet -> show Create Room view
  const [teacherName, setTeacherName] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Dashboard state
  const [room, setRoom] = useState(session?.room || null);
  const [groups, setGroups] = useState([]);
  const [copied, setCopied] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [inspect, setInspect] = useState(null);

  const teacherToken = session?.teacherToken;

  const fetchDashboard = async (silent = false) => {
    if (!teacherToken) return;
    if (!silent) setSyncing(true);
    const res = await getTeacherDashboard(teacherToken);
    if (!silent) setSyncing(false);
    if (res?.error) {
      setError(res.error);
      return;
    }
    setRoom(res.room);
    setGroups(res.groups || []);
  };

  useEffect(() => {
    if (!teacherToken) return;
    fetchDashboard(false);
    const t = setInterval(() => fetchDashboard(true), 3500);
    return () => clearInterval(t);
  }, [teacherToken]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!teacherName.trim() || !title.trim()) return;
    setBusy(true);
    setError('');
    const res = await createRoom({ title: title.trim(), teacherName: teacherName.trim() });
    setBusy(false);
    if (res?.error) {
      setError(res.error);
      return;
    }
    onCreated({
      role: 'teacher',
      teacherToken: res.teacherToken,
      room: res.room,
    });
  };

  const copyCode = async () => {
    if (!room?.code) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleToggleLock = async () => {
    if (!room) return;
    const next = !room.is_locked;
    const res = await setRoomLocked(teacherToken, next);
    if (!res?.error) setRoom({ ...room, is_locked: next });
  };

  const handleConstraint = async (id) => {
    if (!room) return;
    const next = room.active_constraint === id ? null : id;
    const res = await setRoomConstraint(teacherToken, next);
    if (!res?.error) setRoom({ ...room, active_constraint: next });
  };

  // ---------- CREATE ROOM FORM ----------
  if (!teacherToken) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0E0E10] px-5 py-10 text-[#F4F3EE]">
        <div className="w-full max-w-md">
          <button
            onClick={onBack}
            className="mb-6 flex items-center gap-1.5 text-xs text-[#9A9890] transition hover:text-[#F4F3EE]"
          >
            <ArrowLeft size={14} />
            Back to Role Selection
          </button>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-white/[0.1] bg-[#16161A] p-7 shadow-[0_24px_80px_rgba(0,0,0,0.55)] md:p-8"
          >
            <div className="mb-1 text-[11px] font-medium uppercase tracking-[0.18em] text-amber-400">
              Faculty Portal
            </div>
            <h1 className="font-display text-3xl">Create Workshop Room</h1>
            <p className="mt-1.5 text-sm text-[#9A9890]">
              Generate a unique 6-character code to project for your students.
            </p>

            <form onSubmit={handleCreate} className="mt-6 space-y-4">
              <div>
                <label className="text-[11px] uppercase tracking-wider text-[#9A9890]">Faculty Name *</label>
                <input
                  required
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  placeholder="e.g. Prof. R. Verma"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#0E0E10] px-4 py-2.5 text-sm outline-none focus:border-amber-500/60"
                />
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-wider text-[#9A9890]">Workshop Title *</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. MIET IDEA Lab – Batch A"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#0E0E10] px-4 py-2.5 text-sm outline-none focus:border-amber-500/60"
                />
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                disabled={busy}
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-full bg-amber-500 py-3 text-sm font-medium text-[#0E0E10] transition hover:brightness-110 disabled:opacity-40"
              >
                {busy && <Loader2 size={15} className="animate-spin" />}
                Generate Room Code
              </button>
            </form>

            {!HAS_SUPABASE && (
              <p className="mt-5 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3 text-[11px] leading-relaxed text-amber-200/90">
                Running in local single-browser preview mode. Add <code className="text-white">VITE_SUPABASE_URL</code> &amp; <code className="text-white">VITE_SUPABASE_ANON_KEY</code> in <code className="text-white">.env</code> for real multi-device sync.
              </p>
            )}
          </motion.div>
        </div>
      </div>
    );
  }

  // ---------- LIVE TEACHER CONTROL DASHBOARD ----------
  const activeConstraint = room?.active_constraint;

  return (
    <div className="min-h-screen bg-[#0E0E10] text-[#F4F3EE]">
      {/* Projection-ready Room Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0E0E10]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:gap-4 sm:px-5 sm:py-4">
          <div>
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[#9A9890]">
              <span>{room?.teacher_name}</span>
              <span>·</span>
              <span className={HAS_SUPABASE ? 'text-emerald-300' : 'text-amber-300'}>
                {HAS_SUPABASE ? 'Supabase Live' : 'Local Preview'}
              </span>
            </div>
            <h1 className="font-display text-2xl">{room?.title}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Prominent Room Code Badge for Projector */}
            <div className="flex items-center gap-2 rounded-2xl border border-amber-500/45 bg-amber-500/10 px-3 py-1.5 sm:gap-2.5 sm:px-4 sm:py-2">
              <div className="hidden text-[10px] uppercase tracking-wider text-amber-300/80 sm:block">Room Code</div>
              <span className="font-mono text-xl font-bold tracking-[0.18em] text-amber-400 sm:text-2xl sm:tracking-[0.2em]">
                {room?.code}
              </span>
              <button
                onClick={copyCode}
                title="Copy Room Code"
                className="rounded-lg border border-amber-500/30 p-1.5 text-amber-300 transition hover:bg-amber-500 hover:text-[#0E0E10]"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>

            <button
              onClick={handleToggleLock}
              className={`flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition ${
                room?.is_locked
                  ? 'border-red-400/50 bg-red-500/15 text-red-200'
                  : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300'
              }`}
            >
              {room?.is_locked ? <Lock size={13} /> : <Unlock size={13} />}
              {room?.is_locked ? 'Room Locked' : 'Live · Open'}
            </button>

            <button
              onClick={() => fetchDashboard(false)}
              title="Refresh teams"
              className="rounded-full border border-white/10 p-2 text-[#9A9890] hover:text-[#F4F3EE]"
            >
              <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
            </button>

            <button
              onClick={onLogout}
              className="flex items-center gap-1.5 rounded-full border border-white/10 px-3.5 py-2 text-xs text-[#9A9890] hover:text-red-300"
            >
              <LogOut size={13} />
              Exit
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-5 py-8">
        {/* Surprise Constraint (Chaos Mode) Live Broadcast Bar */}
        <section className="rounded-3xl border border-white/[0.08] bg-[#16161A] p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-medium text-amber-400">
                <Zap size={15} />
                Live Surprise Constraint (Broadcast to All Teams)
              </h2>
              <p className="mt-0.5 text-xs text-[#9A9890]">
                Clicking a twist pushes it instantly to every group inside room {room?.code} and updates their Step 8 stress tests.
              </p>
            </div>
            {activeConstraint && (
              <button
                onClick={() => handleConstraint(activeConstraint)}
                className="text-xs text-[#9A9890] underline hover:text-[#F4F3EE]"
              >
                Clear active twist
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {CHAOS_MODES.map((c) => {
              const on = activeConstraint === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => handleConstraint(c.id)}
                  className={`rounded-full border px-4 py-2 text-xs font-medium transition ${
                    on
                      ? 'border-red-400 bg-red-500/20 text-red-200 shadow-[0_0_20px_rgba(239,68,68,0.2)]'
                      : 'border-white/10 bg-[#0E0E10] text-[#F4F3EE]/85 hover:border-amber-500/50'
                  }`}
                >
                  {on ? 'LIVE: ' : ''}{c.name}
                </button>
              );
            })}
          </div>
        </section>

        {/* Live Teams Grid */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl">
              Live Teams <span className="ml-1 text-base text-[#9A9890]">({groups.length})</span>
            </h2>
            <span className="text-xs text-[#9A9890]">Auto-refreshing every 3.5s · Click any team to inspect</span>
          </div>

          {groups.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-white/15 bg-[#16161A]/50 p-14 text-center">
              <Users size={28} className="mx-auto mb-3 text-amber-400/70" />
              <div className="font-display text-xl">Waiting for teams to join</div>
              <p className="mt-1.5 text-sm text-[#9A9890]">
                Share Room Code <span className="font-mono font-semibold text-amber-400">{room?.code}</span> with students to begin.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {groups.map((g) => {
                const ws = g.workspace_state || {};
                const cat = resolveCatalog(ws.customParts || [], ws.catalogEdits || {});
                const m = calcMetrics(ws, cat.map);
                const step = g.current_step || ws.step || 1;
                return (
                  <motion.button
                    key={g.id}
                    whileHover={{ y: -3 }}
                    onClick={() => setInspect(g)}
                    className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#16161A] p-5 text-left transition hover:border-amber-500/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display text-xl">{g.name}</div>
                        <div className="mt-0.5 text-[11px] font-mono text-[#9A9890]">PIN: {g.join_pin}</div>
                      </div>
                      <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-400">
                        Step {step}/10
                      </span>
                    </div>

                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full bg-amber-500" style={{ width: `${(step / 10) * 100}%` }} />
                    </div>

                    <div className="mt-3.5 text-xs text-[#F4F3EE]/85">
                      <span className="text-[#9A9890]">Topic:</span>{' '}
                      {ws.sub || ws.domain || 'Choosing problem...'}
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1">
                      {(ws.blueprint?.nodes && Object.keys(ws.blueprint.nodes).length > 0) && (
                        <span className="rounded-full border border-white/10 bg-[#0E0E10] px-2 py-0.5 font-mono text-[9px] text-amber-300">
                          Flow
                        </span>
                      )}
                      {((ws.parts?.length || 0) > 0 || (ws.elecObjects?.length || 0) > 0) && (
                        <span className="rounded-full border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 font-mono text-[9px] text-amber-200">
                          Electrical ({(ws.parts?.length || 0) + (ws.elecObjects?.length || 0)})
                        </span>
                      )}
                      {(ws.sceneObjects?.length > 0) && (
                        <span className="rounded-full border border-white/15 bg-white/[0.04] px-2 py-0.5 font-mono text-[9px] text-[#F4F3EE]/85">
                          World ({ws.sceneObjects.length})
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1">
                      {(g.members || []).map((mem) => (
                        <span
                          key={mem.id}
                          className="rounded-full border border-white/10 bg-[#0E0E10] px-2 py-0.5 text-[10px] text-[#9A9890]"
                        >
                          {mem.student_name}
                        </span>
                      ))}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-xs">
                      <span className="tabular-nums font-medium text-amber-400">{inr(m.cost)}</span>
                      <span className="flex items-center gap-1 text-[11px] text-[#9A9890]">
                        <Clock size={11} />
                        {formatAgo(g.updated_at)}
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Read-Only Live Group Snapshot Modal */}
      <AnimatePresence>
        {inspect && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setInspect(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/[0.12] bg-[#16161A] p-7 shadow-2xl"
            >
              {(() => {
                const ws = {
                  parts: [],
                  fixes: [],
                  chips: [],
                  idea: '',
                  pain: '',
                  customParts: [],
                  catalogEdits: {},
                  partQty: {},
                  ...((inspect.workspace_state) || {}),
                };
                const cat = resolveCatalog(ws.customParts, ws.catalogEdits);
                const m = calcMetrics(ws, cat.map);
                const sc = scoresOf({ ...ws, chaos: activeConstraint || ws.chaos }, cat.map);
                const v = verdictOf(sc);
                return (
                  <div className="space-y-5">
                    <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
                      <div>
                        <div className="text-[11px] uppercase tracking-wider text-amber-400">
                          Read-Only Live Snapshot · Step {inspect.current_step || 1}/10 ({STEPS[(inspect.current_step || 1) - 1]})
                        </div>
                        <h3 className="font-display mt-1 text-3xl">{ws.title || inspect.name}</h3>
                        <p className="mt-1 text-xs text-[#9A9890]">
                          Team: {inspect.name} · PIN: <span className="font-mono text-amber-400">{inspect.join_pin}</span>
                        </p>
                      </div>
                      <button
                        onClick={() => setInspect(null)}
                        className="rounded-full border border-white/10 p-1.5 text-[#9A9890] hover:text-[#F4F3EE]"
                      >
                        <X size={16} />
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="rounded-2xl border border-white/[0.08] bg-[#0E0E10] p-3.5 text-center">
                        <div className="font-display tabular-nums text-xl text-amber-400">{inr(m.cost)}</div>
                        <div className="text-[11px] text-[#9A9890]">Est. Budget</div>
                      </div>
                      <div className="rounded-2xl border border-white/[0.08] bg-[#0E0E10] p-3.5 text-center">
                        <div className="font-display tabular-nums text-xl">{sc.res}%</div>
                        <div className="text-[11px] text-[#9A9890]">Resilience</div>
                      </div>
                      <div className="rounded-2xl border border-white/[0.08] bg-[#0E0E10] p-3.5 text-center">
                        <div className="font-display text-xl" style={{ color: v[2] }}>{v[0].split(' ')[0]}</div>
                        <div className="text-[11px] text-[#9A9890]">Verdict</div>
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 text-[11px] uppercase tracking-wider text-[#9A9890]">Members</div>
                      <div className="flex flex-wrap gap-1.5">
                        {(inspect.members || []).map((mem) => (
                          <span key={mem.id} className="rounded-full border border-white/10 bg-[#0E0E10] px-3 py-1 text-xs">
                            {mem.student_name}{mem.roll_no ? ` (${mem.roll_no})` : ''}{mem.is_leader ? ' ★' : ''}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 text-[11px] uppercase tracking-wider text-[#9A9890]">Problem &amp; Pain Point</div>
                      <p className="text-sm text-[#F4F3EE]">
                        {ws.domain ? `${ws.domain} → ${ws.sub || '—'}` : 'Not selected yet.'}
                      </p>
                      {ws.pain && <p className="mt-1 text-xs text-amber-300">{ws.pain}</p>}
                    </div>

                    {ws.idea && (
                      <div>
                        <div className="mb-1 text-[11px] uppercase tracking-wider text-[#9A9890]">Solution Pitch</div>
                        <p className="text-sm leading-relaxed text-[#F4F3EE]/85">{ws.idea}</p>
                      </div>
                    )}

                    <div>
                      <div className="mb-1.5 text-[11px] uppercase tracking-wider text-[#9A9890]">
                        Components ({ws.parts.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {ws.parts.filter((id) => cat.map[id]).map((id) => (
                          <span key={id} className="rounded-full border border-white/10 bg-[#0E0E10] px-3 py-1 text-xs">
                            {cat.map[id].name}
                            {(ws.partQty?.[id] || 1) > 1 ? ` ×${ws.partQty[id]}` : ''}
                            {cat.map[id].custom ? ' · Custom' : ''}
                          </span>
                        ))}
                        {!ws.parts.length && <span className="text-xs text-[#9A9890]">No parts added yet.</span>}
                      </div>
                    </div>

                    {/* Read-only Blueprint Snapshot (exact team node positions & wires) */}
                    {ws.blueprint?.nodes && Object.keys(ws.blueprint.nodes).length > 0 && (() => {
                      const entries = Object.entries(ws.blueprint.nodes).filter(([id]) => cat.map[id]);
                      if (!entries.length) return null;
                      const xs = entries.map(([, p]) => p.x);
                      const ys = entries.map(([, p]) => p.y);
                      const minX = Math.min(...xs) - 24;
                      const minY = Math.min(...ys) - 24;
                      const maxX = Math.max(...xs) + 232;
                      const maxY = Math.max(...ys) + 116;
                      const diag = ws.blueprint.diagnostics;
                      return (
                        <div>
                          <div className="mb-1.5 flex items-center justify-between text-[11px] uppercase tracking-wider text-[#9A9890]">
                            <span>Live Blueprint</span>
                            {diag && (
                              <span className="font-mono text-[10px] text-amber-400">
                                {diag.readinessPct}% ready · {diag.powerOk ? 'Power OK' : 'No Power'} · {diag.dataPathOk ? 'Data OK' : 'Broken'}
                              </span>
                            )}
                          </div>
                          <svg
                            viewBox={`${minX} ${minY} ${Math.max(300, maxX - minX)} ${Math.max(180, maxY - minY)}`}
                            className="h-44 w-full rounded-2xl border border-white/[0.08] bg-[#0E0E10]"
                          >
                            {(ws.blueprint.zones || []).map((z) => (
                              <g key={z.id} transform={`translate(${z.x}, ${z.y})`}>
                                <rect width={z.w || 256} height={z.h || 340} rx="12" fill="rgba(255,255,255,0.02)" stroke="#F59E0B" strokeDasharray="6 6" strokeOpacity="0.4" strokeWidth="1.5" />
                                <text x="12" y="20" fill="#F59E0B" fontSize="10" fontFamily="monospace">{(z.label || 'Zone').toUpperCase()}</text>
                              </g>
                            ))}
                            {(ws.blueprint.wires || []).map((w) => {
                              const a = ws.blueprint.nodes[w.from];
                              const b = ws.blueprint.nodes[w.to];
                              if (!a || !b) return null;
                              const x1 = a.x + 208;
                              const y1 = a.y + 46;
                              const x2 = b.x;
                              const y2 = b.y + 46;
                              const dx = Math.max(40, Math.abs(x2 - x1) * 0.5);
                              return (
                                <path
                                  key={w.id}
                                  d={`M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`}
                                  fill="none"
                                  stroke={w.kind === 'power' ? '#F59E0B' : '#10B981'}
                                  strokeWidth="2.5"
                                  opacity="0.75"
                                />
                              );
                            })}
                            {entries.map(([id, pos]) => (
                              <g key={id} transform={`translate(${pos.x}, ${pos.y})`}>
                                <rect width="208" height="92" rx="12" fill="#16161A" stroke="#2E2E35" strokeWidth="2" />
                                <text x="16" y="42" fill="#F4F3EE" fontSize="14" fontWeight="600">
                                  {cat.map[id].name.slice(0, 20)}
                                </text>
                                <text x="16" y="66" fill="#9A9890" fontSize="11" fontFamily="monospace">
                                  {cat.map[id].cost ? `₹${cat.map[id].cost}` : 'Free'}
                                </text>
                              </g>
                            ))}
                          </svg>
                        </div>
                      );
                    })()}

                    {/* Read-only Electrical & Creativity 3D Summary */}
                    {((ws.elecObjects?.length > 0) || (ws.sceneObjects?.length > 0) || ws.snapshot3d || ws.snapshotElec) && (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] uppercase tracking-wider text-[#9A9890]">
                          <span>3D Workbench Layers</span>
                          <span className="font-mono text-[10px] text-amber-400">
                            {ws.elecObjects?.length || 0} elec shapes · {ws.sceneObjects?.length || 0} world items
                          </span>
                        </div>
                        {(ws.snapshot3d || ws.snapshotElec) && (
                          <img
                            src={ws.snapshot3d || ws.snapshotElec}
                            alt="Team 3D prototype snapshot"
                            className="max-h-48 w-full rounded-2xl border border-white/[0.08] bg-[#0E0E10] object-contain"
                          />
                        )}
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
