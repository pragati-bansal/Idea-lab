import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, ShieldAlert, ArrowRight, Flame } from 'lucide-react';

export default function StoryOverlay({ event, onDismiss }) {
  return (
    <AnimatePresence>
      {event && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040a07]/90 p-6 backdrop-blur-xl"
        >
          {/* Ambient radial glow matching event tone */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                event.tone === 'danger'
                  ? 'radial-gradient(circle at 50% 45%, rgba(244,63,94,0.28), transparent 58%)'
                  : event.tone === 'emerald'
                  ? 'radial-gradient(circle at 50% 45%, rgba(52,211,153,0.25), transparent 58%)'
                  : 'radial-gradient(circle at 50% 45%, rgba(245,185,66,0.28), transparent 58%)',
            }}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -12 }}
            transition={{ type: 'spring', stiffness: 220, damping: 22 }}
            className="relative z-10 w-full max-w-xl text-center"
          >
            <div className="mx-auto mb-6 grid h-20 w-20 place-items-center rounded-3xl border border-amber-300/50 bg-amber-400/15 shadow-[0_0_50px_rgba(245,185,66,0.35)]">
              {event.tone === 'danger' ? (
                <ShieldAlert size={38} className="text-rose-300" />
              ) : event.tone === 'emerald' ? (
                <Flame size={38} className="text-emerald-300" />
              ) : (
                <Sparkles size={38} className="text-amber-300" />
              )}
            </div>

            {event.kicker && (
              <div
                className={`mb-3 text-sm font-bold uppercase tracking-[0.26em] ${
                  event.tone === 'danger'
                    ? 'text-rose-300'
                    : event.tone === 'emerald'
                    ? 'text-emerald-300'
                    : 'text-amber-300'
                }`}
              >
                {event.kicker}
              </div>
            )}

            <h2 className="font-display text-4xl leading-tight text-[#f7f4eb] sm:text-5xl">
              {event.title}
            </h2>
            <p className="mx-auto mt-4 max-w-md text-lg leading-relaxed text-[#b6cbc1]">
              {event.message}
            </p>

            {onDismiss && !event.locked && (
              <button
                onClick={onDismiss}
                className="mt-9 inline-flex items-center gap-2.5 rounded-2xl bg-amber-400 px-8 py-4 text-lg font-bold text-[#050d0a] shadow-[0_12px_36px_rgba(245,185,66,0.35)] transition hover:scale-[1.03] hover:bg-amber-300"
              >
                {event.cta || 'Continue'}
                <ArrowRight size={20} />
              </button>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
