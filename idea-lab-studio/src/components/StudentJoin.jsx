import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Loader2, Users, Plus, KeyRound, AlertCircle, Lock } from 'lucide-react';
import { lookupRoom, createGroup, joinGroup } from '../services/classroomService';
import { validatePersonName, sanitizeText } from '../utils/security';

export default function StudentJoin({ defaultName = '', onBack, onJoined }) {
  const [phase, setPhase] = useState('room'); // 'room' | 'group'
  const [studentName, setStudentName] = useState(defaultName);
  const [rollNo, setRollNo] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [room, setRoom] = useState(null);

  const [mode, setMode] = useState('create'); // 'create' | 'join'
  const [groupName, setGroupName] = useState('');
  const [joinPin, setJoinPin] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleRoomSubmit = async (e) => {
    e.preventDefault();
    const checkName = validatePersonName(studentName, 'Full name');
    if (checkName.error) {
      setError(checkName.error);
      return;
    }
    const cleanCode = sanitizeText(roomCode, 6).toUpperCase().replace(/[^A-Z2-9]/g, '');
    if (cleanCode.length < 4) {
      setError('Enter a valid 6-character Room Code.');
      return;
    }
    setBusy(true);
    setError('');
    const res = await lookupRoom(cleanCode);
    setBusy(false);
    if (res?.error) {
      setError(res.error);
      return;
    }
    if (res.is_locked) {
      setError('This classroom room is currently locked by the teacher.');
      return;
    }
    setStudentName(checkName.value);
    setRoomCode(cleanCode);
    setRoom(res);
    setPhase('group');
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    const cleanTeam = sanitizeText(groupName, 60);
    if (cleanTeam.length < 2) {
      setError('Team name must be at least 2 characters.');
      return;
    }
    setBusy(true);
    setError('');
    const res = await createGroup({
      roomCode: room.code,
      groupName: cleanTeam,
      studentName: studentName.trim(),
      rollNo: sanitizeText(rollNo, 40),
    });
    setBusy(false);
    if (res?.error) {
      setError(res.error);
      return;
    }
    onJoined(res);
  };

  const handleJoinGroup = async (e) => {
    e.preventDefault();
    if (!joinPin.trim()) return;
    setBusy(true);
    setError('');
    const res = await joinGroup({
      roomCode: room.code,
      joinPin: joinPin.trim().toUpperCase(),
      studentName: studentName.trim(),
      rollNo: rollNo.trim(),
    });
    setBusy(false);
    if (res?.error) {
      setError(res.error);
      return;
    }
    onJoined(res);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0E0E10] px-5 py-10 text-[#F4F3EE]">
      <div className="w-full max-w-lg">
        <button
          onClick={phase === 'group' ? () => { setPhase('room'); setError(''); } : onBack}
          className="mb-6 flex items-center gap-1.5 text-xs text-[#9A9890] transition hover:text-[#F4F3EE]"
        >
          <ArrowLeft size={14} />
          {phase === 'group' ? 'Change Room Code' : 'Back to Role Selection'}
        </button>

        <motion.div
          key={phase}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-white/[0.1] bg-[#16161A] p-7 shadow-[0_24px_80px_rgba(0,0,0,0.55)] md:p-8"
        >
          {phase === 'room' ? (
            <>
              <div className="mb-1 text-[11px] font-medium uppercase tracking-[0.18em] text-amber-400">
                Step A · Join Classroom
              </div>
              <h1 className="font-display text-3xl">Enter your Room Code</h1>
              <p className="mt-1.5 text-sm text-[#9A9890]">
                Ask your faculty for the 6-character workshop code on the projector.
              </p>

              <form onSubmit={handleRoomSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-[#9A9890]">Full Name *</label>
                  <input
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className="mt-1 w-full rounded-xl border border-white/10 bg-[#0E0E10] px-4 py-2.5 text-sm outline-none focus:border-amber-500/60"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] uppercase tracking-wider text-[#9A9890]">Roll No. (optional)</label>
                    <input
                      value={rollNo}
                      onChange={(e) => setRollNo(e.target.value)}
                      placeholder="e.g. 24CSE042"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-[#0E0E10] px-4 py-2.5 text-sm outline-none focus:border-amber-500/60"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] uppercase tracking-wider text-[#9A9890]">Room Code *</label>
                    <input
                      required
                      maxLength={6}
                      value={roomCode}
                      onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                      placeholder="IDEA26"
                      className="mt-1 w-full rounded-xl border border-amber-500/35 bg-[#0E0E10] px-4 py-2.5 font-mono text-sm font-semibold uppercase tracking-[0.22em] text-amber-400 outline-none focus:border-amber-500"
                    />
                  </div>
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
                  Continue to Team Selection
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#0E0E10] px-4 py-3 text-xs">
                <div>
                  <div className="font-medium text-[#F4F3EE]">{room.title}</div>
                  <div className="text-[#9A9890]">Faculty: {room.teacher_name}</div>
                </div>
                <span className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 font-mono text-xs font-semibold tracking-widest text-amber-400">
                  {room.code}
                </span>
              </div>

              <div className="mb-1 text-[11px] font-medium uppercase tracking-[0.18em] text-amber-400">
                Step B · Your Private Team
              </div>
              <h1 className="font-display text-3xl">Form or join a group</h1>
              <p className="mt-1 text-xs text-[#9A9890]">
                Strict isolation enabled — you can only view &amp; edit your own team’s workspace.
              </p>

              {/* Mode toggle */}
              <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-full border border-white/10 bg-[#0E0E10] p-1 text-xs">
                <button
                  type="button"
                  onClick={() => { setMode('create'); setError(''); }}
                  className={`flex items-center justify-center gap-1.5 rounded-full py-2 font-medium transition ${
                    mode === 'create' ? 'bg-amber-500 text-[#0E0E10]' : 'text-[#9A9890] hover:text-[#F4F3EE]'
                  }`}
                >
                  <Plus size={13} />
                  Create Group
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('join'); setError(''); }}
                  className={`flex items-center justify-center gap-1.5 rounded-full py-2 font-medium transition ${
                    mode === 'join' ? 'bg-amber-500 text-[#0E0E10]' : 'text-[#9A9890] hover:text-[#F4F3EE]'
                  }`}
                >
                  <KeyRound size={13} />
                  Join with PIN
                </button>
              </div>

              {mode === 'create' ? (
                <form onSubmit={handleCreateGroup} className="mt-5 space-y-4">
                  <div>
                    <label className="text-[11px] uppercase tracking-wider text-[#9A9890]">Team Name *</label>
                    <input
                      required
                      value={groupName}
                      onChange={(e) => setGroupName(e.target.value)}
                      placeholder="e.g. Team Alpha"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-[#0E0E10] px-4 py-2.5 text-sm outline-none focus:border-amber-500/60"
                    />
                    <p className="mt-1.5 text-[11px] text-[#9A9890]">
                      You’ll get a unique 4-character Group Join PIN to share only with your teammates.
                    </p>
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
                    Create Team &amp; Enter Studio
                  </button>
                </form>
              ) : (
                <form onSubmit={handleJoinGroup} className="mt-5 space-y-4">
                  {room.groups?.length > 0 && (
                    <div>
                      <div className="mb-2 text-[11px] uppercase tracking-wider text-[#9A9890]">
                        Teams in this room ({room.groups.length})
                      </div>
                      <div className="max-h-36 space-y-1.5 overflow-y-auto">
                        {room.groups.map((g) => (
                          <div
                            key={g.id}
                            className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#0E0E10] px-3.5 py-2 text-xs"
                          >
                            <span className="flex items-center gap-2 font-medium text-[#F4F3EE]">
                              <Users size={13} className="text-amber-400" />
                              {g.name}
                            </span>
                            <span className="flex items-center gap-1.5 text-[#9A9890]">
                              <Lock size={11} />
                              {g.member_count}/5
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="text-[11px] uppercase tracking-wider text-[#9A9890]">
                      4-Character Group PIN *
                    </label>
                    <input
                      required
                      maxLength={4}
                      value={joinPin}
                      onChange={(e) => setJoinPin(e.target.value.toUpperCase())}
                      placeholder="7A9X"
                      className="mt-1 w-full rounded-xl border border-amber-500/35 bg-[#0E0E10] px-4 py-2.5 font-mono text-base font-semibold uppercase tracking-[0.28em] text-amber-400 outline-none focus:border-amber-500"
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
                    Verify PIN &amp; Join Team
                  </button>
                </form>
              )}
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
}
