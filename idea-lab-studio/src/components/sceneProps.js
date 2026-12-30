import * as THREE from 'three';

export const SCENE_THEMES = [
  { id: 'grid', name: 'Lab Grid', bg: '#101014', floor: '#141418', gridA: '#3a3a42', gridB: '#202026' },
  { id: 'city', name: 'Smart City', bg: '#12151b', floor: '#262930', gridA: '#3d424d', gridB: '#2e323b' },
  { id: 'farm', name: 'Agri Farm', bg: '#121712', floor: '#2d241b', gridA: '#4a3d2d', gridB: '#352b20' },
  { id: 'water', name: 'Water Basin', bg: '#0e171d', floor: '#173847', gridA: '#245266', gridB: '#1c4456' },
  { id: 'campus', name: 'Campus', bg: '#151517', floor: '#313236', gridA: '#4a4b52', gridB: '#393a40' },
];

export const PROP_COLORS = [
  { id: 'carbon', label: 'Charcoal', hex: '#27272a' },
  { id: 'concrete', label: 'Slate', hex: '#475569' },
  { id: 'steel', label: 'Brushed Steel', hex: '#64748b' },
  { id: 'sand', label: 'Warm Sand', hex: '#a89f8d' },
  { id: 'cream', label: 'Off-White', hex: '#e4e2dc' },
  { id: 'amber', label: 'Warm Amber', hex: '#f59e0b' },
  { id: 'sage', label: 'Sage Green', hex: '#3e7a5a' },
  { id: 'sky', label: 'Sky Blue', hex: '#2b7ea1' },
  { id: 'red', label: 'Signal Red', hex: '#b91c1c' },
];

export const CUSTOM_SHAPES = [
  { id: 'tyre', name: 'Tyre / Wheel' },
  { id: 'box', name: 'Square / Box' },
  { id: 'triangle', name: 'Triangle / Wedge' },
  { id: 'pentagon', name: 'Pentagon' },
  { id: 'cylinder', name: 'Cylinder' },
  { id: 'tube', name: 'Tube / Pipe' },
  { id: 'plane', name: 'Flat Slab' },
  { id: 'sphere', name: 'Sphere / Dome' },
  { id: 'torus', name: 'Ring / Arch' },
];

export const CITY_PROPS = [
  { id: 'road', name: 'Road Strip', color: '#2b2e36' },
  { id: 'crossroad', name: 'Crossroad', color: '#2b2e36' },
  { id: 'house', name: 'House', color: '#c2a878' },
  { id: 'tower', name: 'Apartment', color: '#647080' },
  { id: 'streetlight', name: 'Street Light', color: '#4b5563' },
  { id: 'car', name: 'Car / EV', color: '#e59a1a' },
  { id: 'bin', name: 'Smart Bin', color: '#3e7a5a' },
  { id: 'signal', name: 'Traffic Signal', color: '#374151' },
  { id: 'tree', name: 'Tree', color: '#3e7a5a' },
];

export const FARM_PROPS = [
  { id: 'crops', name: 'Crop Plot', color: '#3e7a5a' },
  { id: 'watertank', name: 'Water Tank', color: '#2b7ea1' },
  { id: 'greenhouse', name: 'Greenhouse', color: '#d8e8f0' },
  { id: 'solarfarm', name: 'Solar Array', color: '#1d4ed8' },
  { id: 'tractor', name: 'Tractor', color: '#b4533c' },
  { id: 'hut', name: 'Farm Shed', color: '#b4533c' },
  { id: 'bridge', name: 'Bridge', color: '#8b8f96' },
  { id: 'fence', name: 'Fence', color: '#8b6f47' },
];

export const DIORAMA_TEMPLATES = {
  city: {
    theme: 'city',
    objects: [
      { kind: 'prop', propType: 'crossroad', name: 'Main Junction', pos: [0, 0, 3.6], scale: [1, 1, 1], rotY: 0, color: '#2b2e36' },
      { kind: 'prop', propType: 'road', name: 'East Road', pos: [4.2, 0, 3.6], scale: [1, 1, 1], rotY: 0, color: '#2b2e36' },
      { kind: 'prop', propType: 'road', name: 'West Road', pos: [-4.2, 0, 3.6], scale: [1, 1, 1], rotY: 0, color: '#2b2e36' },
      { kind: 'prop', propType: 'house', name: 'House A', pos: [-4.0, 0, -1.6], scale: [1, 1, 1], rotY: 0, color: '#c2a878' },
      { kind: 'prop', propType: 'house', name: 'House B', pos: [-1.4, 0, -3.8], scale: [0.95, 1, 0.95], rotY: 0, color: '#d8d5cc' },
      { kind: 'prop', propType: 'tower', name: 'Civic Tower', pos: [4.2, 0, -1.8], scale: [1, 1.2, 1], rotY: 0, color: '#647080' },
      { kind: 'prop', propType: 'streetlight', name: 'Lamp 1', pos: [-2.2, 0, 2.2], scale: [1, 1, 1], rotY: 0, color: '#4b5563' },
      { kind: 'prop', propType: 'streetlight', name: 'Lamp 2', pos: [2.4, 0, 2.2], scale: [1, 1, 1], rotY: Math.PI, color: '#4b5563' },
      { kind: 'prop', propType: 'car', name: 'EV Car', pos: [2.8, 0, 3.8], scale: [1, 1, 1], rotY: Math.PI / 2, color: '#e59a1a' },
      { kind: 'prop', propType: 'bin', name: 'Smart Bin', pos: [2.1, 0, 1.4], scale: [1, 1, 1], rotY: 0, color: '#3e7a5a' },
      { kind: 'prop', propType: 'tree', name: 'Tree 1', pos: [-5.2, 0, 1.4], scale: [1.1, 1.1, 1.1], rotY: 0, color: '#3e7a5a' },
      { kind: 'prop', propType: 'tree', name: 'Tree 2', pos: [5.2, 0, 1.1], scale: [0.9, 0.9, 0.9], rotY: 0, color: '#3e7a5a' },
    ],
  },
  farm: {
    theme: 'farm',
    objects: [
      { kind: 'prop', propType: 'crops', name: 'Crop Field 1', pos: [-3.8, 0, 1.6], scale: [1.1, 1, 1.1], rotY: 0, color: '#3e7a5a' },
      { kind: 'prop', propType: 'crops', name: 'Crop Field 2', pos: [-3.8, 0, -1.6], scale: [1.1, 1, 1.1], rotY: 0, color: '#3e7a5a' },
      { kind: 'prop', propType: 'crops', name: 'Crop Field 3', pos: [3.8, 0, 1.6], scale: [1.1, 1, 1.1], rotY: 0, color: '#4a8c57' },
      { kind: 'prop', propType: 'greenhouse', name: 'Polyhouse', pos: [3.8, 0, -2.2], scale: [1, 1, 1], rotY: 0, color: '#d8e8f0' },
      { kind: 'prop', propType: 'watertank', name: 'Overhead Tank', pos: [0.2, 0, -4.2], scale: [1, 1, 1], rotY: 0, color: '#2b7ea1' },
      { kind: 'prop', propType: 'solarfarm', name: 'Solar Pump Panel', pos: [-0.8, 0, 3.6], scale: [1, 1, 1], rotY: 0, color: '#1d4ed8' },
      { kind: 'prop', propType: 'hut', name: 'Storage Shed', pos: [-3.2, 0, -4.2], scale: [1, 1, 1], rotY: 0, color: '#b4533c' },
      { kind: 'prop', propType: 'tractor', name: 'Tractor', pos: [1.8, 0, 3.8], scale: [1, 1, 1], rotY: -Math.PI / 4, color: '#b4533c' },
      { kind: 'prop', propType: 'fence', name: 'North Fence', pos: [-5.6, 0, 0], scale: [1.8, 1, 1], rotY: Math.PI / 2, color: '#8b6f47' },
      { kind: 'prop', propType: 'tree', name: 'Shade Tree', pos: [5.6, 0, -0.4], scale: [1.15, 1.15, 1.15], rotY: 0, color: '#3e7a5a' },
    ],
  },
};

export function buildSceneObjectMesh(obj) {
  const g = new THREE.Group();
  const baseColor = obj.color || '#8b8f96';
  const mat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.65, metalness: 0.12 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1c1f24', roughness: 0.85 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#6b7280', metalness: 0.72, roughness: 0.32 });
  const winMat = new THREE.MeshStandardMaterial({ color: '#fde68a', emissive: '#f59e0b', emissiveIntensity: 0.55, roughness: 0.3 });

  if (obj.kind === 'shape') {
    let mesh;
    switch (obj.shape) {
      case 'tyre': {
        const wg = new THREE.Group();
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.34, 28), mat);
        tire.rotation.x = Math.PI / 2;
        wg.add(tire);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.37, 18), steelMat);
        rim.rotation.x = Math.PI / 2;
        wg.add(rim);
        const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.41, 12), darkMat);
        axle.rotation.x = Math.PI / 2;
        wg.add(axle);
        wg.position.y = 0.5;
        mesh = wg;
        break;
      }
      case 'triangle': {
        const shape = new THREE.Shape();
        shape.moveTo(-0.55, 0);
        shape.lineTo(0.55, 0);
        shape.lineTo(-0.55, 0.9);
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.0, bevelEnabled: false });
        geo.translate(0, 0, -0.5);
        mesh = new THREE.Mesh(geo, mat);
        break;
      }
      case 'pentagon':
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.0, 5), mat);
        mesh.position.y = 0.5;
        break;
      case 'tube':
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.0, 18), mat);
        mesh.rotation.z = Math.PI / 2;
        mesh.position.y = 0.16;
        break;
      case 'cylinder':
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1, 24), mat);
        mesh.position.y = 0.5;
        break;
      case 'sphere':
        mesh = new THREE.Mesh(new THREE.SphereGeometry(0.6, 24, 18), mat);
        mesh.position.y = 0.6;
        break;
      case 'cone':
        mesh = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.1, 20), mat);
        mesh.position.y = 0.55;
        break;
      case 'plane':
        mesh = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 1.4), mat);
        mesh.position.y = 0.05;
        break;
      case 'torus':
        mesh = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.14, 14, 28), mat);
        mesh.position.y = 0.7;
        break;
      default:
        mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
        mesh.position.y = 0.5;
    }
    g.add(mesh);
  } else {
    switch (obj.propType) {
      case 'road': {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.05, 1.8), mat);
        slab.position.y = 0.025;
        g.add(slab);
        const stripeMat = new THREE.MeshBasicMaterial({ color: '#f4f3ee' });
        [-1.1, 0, 1.1].forEach((x) => {
          const dash = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.015, 0.09), stripeMat);
          dash.position.set(x, 0.055, 0);
          g.add(dash);
        });
        break;
      }
      case 'crossroad': {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.05, 3.2), mat);
        slab.position.y = 0.025;
        g.add(slab);
        const stripeMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
        [-0.5, 0, 0.5].forEach((d) => {
          const c = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.015, 0.55), stripeMat);
          c.position.set(d, 0.055, -1.1);
          g.add(c);
          const c2 = c.clone();
          c2.position.z = 1.1;
          g.add(c2);
        });
        break;
      }
      case 'house': {
        const walls = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.15, 1.5), mat);
        walls.position.y = 0.575;
        g.add(walls);
        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(1.38, 0.85, 4),
          new THREE.MeshStandardMaterial({ color: '#8f3f2d', roughness: 0.7 })
        );
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 1.55;
        g.add(roof);
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.62, 0.05), darkMat);
        door.position.set(0, 0.31, 0.76);
        g.add(door);
        [-0.48, 0.48].forEach((x) => {
          const w = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.05), winMat);
          w.position.set(x, 0.72, 0.76);
          g.add(w);
        });
        break;
      }
      case 'tower': {
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.85, 3.6, 1.75), mat);
        body.position.y = 1.8;
        g.add(body);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.14, 1.85), darkMat);
        cap.position.y = 3.64;
        g.add(cap);
        for (let row = 0; row < 4; row++) {
          [-0.46, 0, 0.46].forEach((x) => {
            if ((row + Math.round(x * 2)) % 2 === 0 || row === 3) {
              const w = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.04), winMat);
              w.position.set(x, 0.75 + row * 0.72, 0.88);
              g.add(w);
            }
          });
        }
        break;
      }
      case 'streetlight': {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.5, 12), steelMat);
        pole.position.y = 1.25;
        g.add(pole);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.08), steelMat);
        arm.position.set(0.28, 2.45, 0);
        g.add(arm);
        const lamp = new THREE.Mesh(
          new THREE.BoxGeometry(0.3, 0.09, 0.16),
          new THREE.MeshStandardMaterial({ color: '#fde68a', emissive: '#f59e0b', emissiveIntensity: 1.4 })
        );
        lamp.position.set(0.48, 2.39, 0);
        g.add(lamp);
        break;
      }
      case 'car': {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.32, 1.65), mat);
        body.position.y = 0.28;
        g.add(body);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.28, 0.85), new THREE.MeshStandardMaterial({ color: '#dbeafe', roughness: 0.2, metalness: 0.4 }));
        cab.position.set(0, 0.54, -0.1);
        g.add(cab);
        [[-0.4, 0.48], [0.4, 0.48], [-0.4, -0.48], [0.4, -0.48]].forEach(([x, z]) => {
          const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 14), darkMat);
          wh.rotation.z = Math.PI / 2;
          wh.position.set(x, 0.16, z);
          g.add(wh);
        });
        break;
      }
      case 'bin': {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.48), mat);
        body.position.y = 0.36;
        g.add(body);
        const lid = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.52), darkMat);
        lid.position.y = 0.76;
        g.add(lid);
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshBasicMaterial({ color: '#10b981' }));
        led.position.set(0, 0.6, 0.26);
        g.add(led);
        break;
      }
      case 'signal': {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 12), steelMat);
        pole.position.y = 1.1;
        g.add(pole);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.78, 0.26), darkMat);
        head.position.y = 2.2;
        g.add(head);
        [['#ef4444', 2.42], ['#f59e0b', 2.2], ['#10b981', 1.98]].forEach(([c, y]) => {
          const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.08, 10, 10),
            new THREE.MeshBasicMaterial({ color: c })
          );
          bulb.position.set(0, y, 0.14);
          g.add(bulb);
        });
        break;
      }
      case 'tree': {
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.14, 0.9, 10),
          new THREE.MeshStandardMaterial({ color: '#5b3f2b', roughness: 0.9 })
        );
        trunk.position.y = 0.45;
        g.add(trunk);
        const leaf1 = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.1, 10), mat);
        leaf1.position.y = 1.25;
        g.add(leaf1);
        const leaf2 = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.85, 10), mat);
        leaf2.position.y = 1.78;
        g.add(leaf2);
        break;
      }
      case 'crops': {
        const soil = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 0.12, 2.2),
          new THREE.MeshStandardMaterial({ color: '#3b2c1e', roughness: 0.95 })
        );
        soil.position.y = 0.06;
        g.add(soil);
        [-0.75, -0.25, 0.25, 0.75].forEach((z) => {
          [-0.8, -0.3, 0.2, 0.7].forEach((x) => {
            const bush = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.24), mat);
            bush.position.set(x, 0.26, z);
            g.add(bush);
          });
        });
        break;
      }
      case 'watertank': {
        [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]].forEach(([x, z]) => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, 0.1), steelMat);
          leg.position.set(x, 0.8, z);
          g.add(leg);
        });
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.1, 22), mat);
        drum.position.y = 2.1;
        g.add(drum);
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.1, 22), darkMat);
        lid.position.y = 2.68;
        g.add(lid);
        break;
      }
      case 'greenhouse': {
        const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 1.8), new THREE.MeshStandardMaterial({ color: '#3b2c1e', roughness: 0.9 }));
        base.position.y = 0.1;
        g.add(base);
        const arch = new THREE.Mesh(
          new THREE.CylinderGeometry(0.9, 0.9, 2.35, 18, 1, false, 0, Math.PI),
          new THREE.MeshPhysicalMaterial({ color: baseColor, transparent: true, opacity: 0.38, roughness: 0.15, depthWrite: false })
        );
        arch.rotation.z = Math.PI / 2;
        arch.position.y = 0.2;
        g.add(arch);
        break;
      }
      case 'solarfarm': {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 0.16), steelMat);
        post.position.y = 0.45;
        g.add(post);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 1.25), mat);
        panel.position.y = 0.92;
        panel.rotation.x = -0.4;
        g.add(panel);
        break;
      }
      case 'tractor': {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.45, 1.5), mat);
        body.position.y = 0.45;
        g.add(body);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.65, 0.68), mat);
        cab.position.set(0, 0.92, -0.35);
        g.add(cab);
        [[-0.48, -0.35, 0.38], [0.48, -0.35, 0.38], [-0.46, 0.52, 0.2], [0.46, 0.52, 0.2]].forEach(([x, z, r]) => {
          const wh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.2, 16), darkMat);
          wh.rotation.z = Math.PI / 2;
          wh.position.set(x, r, z);
          g.add(wh);
        });
        break;
      }
      case 'hut': {
        const walls = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 1.3), new THREE.MeshStandardMaterial({ color: '#c2a878', roughness: 0.8 }));
        walls.position.y = 0.5;
        g.add(walls);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.72, 4), mat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 1.35;
        g.add(roof);
        break;
      }
      case 'bridge': {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 1.5), mat);
        deck.position.y = 0.45;
        g.add(deck);
        [-1.3, 1.3].forEach((x) => {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.45, 1.4), steelMat);
          pillar.position.set(x, 0.22, 0);
          g.add(pillar);
        });
        [-0.7, 0.7].forEach((z) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 0.08), steelMat);
          rail.position.set(0, 0.64, z);
          g.add(rail);
        });
        break;
      }
      case 'fence': {
        [-1.0, -0.35, 0.35, 1.0].forEach((x) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.1), mat);
          post.position.set(x, 0.36, 0);
          g.add(post);
        });
        [0.24, 0.54].forEach((y) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.06), mat);
          rail.position.y = y;
          g.add(rail);
        });
        break;
      }
      default: {
        const fallback = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
        fallback.position.y = 0.5;
        g.add(fallback);
      }
    }
  }

  g.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
    child.userData.sceneObjId = obj.id;
  });
  return g;
}
