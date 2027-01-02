import { motion } from 'framer-motion';
import { Lock, Check, ArrowRight, Backpack, LogOut, Flame, Sparkles, Clock } from 'lucide-react';
import { CHECKPOINTS } from '../utils/gameEngine';
import Atmosphere from './Atmosphere';
import ThemeToggle from './ThemeToggle';

export default function ForestMap({
  unlockedPhase = 0,
  completedPhases = [],
  personaTitle = '',
  waitingMessage = '',
  onEnterMission,
  onOpenPack,
  onExit,
  packPing = false,
  timerLabel = '',
}) {
  // Active mission is the highest unlocked mission not yet completed, or the highest unlocked scene
  const activeId = CHECKPOINTS.reduce((acc, cp) => {
    if (cp.id <= unlockedPhase && !completedPhases.includes(cp.id)) {
      return Math.min(acc, cp.id);
    }
    return acc;
  }, unlockedPhase);
  const activeCheckpoint = CHECKPOINTS[Math.min(activeId, unlockedPhase)] || CHECKPOINTS[0];

  // Build glowing trail ONLY up to unlockedPhase (never reveal future path!)
  const visibleCheckpoints = CHECKPOINTS.filter((cp) => cp.id <= unlockedPhase);
  const pathPoints = visibleCheckpoints
    .map((cp, i) => `${i === 0 ? 'M' : 'L'} ${cp.x} ${cp.y}`)
    .join(' ');

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden text-[#f7f4eb]">
      {/* Rich full-screen illustrated forest backdrop */}
      <Atmosphere src="/images/forest-world.jpg" dim={0.34} />

      {/* Ultra-minimal floating top bar — NO stepper, NO tiny clutter */}
      <header className="relative z-20 flex items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl border border-amber-400/50 bg-[#071510]/80 text-amber-300 backdrop-blur-md">
            <Flame size={22} />
          </span>
          <div>
            <div className="font-display text-2xl leading-none text-[#f7f4eb]">Gridwork</div>
            {personaTitle && (
              <div className="mt-1 text-sm font-medium text-amber-200/90">{personaTitle}</div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {timerLabel && (
            <div className="forest-pill inline-flex items-center gap-2 rounded-full px-4 py-2.5 font-mono text-base font-bold text-amber-300">
              <Clock size={17} />
              {timerLabel}
            </div>
          )}
          <ThemeToggle compact />
          <button
            onClick={onOpenPack}
            className="forest-pill relative inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-base font-semibold text-[#f7f4eb] transition hover:border-amber-300/60"
          >
            <Backpack size={18} className="text-amber-300" />
            <span className="hidden sm:inline">Pack</span>
            {packPing && (
              <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_10px_#f5b942]" />
            )}
          </button>
          <button
            onClick={onExit}
            aria-label="Exit expedition"
            className="forest-pill grid h-11 w-11 place-items-center rounded-full text-[#b6cbc1] transition hover:border-rose-400/50 hover:text-rose-200"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      {/* Full-screen Interactive World Map Canvas */}
      <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 pb-6">
        <div className="relative min-h-[380px] w-full flex-1">
          {/* Subtle progressive SVG lantern trail ONLY between unlocked nodes */}
        {visibleCheckpoints.length > 1 && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <path
              d={pathPoints}
              fill="none"
              stroke="rgba(245,185,66,0.22)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            <motion.path
              d={pathPoints}
              fill="none"
              stroke="#f5b942"
              strokeWidth="2.5"
              strokeDasharray="6 6"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.4, ease: 'easeOut' }}
            />
          </svg>
        )}

        {/* Waypoint Nodes — Centered on the exact trail coordinates; labels hang below */}
        {CHECKPOINTS.map((cp) => {
          const isUnlocked = cp.id <= unlockedPhase;
          const isDone = completedPhases.includes(cp.id);
          const isActive = cp.id === activeCheckpoint.id && !waitingMessage;
          const isFarMystery = cp.id > unlockedPhase + 1;

          // Far-future missions are barely visible wisps inside dense fog
          if (isFarMystery) {
            return (
              <div
                key={cp.id}
                aria-hidden="true"
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${cp.x}%`, top: `${cp.y}%` }}
              >
                <div className="h-24 w-24 rounded-full bg-[#06120d]/70 blur-2xl" />
                <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-200/20" />
              </div>
            );
          }

          return (
            <div
              key={cp.id}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${cp.x}%`, top: `${cp.y}%` }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: cp.id * 0.08 }}
              >
                {isUnlocked ? (
                  <button
                    onClick={() => onEnterMission(cp.id)}
                    className="group relative flex items-center justify-center focus:outline-none"
                  >
                    <span
                      className={`grid place-items-center rounded-full border-2 font-display transition duration-300 group-hover:scale-110 ${
                        isActive
                          ? 'stone-pulse h-16 w-16 border-amber-300 bg-[#0d1f15]/95 text-xl text-amber-300 sm:h-20 sm:w-20 sm:text-2xl'
                          : isDone
                          ? 'h-14 w-14 border-emerald-400/80 bg-[#0b231a]/95 text-emerald-300 shadow-[0_0_24px_rgba(52,211,153,0.35)] sm:h-16 sm:w-16'
                          : 'h-14 w-14 border-amber-300/65 bg-[#0d1f15]/90 text-lg text-amber-200 sm:h-16 sm:w-16'
                      }`}
                    >
                      {isDone ? <Check size={24} strokeWidth={2.8} /> : cp.code}
                    </span>

                    <span
                      className={`pointer-events-none absolute left-1/2 top-full mt-2.5 -translate-x-1/2 whitespace-nowrap rounded-full border px-3.5 py-1 text-xs font-bold backdrop-blur-md transition sm:px-4 sm:text-sm ${
                        isActive
                          ? 'border-amber-300/70 bg-[#071510]/90 text-amber-200'
                          : 'border-emerald-300/35 bg-[#071510]/85 text-[#f7f4eb]'
                      }`}
                    >
                      {cp.name}
                    </span>
                  </button>
                ) : (
                  // Immediate next locked mission — veiled mystery silhouette
                  <div className="relative flex items-center justify-center opacity-75">
                    <div className="pointer-events-none absolute -inset-10 rounded-full bg-[#06120e]/75 blur-xl" />
                    <span className="relative grid h-14 w-14 place-items-center rounded-full border border-dashed border-emerald-200/30 bg-[#06120e]/90 text-[#b6cbc1]/65 sm:h-16 sm:w-16">
                      <Lock size={20} />
                    </span>
                    <span className="pointer-events-none absolute left-1/2 top-full mt-2.5 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/10 bg-[#06120e]/85 px-3.5 py-1 text-xs font-semibold tracking-widest text-[#b6cbc1]/70 sm:text-sm">
                      {cp.mysteryTitle}
                    </span>
                  </div>
                )}
              </motion.div>
            </div>
          );
        })}

        {/* Floating Active Mission Entry Card (Below Map Canvas — Never Overlaps Nodes) */}
        </div>
        <div className="relative z-20 mx-auto mt-2 flex w-full justify-center px-1">
          <motion.div
            key={waitingMessage ? 'wait' : activeCheckpoint.id}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            className="forest-card flex w-full max-w-2xl flex-col items-start justify-between gap-4 rounded-3xl p-6 sm:flex-row sm:items-center sm:p-7"
          >
            {waitingMessage ? (
              <div className="flex items-start gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-amber-400/40 bg-amber-400/15 text-amber-300">
                  <Sparkles size={22} />
                </span>
                <div>
                  <div className="text-sm font-bold uppercase tracking-[0.18em] text-amber-300">
                    Something Stirs in the Mist
                  </div>
                  <p className="mt-1 text-base leading-relaxed text-[#f7f4eb] sm:text-lg">
                    {waitingMessage}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <div className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
                    Chapter {activeCheckpoint.code} · {completedPhases.includes(activeCheckpoint.id) ? 'Unlocked' : 'Active Mission'}
                  </div>
                  <h1 className="font-display mt-1 text-3xl text-[#f7f4eb] sm:text-4xl">
                    {activeCheckpoint.name}
                  </h1>
                  <p className="mt-1 text-base text-[#b6cbc1]">{activeCheckpoint.sub}</p>
                </div>

                <button
                  onClick={() => onEnterMission(activeCheckpoint.id)}
                  className="inline-flex shrink-0 items-center gap-2.5 rounded-2xl bg-amber-400 px-7 py-4 text-base font-bold text-[#050d0a] shadow-[0_10px_30px_rgba(245,185,66,0.3)] transition hover:scale-[1.03] hover:bg-amber-300"
                >
                  Enter
                  <ArrowRight size={20} />
                </button>
              </>
            )}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
