const GOLD_FLIES = [
  { l: '8%', t: '24%', s: 6, d: 0 },
  { l: '19%', t: '68%', s: 5, d: 1.4 },
  { l: '34%', t: '38%', s: 4, d: 2.8 },
  { l: '52%', t: '76%', s: 6, d: 0.7 },
  { l: '67%', t: '28%', s: 5, d: 3.1 },
  { l: '83%', t: '58%', s: 6, d: 1.9 },
  { l: '91%', t: '22%', s: 4, d: 4.2 },
];

const EMERALD_FLIES = [
  { l: '14%', t: '52%', s: 5, d: 1.1 },
  { l: '42%', t: '22%', s: 4, d: 2.5 },
  { l: '61%', t: '64%', s: 5, d: 0.5 },
  { l: '77%', t: '40%', s: 4, d: 3.7 },
  { l: '88%', t: '78%', s: 5, d: 2.0 },
];

export default function Atmosphere({ src = '/images/forest-world.jpg', dim = 0.52, fog = true, flies = true }) {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[var(--bg)]">
      {/* Painterly Forest Environment Art */}
      <img
        src={src}
        alt=""
        className="atmosphere-img bg-breathe h-full w-full object-cover object-center opacity-95"
      />

      {/* Cinematic Vignette & Contrast Veil (Dark Night vs Sunlit Morning Mist) */}
      <div
        className="atmosphere-veil absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 85% 75% at 50% 42%, rgba(5,13,10,${Math.max(0.18, dim - 0.28)}) 0%, rgba(4,10,8,${Math.min(0.92, dim + 0.28)}) 100%), linear-gradient(180deg, rgba(4,11,8,0.52) 0%, rgba(4,11,8,${dim - 0.12}) 45%, rgba(4,10,8,0.88) 100%)`,
        }}
      />

      {/* Atmospheric Drifting Fog Banks */}
      {fog && (
        <>
          <div className="fog-layer-a absolute -inset-x-[15%] bottom-[-10%] h-[58%]" />
          <div className="fog-layer-b absolute -inset-x-[18%] bottom-[-6%] h-[48%]" />
        </>
      )}

      {/* Subtle Floating Fireflies */}
      {flies && (
        <div className="absolute inset-0">
          {GOLD_FLIES.map((f, i) => (
            <span
              key={`g-${i}`}
              className="firefly absolute rounded-full bg-amber-300"
              style={{ left: f.l, top: f.t, width: f.s, height: f.s, animationDelay: `${f.d}s` }}
            />
          ))}
          {EMERALD_FLIES.map((f, i) => (
            <span
              key={`e-${i}`}
              className="firefly-emerald absolute rounded-full bg-emerald-300"
              style={{ left: f.l, top: f.t, width: f.s, height: f.s, animationDelay: `${f.d}s` }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
