import { KeyRound, Lock, Eye } from 'lucide-react';

const CORE_QUADRANTS = [
  { key: 'says', label: 'SAYS', defaultOpen: true, placeholder: 'Quotes, complaints, or things heard aloud...' },
  { key: 'thinks', label: 'THINKS', defaultOpen: false, cost: 1, placeholder: 'Silent worries or hidden assumptions...' },
  { key: 'does', label: 'DOES', defaultOpen: true, placeholder: 'What people actually do right now...' },
  { key: 'feels', label: 'FEELS', defaultOpen: false, cost: 1, placeholder: 'Urgency, doubt, relief, or frustration...' },
];

const EXTRA_SECTORS = [
  { key: 'pains', label: 'PAINS', cost: 1, placeholder: 'Biggest friction, risk, or cost...' },
  { key: 'gains', label: 'GAINS', cost: 1, placeholder: 'What real relief or a win looks like...' },
];

export default function EmpathyMap({
  centerLabel = 'CLIENT',
  value = {},
  onChange,
  onUnlockSector,
  vaultKeys = 0,
  unlockAll = false,
  readOnly = false,
  compact = false,
}) {
  const unlockedList = Array.isArray(value?.unlocked) ? value.unlocked : ['says', 'does'];
  const isOpen = (key, defaultOpen = false) =>
    readOnly || unlockAll || defaultOpen || unlockedList.includes(key);

  const update = (key, text) => {
    if (readOnly || !onChange) return;
    onChange({
      ...value,
      unlocked: unlockedList,
      [key]: text,
    });
  };

  const tryUnlock = (key, cost = 1) => {
    if (readOnly || !onUnlockSector) return;
    onUnlockSector(key, cost);
  };

  const renderCell = (s, borderCls = '') => {
    const open = isOpen(s.key, s.defaultOpen);
    return (
      <div
        key={s.key}
        className={`flex flex-col ${compact ? 'min-h-[120px] p-4' : 'min-h-[188px] p-6'} ${borderCls}`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">
            {s.label}
          </span>
          {!open && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
              <Lock size={11} />
              {s.cost || 1} Key
            </span>
          )}
        </div>

        {!open ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-amber-400/35 bg-amber-400/[0.05] p-4 text-center">
            <Lock size={22} className="text-amber-300/85" />
            <p className="text-sm font-medium text-[#b6cbc1]">Sealed Vault Sector</p>
            <button
              type="button"
              disabled={vaultKeys < (s.cost || 1)}
              onClick={() => tryUnlock(s.key, s.cost || 1)}
              className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-4 py-2 text-sm font-bold text-[#050d0a] transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <KeyRound size={14} />
              {vaultKeys < (s.cost || 1) ? `Need ${s.cost || 1} Key` : `Unlock · ${s.cost || 1} Key`}
            </button>
          </div>
        ) : readOnly ? (
          <p className="whitespace-pre-wrap text-base leading-relaxed text-[#f7f4eb]/95">
            {value?.[s.key]?.trim() || <span className="text-[#b6cbc1]/45">—</span>}
          </p>
        ) : (
          <textarea
            rows={compact ? 3 : 4}
            value={value?.[s.key] || ''}
            onChange={(e) => update(s.key, e.target.value)}
            placeholder={s.placeholder}
            className="w-full flex-1 resize-none bg-transparent text-base leading-relaxed text-[#f7f4eb] outline-none placeholder:text-[#b6cbc1]/45"
          />
        )}
      </div>
    );
  };

  const truthOpen =
    readOnly ||
    unlockAll ||
    unlockedList.includes('hiddenTruth') ||
    (unlockedList.includes('pains') && unlockedList.includes('gains'));

  return (
    <div className="space-y-4">
      {/* Classic 4-Quadrant Grid with Centered Circle */}
      <div className="forest-card relative overflow-hidden rounded-[28px]">
        <div className="grid grid-cols-1 sm:grid-cols-2">
          {CORE_QUADRANTS.map((q, idx) =>
            renderCell(
              q,
              [
                `border-b border-emerald-200/15 sm:border-r ${compact ? 'sm:pr-14 sm:pb-10' : 'sm:pr-16 sm:pb-14'}`,
                `border-b border-emerald-200/15 ${compact ? 'sm:pl-14 sm:pb-10' : 'sm:pl-16 sm:pb-14'}`,
                `border-b border-emerald-200/15 sm:border-b-0 sm:border-r ${compact ? 'sm:pr-14 sm:pt-10' : 'sm:pr-16 sm:pt-14'}`,
                `${compact ? 'sm:pl-14 sm:pt-10' : 'sm:pl-16 sm:pt-14'}`,
              ][idx]
            )
          )}
        </div>

        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-amber-300/80 bg-[#050d0a] text-center font-mono font-bold uppercase tracking-[0.14em] text-amber-300 shadow-[0_0_32px_rgba(245,185,66,0.3)] sm:flex ${
            compact ? 'h-20 w-20 text-[10px]' : 'h-24 w-24 text-xs'
          }`}
        >
          {centerLabel}
        </div>

        <div className="border-t border-emerald-200/15 bg-[#050d0a]/85 py-2 text-center font-mono text-xs font-bold uppercase tracking-[0.2em] text-amber-300 sm:hidden">
          {centerLabel}
        </div>
      </div>

      {/* Vault Sectors: Pains & Gains */}
      <div className="forest-card grid overflow-hidden rounded-[26px] sm:grid-cols-2">
        {EXTRA_SECTORS.map((s, idx) =>
          renderCell(s, idx === 0 ? 'border-b border-emerald-200/15 sm:border-b-0 sm:border-r' : '')
        )}
      </div>

      {/* Final Secret Sector: The Hidden Truth */}
      <div className="forest-card rounded-[26px] border border-amber-400/35 bg-gradient-to-r from-[#0b2118]/90 via-[#122a20]/90 to-[#1f2412]/90 p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
            <Eye size={16} />
            The Hidden Truth
          </span>
          {!truthOpen && (
            <span className="text-xs font-medium text-[#b6cbc1]">
              Unlock Pains + Gains (or spend 1 Key)
            </span>
          )}
        </div>

        {!truthOpen ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed border-amber-400/40 bg-[#050d0a]/60 px-5 py-4">
            <span className="text-base text-[#b6cbc1]">
              Expose the real assumption hiding beneath the surface.
            </span>
            <button
              type="button"
              disabled={vaultKeys < 1}
              onClick={() => tryUnlock('hiddenTruth', 1)}
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-amber-400 px-5 py-2.5 text-sm font-bold text-[#050d0a] transition hover:bg-amber-300 disabled:opacity-35"
            >
              <KeyRound size={14} />
              Unlock Vault · 1 Key
            </button>
          </div>
        ) : readOnly ? (
          <p className="text-base font-medium leading-relaxed text-amber-100">
            {value?.hiddenTruth?.trim() || <span className="text-[#b6cbc1]/45">—</span>}
          </p>
        ) : (
          <textarea
            rows={2}
            value={value?.hiddenTruth || ''}
            onChange={(e) => update('hiddenTruth', e.target.value)}
            placeholder="What was the real hidden truth nobody noticed at first?"
            className="forest-input w-full resize-none rounded-2xl px-5 py-3.5 text-base placeholder:text-[#b6cbc1]/45"
          />
        )}
      </div>
    </div>
  );
}
