import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence, Reorder } from 'framer-motion';
import {
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  GripVertical,
  Zap,
  ShieldAlert,
  Scale,
  ArrowRightLeft,
  Minus,
  Plus,
  TrendingUp,
  TrendingDown,
  Clock,
  Pause,
  Play,
  Sparkles,
  Lock,
} from 'lucide-react';
import { buildEmpathySim, computeMeters, avgScore, groundHackFor } from '../utils/empathySim';
import { DOMAINS, PAIN, generateHmw } from '../data';
import { sfx } from '../utils/sound';
import { SparkBurst } from './Effects';

const EASE = [0.22, 1, 0.36, 1];
const STAGES = [
  { id: 0, label: '01  First Instinct' },
  { id: 1, label: '02  Plot Twist' },
  { id: 2, label: '03  Empathy Profile' },
];
const TOTAL_POINTS = 10;
const METER_META = [
  { key: 'safety', label: 'Safety' },
  { key: 'trust', label: 'Trust' },
  { key: 'speed', label: 'Speed' },
  { key: 'budget', label: 'Budget' },
];

function playStyleOf(move, finalScore) {
  if (move === 'swap') return finalScore >= 65 ? 'Pivot Pro' : 'Bold Rethinker';
  if (move === 'adjust') return finalScore >= 68 ? 'Smart Balancer' : 'Team Negotiator';
  return finalScore >= 60 ? 'Steady Planner' : 'Risk Taker';
}

export default function EmpathySim({ s, set, session, authUser }) {
  const group = DOMAINS.find((d) => d.name === s.domain)?.group || 'Infrastructure';
  const sim = useMemo(
    () => buildEmpathySim(s.domain, s.sub, group, s.custom),
    [s.domain, s.sub, group, s.custom]
  );

  const activeTopicKey = sim.topicKey;
  const prof = s.empathyProfile?.topicKey === activeTopicKey ? s.empathyProfile : {};
  const votes = Array.isArray(s.empathyTeamVotes)
    ? s.empathyTeamVotes.filter((v) => v?.topicKey === activeTopicKey)
    : [];

  useEffect(() => {
    const staleProf = s.empathyProfile && Object.keys(s.empathyProfile).length > 0 && s.empathyProfile.topicKey !== activeTopicKey;
    const staleVotes = Array.isArray(s.empathyTeamVotes) && s.empathyTeamVotes.some((v) => v?.topicKey !== activeTopicKey);
    if (staleProf || staleVotes) {
      set({ empathyProfile: {}, empathyTeamVotes: [], picks: [], priorityTag: null, pain: '', hmw: '', hmwEdited: false });
    }
  }, [activeTopicKey]);

  const actorId = session?.member?.id || authUser?.email || 'me';
  const actorName = session?.member?.student_name || authUser?.name || s.team || 'You';
  const actorInitial = (actorName || 'Y').trim().charAt(0).toUpperCase();
  const isTeam = session?.role === 'student';

  const [stage, setStage] = useState(() => (prof.completed ? 2 : prof.initialPick ? 1 : 0));
  const [shakeKey, setShakeKey] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [clock, setClock] = useState(30);
  const [clockOn, setClockOn] = useState(true);

  useEffect(() => {
    if (stage >= 2 || !clockOn || clock <= 0) return;
    const t = setInterval(() => setClock((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [stage, clockOn, clock]);

  useEffect(() => {
    if (stage < 2) setClock(30);
  }, [stage]);

  // Stage 1 working state
  const seedPoints = useMemo(() => {
    if (sim.format !== 'split') return {};
    const ids = sim.needs.map((n) => n.id);
    if (prof.initialPoints && ids.every((id) => typeof prof.initialPoints[id] === 'number')) return prof.initialPoints;
    return { [ids[0]]: 5, [ids[1]]: 3, [ids[2]]: 2 };
  }, [sim, prof.initialPoints]);

  const [points, setPoints] = useState(seedPoints);
  const [revisedPoints, setRevisedPoints] = useState(() => prof.finalPoints || seedPoints);

  const [choiceId, setChoiceId] = useState(prof.choiceId || null);
  const [revisedChoiceId, setRevisedChoiceId] = useState(prof.finalChoiceId || prof.choiceId || null);

  const [ranked, setRanked] = useState(() => {
    if (sim.format !== 'check') return [];
    if (Array.isArray(prof.rankedIds) && prof.rankedIds.length === sim.items.length) {
      const m = prof.rankedIds.map((id) => sim.items.find((x) => x.id === id)).filter(Boolean);
      if (m.length === sim.items.length) return m;
    }
    return sim.items;
  });
  const [revisedRanked, setRevisedRanked] = useState(() => {
    if (sim.format !== 'check') return [];
    if (Array.isArray(prof.finalRankedIds) && prof.finalRankedIds.length === sim.items.length) {
      const m = prof.finalRankedIds.map((id) => sim.items.find((x) => x.id === id)).filter(Boolean);
      if (m.length === sim.items.length) return m;
    }
    return ranked;
  });

  const [whyStage1, setWhyStage1] = useState(prof.whyStage1 || '');
  const [move, setMove] = useState(prof.move || null); // 'stick' | 'adjust' | 'swap'
  const [whyStage2, setWhyStage2] = useState(prof.whyStage2 || '');
  const [teamNote, setTeamNote] = useState(prof.teamNote || '');

  const ptsUsed = (map) => Object.values(map).reduce((a, v) => a + (Number(v) || 0), 0);
  const remaining = TOTAL_POINTS - ptsUsed(points);
  const revisedRemaining = TOTAL_POINTS - ptsUsed(revisedPoints);

  const bumpPoint = (id, delta, target = 'stage1') => {
    const src = target === 'stage1' ? points : revisedPoints;
    const setter = target === 'stage1' ? setPoints : setRevisedPoints;
    const used = ptsUsed(src);
    const cur = src[id] || 0;
    if (cur + delta < 0 || (delta > 0 && used >= TOTAL_POINTS)) return;
    sfx.click(s.sound);
    setter({ ...src, [id]: cur + delta });
  };

  const describeSplit = (map) => sim.needs.map((n) => `${n.role} (${map[n.id] ?? 0})`).join(' · ');

  const saveTeamVote = (pickKey, pickLabel) => {
    if (!isTeam) return;
    set({
      empathyTeamVotes: [
        ...votes.filter((v) => v.actorId !== actorId),
        { actorId, name: actorName, initial: actorInitial, pickKey, pickLabel, topicKey: activeTopicKey },
      ],
    });
  };

  const buildStage1 = () => {
    if (sim.format === 'split') {
      const sorted = [...sim.needs].sort((a, b) => (points[b.id] || 0) - (points[a.id] || 0));
      const topNeed = sorted[0];
      const lowNeed = sorted[sorted.length - 1];
      return {
        topicKey: activeTopicKey,
        format: 'split',
        formatLabel: sim.meta.label,
        initialPick: `${topNeed.role} (${points[topNeed.id]} pts)`,
        initialSummary: describeSplit(points),
        initialPoints: { ...points },
        favoredId: topNeed.id,
        favoredLabel: `${topNeed.role} (${points[topNeed.id]} pts)`,
        squeezedId: lowNeed.id,
        squeezedLabel: `${lowNeed.role} (${points[lowNeed.id]} pts)`,
        twistSpeaker: lowNeed.role,
        twistHeadline: lowNeed.twistHeadline || `${lowNeed.role} pushed back`,
        twistText: lowNeed.twist,
        twistHit: lowNeed.twistHit || { safety: -18, trust: -14 },
        reactions: lowNeed.reactions || {},
        blindSpot: lowNeed.twist,
        primaryTag: topNeed.tag,
        blindTag: lowNeed.tag,
        whyStage1: whyStage1.trim(),
      };
    }

    if (sim.format === 'triage') {
      const ch = sim.choices.find((c) => c.id === choiceId) || sim.choices[0];
      return {
        topicKey: activeTopicKey,
        format: 'triage',
        formatLabel: sim.meta.label,
        choiceId: ch.id,
        initialPick: ch.label,
        initialSummary: ch.label,
        favoredLabel: ch.favored,
        squeezedLabel: ch.ignored,
        twistSpeaker: 'What actually happened',
        twistHeadline: ch.twistHeadline || 'Surprise fallout',
        twistText: ch.twist,
        twistHit: ch.twistHit || { safety: -18, trust: -16 },
        reactions: ch.reactions || {},
        blindSpot: ch.twist,
        primaryTag: ch.tag,
        blindTag: ch.twistTag,
        whyStage1: whyStage1.trim(),
      };
    }

    const topItem = ranked[0] || sim.items[0];
    const bottomItem = ranked[ranked.length - 1] || sim.items[2];
    return {
      topicKey: activeTopicKey,
      format: 'check',
      formatLabel: sim.meta.label,
      rankedIds: ranked.map((x) => x.id),
      initialPick: `#1 ${topItem.label}`,
      initialSummary: ranked.map((x, i) => `#${i + 1} ${x.label}`).join(' · '),
      favoredLabel: topItem.label,
      squeezedLabel: bottomItem.label,
      twistSpeaker: 'What you put last',
      twistHeadline: bottomItem.flipHeadline || 'Hidden dealbreaker',
      twistText: bottomItem.flip,
      twistHit: bottomItem.twistHit || { trust: -18, speed: -14 },
      reactions: bottomItem.reactions || {},
      blindSpot: bottomItem.flip,
      primaryTag: topItem.tag,
      blindTag: bottomItem.tag,
      whyStage1: whyStage1.trim(),
    };
  };

  const s1 = prof.initialPick ? prof : buildStage1();

  // Live meters across every stage (Stage 1 -> Twist Hit -> Live Recovery!)
  const stage1Meters = useMemo(
    () => computeMeters({ sim, points: s1.initialPoints || points, choiceId: s1.choiceId || choiceId, ranked: ranked }),
    [sim, s1.initialPoints, points, s1.choiceId, choiceId, ranked]
  );

  const postTwistMeters = useMemo(
    () => computeMeters({ sim, points: s1.initialPoints || points, choiceId: s1.choiceId || choiceId, ranked, twistHit: s1.twistHit }),
    [sim, s1.initialPoints, points, s1.choiceId, choiceId, ranked, s1.twistHit]
  );

  const recoveryBonus = (mType) => {
    const hit = s1.twistHit || {};
    if (mType === 'swap') {
      // Recover ~95% of twist damage + bonus empathy boost
      return {
        speed: Math.round(Math.abs(Math.min(0, hit.speed || 0)) * 0.95) + 6,
        safety: Math.round(Math.abs(Math.min(0, hit.safety || 0)) * 0.95) + 6,
        trust: Math.round(Math.abs(Math.min(0, hit.trust || 0)) * 0.95) + 8,
        budget: Math.round(Math.abs(Math.min(0, hit.budget || 0)) * 0.95) + 4,
      };
    }
    if (mType === 'adjust') {
      // Recover ~65% of twist damage with balanced lift
      return {
        speed: Math.round(Math.abs(Math.min(0, hit.speed || 0)) * 0.65) + 4,
        safety: Math.round(Math.abs(Math.min(0, hit.safety || 0)) * 0.65) + 4,
        trust: Math.round(Math.abs(Math.min(0, hit.trust || 0)) * 0.65) + 6,
        budget: Math.round(Math.abs(Math.min(0, hit.budget || 0)) * 0.65) + 4,
      };
    }
    // 'stick' — twist keeps hurting slightly
    return { speed: -2, safety: -4, trust: -6, budget: 0 };
  };

  const liveMeters = useMemo(() => {
    if (stage === 0) return stage1Meters;
    if (!move) return postTwistMeters;
    if (sim.format === 'split' && move === 'adjust') {
      return computeMeters({ sim, points: revisedPoints, twistHit: s1.twistHit, recovery: recoveryBonus('adjust') });
    }
    if (sim.format === 'triage' && move !== 'stick') {
      return computeMeters({ sim, choiceId: revisedChoiceId || s1.choiceId, twistHit: s1.twistHit, recovery: recoveryBonus(move) });
    }
    if (sim.format === 'check' && move !== 'stick') {
      return computeMeters({ sim, ranked: revisedRanked.length ? revisedRanked : ranked, twistHit: s1.twistHit, recovery: recoveryBonus(move) });
    }
    return computeMeters({ sim, points: s1.initialPoints || points, choiceId: s1.choiceId || choiceId, ranked, twistHit: s1.twistHit, recovery: recoveryBonus(move) });
  }, [stage, move, stage1Meters, postTwistMeters, sim, revisedPoints, revisedChoiceId, revisedRanked, ranked, s1, points, choiceId]);

  const twistScoreBefore = avgScore(stage1Meters);
  const twistScoreHit = avgScore(postTwistMeters);
  const liveScore = avgScore(liveMeters);
  const scoreDiff = liveScore - twistScoreHit;

  const lockStage1 = () => {
    const built = buildStage1();
    if (sim.format === 'split') setRevisedPoints({ ...points });
    if (sim.format === 'triage') setRevisedChoiceId(choiceId);
    if (sim.format === 'check') setRevisedRanked([...ranked]);
    saveTeamVote(built.favoredId || built.choiceId || built.rankedIds?.[0] || 'pick', built.initialPick);
    set({ empathyProfile: { ...prof, ...built, topicKey: activeTopicKey } });
    sfx.warn(s.sound);
    setShakeKey((k) => k + 1);
    setStage(1);
  };

  const getAfterState = (mType) => {
    if (sim.format === 'split') {
      if (mType === 'stick') return { label: s1.initialPick, summary: s1.initialSummary, pts: s1.initialPoints };
      if (mType === 'swap') {
        const ids = sim.needs.map((n) => n.id);
        const lowId = s1.squeezedId;
        const others = ids.filter((id) => id !== lowId);
        const swapped = { [lowId]: 5, [others[0]]: 3, [others[1]]: 2 };
        const lowObj = sim.needs.find((n) => n.id === lowId) || sim.needs[0];
        return { label: `${lowObj.role} (5 pts)`, summary: describeSplit(swapped), pts: swapped };
      }
      const sorted = [...sim.needs].sort((a, b) => (revisedPoints[b.id] || 0) - (revisedPoints[a.id] || 0));
      return { label: `${sorted[0].role} (${revisedPoints[sorted[0].id] || 0} pts)`, summary: describeSplit(revisedPoints), pts: { ...revisedPoints } };
    }
    if (sim.format === 'triage') {
      if (mType === 'stick') return { label: s1.initialPick, summary: s1.initialPick, id: s1.choiceId };
      const altId = mType === 'swap' ? (sim.choices.find((c) => c.id !== s1.choiceId)?.id || s1.choiceId) : (revisedChoiceId || s1.choiceId);
      const ch = sim.choices.find((c) => c.id === altId) || sim.choices[0];
      return { label: ch.label, summary: ch.label, id: ch.id };
    }
    if (mType === 'stick') return { label: s1.initialPick, summary: s1.initialSummary, list: ranked };
    if (mType === 'swap') {
      const next = [...ranked];
      const last = next.pop();
      if (last) next.unshift(last);
      return { label: `#1 ${next[0].label}`, summary: next.map((x, i) => `#${i + 1} ${x.label}`).join(' · '), list: next };
    }
    const base = revisedRanked.length ? revisedRanked : ranked;
    return { label: `#1 ${base[0].label}`, summary: base.map((x, i) => `#${i + 1} ${x.label}`).join(' · '), list: base };
  };

  const selectMove = (mType) => {
    if (mType === 'stick') sfx.warn(s.sound);
    else {
      sfx.chime(s.sound);
      setBurstKey((k) => k + 1);
    }
    setMove(mType);
    if (sim.format === 'split' && mType === 'swap') setRevisedPoints(getAfterState('swap').pts);
    if (sim.format === 'triage' && mType === 'swap') {
      const alt = sim.choices.find((c) => c.id !== s1.choiceId);
      if (alt) setRevisedChoiceId(alt.id);
    }
    if (sim.format === 'check' && mType === 'swap') {
      const next = [...ranked];
      const last = next.pop();
      if (last) next.unshift(last);
      setRevisedRanked(next);
    }
  };

  const afterPreview = move ? getAfterState(move) : null;
  const activeReaction = move ? (s1.reactions?.[move] || (move === 'stick' ? '“Still feels like we got left behind.”' : move === 'adjust' ? '“Okay, that balance feels much fairer.”' : '“Huge relief — thanks for actually listening!”')) : '';

  const finishStage2 = () => {
    if (!move) return;
    sfx.chime(s.sound);
    const after = getAfterState(move);
    const moveLabel =
      move === 'stick'
        ? `Stuck with “${s1.initialPick}” (ignored the twist)`
        : move === 'adjust'
        ? `Adjusted balance to “${after.label}”`
        : `Swapped focus to “${after.label}”`;

    const tags = Array.from(
      new Set(move === 'stick' ? [s1.primaryTag, s1.blindTag].filter(Boolean) : [s1.blindTag, s1.primaryTag].filter(Boolean))
    );
    const primaryTag = tags[0] || 'Safety';
    const note = teamNote.trim() || whyStage2.trim() || '';
    const autoHmw = generateHmw(s.domain, s.sub, tags, primaryTag, s.chaos);
    const twistIgnored = move === 'stick';
    const finalImpact = liveScore;
    const hack = groundHackFor(s1.twistHeadline, s1.twistText, s1.blindTag);

    set({
      empathyProfile: {
        ...prof,
        ...s1,
        topicKey: activeTopicKey,
        move,
        moveLabel,
        twistIgnored,
        groundHack: hack,
        hackUnlocked: !twistIgnored,
        playStyle: playStyleOf(move, finalImpact),
        impactBefore: twistScoreBefore,
        impactAfterTwist: twistScoreHit,
        impactFinal: finalImpact,
        finalMeters: liveMeters,
        afterPick: after.label,
        afterSummary: after.summary,
        finalPoints: after.pts || prof.finalPoints,
        finalChoiceId: after.id || prof.finalChoiceId,
        finalRankedIds: after.list ? after.list.map((x) => x.id) : prof.finalRankedIds,
        whyStage2: whyStage2.trim(),
        mindsetShift: moveLabel,
        ignoredLabel: s1.squeezedLabel,
        teamNote: note,
        observation: note,
        completed: true,
      },
      picks: tags,
      priorityTag: primaryTag,
      pain: note || s1.blindSpot || PAIN[primaryTag],
      hmw: s.hmwEdited ? s.hmw : autoHmw,
    });
    setStage(2);
  };

  const updateTeamNote = (val) => {
    const clean = val.slice(0, 180);
    setTeamNote(clean);
    const nextProf = { ...(s.empathyProfile?.topicKey === activeTopicKey ? s.empathyProfile : {}), topicKey: activeTopicKey, teamNote: clean, observation: clean, completed: true };
    set({ empathyProfile: nextProf, pain: clean.trim() || nextProf.blindSpot || s.pain });
  };

  const handleReset = () => {
    sfx.click(s.sound);
    setStage(0);
    setChoiceId(null);
    setMove(null);
    setWhyStage1('');
    setWhyStage2('');
    setTeamNote('');
    if (sim.format === 'split') {
      const ids = sim.needs.map((n) => n.id);
      const resetPts = { [ids[0]]: 5, [ids[1]]: 3, [ids[2]]: 2 };
      setPoints(resetPts);
      setRevisedPoints(resetPts);
    }
    if (sim.format === 'check') {
      setRanked(sim.items);
      setRevisedRanked(sim.items);
    }
    set({ empathyProfile: {}, empathyTeamVotes: [], picks: [], priorityTag: null, pain: '', hmw: '', hmwEdited: false });
  };

  const FormatIc = sim.format === 'split' ? Scale : sim.format === 'triage' ? ShieldAlert : ArrowRightLeft;

  return (
    <div className="mx-auto max-w-3xl pb-28">
      {/* Stage Rail + Format Pill */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-3.5">
        <div className="flex items-center gap-6 overflow-x-auto no-scrollbar">
          {STAGES.map((st) => {
            const active = stage === st.id;
            const locked = (st.id === 1 && !prof.initialPick) || (st.id === 2 && !prof.completed);
            return (
              <button
                key={st.id}
                disabled={locked}
                onClick={() => { sfx.click(s.sound); setStage(st.id); }}
                className={`relative whitespace-nowrap pb-1 text-xs font-medium uppercase tracking-[0.12em] transition disabled:cursor-default disabled:opacity-35 ${
                  active ? 'text-tx' : 'text-mut/75 hover:text-tx'
                }`}
              >
                {st.label}
                {active && (
                  <motion.span
                    layoutId="sim-stage-rail"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-acc"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-[11px] text-mut">
          {stage < 2 && (
            <button
              onClick={() => setClockOn((o) => !o)}
              title="Pause or resume team debate clock"
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] transition ${
                clock === 0
                  ? 'border-red-400/50 bg-red-500/15 text-red-300'
                  : clock <= 8
                  ? 'animate-pulse border-amber-400/60 bg-amber-500/15 text-amber-300'
                  : 'border-white/10 text-mut hover:text-tx'
              }`}
            >
              <Clock size={10} />
              <span>0:{String(clock).padStart(2, '0')}</span>
              {clockOn ? <Pause size={9} /> : <Play size={9} />}
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 text-acc/90">
            <FormatIc size={12} />
            {sim.meta.label}
          </span>
          {(prof.initialPick || stage > 0) && (
            <button onClick={handleReset} className="inline-flex items-center gap-1 hover:text-tx">
              <RotateCcw size={11} />
              Replay
            </button>
          )}
        </div>
      </div>

      {/* LIVE PERSISTENT IMPACT SCOREBOARD (physically reacts to EVERY move & Plot Twist!) */}
      <motion.div
        key={`meters-${stage}-${shakeKey}`}
        animate={stage === 1 && !move ? { x: [0, -6, 6, -3, 3, 0] } : { x: 0 }}
        transition={{ duration: 0.4 }}
        className="mb-8 grid grid-cols-2 gap-x-6 gap-y-3 border-b border-white/[0.08] pb-5 sm:grid-cols-5 sm:items-center"
      >
        {METER_META.map(({ key, label }) => {
          const val = liveMeters[key];
          const hitDelta = stage === 1 && !move ? (s1.twistHit?.[key] || 0) : 0;
          const col = val >= 68 ? '#10B981' : val >= 44 ? '#F59E0B' : '#EF4444';
          return (
            <div key={key}>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="text-mut">{label}</span>
                <span className="flex items-center gap-1 font-mono font-medium" style={{ color: col }}>
                  {hitDelta < 0 && (
                    <motion.span initial={{ scale: 1.3 }} animate={{ scale: 1 }} className="text-[10px] text-red-400">
                      {hitDelta}
                    </motion.span>
                  )}
                  {val}
                </span>
              </div>
              <div className="h-[4px] overflow-hidden rounded-full bg-white/10">
                <motion.div
                  animate={{ width: `${val}%`, backgroundColor: col }}
                  transition={{ type: 'spring', stiffness: 200, damping: 22 }}
                  className="h-full rounded-full"
                />
              </div>
            </div>
          );
        })}

        <div className="col-span-2 flex items-baseline justify-between border-t border-white/[0.06] pt-2 sm:col-span-1 sm:flex-col sm:items-end sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
          <span className="text-[10px] uppercase tracking-[0.14em] text-mut">Score</span>
          <span className="font-display tabular-nums text-2xl leading-none text-tx">
            {liveScore}
            <span className="ml-1 text-[11px] font-sans text-mut">/100</span>
          </span>
        </div>
      </motion.div>

      <AnimatePresence mode="wait">
        {/* ==================== STAGE 1: FIRST INSTINCT ==================== */}
        {stage === 0 && (
          <motion.section
            key="stage-1"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            <div className="mb-2 text-[11px] uppercase tracking-[0.16em] text-acc">
              {sim.domain} · {sim.sub}
            </div>
            <h1 className="font-display text-3xl leading-[1.16] sm:text-4xl">{sim.prompt}</h1>

            {/* --- SPLIT 10 POINTS --- */}
            {sim.format === 'split' && (
              <div className="mt-8 space-y-5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-mut">Points left</span>
                  <span className={`font-mono text-sm font-semibold ${remaining === 0 ? 'text-emerald-400' : 'text-acc'}`}>
                    {remaining} / {TOTAL_POINTS}
                  </span>
                </div>

                {sim.needs.map((n) => {
                  const val = points[n.id] || 0;
                  const nVotes = votes.filter((v) => v.pickKey === n.id);
                  return (
                    <div key={n.id} className="border-b border-white/[0.08] pb-4">
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-base font-medium text-tx">{n.role}</span>
                            {isTeam && nVotes.length > 0 && (
                              <span className="flex -space-x-1">
                                {nVotes.slice(0, 4).map((v) => (
                                  <span key={v.actorId} title={`${v.name}: ${v.pickLabel}`} className="grid h-4 w-4 place-items-center rounded-full bg-acc/20 text-[9px] font-semibold text-acc">
                                    {v.initial}
                                  </span>
                                ))}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-mut">{n.goal}</p>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <button onClick={() => bumpPoint(n.id, -1, 'stage1')} disabled={val <= 0} className="grid h-8 w-8 place-items-center rounded-full border border-white/15 text-tx transition hover:border-acc/60 disabled:opacity-25">
                            <Minus size={13} />
                          </button>
                          <span className="font-display tabular-nums w-6 text-center text-2xl text-acc">{val}</span>
                          <button onClick={() => bumpPoint(n.id, 1, 'stage1')} disabled={remaining <= 0} className="grid h-8 w-8 place-items-center rounded-full border border-white/15 text-tx transition hover:border-acc/60 disabled:opacity-25">
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                      <div className="mt-2.5 h-[3px] overflow-hidden rounded-full bg-white/10">
                        <motion.div animate={{ width: `${(val / TOTAL_POINTS) * 100}%` }} transition={{ type: 'spring', stiffness: 260, damping: 28 }} className="h-full rounded-full bg-acc" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* --- RUSH-HOUR CALL --- */}
            {sim.format === 'triage' && (
              <div className="mt-8 divide-y divide-white/[0.08] border-y border-white/[0.08]">
                {sim.choices.map((ch) => {
                  const on = choiceId === ch.id;
                  return (
                    <motion.button
                      key={ch.id}
                      whileHover={{ x: 4 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => { sfx.snap(s.sound); setChoiceId(ch.id); }}
                      className="flex w-full items-center justify-between gap-4 py-5 text-left"
                    >
                      <div>
                        <div className={`flex items-center gap-2.5 text-lg font-medium ${on ? 'text-acc' : 'text-tx/85'}`}>
                          <span className={`h-2.5 w-2.5 rounded-full transition ${on ? 'bg-acc shadow-[0_0_12px_#F59E0B]' : 'bg-white/20'}`} />
                          {ch.label}
                        </div>
                        <p className="mt-1 pl-5 text-xs text-mut">
                          Helps {ch.favored} · Tougher on {ch.ignored}
                        </p>
                      </div>
                      <span className={`text-xs ${on ? 'font-medium text-acc' : 'text-mut/50'}`}>{on ? 'Picked' : ch.tag}</span>
                    </motion.button>
                  );
                })}
              </div>
            )}

            {/* --- ASSUMPTION CHECK (Drag to Rank) --- */}
            {sim.format === 'check' && (
              <div className="mt-8">
                <Reorder.Group axis="y" values={ranked} onReorder={setRanked} className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
                  {ranked.map((item, idx) => (
                    <Reorder.Item key={item.id} value={item} onDragEnd={() => sfx.click(s.sound)} className="flex cursor-grab items-center justify-between gap-4 py-4 active:cursor-grabbing">
                      <div className="flex items-center gap-4">
                        <GripVertical size={16} className="shrink-0 text-mut/50" />
                        <span className={`font-display tabular-nums text-2xl ${idx === 0 ? 'text-acc' : 'text-mut/60'}`}>{idx + 1}</span>
                        <div>
                          <div className="text-base font-medium text-tx">{item.label}</div>
                          <div className="text-xs text-mut">{item.hint}</div>
                        </div>
                      </div>
                      <span className="text-[11px] uppercase tracking-wider text-mut/70">{idx === 0 ? 'Top pick' : idx === ranked.length - 1 ? 'Last' : '2nd'}</span>
                    </Reorder.Item>
                  ))}
                </Reorder.Group>
              </div>
            )}

            <input
              value={whyStage1}
              onChange={(e) => setWhyStage1(e.target.value.slice(0, 140))}
              placeholder="Why did your team pick this? (1 quick line)"
              className="mt-6 w-full border-b border-white/20 bg-transparent pb-2.5 text-sm text-tx outline-none transition placeholder:text-mut/55 focus:border-acc"
            />

            <div className="mt-7 flex items-center justify-between gap-4">
              <span className="text-xs text-mut">
                {sim.format === 'split'
                  ? remaining === 0 ? 'All 10 points placed!' : `Place ${remaining} more point${remaining === 1 ? '' : 's'}.`
                  : sim.format === 'check'
                  ? 'Drag rows to rank #1 → #3.'
                  : 'Pick one option to see what breaks.'}
              </span>
              <button
                disabled={(sim.format === 'split' && remaining !== 0) || (sim.format === 'triage' && !choiceId)}
                onClick={lockStage1}
                className="inline-flex items-center gap-2 rounded-full bg-acc px-6 py-2.5 text-sm font-medium text-ink transition hover:brightness-110 disabled:opacity-35"
              >
                Drop the Twist
                <Zap size={14} />
              </button>
            </div>
          </motion.section>
        )}

        {/* ==================== STAGE 2: PLOT TWIST (REAL IMPACT!) ==================== */}
        {stage === 1 && (
          <motion.section
            key="stage-2"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.34, ease: EASE }}
          >
            {/* Punchy Twist Alert Pill + Exact Score Crash */}
            <div className="mb-3 flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400/45 bg-red-500/15 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-red-300">
                <Zap size={12} />
                Twist hit: {s1.twistHeadline}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-mono text-red-300">
                <TrendingDown size={13} />
                {twistScoreBefore} → {twistScoreHit}
              </span>
            </div>

            <blockquote className="font-display max-w-2xl text-2xl leading-[1.3] text-tx sm:text-3xl md:text-[34px]">
              “{s1.twistText}”
            </blockquote>
            <p className="mt-2 text-xs uppercase tracking-[0.14em] text-mut">— {s1.twistSpeaker}</p>

            {/* 3 Choices that visibly recover or keep crashing the live meters */}
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {[
                { id: 'stick', t: 'Stick with your plan', d: 'Ignore the twist & keep going.', tag: 'Risky' },
                { id: 'adjust', t: 'Adjust the split', d: 'Balance both sides right now.', tag: 'Recover' },
                { id: 'swap', t: 'Swap your focus', d: 'Put this overlooked need #1.', tag: 'Full pivot' },
              ].map((opt) => {
                const on = move === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => selectMove(opt.id)}
                    className={`rounded-2xl border px-4 py-4 text-left transition ${
                      on
                        ? opt.id === 'stick'
                          ? 'border-red-400/60 bg-red-500/10'
                          : 'border-acc bg-acc/[0.1]'
                        : 'border-white/[0.1] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-sm font-medium ${on ? (opt.id === 'stick' ? 'text-red-300' : 'text-acc') : 'text-tx'}`}>{opt.t}</span>
                    </div>
                    <p className="mt-1 text-xs text-mut">{opt.d}</p>
                  </button>
                );
              })}
            </div>

            {/* Live Reaction Quote + Score Recovery Banner */}
            <AnimatePresence mode="wait">
              {move && (
                <motion.div
                  key={move}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className={`relative mt-6 flex flex-wrap items-center justify-between gap-3 border-l-2 py-1 pl-4 ${
                    move === 'stick' ? 'border-red-400' : 'border-emerald-400'
                  }`}
                >
                  {move !== 'stick' && burstKey > 0 && <SparkBurst triggerKey={burstKey} />}
                  <div>
                    <div className={`flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] ${move === 'stick' ? 'text-red-300' : 'text-emerald-400'}`}>
                      <span>{s1.twistSpeaker}</span>
                      <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[9px]">
                        {move === 'stick' ? 'Still ignored' : move === 'adjust' ? 'Balanced' : 'Saved!'}
                      </span>
                    </div>
                    <p className="font-display mt-0.5 text-base italic text-tx">{activeReaction}</p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-xs font-semibold ${
                      scoreDiff >= 0 ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'
                    }`}
                  >
                    {scoreDiff >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                    {scoreDiff >= 0 ? `+${scoreDiff} pts` : `${scoreDiff} pts`}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Live tweak panel for "Adjust the split" */}
            <AnimatePresence>
              {move === 'adjust' && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                  <div className="mt-5 border-y border-white/[0.08] py-4">
                    {sim.format === 'split' && (
                      <div className="space-y-3">
                        <div className="flex justify-between text-xs text-mut">
                          <span>Re-split your 10 points</span>
                          <span className={revisedRemaining === 0 ? 'text-emerald-400' : 'text-acc'}>{revisedRemaining} left</span>
                        </div>
                        {sim.needs.map((n) => (
                          <div key={n.id} className="flex items-center justify-between text-sm">
                            <span className="text-tx/90">{n.role}</span>
                            <div className="flex items-center gap-2">
                              <button onClick={() => bumpPoint(n.id, -1, 'stage2')} className="grid h-7 w-7 place-items-center rounded-full border border-white/15"><Minus size={12} /></button>
                              <span className="w-5 text-center font-mono text-acc">{revisedPoints[n.id] || 0}</span>
                              <button onClick={() => bumpPoint(n.id, 1, 'stage2')} disabled={revisedRemaining <= 0} className="grid h-7 w-7 place-items-center rounded-full border border-white/15 disabled:opacity-25"><Plus size={12} /></button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {sim.format === 'triage' && (
                      <div className="flex flex-wrap gap-2">
                        {sim.choices.map((ch) => (
                          <button
                            key={ch.id}
                            onClick={() => { sfx.click(s.sound); setRevisedChoiceId(ch.id); }}
                            className={`rounded-full px-4 py-1.5 text-xs transition ${revisedChoiceId === ch.id ? 'bg-acc font-medium text-ink' : 'border border-white/15 text-tx/80 hover:border-acc/40'}`}
                          >
                            {ch.label}
                          </button>
                        ))}
                      </div>
                    )}
                    {sim.format === 'check' && (
                      <Reorder.Group axis="y" values={revisedRanked} onReorder={setRevisedRanked} className="space-y-2">
                        {revisedRanked.map((item, idx) => (
                          <Reorder.Item key={item.id} value={item} className="flex cursor-grab items-center gap-3 py-1.5 text-sm text-tx/90">
                            <GripVertical size={14} className="text-mut/50" />
                            <span className="font-mono text-xs text-acc">#{idx + 1}</span>
                            <span>{item.label}</span>
                          </Reorder.Item>
                        ))}
                      </Reorder.Group>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Before vs After strip */}
            {afterPreview && (
              <div className="mt-6 grid gap-3 border-y border-white/[0.08] py-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.16em] text-mut">Before twist</div>
                  <div className="mt-0.5 text-sm text-tx/80">{s1.initialPick}</div>
                </div>
                <ArrowRight size={14} className="hidden text-acc sm:block" />
                <div>
                  <div className="text-[10px] uppercase tracking-[0.16em] text-acc">After twist</div>
                  <div className="mt-0.5 text-sm font-medium text-tx">{afterPreview.label}</div>
                </div>
              </div>
            )}

            {move && (
              <input
                value={whyStage2}
                onChange={(e) => setWhyStage2(e.target.value.slice(0, 160))}
                placeholder="One quick line: why did your team choose that?"
                className="mt-5 w-full border-b border-white/20 bg-transparent pb-2.5 text-sm text-tx outline-none transition placeholder:text-mut/55 focus:border-acc"
              />
            )}

            <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
              <button onClick={() => { sfx.click(s.sound); setStage(0); }} className="inline-flex items-center gap-1.5 text-xs text-mut hover:text-tx">
                <ArrowLeft size={13} />
                Back to first pick
              </button>
              <button
                disabled={!move || (sim.format === 'split' && move === 'adjust' && revisedRemaining !== 0)}
                onClick={finishStage2}
                className="inline-flex items-center gap-2 rounded-full bg-acc px-6 py-2.5 text-sm font-medium text-ink transition hover:brightness-110 disabled:opacity-35"
              >
                See Empathy Profile
                <ArrowRight size={15} />
              </button>
            </div>
          </motion.section>
        )}

        {/* ==================== STAGE 3: EMPATHY PROFILE ==================== */}
        {stage === 2 && (
          <motion.section
            key="stage-3"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.34, ease: EASE }}
          >
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-[11px] uppercase tracking-[0.16em] text-acc">
                  {prof.playStyle || 'Team Result'} · {sim.sub}
                </div>
                <h1 className="font-display mt-1 text-3xl leading-[1.15] sm:text-4xl">
                  Your Empathy Profile
                </h1>
              </div>
              {typeof prof.impactFinal === 'number' && (
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-wider text-mut">Your comeback trail</div>
                  <div className="mt-0.5 flex items-center gap-1.5 font-mono text-xs">
                    <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-tx/80">{prof.impactBefore}</span>
                    <span className="text-mut">→</span>
                    <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-red-300">{prof.impactAfterTwist}</span>
                    <span className="text-mut">→</span>
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${prof.twistIgnored ? 'bg-red-500/20 text-red-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                      {prof.impactFinal}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-8 grid gap-x-10 gap-y-7 border-t border-white/[0.1] pt-7 sm:grid-cols-2">
              <div>
                <div className="text-[10px] uppercase tracking-[0.16em] text-mut">What you backed first</div>
                <p className="mt-1.5 text-sm font-medium text-tx">{prof.initialPick}</p>
                {prof.initialSummary && prof.initialSummary !== prof.initialPick && (
                  <p className="mt-1 text-xs text-mut">{prof.initialSummary}</p>
                )}
                {prof.whyStage1 && <p className="mt-1 text-xs italic text-mut/85">“{prof.whyStage1}”</p>}
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-[0.16em] text-amber-400">Who felt the squeeze</div>
                <p className="mt-1.5 text-sm font-medium text-tx">{prof.squeezedLabel}</p>
                <p className="mt-1 text-xs text-mut">This side took the biggest hit in your first pick.</p>
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-[0.16em] text-emerald-400">How your mind changed</div>
                <p className="mt-1.5 text-sm font-medium text-tx">{prof.moveLabel}</p>
                {prof.whyStage2 && <p className="mt-1 text-xs italic text-mut/85">“{prof.whyStage2}”</p>}
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-[0.16em] text-red-300">One thing to watch out for</div>
                <p className="mt-1.5 text-xs leading-relaxed text-tx/90">{prof.blindSpot}</p>
              </div>
            </div>

            {/* Unlocked Ground Hack Card (carries straight into Steps 4, 5, 6, 8 & 10!) */}
            {prof.groundHack && (
              <div
                className={`mt-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-4 ${
                  prof.hackUnlocked
                    ? 'border-acc/45 bg-acc/[0.08]'
                    : 'border-white/10 bg-white/[0.02]'
                }`}
              >
                <div className="flex items-start gap-3">
                  {prof.hackUnlocked ? (
                    <Sparkles size={16} className="mt-0.5 shrink-0 text-acc" />
                  ) : (
                    <Lock size={15} className="mt-0.5 shrink-0 text-mut" />
                  )}
                  <div>
                    <div className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${prof.hackUnlocked ? 'text-acc' : 'text-mut'}`}>
                      {prof.hackUnlocked ? 'Ground Hack Unlocked' : 'Missed Ground Hack (pivot to unlock)'}
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-tx">{prof.groundHack.title}</div>
                    <p className="mt-0.5 text-xs text-mut">{prof.groundHack.desc}</p>
                  </div>
                </div>
                {prof.hackUnlocked && (
                  <button
                    onClick={() => {
                      sfx.snap(s.sound);
                      const line = prof.groundHack.title;
                      updateTeamNote(teamNote ? (teamNote.includes(line) ? teamNote : `${teamNote} + ${line}`) : line);
                    }}
                    className="shrink-0 rounded-full border border-acc/50 px-3.5 py-1.5 text-[11px] font-medium text-acc transition hover:bg-acc hover:text-ink"
                  >
                    + Save in team note
                  </button>
                )}
              </div>
            )}

            <div className="mt-7 border-t border-white/[0.1] pt-6">
              <label className="text-[10px] uppercase tracking-[0.16em] text-acc">
                One quick team note (flows into Steps 4, 6, 8 &amp; 10)
              </label>
              <input
                value={teamNote}
                onChange={(e) => updateTeamNote(e.target.value)}
                placeholder="Write one thing your team refuses to forget when building…"
                className="mt-2 w-full border-b border-white/20 bg-transparent pb-3 font-display text-xl text-tx outline-none transition placeholder:font-sans placeholder:text-sm placeholder:text-mut/55 focus:border-acc sm:text-2xl"
              />
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
              <button onClick={() => { sfx.click(s.sound); setStage(1); }} className="inline-flex items-center gap-1.5 text-xs text-mut hover:text-tx">
                <ArrowLeft size={13} />
                Revisit plot twist
              </button>
              <span className="text-[11px] text-mut/75">
                {prof.twistIgnored
                  ? 'Warning carried forward: Step 4 & Step 8 will test the twist you skipped.'
                  : 'Connected: Steps 4, 6, 8 & 10 now reflect your team’s pivot.'}
              </span>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
