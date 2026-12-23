import { motion } from 'framer-motion';
import { Sparkles, Cpu } from 'lucide-react';
import { HAS_GEMINI_KEY } from '../services/aiMentor';

const SPARKS = [
  { x: -64, y: -48, c: '#F59E0B', s: 7 },
  { x: -32, y: -72, c: '#10B981', s: 5 },
  { x: 0, y: -82, c: '#FBBF24', s: 8 },
  { x: 36, y: -70, c: '#38BDF8', s: 5 },
  { x: 68, y: -44, c: '#F59E0B', s: 7 },
  { x: 74, y: 8, c: '#10B981', s: 6 },
  { x: -74, y: 10, c: '#38BDF8', s: 6 },
  { x: -46, y: 46, c: '#FBBF24', s: 5 },
  { x: 48, y: 44, c: '#F59E0B', s: 5 },
];

export function SparkBurst({ triggerKey }) {
  return (
    <div key={triggerKey} className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
      {SPARKS.map((p, i) => (
        <motion.span
          key={i}
          className="absolute block rounded-full"
          style={{ width: p.s, height: p.s, backgroundColor: p.c }}
          initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
          animate={{ x: p.x, y: p.y, scale: [0, 1.2, 0.2], opacity: [1, 1, 0] }}
          transition={{ duration: 0.9, ease: 'easeOut', delay: i * 0.025 }}
        />
      ))}
    </div>
  );
}

export function ComplexityDots({ level }) {
  return (
    <div className="flex items-center gap-1" title={`Complexity: ${level}/3`}>
      {[1, 2, 3].map((i) => (
        <span
          key={i}
          className={`h-1.5 w-1.5 rounded-full ${i <= level ? 'bg-acc' : 'bg-white/15'}`}
        />
      ))}
    </div>
  );
}

export function AiBadge({ source, compact = false }) {
  const isGemini = source ? source === 'gemini' : HAS_GEMINI_KEY;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium ${
        isGemini
          ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
          : 'border-amber-400/25 bg-amber-400/10 text-amber-300'
      }`}
      title={
        isGemini
          ? 'Connected to Google Gemini API via VITE_GEMINI_API_KEY'
          : 'No Gemini API key detected. Add VITE_GEMINI_API_KEY in .env and restart npm run dev.'
      }
    >
      {isGemini ? <Sparkles size={11} /> : <Cpu size={11} />}
      {compact ? (isGemini ? 'Gemini' : 'No API Key') : isGemini ? 'Gemini Live' : 'Gemini Key Missing'}
    </span>
  );
}

export function ScoreBar({ label, value, color = '#F59E0B' }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-mut">{label}</span>
        <span className="tabular-nums font-medium text-tx">{value}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
          initial={{ width: 0 }}
          animate={{ width: `${value}%` }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
        />
      </div>
    </div>
  );
}

export function AmbientBackdrop() {
  return (
    <div className="noprint pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="ambient-orb-a absolute -left-32 -top-24 h-[400px] w-[400px] rounded-full bg-amber-500/10 blur-[120px]" />
      <div className="ambient-orb-b absolute -right-24 top-1/3 h-[340px] w-[340px] rounded-full bg-emerald-500/[0.06] blur-[120px]" />
    </div>
  );
}

export function SpotlightHandlers() {
  return {
    onMouseMove: (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
      e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
    },
  };
}

export function VisualBanner({ src, alt, eyebrow, title, subtitle, compact = false, children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className={`relative overflow-hidden rounded-3xl border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.45)] ${
        compact ? 'min-h-[150px]' : 'min-h-[250px] md:min-h-[290px]'
      }`}
    >
      <motion.img
        src={src}
        alt={alt}
        initial={{ scale: 1.06 }}
        animate={{ scale: 1 }}
        transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div className="hero-mask absolute inset-0" />
      <div className={`relative z-10 flex h-full flex-col justify-end ${compact ? 'p-5 md:p-6' : 'p-6 md:p-9'}`}>
        {eyebrow && (
          <div className="mb-2 inline-flex w-fit items-center gap-2 rounded-full border border-acc/35 bg-ink/60 px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-acc backdrop-blur-md">
            {eyebrow}
          </div>
        )}
        <h2 className={`font-display max-w-2xl leading-[1.1] ${compact ? 'text-2xl md:text-3xl' : 'text-3xl md:text-5xl'}`}>
          {title}
        </h2>
        {subtitle && <p className="mt-2.5 max-w-xl text-sm text-tx/80 md:text-base">{subtitle}</p>}
        {children && <div className="mt-5 flex flex-wrap items-center gap-3">{children}</div>}
      </div>
    </motion.div>
  );
}
