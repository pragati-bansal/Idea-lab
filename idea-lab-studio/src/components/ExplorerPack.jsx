import { motion, AnimatePresence } from 'framer-motion';
import { X, Sparkles, KeyRound, Eye, Backpack, Users, Copy, Check } from 'lucide-react';
import { useState } from 'react';
import { getTraitMeta, SURVIVAL_ITEMS } from '../utils/gameEngine';

export default function ExplorerPack({ open, onClose, ws, isTeam, session }) {
  const [copied, setCopied] = useState(false);
  const trait = getTraitMeta(ws.persona?.trait);
  const gear = (ws.survival?.picked || [])
    .map((id) => SURVIVAL_ITEMS.find((it) => it.id === id))
    .filter(Boolean);

  const truths = [];
  if (ws.client?.empathy?.hiddenTruth?.trim()) {
    truths.push({ label: 'Whispering Ridge Truth', text: ws.client.empathy.hiddenTruth });
  }
  if (ws.organiser?.empathy?.hiddenTruth?.trim()) {
    truths.push({ label: 'Swapped Challenge Truth', text: ws.organiser.empathy.hiddenTruth });
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-emerald-200/20 bg-[#071510]/95 p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-5">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-2xl border border-amber-400/40 bg-amber-400/15 text-amber-300">
                  <Backpack size={22} />
                </span>
                <div>
                  <h2 className="font-display text-2xl text-[#f7f4eb]">Explorer’s Pack</h2>
                  <p className="text-sm text-[#b6cbc1]">Identity, relics &amp; discoveries</p>
                </div>
              </div>
              <button
                onClick={onClose}
                aria-label="Close backpack"
                className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/[0.05] text-[#f7f4eb] hover:border-amber-300/60"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mt-6 space-y-6">
              {/* Identity Card */}
              <div className="rounded-3xl border border-amber-400/35 bg-gradient-to-br from-[#0e261d] to-[#1a2214] p-5">
                <div className="flex items-center gap-4">
                  <span
                    className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-white/20 bg-[#050d0a] text-2xl shadow-lg"
                    style={{ color: trait.color }}
                  >
                    {trait.symbol}
                  </span>
                  <div>
                    <div className="font-mono text-xs font-bold uppercase tracking-widest text-amber-300">
                      Explorer Identity
                    </div>
                    <div className="font-display mt-0.5 text-2xl text-[#f7f4eb]">
                      {ws.persona?.title || 'Unclaimed Explorer'}
                    </div>
                    <p className="mt-0.5 text-sm text-[#b6cbc1]">{trait.desc}</p>
                  </div>
                </div>
              </div>

              {/* Relics: Sparks & Vault Keys */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-amber-400/35 bg-amber-400/10 p-4 text-center">
                  <Sparkles size={24} className="mx-auto text-amber-300" />
                  <div className="font-display tabular-nums mt-2 text-3xl text-amber-200">
                    {ws.sparks || 0}
                  </div>
                  <div className="mt-1 text-xs font-bold uppercase tracking-wider text-amber-200/80">
                    Sparks
                  </div>
                </div>
                <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-4 text-center">
                  <KeyRound size={24} className="mx-auto text-emerald-300" />
                  <div className="font-display tabular-nums mt-2 text-3xl text-emerald-200">
                    {ws.vaultKeys || 0}
                  </div>
                  <div className="mt-1 text-xs font-bold uppercase tracking-wider text-emerald-200/80">
                    Vault Keys
                  </div>
                </div>
              </div>

              {/* Survival Gear */}
              <div>
                <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-emerald-300">
                  Packed Survival Gear ({gear.length}/5)
                </h3>
                {gear.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-white/15 p-4 text-sm text-[#b6cbc1]">
                    Complete Trailhead Camp to fill your pack.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {gear.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3"
                      >
                        <span className="text-base font-medium text-[#f7f4eb]">{item.name}</span>
                        <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-200">
                          {item.tag}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Discovered Hidden Truths */}
              {truths.length > 0 && (
                <div>
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-300">
                    <Eye size={16} />
                    Uncovered Truths ({truths.length})
                  </h3>
                  <div className="space-y-2.5">
                    {truths.map((t) => (
                      <div key={t.label} className="rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] p-4">
                        <div className="text-xs font-bold uppercase tracking-wider text-amber-300">{t.label}</div>
                        <p className="mt-1 text-base leading-relaxed text-[#f7f4eb]">{t.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Squad Details (Only in Team Mode) */}
              {isTeam && session?.group && (
                <div className="border-t border-white/10 pt-5">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#b6cbc1]">
                      <Users size={16} className="text-emerald-300" />
                      {session.group.name}
                    </span>
                    <button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(
                            `Join "${session.group.name}" on Gridwork\nRoom: ${session.room?.code}\nPIN: ${session.group.join_pin}`
                          );
                          setCopied(true);
                          setTimeout(() => setCopied(false), 1800);
                        } catch { /* ignore */ }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-1.5 text-xs font-bold text-amber-200"
                    >
                      {copied ? <Check size={13} /> : <Copy size={13} />}
                      {copied ? 'Copied' : 'Copy Invite'}
                    </button>
                  </div>
                  <div className="mb-3 grid grid-cols-2 gap-2 text-center font-mono text-sm">
                    <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 py-2">
                      <div className="text-[11px] text-emerald-300">ROOM</div>
                      <div className="font-bold tracking-widest text-[#f7f4eb]">{session.room?.code}</div>
                    </div>
                    <div className="rounded-xl border border-amber-400/25 bg-amber-400/10 py-2">
                      <div className="text-[11px] text-amber-300">PIN</div>
                      <div className="font-bold tracking-widest text-[#f7f4eb]">{session.group.join_pin}</div>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {(session.group.members || []).map((m) => (
                      <div key={m.id} className="flex justify-between rounded-xl bg-white/[0.04] px-3.5 py-2 text-sm">
                        <span className="text-[#f7f4eb]">{m.student_name}</span>
                        <span className="text-xs font-semibold text-amber-300">{m.is_leader ? 'Lead' : ''}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
