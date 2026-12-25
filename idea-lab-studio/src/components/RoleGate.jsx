import { motion } from 'framer-motion';
import { GraduationCap, Users, ArrowRight, Lightbulb, Compass } from 'lucide-react';
import { HAS_SUPABASE } from '../services/classroomService';

const EASE = [0.22, 1, 0.36, 1];

export default function RoleGate({ onPickTeacher, onPickStudent, onSoloPreview }) {
  return (
    <motion.div
      key="role-gate"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -14 }}
      transition={{ duration: 0.4, ease: EASE }}
      className="relative min-h-screen overflow-hidden bg-[#0E0E10] text-[#F4F3EE]"
    >
      {/* Subtle architectural drafting grid */}
      <div
        className="pointer-events-none fixed inset-0 opacity-50"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />
      <div
        className="pointer-events-none fixed -top-44 left-1/2 h-[480px] w-[720px] -translate-x-1/2 rounded-full opacity-[0.08] blur-[140px]"
        style={{ background: '#F59E0B' }}
      />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-8 md:px-10">
        {/* Top bar */}
        <header className="flex items-center justify-between border-b border-white/[0.08] pb-5">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-amber-500/35 bg-amber-500/10 text-amber-400">
              <Lightbulb size={17} />
            </span>
            <div>
              <div className="font-display text-lg leading-none">IDEA Lab Studio</div>
              <div className="mt-1 text-[10px] uppercase tracking-[0.18em] text-[#9A9890]">
                Classroom Workbench
              </div>
            </div>
          </div>

          <span
            className={`rounded-full border px-3 py-1 text-[11px] font-medium ${
              HAS_SUPABASE
                ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
                : 'border-amber-400/25 bg-amber-400/10 text-amber-300'
            }`}
            title={
              HAS_SUPABASE
                ? 'Connected to Supabase for multi-device classroom sync'
                : 'Running in single-browser local mode. Add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY in .env for live sync.'
            }
          >
            {HAS_SUPABASE ? 'Live Sync Ready' : 'Local Preview Mode'}
          </span>
        </header>

        {/* Center Gate */}
        <div className="flex flex-1 flex-col items-center justify-center py-14 text-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.5, ease: EASE }}
            className="mb-4 text-[11px] font-medium uppercase tracking-[0.2em] text-amber-400"
          >
            AICTE IDEA Lab · Live Workshop
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.14, duration: 0.6, ease: EASE }}
            className="font-display max-w-2xl text-4xl leading-[1.08] sm:text-5xl md:text-6xl"
          >
            How would you like to join?
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.22, duration: 0.55, ease: EASE }}
            className="mt-4 max-w-lg text-[15px] leading-relaxed text-[#9A9890]"
          >
            Run a live classroom workshop with isolated team workspaces, real 3D prototyping, and live surprise constraints.
          </motion.p>

          {/* 2 Role Cards */}
          <div className="mt-11 grid w-full max-w-3xl gap-5 sm:grid-cols-2">
            <motion.button
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.28, duration: 0.55, ease: EASE }}
              whileHover={{ y: -5 }}
              whileTap={{ scale: 0.985 }}
              onClick={onPickTeacher}
              className="group flex flex-col rounded-3xl border border-white/[0.1] bg-[#16161A]/90 p-7 text-left transition hover:border-amber-500/60 hover:shadow-[0_24px_60px_rgba(245,158,11,0.1)]"
            >
              <div className="mb-6 flex items-center justify-between">
                <span className="grid h-12 w-12 place-items-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-400 transition group-hover:bg-amber-500 group-hover:text-[#0E0E10]">
                  <GraduationCap size={22} />
                </span>
                <ArrowRight size={18} className="text-[#9A9890] transition group-hover:translate-x-1 group-hover:text-amber-400" />
              </div>
              <div className="font-display text-2xl">Join as Teacher</div>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-[#9A9890]">
                Generate a 6-character room code, monitor every team live, lock rooms, and trigger surprise constraints.
              </p>
              <div className="mt-6 text-[11px] font-medium uppercase tracking-[0.14em] text-amber-400/90">
                Faculty Dashboard →
              </div>
            </motion.button>

            <motion.button
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.36, duration: 0.55, ease: EASE }}
              whileHover={{ y: -5 }}
              whileTap={{ scale: 0.985 }}
              onClick={onPickStudent}
              className="group flex flex-col rounded-3xl border border-white/[0.1] bg-[#16161A]/90 p-7 text-left transition hover:border-amber-500/60 hover:shadow-[0_24px_60px_rgba(245,158,11,0.1)]"
            >
              <div className="mb-6 flex items-center justify-between">
                <span className="grid h-12 w-12 place-items-center rounded-2xl border border-white/15 bg-white/[0.05] text-[#F4F3EE] transition group-hover:bg-amber-500 group-hover:text-[#0E0E10] group-hover:border-amber-500">
                  <Users size={22} />
                </span>
                <ArrowRight size={18} className="text-[#9A9890] transition group-hover:translate-x-1 group-hover:text-amber-400" />
              </div>
              <div className="font-display text-2xl">Join as Student</div>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-[#9A9890]">
                Enter your classroom code to form or join a private team with a 4-character Group PIN and start building.
              </p>
              <div className="mt-6 text-[11px] font-medium uppercase tracking-[0.14em] text-amber-400/90">
                Enter Room Code →
              </div>
            </motion.button>
          </div>

          {/* Subtle Solo Preview Link */}
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            onClick={onSoloPreview}
            className="mt-9 inline-flex items-center gap-2 text-xs text-[#9A9890] underline decoration-white/20 underline-offset-4 transition hover:text-amber-400"
          >
            <Compass size={13} />
            Preview Solo Demo (no room code needed)
          </motion.button>
        </div>

        <footer className="border-t border-white/[0.08] pt-5 text-center text-[11px] text-[#9A9890]/75">
          Strict team isolation · Real 3D Prototyping · Faculty-ready Pitch Cards
        </footer>
      </div>
    </motion.div>
  );
}
