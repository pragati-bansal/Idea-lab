import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PM, MSG, ROLES, ROLE_TO_CAT, resolveCatalog } from '../data';
import { sfx } from '../utils/sound';
import {
  SCENE_THEMES,
  PROP_COLORS,
  CUSTOM_SHAPES,
  CITY_PROPS,
  FARM_PROPS,
  DIORAMA_TEMPLATES,
  buildSceneObjectMesh,
} from './sceneProps';
import {
  Play,
  Square,
  Layers,
  RotateCw,
  Camera,
  Plus,
  X,
  Trash2,
  Move,
  Copy,
  Hand,
  Magnet,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';

const CHASSIS_PRESETS = [
  { id: 'box', name: 'Smart Box' },
  { id: 'pole', name: 'Street Pole' },
  { id: 'stake', name: 'Field Stake' },
  { id: 'wearable', name: 'Wearable Pod' },
  { id: 'breadboard', name: 'Lab Desk' },
  { id: 'none', name: 'No Base' },
];

const FINISHES = [
  { id: 'carbon', name: 'Carbon', hex: '#23262e' },
  { id: 'aluminum', name: 'Aluminum', hex: '#9ca3af' },
  { id: 'amber', name: 'Studio Amber', hex: '#c87d14' },
  { id: 'sage', name: 'Field Sage', hex: '#3a6656' },
];

const inr = (v) => '₹' + v.toLocaleString('en-IN');

function makeSolarTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f2042';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = 'rgba(200, 225, 255, 0.55)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 160);
    ctx.stroke();
  }
  for (let y = 0; y <= 160; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeScreenTexture(title, accent = '#f59e0b') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#111216';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 240, 144);
  ctx.fillStyle = accent;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(title, 24, 52);
  ctx.fillStyle = 'rgba(244,243,238,0.65)';
  ctx.fillRect(24, 72, 160, 10);
  ctx.fillRect(24, 92, 110, 10);
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.arc(216, 44, 9, 0, Math.PI * 2);
  ctx.fill();
  [36, 58, 44, 72, 64].forEach((h, i) => {
    ctx.fillStyle = i === 3 ? accent : 'rgba(255,255,255,0.28)';
    ctx.fillRect(24 + i * 28, 138 - h * 0.45, 18, h * 0.45);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildPartMesh(id, finishHex, solarTex, partMeta = null) {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: '#c7ccd4', metalness: 0.85, roughness: 0.25 });
  const darkPcb = new THREE.MeshStandardMaterial({ color: '#1b2838', roughness: 0.55, metalness: 0.15 });
  const tealPcb = new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.5, metalness: 0.15 });
  const greenPcb = new THREE.MeshStandardMaterial({ color: '#1e6b3a', roughness: 0.55, metalness: 0.15 });
  const amberMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.35, metalness: 0.2, emissive: '#f59e0b', emissiveIntensity: 0.2 });
  const finishMat = new THREE.MeshStandardMaterial({ color: finishHex, roughness: 0.42, metalness: 0.35 });

  switch (id) {
    case 'us': {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.08), darkPcb));
      [-0.24, 0.24].forEach((x) => {
        const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.28, 20), metalMat);
        eye.rotation.x = Math.PI / 2;
        eye.position.set(x, 0, 0.14);
        g.add(eye);
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 16), new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.8 }));
        mesh.rotation.x = Math.PI / 2;
        mesh.position.set(x, 0, 0.27);
        g.add(mesh);
      });
      break;
    }
    case 'soil': {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.08), darkPcb);
      head.position.y = 0.42;
      g.add(head);
      const goldMat = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.85, roughness: 0.22 });
      [-0.12, 0.12].forEach((x) => {
        const prong = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.04), goldMat);
        prong.position.set(x, -0.05, 0);
        g.add(prong);
      });
      break;
    }
    case 'cam': {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.09), darkPcb));
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.26, 20), finishMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.04, 0.15);
      g.add(barrel);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 20), new THREE.MeshPhysicalMaterial({ color: '#090d16', roughness: 0.05, metalness: 0.2, clearcoat: 1 }));
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 0.04, 0.28);
      g.add(lens);
      const flash = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.05), amberMat);
      flash.position.set(0.24, -0.14, 0.06);
      g.add(flash);
      break;
    }
    case 'gps': {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 0.68), darkPcb));
      const patch = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.46), new THREE.MeshStandardMaterial({ color: '#d4cfc4', roughness: 0.3 }));
      patch.position.y = 0.09;
      g.add(patch);
      break;
    }
    case 'gas': {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.55), darkPcb));
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.28, 22), metalMat);
      cap.position.y = 0.18;
      g.add(cap);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 10, 20), amberMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.32;
      g.add(ring);
      break;
    }
    case 'gsm': {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.6), new THREE.MeshStandardMaterial({ color: '#8f1d1d', roughness: 0.5 })));
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.85, 12), new THREE.MeshStandardMaterial({ color: '#171717', roughness: 0.4 }));
      ant.position.set(0.28, 0.45, -0.18);
      g.add(ant);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), amberMat);
      tip.position.set(0.28, 0.88, -0.18);
      g.add(tip);
      break;
    }
    case 'uno': {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.1, 0.95), tealPcb));
      const usb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.28), metalMat);
      usb.position.set(-0.56, 0.15, -0.2);
      g.add(usb);
      const ic = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.09, 0.18), new THREE.MeshStandardMaterial({ color: '#111216', roughness: 0.6 }));
      ic.position.set(0.18, 0.09, 0.08);
      g.add(ic);
      break;
    }
    case 'esp': {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.09, 0.58), darkPcb));
      const shield = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.4), metalMat);
      shield.position.set(0.18, 0.08, 0);
      g.add(shield);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), amberMat);
      led.position.set(-0.22, 0.09, 0.18);
      g.add(led);
      break;
    }
    case 'rpi': {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 1.05), greenPcb));
      const hs = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.44), new THREE.MeshStandardMaterial({ color: '#18181b', metalness: 0.7, roughness: 0.3 }));
      hs.position.set(-0.08, 0.13, 0);
      g.add(hs);
      [-0.25, 0.05].forEach((z) => {
        const port = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.26), metalMat);
        port.position.set(0.62, 0.2, z);
        g.add(port);
      });
      break;
    }
    case 'sol': {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.1, 1.25), metalMat));
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 1.12), new THREE.MeshPhysicalMaterial({ map: solarTex, roughness: 0.15, metalness: 0.4, clearcoat: 0.9 }));
      panel.position.y = 0.05;
      g.add(panel);
      g.rotation.x = -0.35;
      break;
    }
    case 'bat': {
      const wrap = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.38 });
      [-0.17, 0.17].forEach((x) => {
        const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.95, 20), wrap);
        cell.rotation.z = Math.PI / 2;
        cell.position.set(0, 0.02, x);
        g.add(cell);
      });
      break;
    }
    case 'box': {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.25, 2.0), new THREE.MeshPhysicalMaterial({ color: '#e5e7eb', transparent: true, opacity: 0.2, roughness: 0.18, depthWrite: false })));
      g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.52, 1.27, 2.02)), new THREE.LineBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.45 })));
      break;
    }
    case 'mount': {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.55), amberMat));
      [-0.48, 0.48].forEach((x) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.55), amberMat);
        wall.position.set(x, 0.28, 0);
        g.add(wall);
      });
      break;
    }
    case 'pole': {
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.45, 20), metalMat));
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.16), finishMat);
      arm.position.set(0.45, 0, 0);
      g.add(arm);
      break;
    }
    case 'app': {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.25, 0.08), new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.25, metalness: 0.6 })));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 1.08), new THREE.MeshBasicMaterial({ map: makeScreenTexture('APP', '#f59e0b') }));
      scr.position.z = 0.046;
      g.add(scr);
      break;
    }
    case 'cloud': {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.88, 0.08), new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.25, metalness: 0.6 })));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.74), new THREE.MeshBasicMaterial({ map: makeScreenTexture('CLOUD', '#10b981') }));
      scr.position.z = 0.046;
      g.add(scr);
      break;
    }
    case 'ai': {
      // Sleek grounded AI Edge Compute chip module (replaces awkward floating diamond + ring)
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.92), darkPcb);
      g.add(base);
      const heatsink = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.68), new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.3, metalness: 0.75 }));
      heatsink.position.y = 0.12;
      g.add(heatsink);
      // Thin amber neural-core die plate
      const die = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.32), new THREE.MeshPhysicalMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.4, clearcoat: 0.9 }));
      die.position.y = 0.19;
      g.add(die);
      // Subtle heatsink fins
      [-0.24, -0.12, 0.12, 0.24].forEach((z) => {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.03, 0.03), metalMat);
        fin.position.set(0, 0.19, z);
        g.add(fin);
      });
      // Corner gold pins
      [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]].forEach(([x, z]) => {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.08, 8), new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.85, roughness: 0.2 }));
        pin.position.set(x, 0.1, z);
        g.add(pin);
      });
      break;
    }
    default: {
      const partName = String(partMeta?.name || id || '').toLowerCase();
      if (/\b(fan|exhaust|cooler|blower|propeller|rotor)\b/.test(partName)) {
        // Real 3D cooling fan housing + hub + 4 angled spinning blades
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.92), new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.45, metalness: 0.5 }));
        g.add(frame);
        const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.045, 10, 28), metalMat);
        shroud.rotation.x = Math.PI / 2;
        shroud.position.y = 0.11;
        g.add(shroud);
        const rotor = new THREE.Group();
        rotor.position.y = 0.11;
        rotor.userData.isFanRotor = true;
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 16), amberMat);
        rotor.add(hub);
        for (let i = 0; i < 4; i++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.11), finishMat);
          const a = (i * Math.PI) / 2;
          blade.position.set(Math.cos(a) * 0.19, 0, Math.sin(a) * 0.19);
          blade.rotation.y = -a;
          blade.rotation.x = 0.35;
          rotor.add(blade);
        }
        g.add(rotor);
        break;
      }
      const roleColor =
        partMeta?.role === 'Source' ? '#38bdf8' :
        partMeta?.role === 'Processor' ? '#0f766e' :
        partMeta?.role === 'Actuator' ? '#f97316' :
        partMeta?.role === 'Interface' || partMeta?.role === 'Service' ? '#10b981' :
        partMeta?.role === 'Enclosure' ? '#64748b' : '#f59e0b';
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 0.62), finishMat));
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.52), new THREE.MeshStandardMaterial({ color: roleColor, emissive: roleColor, emissiveIntensity: 0.25, roughness: 0.35 }));
      cap.position.y = 0.14;
      g.add(cap);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), amberMat);
      led.position.set(0.28, 0.2, 0.18);
      g.add(led);
    }
  }

  g.traverse((obj) => {
    if (obj.isMesh && id !== 'box') {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
    obj.userData.partId = id;
  });
  return g;
}

function buildChassis(type, finishHex) {
  const g = new THREE.Group();
  if (type === 'none') return g;
  const bodyMat = new THREE.MeshStandardMaterial({ color: finishHex, roughness: 0.45, metalness: 0.35 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.35, metalness: 0.2 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#4b5563', metalness: 0.75, roughness: 0.32 });

  if (type === 'pole') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 0.18, 28), steelMat);
    base.position.y = 0.09;
    g.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.2, 20), steelMat);
    pole.position.y = 1.68;
    g.add(pole);
    const head = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.3, 1.6), bodyMat);
    head.position.y = 1.85;
    g.add(head);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.05, 1.64), trimMat);
    strip.position.y = 1.7;
    g.add(strip);
  } else if (type === 'stake') {
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 0.22, 32), new THREE.MeshStandardMaterial({ color: '#2b211a', roughness: 0.95 }));
    soil.position.y = 0.11;
    g.add(soil);
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.05, 1.9, 16), steelMat);
    stake.position.y = 1.05;
    g.add(stake);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.24, 1.5), bodyMat);
    deck.position.y = 1.4;
    g.add(deck);
  } else if (type === 'wearable') {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 1.7), bodyMat);
    pod.position.y = 0.55;
    g.add(pod);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.12, 12, 32), new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.85 }));
    strap.rotation.x = Math.PI / 2;
    strap.scale.set(1.1, 0.58, 1);
    strap.position.y = 0.52;
    g.add(strap);
  } else if (type === 'breadboard') {
    const board = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 2.8), new THREE.MeshStandardMaterial({ color: '#e7e5e0', roughness: 0.72 }));
    board.position.y = 0.09;
    g.add(board);
    [-1.1, 1.1].forEach((z) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.02, 0.06), trimMat);
      rail.position.set(0, 0.19, z);
      g.add(rail);
    });
  } else {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.42, 2.2), bodyMat);
    plinth.position.y = 0.21;
    g.add(plinth);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.04, 2.24), trimMat);
    strip.position.y = 0.42;
    g.add(strip);
  }

  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

function getBasePositions(parts, chassis, partMap = PM) {
  const elev = chassis === 'pole' ? 2.18 : chassis === 'stake' ? 1.72 : chassis === 'wearable' ? 0.96 : chassis === 'breadboard' ? 0.35 : chassis === 'none' ? 0.25 : 0.68;
  const map = {};
  const sensors = parts.filter((id) => partMap[id]?.cat === 0);
  const brains = parts.filter((id) => partMap[id]?.cat === 1);
  const clouds = parts.filter((id) => partMap[id]?.cat === 2);
  const housing = parts.filter((id) => partMap[id]?.cat === 3);

  sensors.forEach((id, i) => {
    map[id] = new THREE.Vector3((i - (sensors.length - 1) / 2) * 1.05, elev + 0.18, 0.92);
  });
  brains.forEach((id, i) => {
    if (id === 'sol') map[id] = new THREE.Vector3(0, elev + 1.35, -0.45);
    else if (id === 'bat') map[id] = new THREE.Vector3(-0.78, elev + 0.05, -0.3);
    else map[id] = new THREE.Vector3((i - (brains.length - 1) / 2) * 0.55, elev + 0.05, -0.1);
  });
  clouds.forEach((id, i) => {
    map[id] = new THREE.Vector3(id === 'ai' ? -1.15 : 2.15 + i * 0.2, id === 'ai' ? elev + 0.08 : elev + 0.65 + i * 0.3, id === 'ai' ? -0.15 : -0.15);
  });
  housing.forEach((id) => {
    if (id === 'box') map[id] = new THREE.Vector3(0, elev + 0.42, 0);
    else if (id === 'pole') map[id] = new THREE.Vector3(-1.35, elev - 0.1, 0);
    else map[id] = new THREE.Vector3(0, elev - 0.12, 0.95);
  });
  return map;
}

export default function Prototype3D({ s, set, catalog, variant = 'electrical' }) {
  const isElec = variant === 'electrical';
  const objectsKey = isElec ? 'elecObjects' : 'sceneObjects';
  const liveCat = catalog || resolveCatalog(s.customParts, s.catalogEdits);
  const partMap = liveCat.map;
  const allPartsList = liveCat.visible;
  const mountRef = useRef(null);
  const stateRef = useRef({});

  // Open Spatial Builder: every Step 6 component stays individually visible, movable & resizable (no forced sealed box!)
  const [exploded, setExploded] = useState(false);
  const [showProps, setShowProps] = useState(true);

  // Selection can be { type: 'part', id } or { type: 'obj', id }
  const [selected, setSelected] = useState(null);
  const [running, setRunning] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [drawerTab, setDrawerTab] = useState(isElec ? 'parts' : 'shapes');
  const [dragMode, setDragMode] = useState(false);
  const [snapGrid, setSnapGrid] = useState(true);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [webglError, setWebglError] = useState('');
  const [sceneKey, setSceneKey] = useState(0);
  const [eventLog, setEventLog] = useState(
    isElec
      ? 'Electrical 3D — add electronic parts, custom parts, or shapes around your build.'
      : 'Creativity 3D — mix City, Farm, tyres, triangles, pentagons, cylinders & slabs.'
  );

  // Keep drawer tab valid when switching between Electrical and Creativity
  useEffect(() => {
    setSelected(null);
    setDrawerTab(isElec ? 'parts' : 'shapes');
    setDrawerOpen(true);
    setShowProps(true);
    setEventLog(
      isElec
        ? 'Electrical 3D — add electronic parts, custom parts, or shapes around your build.'
        : 'Creativity 3D — mix City, Farm, tyres, triangles, pentagons, cylinders & slabs.'
    );
  }, [isElec]);

  // Custom Shape draft inside drawer
  const [shapeDraft, setShapeDraft] = useState({
    shape: 'box',
    name: 'Custom Block',
    w: 1.5,
    h: 1,
    d: 1.5,
    color: '#e59a1a',
  });

  // Quick Create Custom Part straight inside 3D Studio
  const [partDraft, setPartDraft] = useState({ name: '', cost: '', role: 'Sensor' });
  const [convertDraft, setConvertDraft] = useState({ role: 'Enclosure', cost: '0' });

  const createCustomPartHere = (e) => {
    e?.preventDefault();
    const nm = partDraft.name.trim().slice(0, 48);
    if (!nm) return;
    sfx.chime(s.sound);
    const id = 'cust_' + Date.now() + '_' + Math.floor(Math.random() * 999);
    const cat = ROLE_TO_CAT[partDraft.role] ?? 0;
    const part = {
      id,
      name: nm,
      cat,
      cost: Math.max(0, Math.min(500000, Math.round(Number(partDraft.cost) || 0))),
      role: partDraft.role,
      cx: 1,
      io: '',
      desc: `Custom ${partDraft.role.toLowerCase()} added inside 3D Studio.`,
      custom: true,
    };
    const nextCustoms = [...(Array.isArray(s.customParts) ? s.customParts : []), part];
    set({
      customParts: nextCustoms,
      parts: [...(Array.isArray(s.parts) ? s.parts : []), id],
      partQty: { ...(s.partQty || {}), [id]: 1 },
    });
    setPartDraft({ name: '', cost: '', role: partDraft.role });
    setEventLog(`Created & dropped "${nm}" into your 3D model!`);
  };

  const chassis = s.chassis || 'none';
  const finish = s.finish || 'carbon';
  const sceneTheme = s.sceneTheme || 'grid';
  const themeObj = SCENE_THEMES.find((t) => t.id === sceneTheme) || SCENE_THEMES[0];
  const [isLightTheme, setIsLightTheme] = useState(
    () => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light'
  );
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sync = () => setIsLightTheme(document.documentElement.dataset.theme === 'light');
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);
  const offsets = s.partOffsets || {};
  const partScales = s.partScales && typeof s.partScales === 'object' ? s.partScales : {};
  const showWires = s.showWires !== false;
  const sceneObjects = Array.isArray(s[objectsKey]) ? s[objectsKey] : [];
  const finishObj = FINISHES.find((f) => f.id === finish) || FINISHES[0];

  stateRef.current = {
    running,
    exploded,
    autoSpin,
    sound: s.sound,
    parts: s.parts,
    dragMode,
    snapGrid,
    selected,
    sceneObjects,
    objectsKey,
    offsets,
    set,
  };

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    setWebglError('');

    let renderer;
    let controls;
    let raf = 0;
    let resizeObs;
    let solarTex;
    let cleanupHandlers = () => {};

    try {
      const width = Math.max(el.clientWidth || 0, 320);
      const height = Math.max(el.clientHeight || 0, 440);

      const sceneBg = isLightTheme ? (sceneTheme === 'grid' ? '#eaeff0' : '#dce6e0') : themeObj.bg;
      const sceneFloor = isLightTheme && sceneTheme === 'grid' ? '#dde4e2' : themeObj.floor;
      const sceneGridA = isLightTheme && sceneTheme === 'grid' ? '#adb9b6' : themeObj.gridA;
      const sceneGridB = isLightTheme && sceneTheme === 'grid' ? '#c8d2cf' : themeObj.gridB;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(sceneBg);
      scene.fog = new THREE.Fog(sceneBg, 16, 36);

      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
      camera.position.set(5.8, 4.2, 7.0);

      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      el.replaceChildren();
      el.appendChild(renderer.domElement);

      const onContextLost = (e) => {
        e.preventDefault();
        setWebglError('3D graphics context was reset by your browser.');
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.minDistance = 2.8;
      controls.maxDistance = 24;
      controls.maxPolarAngle = Math.PI / 2 - 0.03;
      controls.target.set(0, chassis === 'pole' ? 1.5 : 0.75, 0);

      // Brighter 3-point editorial studio lighting so the hero model pops crisply
      scene.add(new THREE.HemisphereLight('#ffffff', isLightTheme ? '#cbd5e1' : '#262833', isLightTheme ? 1.65 : 1.25));
      const key = new THREE.DirectionalLight('#fff8eb', 2.2);
      key.position.set(7, 13, 8);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -10;
      key.shadow.camera.right = 10;
      key.shadow.camera.top = 10;
      key.shadow.camera.bottom = -10;
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 36;
      scene.add(key);

      const rim = new THREE.DirectionalLight('#f59e0b', 1.25);
      rim.position.set(-7, 5.5, -6);
      scene.add(rim);

      const fill = new THREE.DirectionalLight('#38bdf8', 0.45);
      fill.position.set(-5, 3, 7);
      scene.add(fill);

      // Ground plane matching selected world theme
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(22, 64),
        new THREE.MeshStandardMaterial({ color: sceneFloor, roughness: 0.88, metalness: 0.08 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      const grid = new THREE.GridHelper(18, 36, sceneGridA, sceneGridB);
      grid.position.y = 0.006;
      scene.add(grid);

      // Pedestal ring & electronics assembly ONLY in Electrical mode (Creativity mode stays a clean open world!)
      const pedestalMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 0.6, roughness: 0.25, metalness: 0.4 });
      const pedestalRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.025, 10, 64), pedestalMat);
      pedestalRing.rotation.x = Math.PI / 2;
      pedestalRing.position.y = 0.02;
      pedestalRing.visible = isElec;
      scene.add(pedestalRing);

      const waveMat = new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.0, side: THREE.DoubleSide });
      const radarWave = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.34, 64), waveMat);
      radarWave.rotation.x = -Math.PI / 2;
      radarWave.position.y = 0.03;
      radarWave.visible = isElec;
      scene.add(radarWave);

      solarTex = makeSolarTexture();
      const assembly = new THREE.Group();
      scene.add(assembly);

      const partNodes = {};
      if (isElec) {
        const safeParts = Array.isArray(s.parts) ? s.parts : [];
        const safeFixes = Array.isArray(s.fixes) ? s.fixes : [];
        const validParts = safeParts.filter((id) => partMap[id]);
        if (chassis !== 'none') assembly.add(buildChassis(chassis, finishObj.hex));

        const basePos = getBasePositions(validParts, chassis, partMap);

        validParts.forEach((id) => {
          const mesh = buildPartMesh(id, finishObj.hex, solarTex, partMap[id]);
          const bp = basePos[id] || new THREE.Vector3(0, 1, 0);
          const off = offsets[id] || [0, 0, 0];
          const home = new THREE.Vector3(bp.x + off[0], bp.y + off[1], bp.z + off[2]);
          mesh.position.copy(home);
          const sc = Math.max(0.4, Math.min(3, Number(partScales[id]) || 1));
          mesh.scale.setScalar(sc);
          mesh.userData = { partId: id, home, basePos: bp };
          partNodes[id] = mesh;
          assembly.add(mesh);
        });

        // Step 9 visual fix modules remain visible as distinct add-ons
        if (safeFixes.includes('offline')) {
          const chip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.28), new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.85, roughness: 0.2 }));
          chip.position.set(0.85, chassis === 'pole' ? 2.02 : 0.48, 0.38);
          assembly.add(chip);
        }
        if (safeFixes.includes('voice')) {
          const spk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 20), new THREE.MeshStandardMaterial({ color: '#10b981', metalness: 0.4, roughness: 0.4 }));
          spk.rotation.x = Math.PI / 2;
          spk.position.set(0.95, chassis === 'pole' ? 1.85 : 0.28, 1.12);
          assembly.add(spk);
        }
      }

      // World Props / Custom Shapes (always visible in Creativity mode, toggleable in Electrical mode)
      const sceneNodes = {};
      if (showProps || !isElec) {
        sceneObjects.forEach((obj) => {
          const mesh = buildSceneObjectMesh(obj);
          const [px, py, pz] = obj.pos || [0, 0, 0];
          const [sx, sy, sz] = obj.scale || [1, 1, 1];
          mesh.position.set(px, py, pz);
          mesh.scale.set(sx, sy, sz);
          mesh.rotation.y = obj.rotY || 0;
          mesh.rotation.x = obj.rotX || 0;
          sceneNodes[obj.id] = mesh;
          scene.add(mesh);
        });
      }

      // Flowing 3D wires between connected electronics (Electrical mode only)
      const packetMeshes = [];
      const isMechanical = (id) => /\b(fan|exhaust|cooler|blower|propeller|rotor|pump|valve|hinge|wheel)\b/i.test(partMap[id]?.name || '');
      if (isElec && showWires) {
        const validParts = (Array.isArray(s.parts) ? s.parts : []).filter((id) => partMap[id]);
        const sensors = validParts.filter((id) => partMap[id]?.cat === 0 && !isMechanical(id));
        const brains = validParts.filter((id) => partMap[id]?.cat === 1 && !isMechanical(id));
        const clouds = validParts.filter((id) => partMap[id]?.cat === 2 && !isMechanical(id));

        const addLink = (aId, bId, color = '#f59e0b') => {
          if (!partNodes[aId] || !partNodes[bId]) return;
          const p1 = partNodes[aId].position.clone();
          const p2 = partNodes[bId].position.clone();
          const mid = p1.clone().lerp(p2, 0.5);
          mid.y += 0.45;
          const curve = new THREE.CatmullRomCurve3([p1, mid, p2]);
          assembly.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.022, 8, false), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.28, roughness: 0.4 })));
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), new THREE.MeshBasicMaterial({ color: color === '#10b981' ? '#6ee7b7' : '#fde68a' }));
          dot.visible = false;
          assembly.add(dot);
          packetMeshes.push({ mesh: dot, curve, offset: Math.random() });
        };

        const primaryBrain = brains.find((id) => ['esp', 'uno', 'rpi'].includes(id)) || brains[0];
        if (primaryBrain) {
          sensors.forEach((sid) => addLink(sid, primaryBrain, '#f59e0b'));
          brains.filter((b) => b !== primaryBrain).forEach((bid) => addLink(bid, primaryBrain, '#38bdf8'));
          clouds.forEach((cid) => addLink(primaryBrain, cid, '#10b981'));
        }
      }

      // Subtle floor ring marking the picked-up / selected object
      const ringGeo = new THREE.RingGeometry(0.65, 0.78, 32);
      const ringMat = new THREE.MeshBasicMaterial({ color: '#f59e0b', side: THREE.DoubleSide, transparent: true, opacity: 0.8 });
      const dragRing = new THREE.Mesh(ringGeo, ringMat);
      dragRing.rotation.x = -Math.PI / 2;
      dragRing.position.y = 0.02;
      dragRing.visible = false;
      scene.add(dragRing);

      // Raycaster for picking, selecting, AND direct 3D drag-and-drop!
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const hitPoint = new THREE.Vector3();
      const dragOffset = new THREE.Vector3();
      let activeDrag = null; // { type: 'obj'|'part', id, mesh, basePos }
      let downPos = { x: 0, y: 0 };

      const snapVal = (v) => (stateRef.current.snapGrid ? Math.round(v * 2) / 2 : Math.round(v * 100) / 100);

      const getPointer = (e) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onDown = (e) => {
        downPos = { x: e.clientX, y: e.clientY };
        getPointer(e);
        raycaster.setFromCamera(pointer, camera);
        const pickables = [...Object.values(partNodes), ...Object.values(sceneNodes)];
        const hits = raycaster.intersectObjects(pickables, true);
        if (!hits.length) return;

        const ud = hits[0].object.userData;
        const hitType = ud.sceneObjId ? 'obj' : ud.partId && partMap[ud.partId] ? 'part' : null;
        const hitId = ud.sceneObjId || ud.partId;
        if (!hitType || !hitId) return;

        const curSel = stateRef.current.selected;
        const canDrag = stateRef.current.dragMode || e.shiftKey || (curSel && curSel.type === hitType && curSel.id === hitId);
        if (!canDrag) return;

        const mesh = hitType === 'obj' ? sceneNodes[hitId] : partNodes[hitId];
        if (!mesh) return;

        controls.enabled = false;
        dragPlane.constant = -mesh.position.y;
        raycaster.ray.intersectPlane(dragPlane, hitPoint);
        dragOffset.copy(mesh.position).sub(hitPoint);
        activeDrag = {
          type: hitType,
          id: hitId,
          mesh,
          basePos: mesh.userData.basePos || new THREE.Vector3(),
        };
        dragRing.position.set(mesh.position.x, 0.025, mesh.position.z);
        dragRing.visible = true;
        renderer.domElement.style.cursor = 'grabbing';
        sfx.click(stateRef.current.sound);
        setSelected({ type: hitType, id: hitId });
        if (renderer.domElement.setPointerCapture) {
          try { renderer.domElement.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        }
      };

      const onMove = (e) => {
        if (!activeDrag) return;
        getPointer(e);
        raycaster.setFromCamera(pointer, camera);
        if (raycaster.ray.intersectPlane(dragPlane, hitPoint)) {
          const nx = snapVal(Math.max(-9, Math.min(9, hitPoint.x + dragOffset.x)));
          const nz = snapVal(Math.max(-9, Math.min(9, hitPoint.z + dragOffset.z)));
          activeDrag.mesh.position.x = nx;
          activeDrag.mesh.position.z = nz;
          if (activeDrag.type === 'part') {
            activeDrag.mesh.userData.home.set(nx, activeDrag.mesh.position.y, nz);
          }
          dragRing.position.set(nx, 0.025, nz);
        }
      };

      const onUp = (e) => {
        if (activeDrag) {
          const d = activeDrag;
          activeDrag = null;
          controls.enabled = true;
          dragRing.visible = false;
          renderer.domElement.style.cursor = stateRef.current.dragMode ? 'grab' : '';
          const nx = snapVal(d.mesh.position.x);
          const nz = snapVal(d.mesh.position.z);
          if (d.type === 'obj') {
            const curObjs = stateRef.current.sceneObjects || [];
            const key = stateRef.current.objectsKey;
            stateRef.current.set({
              [key]: curObjs.map((o) =>
                o.id === d.id ? { ...o, pos: [nx, o.pos[1], nz] } : o
              ),
            });
            setEventLog(`Dropped object at (${nx}, ${nz})`);
          } else {
            const curOff = stateRef.current.offsets || {};
            const bp = d.basePos;
            const prevOff = curOff[d.id] || [0, 0, 0];
            stateRef.current.set({
              partOffsets: {
                ...curOff,
                [d.id]: [
                  Math.round((nx - bp.x) * 100) / 100,
                  prevOff[1],
                  Math.round((nz - bp.z) * 100) / 100,
                ],
              },
            });
            setEventLog(`Moved ${partMap[d.id]?.name || 'part'} to (${nx}, ${nz})`);
          }
          sfx.snap(stateRef.current.sound);
          return;
        }

        if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
        getPointer(e);
        raycaster.setFromCamera(pointer, camera);
        const pickables = [...Object.values(partNodes), ...Object.values(sceneNodes)];
        const hits = raycaster.intersectObjects(pickables, true);
        if (hits.length) {
          const ud = hits[0].object.userData;
          if (ud.sceneObjId) {
            sfx.click(stateRef.current.sound);
            setSelected({ type: 'obj', id: ud.sceneObjId });
            const found = sceneObjects.find((o) => o.id === ud.sceneObjId);
            if (found) setEventLog(`Selected ${found.name} — drag it directly across the 3D scene!`);
          } else if (ud.partId && partMap[ud.partId]) {
            sfx.click(stateRef.current.sound);
            setSelected({ type: 'part', id: ud.partId });
            setEventLog(`${partMap[ud.partId].name} — drag it directly or use inspector controls.`);
          }
        } else {
          setSelected(null);
        }
      };

      renderer.domElement.addEventListener('pointerdown', onDown);
      renderer.domElement.addEventListener('pointermove', onMove);
      renderer.domElement.addEventListener('pointerup', onUp);

      el.__cameraApi = {
        preset(mode) {
          if (mode === 'top') camera.position.set(0.1, 13.5, 1.2);
          else if (mode === 'front') camera.position.set(0, 3.0, 11.5);
          else camera.position.set(7.2, 5.4, 8.8);
          controls.target.set(0, chassis === 'pole' ? 1.5 : 0.75, 0);
          controls.update();
        },
        projectDrop(clientX, clientY) {
          const rect = renderer.domElement.getBoundingClientRect();
          pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
          const pt = new THREE.Vector3();
          if (raycaster.ray.intersectPlane(groundPlane, pt)) {
            return [
              snapVal(Math.max(-8.5, Math.min(8.5, pt.x))),
              0,
              snapVal(Math.max(-8.5, Math.min(8.5, pt.z))),
            ];
          }
          return [0, 0, 2.5];
        },
        snapshot() {
          renderer.render(scene, camera);
          return renderer.domElement.toDataURL('image/png');
        },
      };

      const onResize = () => {
        if (!el || !renderer) return;
        const w = Math.max(el.clientWidth || 0, 320);
        const h = Math.max(el.clientHeight || 0, 440);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', onResize);
      if (typeof ResizeObserver !== 'undefined') {
        resizeObs = new ResizeObserver(onResize);
        resizeObs.observe(el);
      }

      cleanupHandlers = () => {
        window.removeEventListener('resize', onResize);
        renderer.domElement.removeEventListener('pointerdown', onDown);
        renderer.domElement.removeEventListener('pointermove', onMove);
        renderer.domElement.removeEventListener('pointerup', onUp);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      };

      let lastLogAt = 0;
      let logIdx = 0;
      const clock = new THREE.Clock();

      const animate = () => {
        raf = requestAnimationFrame(animate);
        const dt = clock.getDelta();
        const t = clock.elapsedTime;
        const { running: isRun, exploded: isExp, autoSpin: isSpin, parts: curParts } = stateRef.current;

        controls.autoRotate = isSpin;
        controls.autoRotateSpeed = isRun ? 2.2 : 1.1;
        controls.update();

        // Living centerpiece animations: breathing pedestal glow + expanding radar wave during simulation
        pedestalMat.emissiveIntensity = isRun ? 0.9 + Math.sin(t * 4.5) * 0.45 : 0.45 + Math.sin(t * 1.8) * 0.18;
        if (isRun) {
          const wPhase = (t * 0.65) % 1;
          const ws = 1 + wPhase * 1.65;
          radarWave.scale.set(ws, ws, 1);
          waveMat.opacity = (1 - wPhase) * 0.42;
        } else {
          const idlePhase = (t * 0.25) % 1;
          const ws = 1 + idlePhase * 0.4;
          radarWave.scale.set(ws, ws, 1);
          waveMat.opacity = (1 - idlePhase) * 0.12;
        }

        assembly.position.y = isExp ? Math.sin(t * 1.4) * 0.03 : 0;

        Object.entries(partNodes).forEach(([id, obj]) => {
          const home = obj.userData.home;
          const cat = partMap[id]?.cat ?? 0;
          const dir = home.clone().sub(new THREE.Vector3(0, 0.9, 0));
          if (dir.lengthSq() < 0.01) dir.set(0, 1, 0);
          dir.normalize();
          const target = isExp ? home.clone().addScaledVector(dir, cat === 3 ? 1.55 : 0.95) : home.clone();
          if (cat === 2 && id !== 'ai') target.y += Math.sin(t * 1.8 + home.x) * 0.08;
          obj.traverse((child) => {
            if (child.userData?.isFanRotor) child.rotation.y += dt * (isRun ? 8.5 : 1.6);
          });
          obj.position.lerp(target, 0.08);
        });

        packetMeshes.forEach((p, idx) => {
          p.mesh.visible = isRun;
          if (isRun) {
            const u = (t * 0.55 + p.offset + idx * 0.13) % 1;
            p.curve.getPointAt(u, p.mesh.position);
          }
        });

        if (isRun && curParts.length && t - lastLogAt > 1.25) {
          lastLogAt = t;
          const pid = curParts[logIdx % curParts.length];
          if (partMap[pid]) setEventLog(MSG[partMap[pid].cat]?.(partMap[pid].name) || `${partMap[pid].name} active`);
          logIdx++;
        }

        renderer.render(scene, camera);
      };
      animate();
    } catch (err) {
      console.error('3D Studio init error:', err);
      setWebglError(String(err?.message || 'Unable to start WebGL 3D view.'));
    }

    return () => {
      cancelAnimationFrame(raf);
      if (resizeObs) resizeObs.disconnect();
      cleanupHandlers();
      if (controls) controls.dispose();
      if (solarTex) solarTex.dispose();
      if (renderer) {
        renderer.dispose();
        if (typeof renderer.forceContextLoss === 'function') renderer.forceContextLoss();
      }
    };
  }, [
    variant,
    (s.parts || []).join(','),
    (s.fixes || []).join(','),
    (s.customParts || []).length,
    chassis,
    finish,
    sceneTheme,
    JSON.stringify(offsets),
    JSON.stringify(partScales),
    showWires,
    showProps,
    JSON.stringify(sceneObjects),
    sceneKey,
    isLightTheme,
  ]);

  // --- Helpers for placing & transforming ANY object ---
  const addProp = (propDef, dropPos = null) => {
    sfx.snap(s.sound);
    const id = 'obj_' + Date.now() + '_' + Math.floor(Math.random() * 999);
    const jitterX = (Math.random() - 0.5) * 4.5;
    const jitterZ = (Math.random() > 0.5 ? 1 : -1) * (2.6 + Math.random() * 2.2);
    const pos = dropPos || [Math.round(jitterX * 2) / 2, 0, Math.round(jitterZ * 2) / 2];
    const obj = {
      id,
      kind: 'prop',
      propType: propDef.id,
      name: propDef.name,
      pos,
      scale: [1, 1, 1],
      rotY: 0,
      color: propDef.color || '#8b8f96',
    };
    set({ [objectsKey]: [...sceneObjects, obj] });
    setSelected({ type: 'obj', id });
    setEventLog(`Dropped ${propDef.name} at (${pos[0]}, ${pos[2]}) — drag it anytime!`);
  };

  const addCustomShape = (dropPos = null, shapeOverride = null) => {
    sfx.chime(s.sound);
    const chosenShape = shapeOverride || shapeDraft.shape;
    const id = 'shp_' + Date.now() + '_' + Math.floor(Math.random() * 999);
    const pos = dropPos || [Math.round((Math.random() - 0.5) * 3 * 2) / 2, 0, isElec ? 2.4 : 0];
    const shName = CUSTOM_SHAPES.find((x) => x.id === chosenShape)?.name || 'Custom Shape';
    const scale = shapeOverride && chosenShape === 'tyre'
      ? [1, 1, 1]
      : shapeOverride && chosenShape === 'tube'
      ? [1, 1, 1]
      : [shapeDraft.w, shapeDraft.h, shapeDraft.d];
    const obj = {
      id,
      kind: 'shape',
      shape: chosenShape,
      name: shapeOverride
        ? shName
        : shapeDraft.name.trim() === 'Custom Block' || !shapeDraft.name.trim()
        ? shName
        : shapeDraft.name.trim(),
      pos,
      scale,
      rotY: 0,
      rotX: 0,
      color: shapeDraft.color,
    };
    set({ [objectsKey]: [...sceneObjects, obj] });
    setSelected({ type: 'obj', id });
    setEventLog(`Added "${obj.name}" — drag it or adjust Len / Hgt / Thick / Turn!`);
  };

  const startDragPayload = (e, payload) => {
    e.dataTransfer.setData('application/x-idealab', JSON.stringify(payload));
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleCanvasDragOver = (e) => {
    if (e.dataTransfer.types.includes('application/x-idealab')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!isDraggingOver) setIsDraggingOver(true);
    }
  };

  const handleCanvasDrop = (e) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const raw = e.dataTransfer.getData('application/x-idealab');
    if (!raw) return;
    try {
      const payload = JSON.parse(raw);
      const pos = mountRef.current?.__cameraApi?.projectDrop(e.clientX, e.clientY) || [0, 0, 2.5];
      if (payload.kind === 'prop') {
        addProp(payload.item, pos);
      } else if (payload.kind === 'shape') {
        addCustomShape(pos, payload.shapeId || null);
      } else if (payload.kind === 'part' && partMap[payload.id]) {
        sfx.snap(s.sound);
        const already = s.parts.includes(payload.id);
        const bp = getBasePositions(already ? s.parts : [...s.parts, payload.id], chassis, partMap)[payload.id] || new THREE.Vector3();
        set({
          parts: already ? s.parts : [...s.parts, payload.id],
          partOffsets: {
            ...offsets,
            [payload.id]: [
              Math.round((pos[0] - bp.x) * 100) / 100,
              0,
              Math.round((pos[2] - bp.z) * 100) / 100,
            ],
          },
        });
        setSelected({ type: 'part', id: payload.id });
        setEventLog(`Dropped ${partMap[payload.id].name} onto the 3D scene!`);
      }
    } catch {
      // ignore invalid drag payload
    }
  };

  const loadDiorama = (key) => {
    const tpl = DIORAMA_TEMPLATES[key];
    if (!tpl) return;
    sfx.chime(s.sound);
    const stamped = tpl.objects.map((o, i) => ({
      ...o,
      id: `dio_${key}_${Date.now()}_${i}`,
    }));
    set({ sceneTheme: tpl.theme, [objectsKey]: stamped });
    setDrawerOpen(false);
    setEventLog(`Loaded ${key === 'city' ? 'Smart City Block' : 'Smart Farm Setup'}! Click any item to customize.`);
  };

  const updateSelectedObj = (patch) => {
    if (!selected || selected.type !== 'obj') return;
    set({
      [objectsKey]: sceneObjects.map((o) => (o.id === selected.id ? { ...o, ...patch } : o)),
    });
  };

  const nudgePart = (axis, delta) => {
    if (!selected || selected.type !== 'part') return;
    sfx.click(s.sound);
    const cur = offsets[selected.id] || [0, 0, 0];
    const next = [...cur];
    next[axis] = Math.round((next[axis] + delta) * 10) / 10;
    set({ partOffsets: { ...offsets, [selected.id]: next } });
  };

  const duplicateSelectedObj = () => {
    if (!selected || selected.type !== 'obj') return;
    const orig = sceneObjects.find((o) => o.id === selected.id);
    if (!orig) return;
    sfx.pop(s.sound);
    const id = 'dup_' + Date.now();
    const copy = {
      ...orig,
      id,
      name: orig.name,
      pos: [orig.pos[0] + 1.4, orig.pos[1], orig.pos[2] + 0.6],
    };
    set({ [objectsKey]: [...sceneObjects, copy] });
    setSelected({ type: 'obj', id });
  };

  const deleteSelected = () => {
    if (!selected) return;
    sfx.click(s.sound);
    if (selected.type === 'obj') {
      set({ [objectsKey]: sceneObjects.filter((o) => o.id !== selected.id) });
    } else {
      set({ parts: s.parts.filter((x) => x !== selected.id) });
    }
    setSelected(null);
  };

  const takeSnapshot = () => {
    const api = mountRef.current?.__cameraApi;
    if (!api) return;
    sfx.chime(s.sound);
    const dataUrl = api.snapshot();
    set(isElec ? { snapshotElec: dataUrl, snapshot3d: dataUrl } : { snapshot3d: dataUrl });
    setEventLog('Snapshot saved to Step 10 Pitch Card!');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${(s.title || s.sub || 'idea-lab-3d').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    a.click();
  };

  const selObj = selected?.type === 'obj' ? sceneObjects.find((o) => o.id === selected.id) : null;
  const selPart = selected?.type === 'part' ? partMap[selected.id] : null;
  const availableToAdd = allPartsList.filter((p) => !s.parts.includes(p.id));

  return (
    <div className="space-y-3.5">
      {/* Row 1: World Environment + Chassis Base + Material Finish */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {SCENE_THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                sfx.click(s.sound);
                set({ sceneTheme: t.id });
              }}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                sceneTheme === t.id ? 'bg-acc text-ink' : 'border border-white/[0.08] text-mut hover:text-tx'
              }`}
            >
              {t.name}
            </button>
          ))}
        </div>

        {isElec && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={chassis}
              onChange={(e) => {
                sfx.snap(s.sound);
                set({ chassis: e.target.value });
              }}
              className="rounded-full border border-white/10 bg-surf px-3 py-1 text-xs text-tx outline-none"
              title="Prototype base"
            >
              {CHASSIS_PRESETS.map((c) => (
                <option key={c.id} value={c.id}>
                  Base: {c.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              {FINISHES.map((f) => (
                <button
                  key={f.id}
                  onClick={() => {
                    sfx.click(s.sound);
                    set({ finish: f.id });
                  }}
                  title={f.name}
                  className={`h-5 w-5 rounded-full border-2 transition ${
                    finish === f.id ? 'scale-110 border-acc' : 'border-white/20 opacity-80'
                  }`}
                  style={{ backgroundColor: f.hex }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* The 3D Viewport (supports direct drag-and-drop!) */}
      <div
        onDragOver={handleCanvasDragOver}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={handleCanvasDrop}
        className={`relative overflow-hidden rounded-3xl border shadow-[0_24px_80px_rgba(0,0,0,0.55)] transition ${
          isLightTheme ? 'bg-[#eaeff0]' : 'bg-[#101014]'
        } ${
          isDraggingOver ? 'border-acc ring-2 ring-acc/40' : 'border-white/[0.1]'
        }`}
      >
        <div className="relative">
          <div
            ref={mountRef}
            className={`h-[340px] w-full touch-none sm:h-[420px] lg:h-[540px] ${
              dragMode ? 'cursor-move' : 'cursor-grab active:cursor-grabbing'
            }`}
          />

        {isDraggingOver && (
          <div className="pointer-events-none absolute inset-4 z-30 grid place-items-center rounded-2xl border-2 border-dashed border-acc bg-acc/10 backdrop-blur-[1px]">
            <span className="rounded-full bg-ink/85 px-4 py-1.5 text-xs font-medium text-acc">
              Release to drop here
            </span>
          </div>
        )}

        {webglError && (
          <div className="absolute inset-0 z-20 grid place-items-center bg-[#101014]/95 p-6 text-center">
            <div className="max-w-sm space-y-3">
              <div className="text-sm font-medium text-acc">3D view needed a reset</div>
              <p className="text-xs text-mut">{webglError}</p>
              <button onClick={() => setSceneKey((k) => k + 1)} className="rounded-full bg-acc px-4 py-2 text-xs font-medium text-ink">
                Reload 3D View
              </button>
            </div>
          </div>
        )}

        {/* Camera Presets + Move / Snap Pick-and-Drop toggles */}
        <div className="absolute left-2.5 top-2.5 flex max-w-[calc(100%-140px)] flex-wrap items-center gap-1 sm:left-4 sm:top-4 sm:max-w-none sm:gap-1.5">
          <div className="flex items-center gap-1 rounded-full border border-white/10 bg-ink/75 p-1 backdrop-blur-md">
            {[['iso', '3/4'], ['front', 'Front'], ['top', 'Top']].map(([mode, label]) => (
              <button key={mode} onClick={() => mountRef.current?.__cameraApi?.preset(mode)} className="rounded-full px-2.5 py-1 text-[11px] text-mut hover:bg-white/10 hover:text-tx">
                {label}
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              sfx.click(s.sound);
              setDragMode((m) => !m);
              setEventLog(!dragMode ? 'Pick & Drop mode ON — grab any object and drag it around!' : 'Orbit mode ON — drag canvas to rotate, or select an object first to drag it.');
            }}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium backdrop-blur-md transition ${
              dragMode ? 'border-acc bg-acc text-ink' : 'border-white/[0.12] bg-ink/75 text-tx/90 hover:border-acc/50'
            }`}
            title="Toggle direct 3D drag-and-drop mode"
          >
            <Hand size={12} />
            {dragMode ? 'Moving Parts' : 'Pick & Drop'}
          </button>

          <button
            onClick={() => {
              sfx.click(s.sound);
              setSnapGrid((x) => !x);
            }}
            className={`flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] backdrop-blur-md transition ${
              snapGrid ? 'border-acc/40 bg-acc/15 text-acc' : 'border-white/[0.12] bg-ink/75 text-mut'
            }`}
            title="Snap dragged objects to 0.5 grid"
          >
            <Magnet size={11} />
            Snap
          </button>
        </div>

        {/* Right tools */}
        <div className="absolute right-2.5 top-2.5 flex flex-wrap justify-end gap-1 sm:right-4 sm:top-4 sm:gap-1.5">
          {isElec && (
            <>
              <button
                onClick={() => { sfx.click(s.sound); set({ showWires: !showWires }); }}
                title="Show or hide signal wires between electronics"
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs backdrop-blur-md transition ${showWires ? 'border-acc/40 bg-acc/15 text-acc' : 'border-white/[0.12] bg-ink/75 text-mut hover:border-acc/50'}`}
              >
                {showWires ? 'Wires On' : 'Wires Off'}
              </button>
              <button
                onClick={() => { sfx.click(s.sound); setExploded((x) => !x); }}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs backdrop-blur-md transition ${exploded ? 'border-acc bg-acc text-ink' : 'border-white/[0.12] bg-ink/75 text-tx/90 hover:border-acc/50'}`}
              >
                <Layers size={13} />
                {exploded ? 'Compact' : 'Spread'}
              </button>
            </>
          )}
          <button
            onClick={() => { sfx.click(s.sound); setAutoSpin((x) => !x); }}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs backdrop-blur-md transition ${autoSpin ? 'border-acc bg-acc/20 text-acc' : 'border-white/[0.12] bg-ink/75 text-tx/90 hover:border-acc/50'}`}
          >
            <RotateCw size={13} />
            Spin
          </button>
          <button
            onClick={takeSnapshot}
            className="flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-ink/75 px-3 py-1.5 text-xs text-tx/90 backdrop-blur-md hover:border-acc/50"
          >
            <Camera size={13} />
            Snapshot
          </button>
        </div>

        {/* Bottom-left triggers */}
        <div className="absolute bottom-3 left-2.5 flex flex-wrap items-center gap-1.5 sm:bottom-4 sm:left-4 sm:gap-2">
          {isElec && (
            <button
              onClick={() => { sfx.pop(s.sound); setRunning((x) => !x); }}
              className={`sheen-btn flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium shadow-lg transition sm:px-4 sm:py-2 ${running ? 'border border-acc bg-ink/90 text-acc' : 'bg-acc text-ink hover:brightness-110'}`}
            >
              {running ? <Square size={12} /> : <Play size={12} />}
              {running ? 'Stop' : 'Simulate'}
            </button>
          )}
          <button
            onClick={() => {
              sfx.click(s.sound);
              setDrawerOpen((x) => {
                const next = !x;
                if (next) setShowProps(true);
                return next;
              });
            }}
            className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium backdrop-blur-md transition sm:px-4 sm:py-2 ${drawerOpen ? 'border-acc bg-acc text-ink' : 'border-white/15 bg-ink/85 text-tx hover:border-acc/50'}`}
          >
            <Plus size={13} />
            {isElec ? 'Parts & Shapes' : 'City, Farm & Shapes'}
          </button>
          {isElec && sceneObjects.length > 0 && (
            <button
              onClick={() => { sfx.click(s.sound); setShowProps((p) => !p); }}
              className={`rounded-full border px-3 py-1.5 text-[11px] backdrop-blur-md transition sm:py-2 ${showProps ? 'border-acc/40 bg-acc/15 text-acc' : 'border-white/15 bg-ink/80 text-mut hover:text-tx'}`}
            >
              {showProps ? `Hide Shapes (${sceneObjects.length})` : `Show Shapes (${sceneObjects.length})`}
            </button>
          )}
        </div>
        </div>

        {/* Interactive Drawer: Electrical = [Parts, Shapes] | Creativity = [City, Farm, Shapes]
            On desktop (lg+) floats cleanly inside 3D viewport; on phone/tablet flows below canvas with zero overlap! */}
        {drawerOpen && (
          <div className="border-t border-white/[0.08] bg-[#141418]/[0.98] p-4 lg:absolute lg:bottom-16 lg:left-4 lg:z-20 lg:max-h-[410px] lg:w-[332px] lg:overflow-y-auto lg:rounded-2xl lg:border lg:border-white/[0.12] lg:bg-[#141418]/[0.96] lg:shadow-2xl lg:backdrop-blur-xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex gap-1 rounded-full bg-white/5 p-0.5 text-[11px]">
                {(isElec
                  ? [['parts', 'Parts'], ['shapes', 'Shapes']]
                  : [['city', 'City'], ['farm', 'Farm'], ['shapes', 'Shapes']]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setDrawerTab(id)}
                    className={`rounded-full px-2.5 py-1 font-medium transition ${drawerTab === id ? 'bg-acc text-ink' : 'text-mut hover:text-tx'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button onClick={() => setDrawerOpen(false)} className="text-mut hover:text-tx">
                <X size={14} />
              </button>
            </div>

            {drawerTab === 'city' && (
              <div className="space-y-3">
                <button onClick={() => loadDiorama('city')} className="w-full rounded-xl border border-acc/40 bg-acc/10 px-3 py-2 text-xs font-medium text-acc hover:bg-acc/20">
                  Load Full Smart City Block (1-click)
                </button>
                <div className="grid grid-cols-2 gap-1.5">
                  {CITY_PROPS.map((p) => (
                    <button
                      key={p.id}
                      draggable
                      onDragStart={(e) => startDragPayload(e, { kind: 'prop', item: p })}
                      onClick={() => addProp(p)}
                      className="flex cursor-grab items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.02] px-2.5 py-2 text-left text-xs hover:border-acc/50 active:cursor-grabbing"
                      title="Click to add or drag straight onto 3D scene"
                    >
                      <span>{p.name}</span>
                      <Plus size={11} className="text-acc" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {drawerTab === 'farm' && (
              <div className="space-y-3">
                <button onClick={() => loadDiorama('farm')} className="w-full rounded-xl border border-acc/40 bg-acc/10 px-3 py-2 text-xs font-medium text-acc hover:bg-acc/20">
                  Load Full Smart Farm Setup (1-click)
                </button>
                <div className="grid grid-cols-2 gap-1.5">
                  {FARM_PROPS.map((p) => (
                    <button
                      key={p.id}
                      draggable
                      onDragStart={(e) => startDragPayload(e, { kind: 'prop', item: p })}
                      onClick={() => addProp(p)}
                      className="flex cursor-grab items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.02] px-2.5 py-2 text-left text-xs hover:border-acc/50 active:cursor-grabbing"
                      title="Click to add or drag straight onto 3D scene"
                    >
                      <span>{p.name}</span>
                      <Plus size={11} className="text-acc" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {drawerTab === 'shapes' && (
              <div className="space-y-2.5 text-xs">
                <div className="text-[10px] text-mut">
                  Click any shape to drop it straight into 3D (or drag onto floor):
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {CUSTOM_SHAPES.map((sh) => (
                    <button
                      key={sh.id}
                      draggable
                      onDragStart={(e) => startDragPayload(e, { kind: 'shape', shapeId: sh.id })}
                      onClick={() => {
                        setShapeDraft({ ...shapeDraft, shape: sh.id });
                        addCustomShape(null, sh.id);
                      }}
                      title="Click to drop straight into 3D or drag onto floor"
                      className={`flex cursor-grab items-center justify-between rounded-xl border px-2.5 py-2 text-left transition active:cursor-grabbing ${
                        shapeDraft.shape === sh.id
                          ? 'border-acc bg-acc/15 text-acc'
                          : 'border-white/[0.08] bg-white/[0.02] text-tx/90 hover:border-acc/50'
                      }`}
                    >
                      <span className="truncate">{sh.name}</span>
                      <Plus size={11} className="shrink-0 text-acc" />
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="mr-0.5 text-[10px] text-mut">Color:</span>
                  {PROP_COLORS.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setShapeDraft({ ...shapeDraft, color: c.hex })}
                      title={c.label}
                      className={`h-5 w-5 rounded-full border-2 ${shapeDraft.color === c.hex ? 'scale-110 border-tx' : 'border-transparent'}`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[['w', 'Length'], ['h', 'Height'], ['d', 'Thick / W']].map(([k, lbl]) => (
                    <label key={k} className="block">
                      <span className="text-[10px] text-mut">{lbl}: {shapeDraft[k].toFixed(1)}</span>
                      <input
                        type="range"
                        min="0.1"
                        max="5.5"
                        step="0.05"
                        value={shapeDraft[k]}
                        onChange={(e) => setShapeDraft({ ...shapeDraft, [k]: Number(e.target.value) })}
                        className="w-full accent-amber-500"
                      />
                    </label>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    value={shapeDraft.name}
                    onChange={(e) => setShapeDraft({ ...shapeDraft, name: e.target.value })}
                    placeholder="Optional name..."
                    className="min-w-0 flex-1 rounded-xl border border-white/10 bg-ink/80 px-2.5 py-1.5 text-[11px] outline-none focus:border-acc/50"
                  />
                  <button
                    draggable
                    onDragStart={(e) => startDragPayload(e, { kind: 'shape' })}
                    onClick={() => addCustomShape()}
                    className="shrink-0 cursor-grab rounded-full bg-acc px-3 py-1.5 text-[11px] font-semibold text-ink hover:brightness-110 active:cursor-grabbing"
                    title="Drop with custom name & size"
                  >
                    + Drop
                  </button>
                </div>
              </div>
            )}

            {drawerTab === 'parts' && (
              <div className="space-y-2.5">
                {/* Inline Create Your Own Custom Part form */}
                <form onSubmit={createCustomPartHere} className="space-y-2 rounded-xl border border-acc/35 bg-acc/[0.06] p-2.5 text-xs">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-acc">
                    + Add Your Own Part
                  </div>
                  <input
                    value={partDraft.name}
                    onChange={(e) => setPartDraft({ ...partDraft, name: e.target.value })}
                    placeholder="Part name (e.g. IR Sensor, Buzzer)"
                    className="w-full rounded-lg border border-white/10 bg-[#0E0E10] px-2.5 py-1.5 text-xs text-tx outline-none focus:border-acc/60"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="number"
                      min="0"
                      max="500000"
                      value={partDraft.cost}
                      onChange={(e) => setPartDraft({ ...partDraft, cost: e.target.value })}
                      placeholder="Cost ₹"
                      className="w-full rounded-lg border border-white/10 bg-[#0E0E10] px-2.5 py-1.5 text-xs text-tx outline-none focus:border-acc/60"
                    />
                    <select
                      value={partDraft.role}
                      onChange={(e) => setPartDraft({ ...partDraft, role: e.target.value })}
                      className="w-full rounded-lg border border-white/10 bg-[#0E0E10] px-2 py-1.5 text-xs text-tx outline-none"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={!partDraft.name.trim()}
                    className="w-full rounded-full bg-acc py-1.5 text-[11px] font-semibold text-ink transition hover:brightness-110 disabled:opacity-40"
                  >
                    Create &amp; Drop into 3D
                  </button>
                </form>

                <div className="space-y-1">
                  {availableToAdd.map((p) => (
                    <button
                      key={p.id}
                      draggable
                      onDragStart={(e) => startDragPayload(e, { kind: 'part', id: p.id })}
                      onClick={() => { sfx.snap(s.sound); set({ parts: [...s.parts, p.id] }); setEventLog(`Added ${p.name}!`); }}
                      className="flex w-full cursor-grab items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-white/10 active:cursor-grabbing"
                      title="Click to add or drag straight onto 3D model"
                    >
                      <span>{p.name}</span>
                      <span className="tabular-nums text-acc">{p.cost ? inr(p.cost) : 'Free'}</span>
                    </button>
                  ))}
                  {!availableToAdd.length && <div className="py-2 text-center text-[11px] text-mut">All catalog parts already added!</div>}
                </div>
              </div>
            )}

            {sceneObjects.length > 0 && (
              <button
                onClick={() => { sfx.click(s.sound); set({ [objectsKey]: [] }); setSelected(null); }}
                className="mt-3 w-full border-t border-white/[0.08] pt-2.5 text-[11px] text-mut hover:text-red-300"
              >
                Clear all {isElec ? 'shapes' : 'placed items'} ({sceneObjects.length})
              </button>
            )}
          </div>
        )}

        {/* Selected Object Transform Inspector (Shapes / Props) */}
        {selObj && (
          <div className="border-t border-acc/30 bg-[#141418]/[0.98] p-3.5 text-xs lg:absolute lg:bottom-4 lg:right-4 lg:z-20 lg:w-72 lg:rounded-2xl lg:border lg:border-acc/40 lg:bg-[#141418]/[0.94] lg:backdrop-blur-xl">
            <div className="mb-2.5 flex items-center gap-2">
              <input
                value={selObj.name}
                onChange={(e) => updateSelectedObj({ name: e.target.value.slice(0, 48) })}
                placeholder="Name this shape..."
                aria-label="Shape name"
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0E0E10] px-2.5 py-1 text-xs font-medium text-acc outline-none focus:border-acc/60"
              />
              <button onClick={() => setSelected(null)} className="shrink-0 text-mut hover:text-tx"><X size={13} /></button>
            </div>

            {/* Position X / Y / Z */}
            <div className="mb-2.5 flex items-center justify-between gap-1">
              <span className="text-[10px] text-mut">Move</span>
              <div className="flex items-center gap-1">
                <button onClick={() => updateSelectedObj({ pos: [selObj.pos[0] - 0.6, selObj.pos[1], selObj.pos[2]] })} className="rounded bg-white/10 p-1 hover:bg-acc hover:text-ink" title="Left"><ArrowLeft size={11} /></button>
                <button onClick={() => updateSelectedObj({ pos: [selObj.pos[0] + 0.6, selObj.pos[1], selObj.pos[2]] })} className="rounded bg-white/10 p-1 hover:bg-acc hover:text-ink" title="Right"><ArrowRight size={11} /></button>
                <button onClick={() => updateSelectedObj({ pos: [selObj.pos[0], selObj.pos[1], selObj.pos[2] - 0.6] })} className="rounded bg-white/10 p-1 hover:bg-acc hover:text-ink" title="Back"><ArrowUp size={11} /></button>
                <button onClick={() => updateSelectedObj({ pos: [selObj.pos[0], selObj.pos[1], selObj.pos[2] + 0.6] })} className="rounded bg-white/10 p-1 hover:bg-acc hover:text-ink" title="Forward"><ArrowDown size={11} /></button>
                <button onClick={() => updateSelectedObj({ pos: [selObj.pos[0], selObj.pos[1] + 0.35, selObj.pos[2]] })} className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] hover:bg-acc hover:text-ink">+Y</button>
                <button onClick={() => updateSelectedObj({ pos: [selObj.pos[0], Math.max(0, selObj.pos[1] - 0.35), selObj.pos[2]] })} className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] hover:bg-acc hover:text-ink">-Y</button>
              </div>
            </div>

            {/* Resize Length / Height / Thickness (super thin to extra thick/long/wide!) */}
            <div className="mb-2.5 grid grid-cols-3 gap-2">
              {[[0, 'Len'], [1, 'Hgt'], [2, 'Thick']].map(([idx, lbl]) => (
                <label key={lbl}>
                  <span className="text-[10px] text-mut">{lbl} {(selObj.scale?.[idx] ?? 1).toFixed(2)}×</span>
                  <input
                    type="range"
                    min="0.1"
                    max="6"
                    step="0.05"
                    value={selObj.scale?.[idx] ?? 1}
                    onChange={(e) => {
                      const next = [...(selObj.scale || [1, 1, 1])];
                      next[idx] = Number(e.target.value);
                      updateSelectedObj({ scale: next });
                    }}
                    className="w-full accent-amber-500"
                  />
                </label>
              ))}
            </div>

            {/* Smooth Rotation (Y + Tilt X) */}
            <div className="mb-2.5 grid grid-cols-2 gap-2">
              <label>
                <span className="text-[10px] text-mut">Turn {Math.round(((selObj.rotY || 0) * 180) / Math.PI) % 360}°</span>
                <input
                  type="range"
                  min="0"
                  max="360"
                  step="5"
                  value={Math.round((((selObj.rotY || 0) * 180) / Math.PI + 3600) % 360)}
                  onChange={(e) => updateSelectedObj({ rotY: (Number(e.target.value) * Math.PI) / 180 })}
                  className="w-full accent-amber-500"
                />
              </label>
              <label>
                <span className="text-[10px] text-mut">Tilt {Math.round(((selObj.rotX || 0) * 180) / Math.PI)}°</span>
                <input
                  type="range"
                  min="-90"
                  max="90"
                  step="5"
                  value={Math.round(((selObj.rotX || 0) * 180) / Math.PI)}
                  onChange={(e) => updateSelectedObj({ rotX: (Number(e.target.value) * Math.PI) / 180 })}
                  className="w-full accent-amber-500"
                />
              </label>
            </div>

            {/* Rotate + Colors */}
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {PROP_COLORS.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => updateSelectedObj({ color: c.hex })}
                    className={`h-4 w-4 rounded-full border ${selObj.color === c.hex ? 'border-tx scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
              <button
                onClick={() => updateSelectedObj({ rotY: (selObj.rotY || 0) + Math.PI / 4 })}
                className="shrink-0 rounded-full border border-white/15 px-2.5 py-0.5 text-[10px] hover:border-acc/50"
              >
                ↻ 45°
              </button>
            </div>

            {/* Turn any named shape into a real project Element / Component */}
            <div className="mb-2.5 flex items-center gap-1.5 rounded-xl border border-acc/25 bg-acc/[0.06] p-2">
              <select
                value={convertDraft.role}
                onChange={(e) => setConvertDraft({ ...convertDraft, role: e.target.value })}
                className="rounded bg-[#0E0E10] px-1.5 py-1 text-[10px] text-tx outline-none"
                title="Element role"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                max="500000"
                value={convertDraft.cost}
                onChange={(e) => setConvertDraft({ ...convertDraft, cost: e.target.value })}
                placeholder="₹"
                title="Estimated cost (₹)"
                className="w-14 rounded bg-[#0E0E10] px-1.5 py-1 text-[10px] text-tx outline-none"
              />
              <button
                type="button"
                disabled={!String(selObj.name || '').trim()}
                onClick={() => {
                  const cleanName = String(selObj.name || '').trim().slice(0, 48);
                  if (!cleanName) return;
                  sfx.chime(s.sound);
                  const newId = 'cust_' + Date.now() + '_' + Math.floor(Math.random() * 999);
                  const cat = ROLE_TO_CAT[convertDraft.role] ?? 3;
                  const newPart = {
                    id: newId,
                    name: cleanName,
                    cat,
                    cost: Math.max(0, Math.min(500000, Math.round(Number(convertDraft.cost) || 0))),
                    role: convertDraft.role,
                    cx: 1,
                    io: '',
                    desc: `Custom 3D element (${selObj.shape || selObj.propType || 'shape'}).`,
                    custom: true,
                  };
                  set({
                    customParts: [...(Array.isArray(s.customParts) ? s.customParts : []), newPart],
                    parts: [...(Array.isArray(s.parts) ? s.parts : []), newId],
                    partQty: { ...(s.partQty || {}), [newId]: 1 },
                  });
                  setEventLog(`Saved "${cleanName}" as a real project component (synced to Step 6 & Blueprint)!`);
                }}
                className="ml-auto shrink-0 rounded-full bg-acc px-2.5 py-1 text-[10px] font-semibold text-ink hover:brightness-110 disabled:opacity-40"
              >
                + Make Element
              </button>
            </div>

            <div className="flex justify-between border-t border-white/[0.08] pt-2">
              <button onClick={duplicateSelectedObj} className="flex items-center gap-1 text-tx/80 hover:text-acc">
                <Copy size={11} />
                Duplicate
              </button>
              <button onClick={deleteSelected} className="flex items-center gap-1 text-red-300 hover:text-red-200">
                <Trash2 size={11} />
                Delete
              </button>
            </div>
          </div>
        )}

        {/* Selected Hardware Part Mini-Inspector */}
        {selPart && (() => {
          const curScale = Math.max(0.4, Math.min(3, Number(partScales[selPart.id]) || 1));
          const setScale = (val) => {
            set({ partScales: { ...partScales, [selPart.id]: Math.round(val * 10) / 10 } });
          };
          return (
            <div className="border-t border-acc/30 bg-[#141418]/[0.98] p-3.5 text-xs lg:absolute lg:bottom-4 lg:right-4 lg:z-20 lg:w-64 lg:rounded-2xl lg:border lg:border-acc/40 lg:bg-[#141418]/[0.94] lg:backdrop-blur-xl">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-acc">{selPart.name}</span>
                <span className="tabular-nums text-mut">{selPart.cost ? inr(selPart.cost) : 'Free'}</span>
              </div>
              <p className="mt-1 text-[11px] text-mut">{selPart.desc}</p>

              {/* Size control for ANY preset or custom component */}
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between text-[10px] text-mut">
                  <span>Size</span>
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-acc">{curScale.toFixed(1)}×</span>
                    {curScale !== 1 && (
                      <button onClick={() => setScale(1)} className="underline hover:text-tx">Reset</button>
                    )}
                  </span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2.5"
                  step="0.1"
                  value={curScale}
                  onChange={(e) => setScale(Number(e.target.value))}
                  aria-label="Component size"
                  className="w-full accent-amber-500"
                />
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <Move size={12} className="mr-1 text-mut" />
                  <button onClick={() => nudgePart(0, -0.3)} className="rounded bg-white/10 p-1 hover:bg-acc hover:text-ink"><ArrowLeft size={11} /></button>
                  <button onClick={() => nudgePart(0, 0.3)} className="rounded bg-white/10 p-1 hover:bg-acc hover:text-ink"><ArrowRight size={11} /></button>
                  <button onClick={() => nudgePart(1, 0.25)} className="rounded bg-white/10 p-1 hover:bg-acc hover:text-ink"><ArrowUp size={11} /></button>
                  <button onClick={() => nudgePart(1, -0.25)} className="rounded bg-white/10 p-1 hover:bg-acc hover:text-ink"><ArrowDown size={11} /></button>
                </div>
                <button onClick={deleteSelected} className="flex items-center gap-1 rounded px-2 py-1 text-red-300 hover:bg-red-500/15">
                  <Trash2 size={11} />
                  Remove
                </button>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Live event bar — sits cleanly above bottom dock clearance */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-surf/65 px-5 py-3 text-xs text-mut">
        <span className="flex min-w-0 items-center gap-2">
          <span className={`h-2 w-2 shrink-0 rounded-full ${running ? 'bg-acc shadow-[0_0_8px_#F59E0B]' : 'bg-white/25'}`} />
          <span className="truncate text-tx/85">{eventLog}</span>
        </span>
        <span className="hidden whitespace-nowrap sm:inline">
          {isElec
            ? `${exploded ? 'Spread View' : 'Electrical 3D'} · ${s.parts.length} parts${sceneObjects.length ? ` · ${sceneObjects.length} shapes` : ''}`
            : `Creativity 3D · ${sceneObjects.length} placed item${sceneObjects.length === 1 ? '' : 's'}`}
        </span>
      </div>
    </div>
  );
}
