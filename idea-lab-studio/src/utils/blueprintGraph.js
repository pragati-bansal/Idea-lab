// Real graph layout, orphan pruning, BFS reachability & failure diagnostics for Step 7 — Blueprint Canvas.
// Zero React dependencies so it is deterministic, fast, and directly testable in Node.

export const STUDIO_ROLES = ['POWER', 'SENSOR', 'BRAIN', 'OUTPUT', 'CLOUD', 'PHYSICAL'];

export const ROLE_META = {
  POWER: { label: 'POWER', color: '#F59E0B', icon: 'Zap', order: 0 },
  SENSOR: { label: 'SENSOR', color: '#10B981', icon: 'Activity', order: 1 },
  BRAIN: { label: 'BRAIN', color: '#F4F3EE', icon: 'Cpu', order: 2 },
  OUTPUT: { label: 'OUTPUT', color: '#FB923C', icon: 'Bell', order: 3 },
  CLOUD: { label: 'CLOUD', color: '#94A3B8', icon: 'Cloud', order: 4 },
  PHYSICAL: { label: 'PHYSICAL', color: '#71717A', icon: 'Box', order: 5 },
};

export const NODE_W = 208;
export const NODE_H = 92;

const DEFAULT_TELEMETRY = {
  us: '5V · Trig/Echo',
  soil: '3.3V · Analog',
  cam: '5V 2A · Wi-Fi',
  gps: '3.3V · UART',
  gas: '5V · I²C',
  gsm: '5V 2A · SMS',
  uno: '5V DC · 14 IO',
  esp: '3.3V · Wi-Fi',
  rpi: '5V 3A · Linux',
  sol: '6V · Solar',
  bat: '3.7V · Li-ion',
  app: 'HTTP · Mobile',
  cloud: 'REST · MQTT',
  ai: 'Edge · TFLite',
  box: 'IP65 · Sealed',
  mount: 'PETG · 3D',
  pole: 'Steel · Clamp',
};

export function roleOf(part, roleOverrides = {}) {
  if (!part) return 'PHYSICAL';
  const ov = roleOverrides?.[part.id];
  if (ov && STUDIO_ROLES.includes(ov)) return ov;

  const id = String(part.id || '');
  const r = String(part.role || '');
  const nm = String(part.name || '').toLowerCase();

  if (id === 'sol' || id === 'bat' || r === 'Source') return 'POWER';
  if (id === 'esp' || id === 'uno' || id === 'rpi' || r === 'Processor') return 'BRAIN';
  if (id === 'cloud' || id === 'app' || id === 'ai' || r === 'Service') return 'CLOUD';
  if (id === 'gsm' || r === 'Actuator' || r === 'Interface' || /\b(buzzer|led|alarm|siren|display|speaker|fan|relay|motor|pump)\b/.test(nm)) return 'OUTPUT';
  if (id === 'box' || id === 'mount' || id === 'pole' || r === 'Enclosure' || part.cat === 3) return 'PHYSICAL';
  return 'SENSOR';
}

export function telemetryOf(part) {
  if (!part) return '—';
  if (part.io && String(part.io).trim()) return String(part.io).trim().slice(0, 18);
  return DEFAULT_TELEMETRY[part.id] || (part.cat === 2 ? 'HTTP' : part.cat === 1 ? '5V DC' : '3.3V');
}

export function isWirelessNode(part, roleOverrides = {}) {
  if (!part) return false;
  const txt = `${part.id || ''} ${part.name || ''} ${part.io || ''} ${part.desc || ''}`.toLowerCase();
  if (['esp', 'rpi', 'gsm', 'cam'].includes(part.id)) return true;
  return /\b(wi-?fi|ble|bluetooth|gsm|sim|4g|5g|lora|sms|cellular|mqtt|http)\b/.test(txt) && roleOf(part, roleOverrides) !== 'CLOUD';
}

export function autoLayoutNodes(parts = [], partMap = {}, roleOverrides = {}) {
  const cols = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [] };
  parts.filter((id) => partMap[id]).forEach((id) => {
    const r = roleOf(partMap[id], roleOverrides);
    const col = ROLE_META[r]?.order ?? 5;
    cols[col].push(id);
  });

  // Pack non-empty columns neatly across the canvas with generous breathing room
  const activeCols = Object.values(cols).filter((arr) => arr.length > 0);
  const gapX = 258;
  const gapY = 128;
  const startX = 48;
  const maxRows = Math.max(1, ...activeCols.map((c) => c.length));
  const totalH = Math.max(360, maxRows * gapY + 60);

  const nodes = {};
  activeCols.forEach((colArr, ci) => {
    const x = startX + ci * gapX;
    const colH = colArr.length * NODE_H + (colArr.length - 1) * (gapY - NODE_H);
    const offsetY = Math.max(44, Math.round((totalH - colH) / 2));
    colArr.forEach((id, ri) => {
      nodes[id] = {
        x: Math.round(x / 20) * 20,
        y: Math.round((offsetY + ri * gapY) / 20) * 20,
      };
    });
  });

  return nodes;
}

export function defaultWiresFor(parts = [], partMap = {}, roleOverrides = {}) {
  const valid = parts.filter((id) => partMap[id]);
  const byRole = (r) => valid.filter((id) => roleOf(partMap[id], roleOverrides) === r);
  const powers = byRole('POWER');
  const sensors = byRole('SENSOR');
  const brains = byRole('BRAIN');
  const outputs = byRole('OUTPUT');
  const clouds = byRole('CLOUD');

  const wires = [];
  const pushWire = (from, to, kind) => {
    if (!from || !to || from === to) return;
    if (wires.some((w) => w.from === from && w.to === to)) return;
    wires.push({ id: `w_${from}_${to}`, from, to, kind });
  };

  const primaryBrain = brains.find((id) => ['esp', 'uno', 'rpi'].includes(id)) || brains[0];

  if (primaryBrain) {
    powers.forEach((pid) => pushWire(pid, primaryBrain, 'power'));
    sensors.forEach((sid) => {
      pushWire(sid, primaryBrain, 'data');
      // Power sensor from primary brain only when no direct power wire exists
    });
    outputs.forEach((oid) => pushWire(primaryBrain, oid, 'signal'));
    clouds.forEach((cid) => pushWire(primaryBrain, cid, 'network'));
    brains.filter((b) => b !== primaryBrain).forEach((b) => pushWire(primaryBrain, b, 'data'));
  } else if (powers.length) {
    // No controller: power connects directly to outputs/sensors so students can visually see missing brain!
    [...sensors, ...outputs].forEach((tid) => pushWire(powers[0], tid, 'power'));
  }

  return wires;
}

export function pruneOrphanState(parts = [], blueprint = {}, partMap = {}, roleOverrides = {}) {
  const validSet = new Set(parts.filter((id) => partMap[id]));
  const rawNodes = blueprint?.nodes && typeof blueprint.nodes === 'object' ? blueprint.nodes : {};
  const nodes = {};
  let changed = false;

  // Keep valid existing positions; auto-place any newly added parts without overlapping
  const missing = [];
  validSet.forEach((id) => {
    const pos = rawNodes[id];
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
      nodes[id] = { x: pos.x, y: pos.y };
    } else {
      missing.push(id);
      changed = true;
    }
  });

  if (Object.keys(rawNodes).some((id) => !validSet.has(id))) changed = true;

  if (missing.length) {
    const fresh = autoLayoutNodes(parts, partMap, roleOverrides);
    const existingPositions = Object.values(nodes);
    missing.forEach((id) => {
      let pos = fresh[id] || { x: 80, y: 80 };
      while (existingPositions.some((p) => Math.abs(p.x - pos.x) < 160 && Math.abs(p.y - pos.y) < 80)) {
        pos = { x: pos.x + 40, y: pos.y + 110 };
      }
      nodes[id] = pos;
      existingPositions.push(pos);
    });
  }

  const rawWires = Array.isArray(blueprint?.wires) ? blueprint.wires : null;
  let wires;
  if (rawWires === null) {
    wires = defaultWiresFor(parts, partMap, roleOverrides);
    changed = true;
  } else {
    wires = rawWires.filter((w) => w && validSet.has(w.from) && validSet.has(w.to) && w.from !== w.to);
    if (wires.length !== rawWires.length) changed = true;
  }

  const rawNotes = blueprint?.notes && typeof blueprint.notes === 'object' ? blueprint.notes : {};
  const notes = {};
  Object.entries(rawNotes).forEach(([id, txt]) => {
    if (validSet.has(id) && typeof txt === 'string') notes[id] = txt.slice(0, 240);
  });

  return { nodes, wires, notes, changed };
}

// BFS utility
function bfs(startIds, getNeighbors) {
  const visited = new Set(startIds);
  const queue = [...startIds];
  while (queue.length) {
    const cur = queue.shift();
    for (const next of getNeighbors(cur)) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return visited;
}

// Full real-time graph simulation & failure detection (power, data path, outputs, connectivity)
export function analyzeGraph(parts = [], wires = [], partMap = {}, options = {}) {
  const {
    roleOverrides = {},
    fixes = [],
    powerCutIds = [],
    triggeredIds = [],
  } = options;

  const valid = parts.filter((id) => partMap[id]);
  const roles = Object.fromEntries(valid.map((id) => [id, roleOf(partMap[id], roleOverrides)]));
  const cutSet = new Set(powerCutIds);
  const trigSet = new Set(triggeredIds);

  // Undirected adjacency for power continuity (power propagates through connected brains/wires)
  const undir = Object.fromEntries(valid.map((id) => [id, []]));
  // Directed adjacency for signal/data flow
  const dirOut = Object.fromEntries(valid.map((id) => [id, []]));
  const dirIn = Object.fromEntries(valid.map((id) => [id, []]));

  wires.forEach((w) => {
    if (!undir[w.from] || !undir[w.to]) return;
    undir[w.from].push(w.to);
    undir[w.to].push(w.from);
    dirOut[w.from].push(w.to);
    dirIn[w.to].push(w.from);
  });

  const powerSources = valid.filter((id) => roles[id] === 'POWER' && !cutSet.has(id));
  const hasSolarFix = Array.isArray(fixes) && fixes.includes('solar');
  const poweredSet = bfs(powerSources, (id) => undir[id] || []);

  // Any node powered via Step 9 solar fix if at least one brain exists
  if (hasSolarFix && !powerSources.length) {
    valid.filter((id) => roles[id] === 'BRAIN').forEach((bid) => {
      bfs([bid], (id) => undir[id] || []).forEach((x) => poweredSet.add(x));
    });
  }

  const sensors = valid.filter((id) => roles[id] === 'SENSOR');
  const brains = valid.filter((id) => roles[id] === 'BRAIN');
  const outputs = valid.filter((id) => roles[id] === 'OUTPUT');
  const clouds = valid.filter((id) => roles[id] === 'CLOUD');
  const electronics = valid.filter((id) => roles[id] !== 'PHYSICAL');

  // Data reachability from powered sensors -> brains -> outputs/clouds
  const activeSensors = sensors.filter((id) => poweredSet.has(id));
  const dataReach = bfs(activeSensors, (id) => (dirOut[id] || []).filter((n) => poweredSet.has(n)));
  const activeBrains = brains.filter((id) => poweredSet.has(id) && (activeSensors.length === 0 || dataReach.has(id)));
  const downstreamReach = bfs(activeBrains, (id) => (dirOut[id] || []).filter((n) => poweredSet.has(n)));

  // Spike propagation strictly from triggered sensors
  const triggeredActive = sensors.filter((id) => trigSet.has(id) && poweredSet.has(id));
  const spikeReach = bfs(triggeredActive, (id) => (dirOut[id] || []).filter((n) => poweredSet.has(n)));

  // Connectivity check for cloud nodes
  const wirelessNodes = valid.filter((id) => isWirelessNode(partMap[id], roleOverrides) && poweredSet.has(id));
  const onlineReach = bfs(wirelessNodes, (id) => undir[id] || []);

  const nodeStatus = {};
  const diagnostics = [];
  let activeCount = 0;

  valid.forEach((id) => {
    const r = roles[id];
    const isPhys = r === 'PHYSICAL';
    const powered = isPhys ? true : poweredSet.has(id);
    const hasData = isPhys
      ? false
      : r === 'POWER'
      ? !cutSet.has(id)
      : r === 'SENSOR'
      ? powered && dirOut[id].some((t) => roles[t] === 'BRAIN' || roles[t] === 'OUTPUT' || roles[t] === 'CLOUD')
      : r === 'BRAIN'
      ? powered && (sensors.length === 0 || dataReach.has(id))
      : powered && downstreamReach.has(id);

    const issues = [];
    if (!isPhys && !powered) {
      issues.push('Unpowered — connect to a Power Source.');
    }
    if (r === 'SENSOR' && powered && !dirOut[id].some((t) => roles[t] === 'BRAIN')) {
      issues.push('Dead-end sensor — wire output to a Brain/Controller.');
    }
    if (r === 'CLOUD' && powered && !onlineReach.has(id)) {
      issues.push('Offline risk — no Wi-Fi/GSM module connected.');
    }

    if (!isPhys && powered && (r === 'POWER' ? !cutSet.has(id) : issues.length === 0 || hasData)) {
      activeCount++;
    }

    nodeStatus[id] = {
      role: r,
      powered,
      hasData,
      isCut: cutSet.has(id),
      isTriggered: trigSet.has(id) || (spikeReach.has(id) && powered),
      issues,
    };
  });

  // Active wires strictly carrying real live current/data
  const activeWireIds = new Set();
  const spikeWireIds = new Set();
  wires.forEach((w) => {
    const srcOk = nodeStatus[w.from]?.powered;
    const dstOk = nodeStatus[w.to]?.powered;
    if (srcOk && dstOk) {
      activeWireIds.add(w.id);
      if (spikeReach.has(w.from) && spikeReach.has(w.to)) {
        spikeWireIds.add(w.id);
      }
    }
  });

  // System-level Diagnostics Bar
  const allPowerSources = valid.filter((id) => roles[id] === 'POWER');
  const powerOk = (allPowerSources.length > 0 && powerSources.length > 0) || hasSolarFix;
  if (!powerOk) {
    diagnostics.push({
      id: 'power-missing',
      severity: 'error',
      label: allPowerSources.length ? 'Power Cut' : 'No Power',
      nodeId: allPowerSources[0] || valid[0] || null,
      msg: allPowerSources.length ? 'All power sources are switched off.' : 'Add a battery/solar module or toggle Step 9 solar backup.',
    });
  } else {
    const unpoweredNode = electronics.find((id) => !nodeStatus[id].powered);
    if (unpoweredNode) {
      diagnostics.push({
        id: `unpow-${unpoweredNode}`,
        severity: 'error',
        label: `Unpowered: ${partMap[unpoweredNode].name}`,
        nodeId: unpoweredNode,
        msg: 'No wire connects this node to an active power source.',
      });
    }
  }

  const deadSensor = sensors.find((id) => nodeStatus[id].issues.some((x) => x.startsWith('Dead-end')));
  if (deadSensor) {
    diagnostics.push({
      id: `dead-${deadSensor}`,
      severity: 'warn',
      label: `Unwired sensor: ${partMap[deadSensor].name}`,
      nodeId: deadSensor,
      msg: 'Connect this sensor’s right port to a Brain/Controller.',
    });
  }

  const hasConnectedOutput = [...outputs, ...clouds].some((id) => nodeStatus[id]?.powered && nodeStatus[id]?.hasData);
  const dataPathOk = (sensors.length === 0 || activeBrains.length > 0) && (outputs.length + clouds.length === 0 || hasConnectedOutput);

  if (sensors.length > 0 && brains.length === 0) {
    diagnostics.push({
      id: 'no-brain',
      severity: 'error',
      label: 'Missing Brain',
      nodeId: sensors[0],
      msg: 'Add a microcontroller (ESP32, Arduino, or Pi) to process sensor readings.',
    });
  }

  if (electronics.length > 0 && !outputs.length && !clouds.length) {
    diagnostics.push({
      id: 'no-output',
      severity: 'warn',
      label: 'Missing Output',
      nodeId: brains[0] || sensors[0] || null,
      msg: 'System collects data but has no alert, buzzer, SMS, or dashboard.',
    });
  }

  const offlineCloud = clouds.find((id) => nodeStatus[id].issues.some((x) => x.startsWith('Offline')));
  if (offlineCloud) {
    diagnostics.push({
      id: `off-${offlineCloud}`,
      severity: 'warn',
      label: `Offline risk: ${partMap[offlineCloud].name}`,
      nodeId: offlineCloud,
      msg: 'Connect a Wi-Fi (ESP32/Pi) or GSM module to reach this cloud node.',
    });
  }

  const totalElec = electronics.length || 1;
  const healthRatio = activeCount / totalElec;
  const penalty = diagnostics.reduce((a, d) => a + (d.severity === 'error' ? 18 : 8), 0);
  const readinessPct = valid.length ? Math.max(5, Math.min(100, Math.round(healthRatio * 100 - penalty + (powerOk && dataPathOk ? 10 : 0)))) : 0;

  return {
    powerOk,
    dataPathOk,
    readinessPct,
    activeCount,
    totalElec: electronics.length,
    nodeStatus,
    activeWireIds,
    spikeWireIds,
    diagnostics,
  };
}
