import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Eye, Lock, Unlock, Users, Loader2, AlertCircle, Clock, ShieldCheck } from 'lucide-react';
import { lookupRoom } from '../services/classroomService';

function formatStamp(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
}

export default function RoomPreview({ code, onBack, onJoinStudent }) {
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    lookupRoom(code).then((res) => {
      if (!alive) return;
      setLoading(false);
      if (res?.error) setError(res.error);
      else setRoom(res);
    });
    return () => { alive = false; };
  }, [code]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 py-10 text-[#F4F2EA]">
      <div className="w-full max-w-2xl">
        <button onClick={onBack} className="forest-pill mb-5 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#9DB5AA] hover:text-[#F4F2EA]">
          <ArrowLeft size={14} />
          Back to Gridwork
        </button>

        <div className="forest-pill mb-4 flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-xs font-semibold text-emerald-200">
          <span className="flex items-center gap-2">
            <Eye size={14} />
            Read-Only Shared Preview — editing requires verified Game Master auth.
          </span>
          <ShieldCheck size={14} className="shrink-0" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="forest-card rounded-[28px] p-7 sm:p-8"
        >
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#9DB5AA]">
              <Loader2 size={16} className="animate-spin text-amber-300" />
              Loading preview...
            </div>
          ) : error ? (
            <div className="py-12 text-center">
              <AlertCircle size={28} className="mx-auto mb-3 text-rose-400" />
              <div className="font-display text-2xl">Preview unavailable</div>
              <p className="mt-1.5 text-sm text-[#9DB5AA]">{error}</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
                <div>
                  <div className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-300">{room.teacher_name}</div>
                  <h1 className="font-display mt-1 text-3xl text-[#F4F2EA]">{room.title}</h1>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-1 font-mono text-sm font-bold tracking-[0.2em] text-amber-300">
                    {room.code}
                  </span>
                  <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold ${room.is_locked ? 'border-rose-400/40 bg-rose-500/20 text-rose-200' : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'}`}>
                    {room.is_locked ? <Lock size={12} /> : <Unlock size={12} />}
                    {room.is_locked ? 'Locked' : 'Open'}
                  </span>
                </div>
              </div>

              <div>
                <div className="mb-2.5 flex items-center justify-between text-xs text-[#9DB5AA]">
                  <span className="flex items-center gap-1.5 font-mono font-bold uppercase tracking-wider">
                    <Users size={13} />
                    Squads ({(room.groups || []).length})
                  </span>
                  <span>Private briefs hidden</span>
                </div>
                {(room.groups || []).length === 0 ? (
                  <p className="rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-[#9DB5AA]">
                    No squads yet.
                  </p>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {room.groups.map((g) => (
                      <div key={g.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs font-semibold">
                        <span className="text-[#F4F2EA]">{g.name}</span>
                        <span className="font-mono text-[10px] text-[#9DB5AA]">{g.member_count}/5</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs text-[#9DB5AA]">
                <span className="flex items-center gap-1.5">
                  <Clock size={12} />
                  Updated {formatStamp(room.updated_at)}
                </span>
                <span className="font-mono text-[11px]">Created {formatStamp(room.created_at)}</span>
              </div>

              <div className="flex justify-end">
                <button
                  disabled={room.is_locked}
                  onClick={() => onJoinStudent(room.code)}
                  className="rounded-full bg-amber-400 px-5 py-2.5 text-sm font-bold text-[#07120E] transition hover:bg-amber-300 disabled:opacity-40"
                >
                  {room.is_locked ? 'Room Locked' : 'Join Expedition →'}
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
