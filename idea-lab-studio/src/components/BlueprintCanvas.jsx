import { useEffect, useMemo, useRef, useState } from 'react';
import * as L from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  STUDIO_ROLES,
  ROLE_META,
  NODE_W,
  NODE_H,
  roleOf,
  telemetryOf,
  autoLayoutNodes,
  defaultWiresFor,
  pruneOrphanState,
  analyzeGraph,
} from '../utils/blueprintGraph';
import { matchPartToReqs } from '../data';
import { sfx } from '../utils/sound';

const inr = (v) => '₹' + (Number(v) || 0).toLocaleString('en-IN');

const RoleIcon = ({ role, size = 14, color }) => {
  const n = ROLE_META[role]?.icon || 'Box';
  const C = L[n] || L.Box;
  return <C size={size} color={color} />;
};

function bezierPath(x1, y1, x2, y2) {
  const dx = Math.max(54, Math.abs(x2 - x1) * 0.5);
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

function bezierMid(x1, y1, x2, y2) {
  const dx = Math.max(54, Math.abs(x2 - x1) * 0.5);
  const t = 0.5;
  const cx1 = x1 + dx;
  const cx2 = x2 - dx;
  const x = (1 - t) ** 3 * x1 + 3 * (1 - t) ** 2 * t * cx1 + 3 * (1 - t) * t ** 2 * cx2 + t ** 3 * x2;
  const y = (1 - t) ** 3 * y1 + 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t ** 2 * y2 + t ** 3 * y2;
  return { x, y };
}

export default function BlueprintCanvas({ s, set, go, catalog }) {
  const partMap = catalog?.map || {};
  const parts = Array.isArray(s.parts) ? s.parts.filter((id) => partMap[id]) : [];
  const bp = s.blueprint && typeof s.blueprint === 'object' ? s.blueprint : {};
  const roleOverrides = bp.roleOverrides && typeof bp.roleOverrides === 'object' ? bp.roleOverrides : {};
  const zones = Array.isArray(bp.zones) ? bp.zones : [];
  const [canvasMode, setCanvasMode] = useState('flow'); // 'flow' (Signal / Flow) | 'spatial' (Spatial Layout zones)

  // Clean orphan nodes & wires immediately whenever Step 6 parts change
  const pruned = useMemo(
    () => pruneOrphanState(parts, bp, partMap, roleOverrides),
    [parts.join(','), bp.nodes, bp.wires, bp.notes, JSON.stringify(roleOverrides)]
  );

  const nodes = pruned.nodes;
  const wires = pruned.wires;
  const notes = pruned.notes;

  const commitBlueprint = (patch) => {
    set({
      blueprint: {
        nodes,
        wires,
        notes,
        zones,
        roleOverrides,
        ...patch,
      },
    });
  };

  const addZone = () => {
    sfx.snap(s.sound);
    const idx = zones.length + 1;
    const z = {
      id: 'z_' + Date.now(),
      label: idx === 1 ? 'Field Unit' : idx === 2 ? 'Edge / Compute' : idx === 3 ? 'User / Cloud Side' : `Zone ${idx}`,
      x: 40 + ((idx - 1) % 3) * 280,
      y: 28,
      w: 256,
      h: 340,
    };
    commitBlueprint({ zones: [...zones, z] });
    setEventLog(`Added spatial group "${z.label}" — drag modules inside or rename it.`);
  };

  useEffect(() => {
    if (pruned.changed && parts.length > 0) {
      commitBlueprint({ nodes: pruned.nodes, wires: pruned.wires, notes: pruned.notes });
    }
  }, [pruned.changed, parts.join(',')]);

  // Simulation & interaction state
  const [running, setRunning] = useState(false);
  const [powerCutIds, setPowerCutIds] = useState([]);
  const [triggeredIds, setTriggeredIds] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedWireId, setSelectedWireId] = useState(null);
  const [flashId, setFlashId] = useState(null);
  const [eventLog, setEventLog] = useState('Click ports to wire components · Drag nodes to arrange · Press Run Simulation.');

  // Pan & Zoom state
  const [view, setView] = useState({ x: 24, y: 24, z: 1 });
  const stageRef = useRef(null);
  const dragRef = useRef(null); // { kind: 'node'|'pan'|'wire', ... }
  const [wireDraft, setWireDraft] = useState(null); // { fromId, x2, y2 }

  // Clear stale cut/triggered IDs if part removed
  useEffect(() => {
    const validSet = new Set(parts);
    setPowerCutIds((prev) => prev.filter((id) => validSet.has(id)));
    setTriggeredIds((prev) => prev.filter((id) => validSet.has(id)));
    if (selectedId && !validSet.has(selectedId)) setSelectedId(null);
  }, [parts.join(',')]);

  // Real BFS Graph Analysis
  const analysis = useMemo(
    () => analyzeGraph(parts, wires, partMap, { roleOverrides, fixes: s.fixes || [], powerCutIds, triggeredIds }),
    [parts.join(','), wires, roleOverrides, (s.fixes || []).join(','), powerCutIds, triggeredIds]
  );

  // Sync compact diagnostics snapshot into workspace_state for Teacher Dashboard & Step 8
  useEffect(() => {
    if (!parts.length) return;
    const prevPct = bp.diagnostics?.readinessPct;
    if (prevPct !== analysis.readinessPct || bp.diagnostics?.powerOk !== analysis.powerOk || bp.diagnostics?.dataPathOk !== analysis.dataPathOk) {
      commitBlueprint({
        diagnostics: {
          readinessPct: analysis.readinessPct,
          powerOk: analysis.powerOk,
          dataPathOk: analysis.dataPathOk,
          activeCount: analysis.activeCount,
          totalElec: analysis.totalElec,
        },
      });
    }
  }, [analysis.readinessPct, analysis.powerOk, analysis.dataPathOk, analysis.activeCount]);

  // Step 3 Empathy priority match for selected node
  const selectedPart = selectedId ? partMap[selectedId] : null;
  const selectedRole = selectedPart ? roleOf(selectedPart, roleOverrides) : null;
  const selectedStatus = selectedId ? analysis.nodeStatus[selectedId] : null;
  const selectedReqs = useMemo(
    () => (selectedPart ? matchPartToReqs(selectedPart, s.picks || []) : []),
    [selectedPart, s.picks]
  );

  // Convert client pointer to canvas world coordinates
  const toWorld = (clientX, clientY) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - view.x) / view.z,
      y: (clientY - rect.top - view.y) / view.z,
    };
  };

  const handleStagePointerDown = (e) => {
    if (e.target !== stageRef.current && !e.target.dataset?.panBg) return;
    setSelectedId(null);
    setSelectedWireId(null);
    dragRef.current = { kind: 'pan', startX: e.clientX, startY: e.clientY, origX: view.x, origY: view.y };
    stageRef.current?.setPointerCapture?.(e.pointerId);
  };

  const handleNodePointerDown = (e, id) => {
    e.stopPropagation();
    setSelectedWireId(null);
    setSelectedId(id);
    const pt = toWorld(e.clientX, e.clientY);
    const cur = nodes[id] || { x: 40, y: 40 };
    dragRef.current = { kind: 'node', id, offX: pt.x - cur.x, offY: pt.y - cur.y };
    stageRef.current?.setPointerCapture?.(e.pointerId);
  };

  const handleOutPortDown = (e, fromId) => {
    e.stopPropagation();
    const pos = nodes[fromId] || { x: 0, y: 0 };
    setWireDraft({ fromId, x2: pos.x + NODE_W + 24, y2: pos.y + NODE_H / 2 });
    dragRef.current = { kind: 'wire', fromId };
    stageRef.current?.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    const d = dragRef.current;
    if (!d) return;

    if (d.kind === 'pan') {
      setView((v) => ({ ...v, x: d.origX + (e.clientX - d.startX), y: d.origY + (e.clientY - d.startY) }));
      return;
    }

    const pt = toWorld(e.clientX, e.clientY);
    if (d.kind === 'node') {
      const x = Math.max(0, Math.round((pt.x - d.offX) / 20) * 20);
      const y = Math.max(0, Math.round((pt.y - d.offY) / 20) * 20);
      commitBlueprint({ nodes: { ...nodes, [d.id]: { x, y } } });
      return;
    }

    if (d.kind === 'zone') {
      const x = Math.max(0, Math.round((pt.x - d.offX) / 20) * 20);
      const y = Math.max(0, Math.round((pt.y - d.offY) / 20) * 20);
      commitBlueprint({ zones: zones.map((z) => (z.id === d.id ? { ...z, x, y } : z)) });
      return;
    }

    if (d.kind === 'wire') {
      setWireDraft({ fromId: d.fromId, x2: pt.x, y2: pt.y });
    }
  };

  const handlePointerUp = (e) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;

    if (d.kind === 'wire') {
      const pt = toWorld(e.clientX, e.clientY);
      // Hit-test target node body or input port generously
      const targetId = parts.find((id) => {
        if (id === d.fromId) return false;
        const p = nodes[id];
        if (!p) return false;
        return pt.x >= p.x - 24 && pt.x <= p.x + NODE_W + 12 && pt.y >= p.y - 14 && pt.y <= p.y + NODE_H + 14;
      });
      if (targetId) {
        connectWire(d.fromId, targetId);
      }
      setWireDraft(null);
    }
  };

  const connectWire = (from, to) => {
    if (!from || !to || from === to) return;
    if (wires.some((w) => w.from === from && w.to === to)) {
      setEventLog('Wire already connected between those components.');
      return;
    }
    const rFrom = roleOf(partMap[from], roleOverrides);
    const kind = rFrom === 'POWER' ? 'power' : rFrom === 'SENSOR' ? 'data' : roleOf(partMap[to], roleOverrides) === 'CLOUD' ? 'network' : 'signal';
    sfx.snap(s.sound);
    commitBlueprint({ wires: [...wires, { id: `w_${from}_${to}_${Date.now()}`, from, to, kind }] });
    setEventLog(`Connected ${partMap[from]?.name} → ${partMap[to]?.name}`);
  };

  const deleteWire = (wireId) => {
    sfx.click(s.sound);
    commitBlueprint({ wires: wires.filter((w) => w.id !== wireId) });
    setSelectedWireId(null);
    setEventLog('Wire removed — diagnostics updated.');
  };

  const handleWheel = (e) => {
    if (!e.ctrlKey && Math.abs(e.deltaY) < 40) return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    setView((v) => ({ ...v, z: Math.max(0.55, Math.min(1.6, +(v.z + delta).toFixed(2))) }));
  };

  const focusNode = (id) => {
    if (!id || !nodes[id]) return;
    setSelectedId(id);
    setFlashId(id);
    setTimeout(() => setFlashId((cur) => (cur === id ? null : cur)), 1300);
    const rect = stageRef.current?.getBoundingClientRect();
    if (rect) {
      setView((v) => ({
        ...v,
        x: Math.round(rect.width / 2 - (nodes[id].x + NODE_W / 2) * v.z),
        y: Math.round(rect.height / 2 - (nodes[id].y + NODE_H / 2) * v.z),
      }));
    }
  };

  const handleAutoLayout = () => {
    sfx.pop(s.sound);
    commitBlueprint({ nodes: autoLayoutNodes(parts, partMap, roleOverrides) });
    setView({ x: 24, y: 24, z: 1 });
    setEventLog('Auto-arranged nodes by signal flow: Power → Sensor → Brain → Output → Cloud.');
  };

  const handleAutoWire = () => {
    sfx.chime(s.sound);
    const fresh = defaultWiresFor(parts, partMap, roleOverrides);
    commitBlueprint({ wires: fresh });
    setEventLog(`Auto-wired ${fresh.length} signal & power connections.`);
  };

  const togglePowerCut = (id) => {
    sfx.warn(s.sound);
    const cutting = !powerCutIds.includes(id);
    setPowerCutIds((prev) => (cutting ? [...prev, id] : prev.filter((x) => x !== id)));
    setEventLog(cutting ? `⏻ Power cut on ${partMap[id]?.name} — downstream nodes went offline.` : `Power restored on ${partMap[id]?.name}.`);
  };

  const triggerSensor = (id) => {
    if (!running) setRunning(true);
    sfx.pop(s.sound);
    setTriggeredIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setEventLog(`⚡ Spike triggered on ${partMap[id]?.name} — tracing downstream response.`);
    setTimeout(() => {
      setTriggeredIds((prev) => prev.filter((x) => x !== id));
    }, 2600);
  };

  const removePart = (id) => {
    sfx.click(s.sound);
    const nextQty = { ...(s.partQty || {}) };
    delete nextQty[id];
    const nextParts = parts.filter((x) => x !== id);
    const nextNodes = { ...nodes };
    delete nextNodes[id];
    const nextWires = wires.filter((w) => w.from !== id && w.to !== id);
    set({
      parts: nextParts,
      partQty: nextQty,
      blueprint: { nodes: nextNodes, wires: nextWires, notes, roleOverrides },
    });
    setSelectedId(null);
    setEventLog(`Removed ${partMap[id]?.name} and cleaned its wires.`);
  };

  if (!parts.length) {
    return (
      <div className="rounded-2xl border border-[#242429] bg-[#121215] p-14 text-center">
        <L.Cpu size={28} className="mx-auto mb-3 text-acc/80" />
        <h3 className="font-display text-2xl">Blueprint canvas is empty</h3>
        <p className="mt-2 text-sm text-mut">Add at least 2 parts in Step 6 to wire and simulate your system.</p>
        <button onClick={() => go(6)} className="mt-6 rounded-full bg-acc px-5 py-2 text-sm font-medium text-ink">
          Open Step 6 · Materials
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-4">
      {/* Crisp Mode Switcher (Signal / Flow vs Spatial Layout) + Inline Diagnostics Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#242429] bg-[#121215] px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex rounded-lg border border-white/10 bg-[#0E0E10] p-0.5 font-mono text-[10px]">
            {[
              ['flow', 'Signal / Flow'],
              ['spatial', 'Spatial Layout'],
            ].map(([id, label]) => (
              <button
                key={id}
                onClick={() => {
                  sfx.click(s.sound);
                  setCanvasMode(id);
                  setEventLog(id === 'spatial' ? 'Spatial Layout — group, label & arrange modules freely for any domain.' : 'Signal / Flow — wire ports, trigger sensor spikes & check live diagnostics.');
                }}
                className={`rounded-md px-2.5 py-1 transition ${canvasMode === id ? 'bg-acc font-semibold text-ink' : 'text-mut hover:text-tx'}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 font-mono text-[11px]">
            <span className={analysis.powerOk ? 'text-emerald-400' : 'text-red-400'}>
              POWER: {analysis.powerOk ? 'OK' : 'CUT'}
            </span>
            <span className={analysis.dataPathOk ? 'text-emerald-400' : 'text-amber-400'}>
              DATA: {analysis.dataPathOk ? 'OK' : 'BROKEN'}
            </span>
            <span className="text-tx/85">
              ACTIVE: {analysis.activeCount}/{analysis.totalElec}
            </span>
          </div>
        </div>

        {/* Clickable Diagnostic Issue Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {analysis.diagnostics.length === 0 ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300">
              <L.Check size={11} />
              ALL LINKS VALID
            </span>
          ) : (
            analysis.diagnostics.slice(0, 3).map((diag) => (
              <button
                key={diag.id}
                onClick={() => focusNode(diag.nodeId)}
                title={diag.msg}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] transition ${
                  diag.severity === 'error'
                    ? 'border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                }`}
              >
                <L.AlertTriangle size={10} />
                {diag.label}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Main Studio Dot-Grid Canvas */}
      <div className="relative overflow-hidden rounded-2xl border border-[#242429] bg-[#0E0E10]">
        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onWheel={handleWheel}
          data-pan-bg="true"
          className="relative h-[390px] w-full touch-none select-none overflow-hidden sm:h-[470px] md:h-[540px]"
          style={{
            backgroundImage: 'radial-gradient(rgba(244,243,238,0.12) 1px, transparent 1px)',
            backgroundSize: `${20 * view.z}px ${20 * view.z}px`,
            backgroundPosition: `${view.x}px ${view.y}px`,
          }}
        >
          {/* Transformed World Layer */}
          <div
            style={{
              transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`,
              transformOrigin: '0 0',
            }}
            className="absolute left-0 top-0"
          >
            {/* Spatial Layout Zone Groups (freely label & group modules for any domain) */}
            {zones.map((z) => (
              <div
                key={z.id}
                style={{ left: z.x, top: z.y, width: z.w, height: z.h }}
                className={`absolute rounded-xl border border-dashed bg-white/[0.015] ${canvasMode === 'spatial' ? 'border-acc/40' : 'border-white/[0.08] opacity-60'}`}
              >
                <div
                  onPointerDown={(e) => {
                    if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') return;
                    e.stopPropagation();
                    const pt = toWorld(e.clientX, e.clientY);
                    dragRef.current = { kind: 'zone', id: z.id, offX: pt.x - z.x, offY: pt.y - z.y };
                    stageRef.current?.setPointerCapture?.(e.pointerId);
                  }}
                  className="flex cursor-grab items-center justify-between gap-1 border-b border-white/[0.06] px-2.5 py-1.5 active:cursor-grabbing"
                >
                  <input
                    value={z.label}
                    onChange={(e) => commitBlueprint({ zones: zones.map((it) => (it.id === z.id ? { ...it, label: e.target.value.slice(0, 32) } : it)) })}
                    className="min-w-0 flex-1 bg-transparent font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-acc outline-none"
                  />
                  {canvasMode === 'spatial' && (
                    <button
                      onClick={() => commitBlueprint({ zones: zones.filter((it) => it.id !== z.id) })}
                      className="text-mut hover:text-red-300"
                      title="Delete group"
                    >
                      <L.X size={11} />
                    </button>
                  )}
                </div>
              </div>
            ))}

            {/* SVG Wire Layer (full focus in Signal / Flow; softened in Spatial Layout) */}
            <svg className={`pointer-events-none absolute left-0 top-0 overflow-visible transition-opacity ${canvasMode === 'spatial' ? 'opacity-25' : 'opacity-100'}`} width="1" height="1">
              {wires.map((w) => {
                const a = nodes[w.from];
                const b = nodes[w.to];
                if (!a || !b) return null;
                const x1 = a.x + NODE_W;
                const y1 = a.y + NODE_H / 2;
                const x2 = b.x;
                const y2 = b.y + NODE_H / 2;
                const d = bezierPath(x1, y1, x2, y2);
                const mid = bezierMid(x1, y1, x2, y2);
                const isLive = analysis.activeWireIds.has(w.id);
                const isSpike = analysis.spikeWireIds.has(w.id);
                const isSel = selectedWireId === w.id;
                const baseCol = isSpike ? '#F59E0B' : w.kind === 'power' ? '#F59E0B' : w.kind === 'network' ? '#94A3B8' : '#10B981';
                const strokeCol = isSel ? '#F4F3EE' : !isLive ? '#3F3F46' : baseCol;

                return (
                  <g key={w.id} className="pointer-events-auto">
                    {/* Wide invisible hit stroke for easy clicking */}
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth="16"
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(null);
                        setSelectedWireId(isSel ? null : w.id);
                      }}
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={strokeCol}
                      strokeWidth={isSpike ? 2.8 : isSel ? 2.6 : 1.75}
                      strokeDasharray={isLive ? undefined : '4 5'}
                      opacity={isLive ? 0.9 : 0.45}
                    />
                    {/* Real SVG Signal Pulse strictly when simulating & wire is live */}
                    {running && isLive && (
                      <circle r={isSpike ? 4.5 : 3.2} fill={isSpike ? '#FDE68A' : baseCol}>
                        <animateMotion dur={isSpike ? '0.65s' : '1.6s'} repeatCount="indefinite" path={d} />
                      </circle>
                    )}
                    {isSel && (
                      <g
                        className="cursor-pointer"
                        transform={`translate(${mid.x}, ${mid.y})`}
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteWire(w.id);
                        }}
                      >
                        <circle r="11" fill="#18181B" stroke="#EF4444" strokeWidth="1.2" />
                        <text y="3.5" textAnchor="middle" fill="#FCA5A5" fontSize="11" fontFamily="monospace">
                          ×
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Rubber-band live wire draft */}
              {wireDraft && nodes[wireDraft.fromId] && (
                <path
                  d={bezierPath(
                    nodes[wireDraft.fromId].x + NODE_W,
                    nodes[wireDraft.fromId].y + NODE_H / 2,
                    wireDraft.x2,
                    wireDraft.y2
                  )}
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="2"
                  strokeDasharray="5 5"
                />
              )}
            </svg>

            {/* Draggable Component Nodes */}
            {parts.map((id) => {
              const p = partMap[id];
              const pos = nodes[id] || { x: 40, y: 40 };
              const role = roleOf(p, roleOverrides);
              const meta = ROLE_META[role];
              const st = analysis.nodeStatus[id] || { powered: true, issues: [] };
              const isSel = selectedId === id;
              const isFlash = flashId === id;
              const hasErr = st.issues.some((x) => x.startsWith('Unpowered'));
              const hasWarn = st.issues.length > 0 && !hasErr;
              const qty = Math.max(1, Number((s.partQty || {})[id]) || 1);

              return (
                <div
                  key={id}
                  style={{
                    left: pos.x,
                    top: pos.y,
                    width: NODE_W,
                    height: NODE_H,
                    borderColor: isFlash || st.isTriggered ? '#F59E0B' : isSel ? '#F4F3EE' : hasErr ? '#EF4444' : hasWarn ? '#D97706' : '#26262B',
                  }}
                  onPointerDown={(e) => handleNodePointerDown(e, id)}
                  className={`absolute flex cursor-grab flex-col justify-between rounded-xl border bg-[#141417] px-3.5 py-2.5 transition-opacity active:cursor-grabbing ${
                    !st.powered && role !== 'PHYSICAL' ? 'opacity-50' : 'opacity-100'
                  } ${isFlash || st.isTriggered ? 'ring-2 ring-amber-500/45' : ''}`}
                >
                  {/* Input Port (left) */}
                  <span
                    title="Input port"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (wireDraft?.fromId && wireDraft.fromId !== id) {
                        connectWire(wireDraft.fromId, id);
                        setWireDraft(null);
                      }
                    }}
                    className="absolute -left-[6px] top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border border-[#3F3F46] bg-[#0E0E10] transition hover:scale-125 hover:border-acc hover:bg-acc"
                  />

                  {/* Output Port (right) — drag to connect wire */}
                  <span
                    title="Drag to connect wire"
                    onPointerDown={(e) => handleOutPortDown(e, id)}
                    className="absolute -right-[6px] top-1/2 h-3 w-3 -translate-y-1/2 cursor-crosshair rounded-full border border-acc/70 bg-[#0E0E10] transition hover:scale-125 hover:bg-acc"
                  />

                  {/* Top Row: Role Icon + Badge + Live Status Dot */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[9px] font-semibold tracking-[0.14em]" style={{ color: meta.color }}>
                      <RoleIcon role={role} size={11} color={meta.color} />
                      {meta.label}
                    </span>
                    <span className="flex items-center gap-1.5">
                      {st.isTriggered && (
                        <span className="rounded bg-acc px-1.5 py-0.2 font-mono text-[8px] font-bold text-ink">
                          SPIKE
                        </span>
                      )}
                      {role !== 'PHYSICAL' && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            !st.powered ? 'bg-red-500' : running ? 'animate-pulse bg-emerald-400' : 'bg-emerald-500/80'
                          }`}
                        />
                      )}
                    </span>
                  </div>

                  {/* Bold High-Contrast Component Title */}
                  <div className="truncate text-[13px] font-semibold leading-tight text-tx">
                    {p.name}
                    {qty > 1 ? <span className="ml-1 font-mono text-[11px] font-normal text-mut">×{qty}</span> : null}
                  </div>

                  {/* Bottom Monospace Telemetry + Inline Quick Trigger */}
                  <div className="flex items-center justify-between gap-1 font-mono text-[10px] text-mut">
                    <span className="truncate">{telemetryOf(p)}</span>
                    <span className="flex items-center gap-1.5">
                      {role === 'SENSOR' && (
                        <button
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => { e.stopPropagation(); triggerSensor(id); }}
                          title="Simulate sensor spike"
                          className="rounded border border-acc/35 bg-acc/10 px-1.5 py-0.2 text-[9px] text-acc hover:bg-acc hover:text-ink"
                        >
                          ⚡
                        </button>
                      )}
                      {role === 'POWER' && (
                        <button
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => { e.stopPropagation(); togglePowerCut(id); }}
                          title={st.isCut ? 'Restore power' : 'Cut power'}
                          className={`rounded border px-1.5 py-0.2 text-[9px] ${
                            st.isCut ? 'border-red-400 bg-red-500/20 text-red-300' : 'border-white/15 text-mut hover:border-red-400/50 hover:text-red-300'
                          }`}
                        >
                          {st.isCut ? 'OFF' : '⏻'}
                        </button>
                      )}
                      <span className="text-tx/75">{p.cost ? inr(p.cost * qty) : 'Free'}</span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Minimal Corner Toolbar (wraps neatly on phone/tablet) */}
          <div className="absolute right-2 top-2 z-20 flex max-w-[calc(100%-16px)] flex-wrap items-center justify-end gap-1 rounded-lg border border-[#242429] bg-[#141417]/95 p-1 font-mono text-[10px] sm:right-3 sm:top-3">
            <button onClick={() => setView((v) => ({ ...v, z: Math.min(1.6, +(v.z + 0.12).toFixed(2)) }))} title="Zoom in" className="rounded px-2 py-1 text-mut hover:bg-white/5 hover:text-tx">+</button>
            <span className="px-1 text-tx/70">{Math.round(view.z * 100)}%</span>
            <button onClick={() => setView((v) => ({ ...v, z: Math.max(0.55, +(v.z - 0.12).toFixed(2)) }))} title="Zoom out" className="rounded px-2 py-1 text-mut hover:bg-white/5 hover:text-tx">−</button>
            <span className="h-3.5 w-px bg-white/10" />
            <button onClick={() => setView({ x: 24, y: 24, z: 1 })} title="Reset view" className="rounded px-2 py-1 text-mut hover:bg-white/5 hover:text-tx">Reset</button>
            <button onClick={handleAutoLayout} title="Auto-layout nodes" className="rounded px-2 py-1 text-mut hover:bg-white/5 hover:text-acc">Layout</button>
            <button onClick={addZone} title="Add custom group zone" className="rounded px-2 py-1 text-mut hover:bg-white/5 hover:text-acc">+ Zone</button>
            <button onClick={handleAutoWire} title="Auto-wire default signal path" className="rounded px-2 py-1 text-acc hover:bg-acc/10">Auto-Wire</button>
          </div>

          {/* Sleek Side Inspector Drawer (appears ONLY when a node is selected) */}
          <AnimatePresence>
            {selectedPart && (
              <motion.aside
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 18 }}
                transition={{ duration: 0.18 }}
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute bottom-3 left-3 z-30 w-[calc(100%-24px)] max-w-xs rounded-xl border border-[#2E2E35] bg-[#141417]/[0.97] p-4 text-xs shadow-2xl sm:left-auto sm:right-3 sm:top-14 sm:bottom-auto"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-[9px] uppercase tracking-[0.14em]" style={{ color: ROLE_META[selectedRole]?.color }}>
                      {selectedRole} · {telemetryOf(selectedPart)}
                    </div>
                    <h4 className="mt-0.5 text-sm font-semibold text-tx">{selectedPart.name}</h4>
                  </div>
                  <button onClick={() => setSelectedId(null)} className="text-mut hover:text-tx">
                    <L.X size={14} />
                  </button>
                </div>

                {/* Diagnostics for this node */}
                {selectedStatus?.issues?.length > 0 && (
                  <div className="mt-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                    {selectedStatus.issues[0]}
                  </div>
                )}

                {/* Why this part matters (Step 3 Empathy link) */}
                {selectedReqs.length > 0 && (
                  <div className="mt-2.5 border-l-2 border-acc/60 pl-2.5 text-[11px] text-tx/85">
                    <span className="font-mono text-[9px] uppercase tracking-wider text-acc">Step 3 Match · </span>
                    {selectedReqs[0].need}
                  </div>
                )}

                {/* Role override pills */}
                <div className="mt-3">
                  <div className="mb-1 font-mono text-[9px] uppercase tracking-wider text-mut">Role Override</div>
                  <div className="flex flex-wrap gap-1">
                    {STUDIO_ROLES.map((r) => (
                      <button
                        key={r}
                        onClick={() => {
                          sfx.click(s.sound);
                          commitBlueprint({ roleOverrides: { ...roleOverrides, [selectedId]: r } });
                        }}
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] transition ${
                          selectedRole === r ? 'bg-acc font-semibold text-ink' : 'border border-white/10 text-mut hover:text-tx'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Editable Engineering Note */}
                <textarea
                  rows={2}
                  value={notes[selectedId] || ''}
                  onChange={(e) => commitBlueprint({ notes: { ...notes, [selectedId]: e.target.value.slice(0, 240) } })}
                  placeholder="Custom pinout, wiring, or field note..."
                  className="mt-3 w-full resize-none rounded-lg border border-white/10 bg-[#0E0E10] px-2.5 py-1.5 text-[11px] text-tx outline-none placeholder:text-mut/50 focus:border-acc/50"
                />

                {/* Node actions */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-2.5">
                  <div className="flex items-center gap-1.5">
                    {selectedRole === 'SENSOR' && (
                      <button
                        onClick={() => triggerSensor(selectedId)}
                        className="rounded-md bg-acc px-2.5 py-1 text-[10px] font-semibold text-ink hover:brightness-110"
                      >
                        ⚡ Trigger Spike
                      </button>
                    )}
                    {selectedRole === 'POWER' && (
                      <button
                        onClick={() => togglePowerCut(selectedId)}
                        className="rounded-md border border-red-400/40 bg-red-500/10 px-2.5 py-1 text-[10px] font-medium text-red-200 hover:bg-red-500/20"
                      >
                        {powerCutIds.includes(selectedId) ? 'Restore Power' : 'Cut Power'}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        commitBlueprint({ wires: wires.filter((w) => w.from !== selectedId && w.to !== selectedId) });
                        setEventLog(`Cleared wires on ${selectedPart.name}.`);
                      }}
                      className="rounded-md border border-white/10 px-2 py-1 text-[10px] text-mut hover:text-tx"
                    >
                      Unwire
                    </button>
                  </div>
                  <button
                    onClick={() => removePart(selectedId)}
                    className="inline-flex items-center gap-1 text-[10px] text-red-300 hover:text-red-200"
                  >
                    <L.Trash2 size={11} />
                    Remove
                  </button>
                </div>
              </motion.aside>
            )}
          </AnimatePresence>
        </div>

        {/* Single Clean Canvas Action & Telemetry Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#242429] bg-[#121215] px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => {
                sfx.pop(s.sound);
                setRunning((r) => {
                  const next = !r;
                  setEventLog(next ? 'Simulation running — click ⚡ on a sensor or ⏻ on power to test live.' : 'Simulation paused.');
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                running ? 'border border-acc text-acc' : 'bg-acc text-ink hover:brightness-110'
              }`}
            >
              {running ? <L.Square size={12} /> : <L.Play size={12} />}
              {running ? 'Stop Simulation' : 'Run Simulation'}
            </button>

            <div className="font-mono text-[11px]">
              <span className="text-mut">READINESS </span>
              <span className={analysis.readinessPct >= 80 ? 'text-emerald-400 font-semibold' : analysis.readinessPct >= 50 ? 'text-acc font-semibold' : 'text-red-400 font-semibold'}>
                {analysis.readinessPct}%
              </span>
            </div>
          </div>

          <span className="truncate max-w-md text-[11px] text-mut">{eventLog}</span>
        </div>
      </div>
    </div>
  );
}
