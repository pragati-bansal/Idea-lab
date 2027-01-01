import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Eye, Lock, Unlock, Users, Loader2, AlertCircle, Clock, ShieldCheck } from 'lucide-react';
import { lookupRoom } from '../services/classroomService';
import { CM } from '../data';

function formatStamp(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0E0E10] px-5 py-10 text-[#F4F3EE]">
      <div className="w-full max-w-2xl">
        <button
          onClick={onBack}
          className="mb-6 flex items-center gap-1.5 text-xs text-[#9A9890] transition hover:text-[#F4F3EE]"
        >
          <ArrowLeft size={14} />
          Back to Gridwork
        </button>

        {/* Crisp Read-Only Preview Banner */}
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <span className="flex items-center gap-2 font-medium">
            <Eye size={14} className="text-amber-400" />
            Read-Only Shared Preview — editing and room settings require an authorized teacher account.
          </span>
          <ShieldCheck size={14} className="shrink-0 text-amber-400" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-white/[0.1] bg-[#16161A] p-7 shadow-[0_24px_80px_rgba(0,0,0,0.55)] md:p-8"
        >
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#9A9890]">
              <Loader2 size={16} className="animate-spin text-amber-400" />
              Loading workshop preview...
            </div>
          ) : error ? (
            <div className="py-12 text-center">
              <AlertCircle size={28} className="mx-auto mb-3 text-red-400" />
              <div className="font-display text-2xl">Preview unavailable</div>
              <p className="mt-1.5 text-sm text-[#9A9890]">{error}</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-5">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.16em] text-amber-400">
                    Workshop Room · {room.teacher_name}
                  </div>
                  <h1 className="font-display mt-1 text-3xl">{room.title}</h1>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 font-mono text-sm font-bold tracking-[0.2em] text-amber-400">
                    {room.code}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                      room.is_locked
                        ? 'border-red-400/40 bg-red-500/10 text-red-200'
                        : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300'
                    }`}
                  >
                    {room.is_locked ? <Lock size={12} /> : <Unlock size={12} />}
                    {room.is_locked ? 'Locked' : 'Open'}
                  </span>
                </div>
              </div>

              {room.active_constraint && CM[room.active_constraint] && (
                <div className="rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">
                  <b>Active Surprise Constraint:</b> {CM[room.active_constraint].name}
                </div>
              )}

              <div>
                <div className="mb-2.5 flex items-center justify-between text-xs text-[#9A9890]">
                  <span className="flex items-center gap-1.5 uppercase tracking-wider">
                    <Users size={13} />
                    Registered Teams ({(room.groups || []).length})
                  </span>
                  <span className="text-[11px]">Private workspaces hidden</span>
                </div>
                {(room.groups || []).length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-xs text-[#9A9890]">
                    No teams have joined this workshop yet.
                  </p>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {room.groups.map((g) => (
                      <div key={g.id} className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#0E0E10] px-4 py-3 text-xs">
                        <span className="font-medium text-[#F4F3EE]">{g.name}</span>
                        <span className="font-mono text-[10px] text-[#9A9890]">
                          {g.member_count}/5 · Step {g.current_step || 1}/10
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Audit metadata */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-4 text-[11px] text-[#9A9890]">
                <span className="flex items-center gap-1.5">
                  <Clock size={12} />
                  Updated {formatStamp(room.updated_at)}
                </span>
                <span className="font-mono text-[10px]">
                  Created by {room.teacher_name} · {formatStamp(room.created_at)}
                </span>
              </div>

              <div className="flex justify-end">
                <button
                  disabled={room.is_locked}
                  onClick={() => onJoinStudent(room.code)}
                  className="rounded-full bg-amber-500 px-5 py-2.5 text-sm font-medium text-[#0E0E10] transition hover:brightness-110 disabled:opacity-40"
                >
                  {room.is_locked ? 'Room Locked by Faculty' : 'Join as Student →'}
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
