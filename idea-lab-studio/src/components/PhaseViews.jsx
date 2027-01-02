import { useState, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  X,
  Check,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Loader2,
  Printer,
  Box,
  Layers,
  AlertCircle,
  Sparkles,
  KeyRound,
  ShieldAlert,
  Mountain,
  ArrowRight,
  ArrowLeft,
  Flame,
  ScrollText,
} from 'lucide-react';
import { DOMAINS, GROUPS, resolveCatalog } from '../data';
import {
  PERSONALITY_TRAITS,
  getTraitMeta,
  buildPersonaTitle,
  SURVIVAL_ITEMS,
  SURVIVAL_LIMIT,
  scoreSurvivalPick,
  GM_TWIST_MAP,
} from '../utils/gameEngine';
import EmpathyMap from './EmpathyMap';
import FigmaEmbed from './FigmaEmbed';

const Prototype3D = lazy(() => import('./Prototype3D'));

const inputCls =
  'forest-input w-full rounded-2xl px-5 py-3.5 text-base placeholder:text-[#b6cbc1]/45 sm:text-lg';

function BeatDots({ total, current }) {
  return (
    <div className="mb-6 flex items-center justify-center gap-2">
      {Array.from({ length: total }).map((_, idx) => (
        <span
          key={idx}
          className={`h-2 rounded-full transition-all duration-300 ${
            idx === current
              ? 'w-9 bg-amber-400 shadow-[0_0_12px_rgba(245,185,66,0.7)]'
              : idx < current
              ? 'w-4 bg-emerald-400/75'
              : 'w-2 bg-white/20'
          }`}
        />
      ))}
    </div>
  );
}

function BeatFooter({ onPrev, prevLabel = 'Back', onNext, nextLabel = 'Continue', nextDisabled = false, accent = 'amber' }) {
  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
      {onPrev ? (
        <button
          type="button"
          onClick={onPrev}
          className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.05] px-6 py-3.5 text-base font-semibold text-[#f7f4eb] transition hover:border-white/35"
        >
          <ArrowLeft size={18} />
          {prevLabel}
        </button>
      ) : (
        <div />
      )}

      {onNext && (
        <button
          type="button"
          disabled={nextDisabled}
          onClick={onNext}
          className={`inline-flex items-center gap-2.5 rounded-2xl px-8 py-4 text-base font-bold transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:scale-100 ${
            accent === 'emerald'
              ? 'bg-emerald-400 text-[#050d0a] shadow-[0_10px_28px_rgba(52,211,153,0.28)] hover:bg-emerald-300'
              : 'bg-amber-400 text-[#050d0a] shadow-[0_10px_28px_rgba(245,185,66,0.3)] hover:bg-amber-300'
          }`}
        >
          {nextLabel}
          <ArrowRight size={19} />
        </button>
      )}
    </div>
  );
}

function BulletEditor({ items = [''], onChange, placeholder, readOnly = false, label }) {
  const list = items.length ? items : [''];
  const updateAt = (idx, val) => {
    const next = [...list];
    next[idx] = val;
    onChange(next);
  };
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">
          {label}
        </span>
        {!readOnly && (
          <button
            type="button"
            onClick={() => onChange([...list, ''])}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-4 py-1.5 text-sm font-bold text-emerald-200 transition hover:bg-emerald-500/25"
          >
            <Plus size={15} />
            Add Line
          </button>
        )}
      </div>
      <div className="space-y-2.5">
        {list.map((txt, idx) =>
          readOnly ? (
            txt.trim() ? (
              <div key={idx} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-3.5 text-base">
                <span className="font-mono text-sm font-bold text-amber-300">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="text-[#f7f4eb]">{txt}</span>
              </div>
            ) : null
          ) : (
            <div key={idx} className="flex items-center gap-3">
              <span className="w-7 shrink-0 text-right font-mono text-sm font-bold text-amber-300/80">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <input
                value={txt}
                onChange={(e) => updateAt(idx, e.target.value)}
                placeholder={placeholder}
                className={inputCls}
              />
              {list.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const next = list.filter((_, i) => i !== idx);
                    onChange(next.length ? next : ['']);
                  }}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/15 text-[#b6cbc1] hover:border-amber-300/50 hover:text-amber-300"
                >
                  <X size={18} />
                </button>
              )}
            </div>
          )
        )}
      </div>
    </div>
  );
}

/* ==================== CHAPTER I: TRAILHEAD CAMP (3 FOCUSED BEATS) ==================== */
export function Phase0Camp({ ws, updateWs, grantReward, locked, defaultName = '', onComplete }) {
  const persona = ws.persona || {};
  const survival = ws.survival || { picked: [], locked: false };
  const picked = survival.picked || [];
  const [beat, setBeat] = useState(survival.locked ? 2 : persona.title ? 1 : 0);
  const [nameInput, setNameInput] = useState(persona.name || defaultName || '');
  const [traitInput, setTraitInput] = useState(persona.trait || 'Curious');

  const traitMeta = getTraitMeta(traitInput);
  const previewTitle = buildPersonaTitle(nameInput || 'Explorer', traitInput);

  const claimPersona = () => {
    const clean = nameInput.trim() || 'Explorer';
    updateWs({
      persona: {
        name: clean,
        trait: traitInput,
        title: buildPersonaTitle(clean, traitInput),
      },
    });
    grantReward?.('persona', 15, 0, `Welcome, ${buildPersonaTitle(clean, traitInput)}! +15 Sparks`);
    setBeat(1);
  };

  const toggleItem = (id) => {
    if (locked || survival.locked) return;
    if (picked.includes(id)) {
      updateWs({ survival: { ...survival, picked: picked.filter((x) => x !== id) } });
    } else if (picked.length < SURVIVAL_LIMIT) {
      updateWs({ survival: { ...survival, picked: [...picked, id] } });
    }
  };

  const lockSurvival = () => {
    if (picked.length !== SURVIVAL_LIMIT) return;
    const res = scoreSurvivalPick(picked);
    updateWs({
      survival: { picked, locked: true, pct: res.pct, verdict: res.verdict },
      maxPhase: Math.max(ws.maxPhase || 0, 1),
    });
    grantReward?.('camp', res.sparks, res.keys, `Pack sealed! +${res.sparks} Sparks & +${res.keys} Vault Key${res.keys > 1 ? 's' : ''}`);
    setBeat(2);
  };

  return (
    <div className="mx-auto max-w-4xl">
      <BeatDots total={3} current={beat} />

      <AnimatePresence mode="wait">
        {beat === 0 && (
          <motion.div
            key="camp-0"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            className="forest-card rounded-[32px] p-7 sm:p-10"
          >
            <div className="text-sm font-bold uppercase tracking-[0.22em] text-amber-300">
              Chapter I · Trailhead Camp
            </div>
            <h1 className="font-display mt-2 text-4xl text-[#f7f4eb] sm:text-5xl">
              Forge your identity
            </h1>
            <p className="mt-3 text-lg text-[#b6cbc1]">
              Every explorer enters the forest under a title. Choose yours.
            </p>

            {/* Live Character Badge */}
            <div className="mt-7 flex items-center gap-5 rounded-3xl border border-amber-400/35 bg-[#050d0a]/65 p-5">
              <span
                className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-white/20 bg-[#0d1f18] text-3xl shadow-lg"
                style={{ color: traitMeta.color }}
              >
                {traitMeta.symbol}
              </span>
              <div>
                <div className="font-display text-3xl text-amber-200">{previewTitle}</div>
                <div className="mt-0.5 text-base text-[#b6cbc1]">{traitMeta.desc}</div>
              </div>
            </div>

            <div className="mt-6">
              <label className="mb-2 block text-sm font-bold uppercase tracking-wider text-emerald-300">
                Your First Name
              </label>
              <input
                disabled={locked}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Pragati, Shaurya, Ananya, Karan..."
                className={inputCls}
              />
            </div>

            <div className="mt-6">
              <label className="mb-3 block text-sm font-bold uppercase tracking-wider text-emerald-300">
                Choose Your Instinct
              </label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {PERSONALITY_TRAITS.map((t) => {
                  const active = traitInput === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={locked}
                      onClick={() => setTraitInput(t.id)}
                      className={`flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                        active
                          ? 'border-amber-300 bg-amber-400/15 shadow-[0_0_24px_rgba(245,185,66,0.18)]'
                          : 'border-white/10 bg-[#050d0a]/55 hover:border-emerald-300/40'
                      }`}
                    >
                      <span className="text-2xl" style={{ color: t.color }}>{t.symbol}</span>
                      <span className="mt-2 text-base font-bold text-[#f7f4eb]">{t.id}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <BeatFooter onNext={claimPersona} nextLabel="Claim Identity" nextDisabled={locked} />
          </motion.div>
        )}

        {beat === 1 && (
          <motion.div
            key="camp-1"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            className="forest-card rounded-[32px] p-7 sm:p-10"
          >
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-sm font-bold uppercase tracking-[0.22em] text-amber-300">
                  Survival Mission
                </div>
                <h1 className="font-display mt-2 text-4xl text-[#f7f4eb] sm:text-5xl">
                  Pack only 5 essentials
                </h1>
                <p className="mt-2 text-lg text-[#b6cbc1]">
                  Dusk is falling fast. Decide together what your squad carries into the pines.
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-5 py-2.5 font-mono text-2xl font-bold text-emerald-300">
                {picked.length} / {SURVIVAL_LIMIT}
              </div>
            </div>

            {/* Visual 5-Slot Pack Indicator */}
            <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {Array.from({ length: SURVIVAL_LIMIT }).map((_, idx) => {
                const id = picked[idx];
                const item = id ? SURVIVAL_ITEMS.find((x) => x.id === id) : null;
                return (
                  <div
                    key={idx}
                    className={`flex min-h-[60px] items-center justify-center rounded-2xl border px-2 py-2 text-center text-xs font-bold sm:text-sm ${
                      item
                        ? 'border-amber-300/70 bg-amber-400/15 text-amber-200'
                        : 'border-dashed border-white/20 bg-[#050d0a]/45 text-[#b6cbc1]/45'
                    }`}
                  >
                    {item ? item.tag : `Slot ${idx + 1}`}
                  </div>
                );
              })}
            </div>

            {/* Big Readable Collectible Gear Cards */}
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {SURVIVAL_ITEMS.map((it) => {
                const on = picked.includes(it.id);
                const full = !on && picked.length >= SURVIVAL_LIMIT;
                return (
                  <button
                    key={it.id}
                    type="button"
                    disabled={locked || survival.locked || full}
                    onClick={() => toggleItem(it.id)}
                    className={`rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed ${
                      on
                        ? 'scale-[1.02] border-amber-300 bg-amber-400/18 text-[#f7f4eb] shadow-[0_0_24px_rgba(245,185,66,0.2)]'
                        : full
                        ? 'border-white/5 bg-[#050d0a]/30 text-[#b6cbc1]/40'
                        : 'border-emerald-300/15 bg-[#050d0a]/60 text-[#f7f4eb] hover:border-emerald-300/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-bold">{it.name}</span>
                      {on && <Check size={18} className="shrink-0 text-amber-300" />}
                    </div>
                    <p className="mt-1 text-sm text-[#b6cbc1]">{it.desc}</p>
                  </button>
                );
              })}
            </div>

            <BeatFooter
              onPrev={() => setBeat(0)}
              onNext={survival.locked ? () => setBeat(2) : lockSurvival}
              nextLabel={survival.locked ? 'See Verdict' : 'Lock 5 Essentials'}
              nextDisabled={locked || (!survival.locked && picked.length !== SURVIVAL_LIMIT)}
            />
          </motion.div>
        )}

        {beat === 2 && (
          <motion.div
            key="camp-2"
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="forest-card rounded-[32px] p-8 text-center sm:p-12"
          >
            <div className="mx-auto mb-5 grid h-20 w-20 place-items-center rounded-3xl border border-emerald-400/50 bg-emerald-500/15 text-emerald-300 shadow-[0_0_40px_rgba(52,211,153,0.3)]">
              <Flame size={40} />
            </div>

            <div className="text-sm font-bold uppercase tracking-[0.22em] text-emerald-300">
              Campfire Cleared
            </div>
            <h1 className="font-display mt-2 text-4xl text-[#f7f4eb] sm:text-5xl">
              {survival.pct}% Survival Readiness
            </h1>
            <p className="mx-auto mt-3 max-w-lg text-lg text-[#b6cbc1]">
              {survival.verdict}
            </p>

            <div className="mx-auto mt-8 flex max-w-md justify-center gap-4">
              <div className="flex-1 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4">
                <Sparkles size={24} className="mx-auto text-amber-300" />
                <div className="font-display mt-1 text-3xl text-amber-200">{ws.sparks}</div>
                <div className="text-xs font-bold uppercase tracking-wider text-amber-200/80">Sparks</div>
              </div>
              <div className="flex-1 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4">
                <KeyRound size={24} className="mx-auto text-emerald-300" />
                <div className="font-display mt-1 text-3xl text-emerald-200">{ws.vaultKeys}</div>
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-200/80">Vault Keys</div>
              </div>
            </div>

            <div className="mt-9 flex flex-wrap justify-center gap-4">
              <button
                onClick={() => setBeat(1)}
                className="rounded-2xl border border-white/15 bg-white/[0.05] px-6 py-4 text-base font-semibold text-[#f7f4eb]"
              >
                View Pack
              </button>
              <button
                onClick={() => onComplete?.()}
                className="inline-flex items-center gap-2.5 rounded-2xl bg-amber-400 px-8 py-4 text-lg font-bold text-[#050d0a] shadow-[0_12px_34px_rgba(245,185,66,0.32)] transition hover:scale-[1.03] hover:bg-amber-300"
              >
                Return to Forest Map
                <ArrowRight size={20} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ==================== CHAPTER II: WHISPERING RIDGE (4 FOCUSED BEATS) ==================== */
export function Phase1Brief({ ws, updateWs, grantReward, unlockSector, unlockAllSectors, locked, onComplete }) {
  const [groupFilter, setGroupFilter] = useState('All');
  const [beat, setBeat] = useState(ws.readyToSwap ? 3 : 0);
  const client = ws.client;
  const ro = locked || ws.readyToSwap;
  const activeDomain = DOMAINS.find((d) => d.name === client.domain);
  const filteredDomains = groupFilter === 'All' ? DOMAINS : DOMAINS.filter((d) => d.group === groupFilter);

  const setClient = (patch) => updateWs({ client: { ...client, ...patch } });
  const filledPointers = client.pointers.filter((p) => p.trim().length > 0).length;
  const canSeal = client.sub.trim().length >= 3 && filledPointers >= 1;

  const sealBrief = () => {
    updateWs({
      readyToSwap: true,
      client: { ...client, submittedAt: new Date().toISOString() },
    });
    grantReward?.('brief', 50, 1, 'Brief sealed! +50 Sparks & +1 Vault Key');
    onComplete?.();
  };

  return (
    <div className="mx-auto max-w-4xl">
      <BeatDots total={4} current={beat} />

      <AnimatePresence mode="wait">
        {beat === 0 && (
          <motion.div
            key="p1-0"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            className="forest-card rounded-[32px] p-7 sm:p-10"
          >
            <div className="text-sm font-bold uppercase tracking-[0.22em] text-amber-300">
              Chapter II · Whispering Ridge
            </div>
            <h1 className="font-display mt-2 text-4xl sm:text-5xl">Choose your crisis</h1>
            <p className="mt-2 text-lg text-[#b6cbc1]">
              Pick the real-world problem your squad wants to put on the lantern table.
            </p>

            {ro ? (
              <div className="mt-7 rounded-3xl border border-emerald-400/35 bg-emerald-500/10 p-6">
                <div className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-300">
                  {client.domain || 'Custom'}
                </div>
                <div className="font-display mt-1 text-3xl text-[#f7f4eb]">{client.sub || '—'}</div>
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap">
                  {['All', ...GROUPS].map((g) => (
                    <button
                      key={g}
                      onClick={() => setGroupFilter(g)}
                      className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                        groupFilter === g
                          ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                          : 'border-white/15 text-[#b6cbc1] hover:text-[#f7f4eb]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredDomains.map((d) => {
                    const on = client.domain === d.name && !client.custom;
                    return (
                      <button
                        key={d.name}
                        onClick={() => setClient({ domain: d.name, sub: '', custom: false })}
                        className={`rounded-2xl border p-4 text-left transition ${
                          on
                            ? 'border-amber-300 bg-amber-400/18 text-[#f7f4eb]'
                            : 'border-emerald-300/15 bg-[#050d0a]/60 text-[#f7f4eb] hover:border-emerald-300/45'
                        }`}
                      >
                        <div className="text-base font-bold">{d.name}</div>
                        <div className="mt-0.5 text-sm text-[#b6cbc1]">{d.group}</div>
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setClient({ domain: 'Custom', custom: true, sub: client.custom ? client.sub : '' })}
                    className={`rounded-2xl border border-dashed p-4 text-left transition ${
                      client.custom
                        ? 'border-amber-300 bg-amber-400/15 text-amber-200'
                        : 'border-emerald-300/35 bg-[#050d0a]/45 text-emerald-300 hover:border-amber-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-base font-bold">
                      <Plus size={18} />
                      Write Your Own
                    </div>
                    <div className="mt-0.5 text-sm text-[#b6cbc1]">Any campus or city issue</div>
                  </button>
                </div>

                {activeDomain && !client.custom && (
                  <div className="rounded-2xl border border-amber-400/25 bg-[#050d0a]/70 p-5">
                    <div className="mb-3 text-sm font-semibold text-amber-200">
                      Pick a specific challenge in {activeDomain.name}:
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {activeDomain.subs.map((sub) => (
                        <button
                          key={sub}
                          onClick={() => setClient({ sub, custom: false })}
                          className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                            client.sub === sub
                              ? 'border-amber-300 bg-amber-400 text-[#050d0a]'
                              : 'border-white/15 bg-white/[0.04] text-[#f7f4eb] hover:border-emerald-300/50'
                          }`}
                        >
                          {sub}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {client.custom && (
                  <input
                    autoFocus
                    value={client.sub}
                    onChange={(e) => setClient({ sub: e.target.value })}
                    placeholder="Describe your challenge clearly in one line..."
                    className={inputCls}
                  />
                )}
              </div>
            )}

            <BeatFooter
              onNext={() => setBeat(1)}
              nextLabel="Describe Brief"
              nextDisabled={!ro && client.sub.trim().length < 3}
            />
          </motion.div>
        )}

        {beat === 1 && (
          <motion.div
            key="p1-1"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            className="forest-card space-y-7 rounded-[32px] p-7 sm:p-10"
          >
            <div>
              <div className="text-sm font-bold uppercase tracking-[0.22em] text-amber-300">
                Your Brief · {client.sub}
              </div>
              <h1 className="font-display mt-2 text-4xl sm:text-5xl">State what must be solved</h1>
            </div>

            <div>
              <label className="mb-2 block font-mono text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">
                In Your Own Words
              </label>
              <textarea
                rows={3}
                disabled={ro}
                value={client.ownWords || ''}
                onChange={(e) => setClient({ ownWords: e.target.value })}
                placeholder="Explain why this problem actually hurts people on the ground..."
                className={inputCls}
              />
            </div>

            <BulletEditor
              label="Essential Requirements (Promises)"
              items={client.pointers}
              onChange={(pointers) => setClient({ pointers })}
              placeholder="e.g. Must work without internet; under ₹1,500"
              readOnly={ro}
            />

            <BeatFooter
              onPrev={() => setBeat(0)}
              onNext={() => setBeat(2)}
              nextLabel="Open Client Vault"
              nextDisabled={!ro && filledPointers < 1}
            />
          </motion.div>
        )}

        {beat === 2 && (
          <motion.div
            key="p1-2"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            className="forest-card space-y-6 rounded-[32px] p-7 sm:p-10"
          >
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-sm font-bold uppercase tracking-[0.22em] text-amber-300">
                  Client Empathy Vault
                </div>
                <h1 className="font-display mt-2 text-4xl sm:text-5xl">Unlock what lies beneath</h1>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 font-mono text-sm font-bold text-emerald-200">
                <KeyRound size={16} />
                {ws.vaultKeys} Vault Key{ws.vaultKeys === 1 ? '' : 's'}
              </div>
            </div>

            <EmpathyMap
              centerLabel="CLIENT"
              value={client.empathy}
              onChange={(empathy) => setClient({ empathy })}
              onUnlockSector={(k, cost) => unlockSector?.('client', k, cost)}
              vaultKeys={ws.vaultKeys}
              unlockAll={unlockAllSectors}
              readOnly={ro}
            />

            <BeatFooter onPrev={() => setBeat(1)} onNext={() => setBeat(3)} nextLabel="Seal the Lantern" />
          </motion.div>
        )}

        {beat === 3 && (
          <motion.div
            key="p1-3"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="forest-card rounded-[32px] p-8 text-center sm:p-12"
          >
            <div className="mx-auto mb-5 grid h-20 w-20 place-items-center rounded-3xl border border-amber-400/50 bg-amber-400/15 text-amber-300 shadow-[0_0_40px_rgba(245,185,66,0.3)]">
              <ScrollText size={38} />
            </div>

            <div className="text-sm font-bold uppercase tracking-[0.22em] text-amber-300">
              {ws.readyToSwap ? 'Lantern Sealed' : 'Ready to Seal?'}
            </div>
            <h1 className="font-display mt-2 text-4xl text-[#f7f4eb] sm:text-5xl">
              {client.sub || 'Your Challenge'}
            </h1>
            <p className="mx-auto mt-3 max-w-lg text-lg text-[#b6cbc1]">
              {ws.readyToSwap
                ? 'Your brief is locked inside the stone lantern. Step back to the map and wait for what stirs in the trees.'
                : `${filledPointers} essential requirement${filledPointers === 1 ? '' : 's'} ready. Once sealed, you cannot edit this brief.`}
            </p>

            <div className="mt-9 flex flex-wrap justify-center gap-4">
              {!ws.readyToSwap && (
                <button
                  onClick={() => setBeat(2)}
                  className="rounded-2xl border border-white/15 bg-white/[0.05] px-6 py-4 text-base font-semibold text-[#f7f4eb]"
                >
                  Review Vault
                </button>
              )}
              {ws.readyToSwap ? (
                <button
                  onClick={() => onComplete?.()}
                  className="inline-flex items-center gap-2.5 rounded-2xl bg-amber-400 px-8 py-4 text-lg font-bold text-[#050d0a] shadow-[0_12px_34px_rgba(245,185,66,0.32)] transition hover:scale-[1.03]"
                >
                  Return to Forest Map
                  <ArrowRight size={20} />
                </button>
              ) : (
                <button
                  disabled={locked || !canSeal}
                  onClick={sealBrief}
                  className="inline-flex items-center gap-2.5 rounded-2xl bg-amber-400 px-8 py-4 text-lg font-bold text-[#050d0a] shadow-[0_12px_34px_rgba(245,185,66,0.32)] transition hover:scale-[1.03] disabled:opacity-35"
                >
                  <Lock size={20} />
                  Seal Brief &amp; Claim Reward
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ==================== CHAPTER III: THE GREAT SWAP (4 FOCUSED BEATS) ==================== */
export function Phase2Solve({
  ws,
  updateWs,
  grantReward,
  unlockSector,
  unlockAllSectors,
  isTeamMode,
  assignedClient,
  activeTwistId,
  locked,
  onComplete,
}) {
  const [beat, setBeat] = useState(0);
  const [showBriefModal, setShowBriefModal] = useState(false);
  const org = ws.organiser;
  const setOrg = (patch) => updateWs({ organiser: { ...org, ...patch } });

  const briefData = isTeamMode ? assignedClient?.client : ws.client;
  const briefTeamName = isTeamMode ? assignedClient?.group_name || 'Assigned Squad' : 'Your Brief (Solo)';
  const twist = activeTwistId ? GM_TWIST_MAP[activeTwistId] : null;

  const finishSolve = () => {
    updateWs({ maxPhase: Math.max(ws.maxPhase || 0, 3) });
    grantReward?.('swap_plan', 40, 1, 'Alternative plan forged! +40 Sparks & +1 Vault Key');
    onComplete?.();
  };

  return (
    <div className="mx-auto max-w-4xl">
      <BeatDots total={4} current={beat} />

      {/* Live Surprise Twist Banner if Game Master triggered one */}
      {twist && (
        <div className="forest-card mb-6 space-y-3 rounded-3xl border border-amber-400/55 bg-amber-500/[0.1] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-300">
              <ShieldAlert size={18} />
              Surprise Twist: {twist.name}
            </span>
            <span className="text-sm font-semibold text-amber-200">+30 Sparks for adapting</span>
          </div>
          <p className="text-base text-[#f7f4eb]">{twist.msg}</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              disabled={locked}
              value={org.twistResponse || ''}
              onChange={(e) => setOrg({ twistResponse: e.target.value })}
              placeholder="How is your squad adapting?"
              className={inputCls}
            />
            <button
              disabled={locked || (org.twistResponse || '').trim().length < 6}
              onClick={() => grantReward?.('twist', 30, 1, 'Twist pivoted! +30 Sparks & +1 Vault Key')}
              className="shrink-0 rounded-2xl bg-amber-400 px-6 py-3.5 text-base font-bold text-[#050d0a] disabled:opacity-35"
            >
              Log Pivot
            </button>
          </div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {beat === 0 && (
          <motion.div
            key="p2-0"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            className="forest-card space-y-6 rounded-[32px] p-7 sm:p-10"
          >
            <div>
              <div className="text-sm font-bold uppercase tracking-[0.22em] text-amber-300">
                Chapter III · The Great Swap
              </div>
              <h1 className="font-display mt-2 text-4xl sm:text-5xl">
                {briefData?.sub || 'Unsealed Brief'}
              </h1>
              <p className="mt-2 text-lg text-[#b6cbc1]">
                Handed to your squad by <b className="text-emerald-300">{briefTeamName}</b>. Read closely before reframing.
              </p>
            </div>

            {briefData?.ownWords && (
              <p className="rounded-2xl border border-white/10 bg-[#050d0a]/60 p-5 text-base leading-relaxed text-[#f7f4eb]">
                {briefData.ownWords}
              </p>
            )}

            {(briefData?.pointers || []).some((p) => p.trim()) && (
              <BulletEditor label="Requirements You Must Honour" items={briefData.pointers} readOnly />
            )}

            <EmpathyMap centerLabel="CLIENT" value={briefData?.empathy} readOnly compact />

            <BeatFooter onNext={() => setBeat(1)} nextLabel="Reframe in Your Words" />
          </motion.div>
        )}

        {beat === 1 && (
          <motion.div
            key="p2-1"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            className="forest-card space-y-7 rounded-[32px] p-7 sm:p-10"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="text-sm font-bold uppercase tracking-[0.22em] text-amber-300">
                  Independent Lens
                </div>
                <h1 className="font-display mt-2 text-4xl sm:text-5xl">See it your own way</h1>
              </div>
              <button
                onClick={() => setShowBriefModal(true)}
                className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-4 py-2 text-sm font-semibold text-emerald-200"
              >
                <Eye size={16} />
                Peek Brief
              </button>
            </div>

            <div>
              <label className="mb-2 block font-mono text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">
                Redefine the Problem
              </label>
              <textarea
                rows={4}
                disabled={locked}
                value={org.understanding}
                onChange={(e) => setOrg({ understanding: e.target.value })}
                placeholder="Without copying the first squad, what do you think is really happening?"
                className={inputCls}
              />
            </div>

            <div>
              <label className="mb-2 block font-mono text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">
                First Bold Concept
              </label>
              <textarea
                rows={3}
                disabled={locked}
                value={org.initialIdea || ''}
                onChange={(e) => setOrg({ initialIdea: e.target.value })}
                placeholder="What is your raw first instinct for solving this?"
                className={inputCls}
              />
            </div>

            <BeatFooter onPrev={() => setBeat(0)} onNext={() => setBeat(2)} nextLabel="Open Organiser Vault" />
          </motion.div>
        )}

        {beat === 2 && (
          <motion.div
            key="p2-2"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            className="forest-card space-y-6 rounded-[32px] p-7 sm:p-10"
          >
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-sm font-bold uppercase tracking-[0.22em] text-amber-300">
                  Organiser Empathy Vault
                </div>
                <h1 className="font-display mt-2 text-4xl sm:text-5xl">Map real constraints</h1>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 font-mono text-sm font-bold text-emerald-200">
                <KeyRound size={16} />
                {ws.vaultKeys} Vault Key{ws.vaultKeys === 1 ? '' : 's'}
              </div>
            </div>

            <EmpathyMap
              centerLabel="ORGANISER"
              value={org.empathy}
              onChange={(empathy) => setOrg({ empathy })}
              onUnlockSector={(k, cost) => unlockSector?.('organiser', k, cost)}
              vaultKeys={ws.vaultKeys}
              unlockAll={unlockAllSectors}
              readOnly={locked}
            />

            <BeatFooter onPrev={() => setBeat(1)} onNext={() => setBeat(3)} nextLabel="Plan Your Solution" />
          </motion.div>
        )}

        {beat === 3 && (
          <motion.div
            key="p2-3"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            className="forest-card space-y-7 rounded-[32px] p-7 sm:p-10"
          >
            <div>
              <div className="text-sm font-bold uppercase tracking-[0.22em] text-amber-300">
                Blueprint Steps
              </div>
              <h1 className="font-display mt-2 text-4xl sm:text-5xl">Your alternative plan</h1>
              <p className="mt-2 text-lg text-[#b6cbc1]">
                List the concrete pieces you are about to build in the Prototype Arena.
              </p>
            </div>

            <BulletEditor
              label="Key Solution Actions"
              items={org.solutionPoints}
              onChange={(solutionPoints) => setOrg({ solutionPoints })}
              placeholder="One sharp feature or step your solution delivers"
              readOnly={locked}
            />

            <BeatFooter
              onPrev={() => setBeat(2)}
              onNext={finishSolve}
              nextLabel="Unlock Prototype Arena"
              nextDisabled={locked || !org.solutionPoints.some((p) => p.trim())}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Peek Brief Modal */}
      <AnimatePresence>
        {showBriefModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowBriefModal(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-5 backdrop-blur-sm"
          >
            <div onClick={(e) => e.stopPropagation()} className="forest-card max-h-[85vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-3xl p-7">
              <div className="flex items-start justify-between gap-4">
                <h3 className="font-display text-2xl text-[#f7f4eb]">{briefData?.sub}</h3>
                <button onClick={() => setShowBriefModal(false)} className="rounded-full border border-white/15 p-2">
                  <X size={18} />
                </button>
              </div>
              {briefData?.ownWords && <p className="text-base text-[#b6cbc1]">{briefData.ownWords}</p>}
              {(briefData?.pointers || []).some((p) => p.trim()) && (
                <BulletEditor label="Original Promises" items={briefData.pointers} readOnly />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ==================== CHAPTER IV: PROTOTYPE ARENA (DEDICATED FORGE) ==================== */
export function Phase3Build({ ws, updateWs, grantReward, locked, onComplete }) {
  const [tab, setTab] = useState('3d');
  const org = ws.organiser;
  const model = org.model3d || {};
  const variant = model.mode3d === 'electrical' ? 'electrical' : 'creativity';
  const catalog = resolveCatalog(model.customParts || [], {});

  const setModelPatch = (patch) => {
    if (locked) return;
    updateWs({ organiser: { ...org, model3d: { ...model, ...patch } } });
  };

  const hasArtifact =
    Boolean(org.figmaUrl?.trim()) ||
    (model.sceneObjects?.length || 0) + (model.elecObjects?.length || 0) > 0;

  const finishBuild = () => {
    grantReward?.('build', 40, 1, 'Prototype forged! +40 Sparks & +1 Vault Key');
    onComplete?.();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="forest-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6 sm:p-7">
        <div>
          <div className="text-sm font-bold uppercase tracking-[0.22em] text-amber-300">
            Chapter IV · Prototype Arena
          </div>
          <h1 className="font-display mt-1 text-3xl text-[#f7f4eb] sm:text-4xl">
            Bring it to life
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="grid grid-cols-2 gap-1 rounded-2xl border border-emerald-300/25 bg-[#050d0a] p-1 text-sm font-bold">
            <button
              onClick={() => setTab('3d')}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 transition ${
                tab === '3d' ? 'bg-amber-400 text-[#050d0a]' : 'text-[#b6cbc1] hover:text-[#f7f4eb]'
              }`}
            >
              <Box size={17} />
              3D Arena
            </button>
            <button
              onClick={() => setTab('figma')}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 transition ${
                tab === 'figma' ? 'bg-amber-400 text-[#050d0a]' : 'text-[#b6cbc1] hover:text-[#f7f4eb]'
              }`}
            >
              <Layers size={17} />
              Figma
            </button>
          </div>

          <button
            disabled={locked}
            onClick={finishBuild}
            className={`inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-base font-bold transition ${
              hasArtifact
                ? 'bg-emerald-400 text-[#050d0a] hover:bg-emerald-300'
                : 'border border-white/15 bg-white/[0.06] text-[#f7f4eb] hover:border-amber-300/50'
            }`}
          >
            Seal Build
            <ArrowRight size={18} />
          </button>
        </div>
      </div>

      {tab === '3d' ? (
        <div className="space-y-4">
          <div className="inline-flex gap-1.5 rounded-full border border-white/15 bg-[#071510]/85 p-1.5 text-sm font-semibold">
            {[
              ['creativity', 'World & Shapes'],
              ['electrical', 'Electrical Parts'],
            ].map(([id, label]) => (
              <button
                key={id}
                onClick={() => setModelPatch({ mode3d: id })}
                className={`rounded-full px-4 py-1.5 transition ${
                  variant === id ? 'bg-emerald-400/25 text-emerald-200' : 'text-[#b6cbc1] hover:text-[#f7f4eb]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <Suspense
            fallback={
              <div className="forest-card grid h-[480px] place-items-center rounded-3xl text-base text-[#b6cbc1]">
                <span className="flex items-center gap-3">
                  <Loader2 size={20} className="animate-spin text-amber-300" />
                  Opening the 3D Arena...
                </span>
              </div>
            }
          >
            <Prototype3D
              key={variant}
              variant={variant}
              s={{ ...model, sound: false, fixes: [], title: ws.client?.sub || '' }}
              set={setModelPatch}
              catalog={catalog}
            />
          </Suspense>
        </div>
      ) : (
        <FigmaEmbed
          url={org.figmaUrl}
          notes={org.figmaNotes}
          onChangeUrl={(figmaUrl) => updateWs({ organiser: { ...org, figmaUrl } })}
          onChangeNotes={(figmaNotes) => updateWs({ organiser: { ...org, figmaNotes } })}
          readOnly={locked}
        />
      )}
    </div>
  );
}

/* ==================== CHAPTER V: ECHO VALLEY (3 FOCUSED BEATS) ==================== */
const STATUS_OPTIONS = [
  { id: 'solved', label: 'Solved', cls: 'bg-emerald-400 text-[#050d0a]' },
  { id: 'partial', label: 'Partial', cls: 'bg-amber-400 text-[#050d0a]' },
  { id: 'missed', label: 'Missed', cls: 'bg-rose-500 text-white' },
];

export function Phase4Review({ ws, updateWs, grantReward, isTeamMode, returnedSolution, locked, onComplete }) {
  const [beat, setBeat] = useState(0);
  const review = ws.review;
  const setReview = (patch) => updateWs({ review: { ...review, ...patch } });
  const solverName = isTeamMode ? returnedSolution?.group_name || 'Solving Squad' : 'Your Solution (Solo)';
  const submission = isTeamMode ? returnedSolution?.organiser || {} : ws.organiser;
  const clientPointers = ws.client.pointers.filter((p) => p.trim().length > 0);
  const solvedCount = clientPointers.filter((_, i) => review.pointerStatus[i] === 'solved').length;

  const completeReview = () => {
    setReview({ completed: true });
    updateWs({ maxPhase: 5 });
    grantReward?.('review', 60, 1, 'Verdict logged! +60 Sparks — The Summit calls!');
    onComplete?.();
  };

  return (
    <div className="mx-auto max-w-4xl">
      <BeatDots total={3} current={beat} />

      <AnimatePresence mode="wait">
        {beat === 0 && (
          <motion.div
            key="p4-0"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            className="forest-card space-y-6 rounded-[32px] p-7 sm:p-10"
          >
            <div>
              <div className="text-sm font-bold uppercase tracking-[0.22em] text-amber-300">
                Chapter V · Echo Valley
              </div>
              <h1 className="font-display mt-2 text-4xl sm:text-5xl">Your challenge returns</h1>
              <p className="mt-2 text-lg text-[#b6cbc1]">
                Built by <b className="text-emerald-300">{solverName}</b> for “{ws.client.sub || '—'}”
              </p>
            </div>

            {submission.understanding && (
              <p className="rounded-2xl border border-white/10 bg-[#050d0a]/60 p-5 text-base leading-relaxed text-[#f7f4eb]">
                {submission.understanding}
              </p>
            )}
            {(submission.solutionPoints || []).some((p) => p.trim()) && (
              <BulletEditor label="What They Proposed" items={submission.solutionPoints} readOnly />
            )}
            <EmpathyMap centerLabel="ORGANISER" value={submission.empathy} readOnly compact />
            {submission.figmaUrl && <FigmaEmbed url={submission.figmaUrl} notes={submission.figmaNotes} readOnly />}

            <BeatFooter onNext={() => setBeat(1)} nextLabel="Judge Every Promise" />
          </motion.div>
        )}

        {beat === 1 && (
          <motion.div
            key="p4-1"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            className="forest-card space-y-6 rounded-[32px] p-7 sm:p-10"
          >
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-sm font-bold uppercase tracking-[0.22em] text-amber-300">
                  The Verdict
                </div>
                <h1 className="font-display mt-2 text-4xl sm:text-5xl">Did it solve the promise?</h1>
              </div>
              {clientPointers.length > 0 && (
                <div className="rounded-2xl border border-amber-400/40 bg-amber-400/15 px-5 py-2 font-mono text-xl font-bold text-amber-200">
                  {solvedCount}/{clientPointers.length} Solved
                </div>
              )}
            </div>

            <div className="space-y-3">
              {clientPointers.map((pt, i) => {
                const cur = review.pointerStatus[i] || '';
                return (
                  <div key={i} className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#050d0a]/60 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-lg font-medium text-[#f7f4eb]">{pt}</span>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {STATUS_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          disabled={locked}
                          onClick={() => setReview({ pointerStatus: { ...review.pointerStatus, [i]: opt.id } })}
                          className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                            cur === opt.id ? opt.cls : 'border border-white/15 text-[#b6cbc1] hover:text-[#f7f4eb]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
              {!clientPointers.length && <p className="text-base text-[#b6cbc1]">No requirements were added in Chapter II.</p>}
            </div>

            <BeatFooter onPrev={() => setBeat(0)} onNext={() => setBeat(2)} nextLabel="Leave Feedback" />
          </motion.div>
        )}

        {beat === 2 && (
          <motion.div
            key="p4-2"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            className="forest-card space-y-7 rounded-[32px] p-7 sm:p-10"
          >
            <div>
              <div className="text-sm font-bold uppercase tracking-[0.22em] text-amber-300">
                Final Notes
              </div>
              <h1 className="font-display mt-2 text-4xl sm:text-5xl">Gaps &amp; honest feedback</h1>
            </div>

            <BulletEditor
              label="Missed Assumptions & Gaps"
              items={review.mistakes}
              onChange={(mistakes) => setReview({ mistakes })}
              placeholder="What assumption broke or what gap still remains?"
              readOnly={locked}
            />

            <div>
              <label className="mb-2 block font-mono text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">
                Feedback for {solverName}
              </label>
              <textarea
                rows={4}
                disabled={locked}
                value={review.feedback}
                onChange={(e) => setReview({ feedback: e.target.value })}
                placeholder="What shone brightly, and what fix matters next?"
                className={inputCls}
              />
            </div>

            <BeatFooter
              onPrev={() => setBeat(1)}
              onNext={completeReview}
              nextLabel="Ignite Summit Trail"
              accent="emerald"
              nextDisabled={locked}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ==================== CHAPTER VI: THE SUMMIT (FINALE) ==================== */
export function Phase5Summit({ ws, updateWs, locked, onComplete }) {
  const summit = ws.summit || {};
  const done = locked || summit.completed;
  const setSummit = (patch) => updateWs({ summit: { ...summit, ...patch } });

  return (
    <div id="summary-sheet" className="mx-auto max-w-4xl space-y-7">
      <div className="forest-card rounded-[32px] border border-amber-400/40 p-8 text-center sm:p-12">
        <div className="mx-auto mb-5 grid h-20 w-20 place-items-center rounded-3xl border border-amber-400/50 bg-amber-400/15 text-amber-300 shadow-[0_0_50px_rgba(245,185,66,0.35)]">
          <Mountain size={42} />
        </div>
        <div className="text-sm font-bold uppercase tracking-[0.24em] text-amber-300">
          Chapter VI · The Summit
        </div>
        <h1 className="font-display mt-2 text-4xl text-[#f7f4eb] sm:text-6xl">
          Above the forest
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-lg text-[#b6cbc1]">
          {ws.persona?.title || 'Explorer Squad'} — stand by what your team discovered, built, and adapted.
        </p>

        <div className="mx-auto mt-8 grid max-w-xl grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-amber-400/35 bg-amber-400/10 p-5">
            <div className="font-display tabular-nums text-4xl text-amber-200">{ws.sparks}</div>
            <div className="mt-1 text-xs font-bold uppercase tracking-wider text-amber-200/80">Sparks</div>
          </div>
          <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-5">
            <div className="font-display tabular-nums text-4xl text-emerald-200">{ws.survival?.pct || 0}%</div>
            <div className="mt-1 text-xs font-bold uppercase tracking-wider text-emerald-200/80">Survival</div>
          </div>
          <div className="rounded-2xl border border-white/20 bg-white/[0.06] p-5">
            <div className="font-display tabular-nums text-4xl text-[#f7f4eb]">
              {(ws.client.empathy?.hiddenTruth ? 1 : 0) + (ws.organiser.empathy?.hiddenTruth ? 1 : 0)}/2
            </div>
            <div className="mt-1 text-xs font-bold uppercase tracking-wider text-[#b6cbc1]">Truths</div>
          </div>
        </div>
      </div>

      <div className="forest-card space-y-6 rounded-[32px] p-7 sm:p-10">
        <div>
          <label className="mb-2 block font-mono text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">
            How Your Solution Evolved
          </label>
          <textarea
            rows={3}
            disabled={done}
            value={summit.evolution || ''}
            onChange={(e) => setSummit({ evolution: e.target.value })}
            placeholder="What changed after perspectives shifted and twists hit?"
            className={inputCls}
          />
        </div>
        <div>
          <label className="mb-2 block font-mono text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">
            Final Summit Defense
          </label>
          <textarea
            rows={3}
            disabled={done}
            value={summit.defense || ''}
            onChange={(e) => setSummit({ defense: e.target.value })}
            placeholder="Why does this solution deserve to exist in the real world?"
            className={inputCls}
          />
        </div>

        <div className="noprint flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-6 py-3.5 text-base font-bold text-emerald-200"
          >
            <Printer size={18} />
            Print / PDF
          </button>

          <div className="flex flex-wrap gap-3">
            <button
              disabled={locked}
              onClick={() => {
                setSummit({ completed: !summit.completed });
                if (!summit.completed) onComplete?.();
              }}
              className={`inline-flex items-center gap-2 rounded-2xl px-8 py-4 text-base font-bold transition ${
                done ? 'border border-emerald-400/45 bg-emerald-500/20 text-emerald-200' : 'bg-amber-400 text-[#050d0a] hover:bg-amber-300'
              }`}
            >
              {done ? <Lock size={18} /> : <Unlock size={18} />}
              {done ? 'Expedition Sealed ✓' : 'Seal Expedition'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
