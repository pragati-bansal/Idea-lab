import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { ArrowUpRight, AlertCircle, Box, IndianRupee, ShieldCheck, Lightbulb } from 'lucide-react';

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();

function decodeGoogleJwt(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const p = JSON.parse(json);
    if (!p.email) return null;
    return {
      sub: p.sub || p.email,
      email: p.email,
      name: p.name || p.given_name || p.email.split('@')[0],
      picture: p.picture || '',
    };
  } catch {
    return null;
  }
}

const SPECS = [
  { n: '01', label: '3D Prototype Studio', icon: Box, meta: 'Orbit · Explode · Pick & Drop' },
  { n: '02', label: 'Live ₹ Budget', icon: IndianRupee, meta: 'Real component trade-offs' },
  { n: '03', label: 'Field Stress Tests', icon: ShieldCheck, meta: 'Rain · Power cut · No signal' },
];

const EASE = [0.22, 1, 0.36, 1];

export default function LandingGate({ onSuccess }) {
  const btnRef = useRef(null);
  const stageRef = useRef(null);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  // Subtle physical mouse parallax on the right studio stage
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 120, damping: 20 });
  const sy = useSpring(my, { stiffness: 120, damping: 20 });
  const imgX = useTransform(sx, [-0.5, 0.5], [-10, 10]);
  const imgY = useTransform(sy, [-0.5, 0.5], [-8, 8]);
  const cardX = useTransform(sx, [-0.5, 0.5], [14, -14]);
  const cardY = useTransform(sy, [-0.5, 0.5], [10, -10]);

  const onStageMove = (e) => {
    const r = stageRef.current?.getBoundingClientRect();
    if (!r) return;
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };

  const onStageLeave = () => {
    mx.set(0);
    my.set(0);
  };

  useEffect(() => {
    if (!CLIENT_ID) return;
    setError('');
    let tries = 0;
    let timer = null;

    const initGis = () => {
      const g = window.google?.accounts?.id;
      if (!g || !btnRef.current) {
        if (tries++ < 30) {
          timer = setTimeout(initGis, 180);
        } else {
          setError('Google Sign-In script could not load. If you use Brave, turn Shields off for localhost and refresh.');
        }
        return;
      }

      try {
        g.initialize({
          client_id: CLIENT_ID,
          callback: (resp) => {
            const profile = resp?.credential ? decodeGoogleJwt(resp.credential) : null;
            if (!profile) {
              setError('Google returned an unreadable login token. Please try again.');
              return;
            }
            onSuccessRef.current(profile);
          },
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        btnRef.current.innerHTML = '';
        g.renderButton(btnRef.current, {
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          width: 310,
          logo_alignment: 'left',
        });
        setReady(true);
      } catch (e) {
        setError(e?.message || 'Unable to start Google Sign-In.');
      }
    };

    initGis();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  return (
    <motion.div
      key="landing-gate"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.45, ease: EASE }}
      className="relative min-h-screen overflow-hidden bg-[#0E0E10] text-[#F4F3EE]"
    >
      {/* Subtle architectural drafting grid */}
      <div
        className="pointer-events-none fixed inset-0 opacity-60"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />

      {/* Restrained warm amber top wash (editorial, not neon) */}
      <div
        className="pointer-events-none fixed -top-48 left-1/4 h-[520px] w-[720px] rounded-full opacity-[0.09] blur-[140px]"
        style={{ background: '#F59E0B' }}
      />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-7 md:px-10">
        {/* Clean minimal top bar */}
        <motion.header
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          className="flex items-center justify-between border-b border-white/[0.08] pb-5"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-amber-500/35 bg-amber-500/10 text-amber-400">
              <Lightbulb size={17} />
            </span>
            <div className="leading-none">
              <div className="font-display text-lg tracking-tight">IDEA Lab Studio</div>
              <div className="mt-0.5 text-[10px] uppercase tracking-[0.18em] text-[#9A9890]">
                Engineering Workbench
              </div>
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-white/[0.08] bg-[#16161A]/80 px-3.5 py-1.5 text-[11px] text-[#9A9890] sm:flex">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
            </span>
            AICTE · 1st Year Design Studio
          </div>
        </motion.header>

        {/* Main split editorial stage */}
        <div className="grid flex-1 items-center gap-12 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:py-8">
          {/* LEFT: Typography + Real Google Sign-In Gate */}
          <div className="max-w-xl">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1, duration: 0.55, ease: EASE }}
              className="mb-5 inline-flex items-center gap-2 border-l-2 border-amber-500 pl-3 text-[11px] font-medium uppercase tracking-[0.18em] text-amber-400"
            >
              Sign in required to enter
            </motion.div>

            <h1 className="font-display text-[42px] leading-[1.04] tracking-[-0.02em] sm:text-[54px] lg:text-[62px]">
              <motion.span
                initial={{ opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.18, duration: 0.65, ease: EASE }}
                className="block"
              >
                Build the idea
              </motion.span>
              <motion.span
                initial={{ opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.28, duration: 0.65, ease: EASE }}
                className="block text-[#9A9890]"
              >
                before the
              </motion.span>
              <motion.span
                initial={{ opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.38, duration: 0.65, ease: EASE }}
                className="block text-amber-400"
              >
                cardboard.
              </motion.span>
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.48, duration: 0.55, ease: EASE }}
              className="mt-6 max-w-md text-[15px] leading-relaxed text-[#9A9890]"
            >
              A digital engineering table where you tackle real Indian challenges, assemble interactive 3D prototypes, budget in rupees, stress-test against real conditions, and export a faculty-ready pitch.
            </motion.p>

            {/* Sign-in card — directly embedded, zero extra clicks */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.58, duration: 0.55, ease: EASE }}
              className="mt-9 max-w-sm rounded-2xl border border-white/[0.1] bg-[#16161A]/90 p-5 shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
            >
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-medium text-[#F4F3EE]">Workspace Access</span>
                <span className="text-[11px] text-[#9A9890]">Google Account</span>
              </div>

              {CLIENT_ID ? (
                <div className="flex flex-col gap-3">
                  <div ref={btnRef} className="flex min-h-[44px] items-center justify-start" />
                  {!ready && !error && (
                    <div className="text-xs text-[#9A9890]">Connecting to Google Sign-In…</div>
                  )}
                  {error && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-200">
                      <AlertCircle size={14} className="mt-0.5 shrink-0 text-amber-400" />
                      <span>{error}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-200">
                  <AlertCircle size={14} className="mt-0.5 shrink-0 text-amber-400" />
                  <span>
                    Add <code className="text-white">VITE_GOOGLE_CLIENT_ID</code> in <code className="text-white">.env</code> and restart <code className="text-white">npm run dev</code>.
                  </span>
                </div>
              )}

              <p className="mt-3 text-[11px] leading-snug text-[#9A9890]/80">
                Your 3D builds, custom components, and pitch card are saved separately under your account.
              </p>
            </motion.div>
          </div>

          {/* RIGHT: Tactile Animated Drafting Stage */}
          <motion.div
            ref={stageRef}
            onMouseMove={onStageMove}
            onMouseLeave={onStageLeave}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.25, duration: 0.75, ease: EASE }}
            className="relative"
          >
            {/* Architectural corner registration marks */}
            <div className="pointer-events-none absolute -left-3 -top-3 h-6 w-6 border-l border-t border-amber-500/60" />
            <div className="pointer-events-none absolute -bottom-3 -right-3 h-6 w-6 border-b border-r border-amber-500/60" />

            <div className="relative overflow-hidden rounded-3xl border border-white/[0.1] bg-[#141418] shadow-[0_32px_90px_rgba(0,0,0,0.6)]">
              <div className="relative aspect-[4/3] w-full overflow-hidden">
                <motion.img
                  src="/images/hero-lab.jpg"
                  alt="Engineering makerspace desk"
                  style={{ x: imgX, y: imgY, scale: 1.08 }}
                  animate={{ scale: [1.08, 1.13, 1.08] }}
                  transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
                  className="h-full w-full object-cover object-center opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#141418] via-[#141418]/25 to-transparent" />

                {/* Fine drafting line drawing animation */}
                <svg
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  viewBox="0 0 400 300"
                  fill="none"
                >
                  <motion.line
                    x1="28"
                    y1="26"
                    x2="120"
                    y2="26"
                    stroke="rgba(245,158,11,0.55)"
                    strokeWidth="1"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ delay: 0.6, duration: 1.1, ease: EASE }}
                  />
                  <motion.circle
                    cx="296"
                    cy="118"
                    r="28"
                    stroke="rgba(245,158,11,0.45)"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: [0.95, 1.06, 0.95], opacity: 0.75, rotate: 360 }}
                    transition={{
                      scale: { duration: 5, repeat: Infinity, ease: 'easeInOut' },
                      rotate: { duration: 28, repeat: Infinity, ease: 'linear' },
                      opacity: { delay: 0.8, duration: 0.6 },
                    }}
                  />
                  <motion.line
                    x1="296"
                    y1="146"
                    x2="296"
                    y2="210"
                    stroke="rgba(244,243,238,0.35)"
                    strokeWidth="1"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ delay: 0.9, duration: 0.8, ease: EASE }}
                  />
                </svg>

                {/* Floating live-spec readout badge */}
                <motion.div
                  style={{ x: cardX, y: cardY }}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.75, duration: 0.55, ease: EASE }}
                  className="absolute left-5 top-5 rounded-xl border border-white/15 bg-[#0E0E10]/80 px-3.5 py-2 backdrop-blur-md"
                >
                  <div className="text-[10px] uppercase tracking-[0.16em] text-amber-400">Workbench v2</div>
                  <div className="mt-0.5 text-xs font-medium text-[#F4F3EE]">Smart City · Agri · Safety</div>
                </motion.div>

                {/* Bottom floating specs strip */}
                <div className="absolute inset-x-4 bottom-4 grid gap-2 sm:grid-cols-3">
                  {SPECS.map((sp, i) => {
                    const Icon = sp.icon;
                    return (
                      <motion.div
                        key={sp.n}
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.68 + i * 0.1, duration: 0.5, ease: EASE }}
                        whileHover={{ y: -3 }}
                        className="rounded-xl border border-white/[0.1] bg-[#0E0E10]/[0.82] p-3 backdrop-blur-md"
                      >
                        <div className="flex items-center justify-between text-amber-400">
                          <Icon size={14} />
                          <span className="tabular-nums text-[10px] text-[#9A9890]">{sp.n}</span>
                        </div>
                        <div className="mt-2 text-xs font-medium text-[#F4F3EE]">{sp.label}</div>
                        <div className="mt-0.5 text-[10px] text-[#9A9890]">{sp.meta}</div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Quiet editorial footer */}
        <motion.footer
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.85, duration: 0.6 }}
          className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5 text-[11px] uppercase tracking-[0.14em] text-[#9A9890]/80"
        >
          <span>25 National Challenges · 10-Step Workflow</span>
          <span className="inline-flex items-center gap-1">
            Built for real prototyping <ArrowUpRight size={12} className="text-amber-400" />
          </span>
        </motion.footer>
      </div>
    </motion.div>
  );
}
