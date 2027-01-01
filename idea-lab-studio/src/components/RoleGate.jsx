import { motion } from 'framer-motion';
import { GraduationCap, Users, Compass, ArrowRight, Flame } from 'lucide-react';
import Atmosphere from './Atmosphere';

export default function RoleGate({ onPickTeacher, onPickStudent, onSoloPreview }) {
  return (
    <motion.div
      key="role-gate"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45 }}
      className="relative min-h-screen w-full overflow-hidden text-[#f7f4eb]"
    >
      <Atmosphere src="/images/forest-world.jpg" dim={0.44} />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-5xl flex-col justify-between px-6 py-8 sm:px-10 sm:py-10">
        {/* Minimal Title Emblem */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl border border-amber-400/50 bg-[#071510]/80 text-amber-300 backdrop-blur-md">
              <Flame size={22} />
            </span>
            <span className="font-display text-2xl tracking-tight">Gridwork</span>
          </div>
          <button
            onClick={onPickTeacher}
            className="forest-pill inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-[#b6cbc1] transition hover:border-amber-300/60 hover:text-amber-200"
          >
            <GraduationCap size={16} />
            Game Master
          </button>
        </header>

        {/* Centered Atmospheric Hero */}
        <main className="mx-auto my-auto max-w-3xl py-10 text-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-[#071510]/70 px-4 py-1.5 text-sm font-bold uppercase tracking-[0.2em] text-amber-300 backdrop-blur-md">
              A Design Thinking Forest Adventure
            </div>

            <h1 className="font-display text-5xl leading-[1.06] text-[#f7f4eb] drop-shadow-[0_12px_40px_rgba(0,0,0,0.6)] sm:text-6xl lg:text-7xl">
              Step beyond the mist.
            </h1>

            <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-[#d7e6df] sm:text-xl">
              Enter as a squad, face the unknown, uncover hidden truths, and build what actually survives.
            </p>
          </motion.div>

          {/* Primary Student Entry + Subtle Solo / Teacher Actions */}
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.55 }}
            className="mt-10 flex flex-col items-center gap-4"
          >
            <div className="flex w-full max-w-xl flex-col gap-4 sm:flex-row sm:justify-center">
              <button
                onClick={onPickStudent}
                className="group inline-flex flex-1 items-center justify-center gap-3 rounded-2xl bg-amber-400 px-8 py-4 text-lg font-bold text-[#050d0a] shadow-[0_14px_40px_rgba(245,185,66,0.35)] transition hover:scale-[1.02] hover:bg-amber-300"
              >
                <Users size={22} />
                Enter as Squad
                <ArrowRight size={20} className="transition group-hover:translate-x-1" />
              </button>

              <button
                onClick={onSoloPreview}
                className="forest-pill inline-flex flex-1 items-center justify-center gap-2.5 rounded-2xl px-7 py-4 text-lg font-semibold text-[#f7f4eb] transition hover:border-emerald-300/60 hover:text-emerald-200"
              >
                <Compass size={21} className="text-emerald-300" />
                Play Solo
              </button>
            </div>

            <button
              onClick={onPickTeacher}
              className="mt-2 text-sm font-medium text-[#b6cbc1] underline-offset-4 transition hover:text-amber-200 hover:underline"
            >
              Hosting a live workshop? Open Game Master Console →
            </button>
          </motion.div>
        </main>

        <footer className="text-center text-xs font-medium tracking-[0.2em] text-[#b6cbc1]/60 uppercase">
          Every choice leaves a mark in the forest
        </footer>
      </div>
    </motion.div>
  );
}
