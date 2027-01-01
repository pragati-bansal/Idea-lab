import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Loader2, Users, Plus, KeyRound, AlertCircle, Lock, Compass } from 'lucide-react';
import { lookupRoom, createGroup, joinGroup } from '../services/classroomService';
import { validatePersonName, sanitizeText } from '../utils/security';
import Atmosphere from './Atmosphere';

const inputCls = 'forest-input mt-1.5 w-full rounded-2xl px-5 py-3.5 text-base placeholder:text-[#b6cbc1]/45';

export default function StudentJoin({ defaultName = '', onBack, onJoined }) {
  const [phase, setPhase] = useState('room');
  const [studentName, setStudentName] = useState(defaultName);
  const [rollNo, setRollNo] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [room, setRoom] = useState(null);

  const [mode, setMode] = useState('create');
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
      setError('This expedition room is currently locked by the Game Master.');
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
      setError('Squad name must be at least 2 characters.');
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
      rollNo: sanitizeText(rollNo, 40),
    });
    setBusy(false);
    if (res?.error) {
      setError(res.error);
      return;
    }
    onJoined(res);
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-5 py-10 text-[#f7f4eb]">
      <Atmosphere src="/images/forest-camp.jpg" dim={0.5} />
      <div className="relative z-10 w-full max-w-lg">
        <button
          onClick={phase === 'group' ? () => { setPhase('room'); setError(''); } : onBack}
          className="forest-pill mb-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-[#f7f4eb] hover:border-amber-300/60"
        >
          <ArrowLeft size={16} />
          {phase === 'group' ? 'Change Room Code' : 'Back'}
        </button>

        <motion.div
          key={phase}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="forest-card rounded-[28px] p-7 sm:p-8"
        >
          {phase === 'room' ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                <Compass size={12} />
                Explorer Squad
              </span>
              <h1 className="font-display mt-3 text-3xl text-[#F4F2EA]">Enter the Forest</h1>
              <p className="mt-1 text-xs text-[#9DB5AA]">Use the 6-character code shared by your Game Master.</p>

              <form onSubmit={handleRoomSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">Your Name *</label>
                  <input
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className={inputCls}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">Roll No.</label>
                    <input
                      value={rollNo}
                      onChange={(e) => setRollNo(e.target.value)}
                      placeholder="Optional"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">Room Code *</label>
                    <input
                      required
                      maxLength={6}
                      value={roomCode}
                      onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                      placeholder="IDEA26"
                      className="forest-input mt-1 w-full rounded-xl border-amber-400/40 px-4 py-3 font-mono text-sm font-bold uppercase tracking-[0.22em] text-amber-300"
                    />
                  </div>
                </div>

                {error && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/10 p-3 text-xs font-medium text-rose-200">
                    <AlertCircle size={14} className="mt-0.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  disabled={busy}
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-amber-400 py-3.5 text-sm font-bold text-[#07120E] transition hover:bg-amber-300 disabled:opacity-40"
                >
                  {busy && <Loader2 size={15} className="animate-spin" />}
                  Continue to Squad Setup
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-3 text-xs">
                <div>
                  <div className="font-bold text-[#F4F2EA]">{room.title}</div>
                  <div className="text-[#9DB5AA]">{room.teacher_name}</div>
                </div>
                <span className="rounded-lg border border-amber-400/40 bg-[#07120E] px-2.5 py-1 font-mono font-bold tracking-widest text-amber-300">
                  {room.code}
                </span>
              </div>

              <h1 className="font-display text-3xl text-[#F4F2EA]">Your Squad</h1>

              <div className="mt-4 grid grid-cols-2 gap-1 rounded-full border border-white/10 bg-[#07120E] p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => { setMode('create'); setError(''); }}
                  className={`flex items-center justify-center gap-1.5 rounded-full py-2 ${mode === 'create' ? 'bg-amber-400 text-[#07120E]' : 'text-[#9DB5AA]'}`}
                >
                  <Plus size={13} />
                  Create Squad
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('join'); setError(''); }}
                  className={`flex items-center justify-center gap-1.5 rounded-full py-2 ${mode === 'join' ? 'bg-amber-400 text-[#07120E]' : 'text-[#9DB5AA]'}`}
                >
                  <KeyRound size={13} />
                  Join with PIN
                </button>
              </div>

              {mode === 'create' ? (
                <form onSubmit={handleCreateGroup} className="mt-5 space-y-4">
                  <div>
                    <label className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">Squad Name *</label>
                    <input
                      required
                      value={groupName}
                      onChange={(e) => setGroupName(e.target.value)}
                      placeholder="e.g. Night Owls"
                      className={inputCls}
                    />
                  </div>
                  {error && (
                    <div className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/10 p-3 text-xs font-medium text-rose-200">
                      <AlertCircle size={14} className="mt-0.5 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}
                  <button
                    disabled={busy}
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-amber-400 py-3.5 text-sm font-bold text-[#07120E] transition hover:bg-amber-300 disabled:opacity-40"
                  >
                    {busy && <Loader2 size={15} className="animate-spin" />}
                    Create &amp; Enter Camp
                  </button>
                </form>
              ) : (
                <form onSubmit={handleJoinGroup} className="mt-5 space-y-4">
                  {room.groups?.length > 0 && (
                    <div className="max-h-32 space-y-1.5 overflow-y-auto">
                      {room.groups.map((g) => (
                        <div key={g.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs">
                          <span className="flex items-center gap-2 font-semibold text-[#F4F2EA]">
                            <Users size={13} className="text-emerald-300" />
                            {g.name}
                          </span>
                          <span className="flex items-center gap-1 font-mono text-[10px] text-[#9DB5AA]">
                            <Lock size={11} />
                            {g.member_count}/5
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div>
                    <label className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">4-Char Squad PIN *</label>
                    <input
                      required
                      maxLength={4}
                      value={joinPin}
                      onChange={(e) => setJoinPin(e.target.value.toUpperCase())}
                      placeholder="7A9X"
                      className="forest-input mt-1 w-full rounded-xl border-amber-400/40 px-4 py-3 font-mono text-base font-bold uppercase tracking-[0.28em] text-amber-300"
                    />
                  </div>
                  {error && (
                    <div className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/10 p-3 text-xs font-medium text-rose-200">
                      <AlertCircle size={14} className="mt-0.5 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}
                  <button
                    disabled={busy}
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-amber-400 py-3.5 text-sm font-bold text-[#07120E] transition hover:bg-amber-300 disabled:opacity-40"
                  >
                    {busy && <Loader2 size={15} className="animate-spin" />}
                    Join Squad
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
