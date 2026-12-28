import { ALIGHT_FROM, BOARD_FROM, BOARD_SPAN } from '../game/busPhase';
// Tampilan terminal 3D: tekstur prosedural, lingkungan, langit, cahaya, dan model bus.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Bus } from '../game/types';

// ---------- tekstur prosedural (tanpa file gambar) ----------
const cache = new Map<string, THREE.CanvasTexture>();

/** acak tetap, supaya tampilan sama setiap kali dibuka */
function rng(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function texture(name: string, size: number, repeatX: number, repeatY: number,
  draw: (g: CanvasRenderingContext2D, s: number, r: () => number) => void) {
  let t = cache.get(name);
  if (!t) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d')!, size, rng(size + name.length * 977));
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = 8;
    t.userData.shared = true;
    cache.set(name, t);
  }
  return t;
}

export function disposeTextures() {
  cache.forEach((t) => t.dispose());
}

function speckle(g: CanvasRenderingContext2D, s: number, r: () => number, n: number, tones: string[], max: number) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = tones[Math.floor(r() * tones.length)];
    const d = 0.5 + r() * max;
    g.fillRect(r() * s, r() * s, d, d);
  }
}

function blotch(g: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  const grad = g.createRadialGradient(x, y, 0, x, y, radius);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

const asphaltTex = () => texture('asphalt', 1024, 8, 9, (g, s, r) => {
  g.fillStyle = '#55575a'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 70; i++) blotch(g, r() * s, r() * s, 40 + r() * 140, r() < 0.5 ? 'rgba(25,25,28,0.08)' : 'rgba(150,145,135,0.06)');
  speckle(g, s, r, 70000, ['#1f2022', '#333538', '#77746c'], 2);
  speckle(g, s, r, 26000, ['#6f7072', '#3f4143', '#85827b', '#4a4b4e'], 2.5);
  g.strokeStyle = 'rgba(22,22,24,0.55)'; g.lineWidth = 1.2;
  for (let i = 0; i < 14; i++) {
    let x = r() * s, y = r() * s;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 9; k++) { x += r() * 36 - 18; y += r() * 30 - 6; g.lineTo(x, y); }
    g.stroke();
  }
});

const pavingTex = () => texture('paving', 512, 10, 1, (g, s, r) => {
  g.fillStyle = '#77726a'; g.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 64) for (let x = 0; x < s; x += 64) {
    const v = 140 + Math.floor(r() * 28);
    g.fillStyle = `rgb(${v},${v - 5},${v - 14})`;
    g.fillRect(x + 2, y + 2, 60, 60);
  }
  speckle(g, s, r, 5000, ['#a9a398', '#6f6a62', '#8d877d'], 2);
});

const plasterTex = () => texture('plaster', 512, 6, 1, (g, s, r) => {
  const grad = g.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0, '#d9d0bd'); grad.addColorStop(0.7, '#cec3ad'); grad.addColorStop(1, '#a99c85');
  g.fillStyle = grad; g.fillRect(0, 0, s, s);
  speckle(g, s, r, 7000, ['rgba(255,250,235,0.5)', 'rgba(110,95,70,0.25)'], 2);
  for (let i = 0; i < 40; i++) { // rembesan air
    g.fillStyle = `rgba(105,92,68,${0.03 + r() * 0.07})`;
    g.fillRect(r() * s, 0, 2 + r() * 9, 60 + r() * 260);
  }
});

/** atap seng bergelombang yang sudah berkarat */
const zincTex = () => texture('zinc', 512, 8, 1, (g, s, r) => {
  for (let x = 0; x < s; x += 24) {
    const grad = g.createLinearGradient(x, 0, x + 24, 0);
    grad.addColorStop(0, '#777d7e'); grad.addColorStop(0.5, '#b4b8b5'); grad.addColorStop(1, '#777d7e');
    g.fillStyle = grad; g.fillRect(x, 0, 24, s);
  }
  for (let i = 0; i < 45; i++) blotch(g, r() * s, r() * s, 10 + r() * 55, 'rgba(128,70,34,0.5)');
  speckle(g, s, r, 2500, ['#6b4a35', '#c6c8c4'], 2.5);
});

const roofTex = () => texture('roof', 1024, 5, 1, (g, s, r) => {
  const w = 64, h = 64;
  g.fillStyle = '#4a2a20'; g.fillRect(0, 0, s, s);
  for (let row = 0; row < s / h; row++) for (let x = -w; x < s + w; x += w) {
    const px = x + (row % 2) * (w / 2), y = row * h, tone = 0.8 + r() * 0.35;
    const grad = g.createLinearGradient(px, 0, px + w, 0);
    for (const [o, k] of [[0, 0.6], [0.45, 1.15], [1, 0.55]] as const) {
      grad.addColorStop(o, `rgb(${152 * tone * k},${86 * tone * k},${62 * tone * k})`);
    }
    g.fillStyle = grad; g.beginPath(); g.roundRect(px + 2, y, w - 4, h - 3, [2, 2, 24, 24]); g.fill();
    g.fillStyle = 'rgba(25,12,8,0.55)'; g.fillRect(px + 2, y, w - 4, 8);
  }
  for (let i = 0; i < 70; i++) blotch(g, r() * s, r() * s, 20 + r() * 90, r() < 0.6 ? 'rgba(35,30,22,0.35)' : 'rgba(90,100,60,0.25)');
  speckle(g, s, r, 12000, ['#a98372', '#3d2219'], 2.5);
});

const grassTex = () => texture('grass', 512, 45, 45, (g, s, r) => {
  g.fillStyle = '#62703f'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 60; i++) blotch(g, r() * s, r() * s, 25 + r() * 80, r() < 0.5 ? 'rgba(128,112,70,0.4)' : 'rgba(45,62,30,0.4)');
  speckle(g, s, r, 14000, ['#7b8a4e', '#4b5a30', '#8d8a5a', '#56683a'], 2.5);
});

const glassTex = () => texture('glass', 256, 1, 1, (g, s) => {
  const grad = g.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0, '#e4f3ff'); grad.addColorStop(0.45, '#8fb4d2'); grad.addColorStop(1, '#4f6d86');
  g.fillStyle = grad; g.fillRect(0, 0, s, s);
  g.fillStyle = 'rgba(220,232,240,0.12)';
  g.beginPath(); g.moveTo(s * 0.25, 0); g.lineTo(s * 0.5, 0); g.lineTo(s * 0.2, s); g.lineTo(0, s); g.fill();
});

const treadTex = () => texture('tread', 256, 8, 1, (g, s) => {
  g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, s, s);
  g.fillStyle = '#2a2a2a';
  for (let y = 24; y < s; y += 64) g.fillRect(0, y, s, 10);
  g.fillRect(0, 0, 14, s); g.fillRect(120, 0, 14, s);
});

const softTex = () => texture('soft', 256, 1, 1, (g, s) => {
  blotch(g, s / 2, s / 2, s / 2, 'rgba(255,255,255,1)');
});

/** persegi membulat yang pinggirnya kabur, untuk bayangan menempel di tanah */
const softRectTex = () => texture('softrect', 256, 1, 1, (g, s) => {
  g.shadowColor = '#fff'; g.shadowBlur = 40; g.shadowOffsetX = s;
  g.fillStyle = '#fff';
  g.beginPath(); g.roundRect(-s + 48, 48, s - 96, s - 96, 30); g.fill();
});

const skyEnvTex = () => {
  const t = texture('skyenv', 512, 1, 1, (g, s, r) => {
    const grad = g.createLinearGradient(0, 0, 0, s);
    for (const [o, c] of [[0, '#2f74cf'], [0.42, '#a9d4f7'], [0.5, '#e8f1f6'], [0.53, '#66734f'], [1, '#3c3a34']] as const) grad.addColorStop(o, c);
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) blotch(g, r() * s, s * (0.12 + r() * 0.3), 8 + r() * 34, 'rgba(255,255,255,0.8)');
    for (let x = 0; x < s; x += 22) { g.fillStyle = 'rgba(60,66,70,0.55)'; const h = 6 + r() * 24; g.fillRect(x, s * 0.52 - h, 10 + r() * 10, h); }
  });
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
};

/** kaca mengilap yang memantulkan langit */
function glossy(dark = false) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#d4ebff', roughness: 0.04, metalness: 0.65, clearcoat: 1,
    clearcoatRoughness: 0.03, map: glassTex(), envMap: skyEnvTex(), envMapIntensity: 2.2 });
  if (dark) { m.color.set('#4c6272'); m.roughness = 0.1; m.metalness = 0.8; }
  return m;
}

const tyreMarkTex = () => texture('tyremark', 512, 1, 1, (g, s, r) => {
  for (const y of [s * 0.3, s * 0.7]) for (let x = 0; x < s; x += 3) {
    g.fillStyle = `rgba(8,8,9,${Math.sin((x / s) * Math.PI) * (0.35 + r() * 0.5)})`;
    const w = 34 + Math.sin(x * 0.02 + y) * 6;
    for (let k = 0; k < 4; k++) g.fillRect(x, y - w / 2 + k * (w / 4) + Math.sin(x * 0.011) * 14, 4, w / 6);
  }
});

const rockTex = () => texture('rock', 512, 36, 36, (g, s, r) => {
  g.fillStyle = '#d4d4d4'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 160; i++) blotch(g, r() * s, r() * s, 8 + r() * 50, r() < 0.5 ? 'rgba(70,70,60,0.45)' : 'rgba(255,255,255,0.5)');
  speckle(g, s, r, 9000, ['#8f8f86', '#f4f4ee', '#a9a99c'], 3);
});

/** serat halus: dipakai sebagai warna kotor tipis, roughnessMap, dan bumpMap */
function grain(kind: 'color' | 'data', rx = 1, ry = 1) {
  const t = texture(`grain-${kind}-${rx}-${ry}`, 256, rx, ry, (g, s) => {
    const r = rng(1234);
    g.fillStyle = '#ececec'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 50; i++) blotch(g, r() * s, r() * s, 10 + r() * 50, r() < 0.5 ? 'rgba(90,80,65,0.12)' : 'rgba(255,255,255,0.35)');
    speckle(g, s, r, 5000, ['#c9c9c9', '#ffffff', '#dcd8d0'], 2);
  });
  if (kind === 'data') t.colorSpace = THREE.NoColorSpace;
  return t;
}

const grillTex = () => texture('grill', 256, 1, 1, (g, s) => {
  g.fillStyle = '#15171a'; g.fillRect(0, 0, s, s);
  for (let y = 20; y < s; y += 34) { g.fillStyle = '#8d9397'; g.fillRect(8, y, s - 16, 9); g.fillStyle = '#050506'; g.fillRect(8, y + 9, s - 16, 8); }
  g.fillStyle = '#b9bec2'; g.beginPath(); g.arc(s / 2, s / 2, 30, 0, 7); g.fill();
});

export const skyEnvironment = () => skyEnvTex();

/** warna sedikit pudar dan kecokelatan, menghindari warna mainan */
function earthy(color: THREE.ColorRepresentation) {
  const c = new THREE.Color(color), hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl, THREE.SRGBColorSpace);
  return c.setHSL(hsl.h, Math.min(hsl.s * 0.72, 0.5), Math.min(hsl.l * 0.96, 0.86), THREE.SRGBColorSpace);
}

// ---------- pembantu ----------
export function mat(color: THREE.ColorRepresentation, roughness = 0.8, metalness = 0, map?: THREE.Texture, bump = 0) {
  const m = new THREE.MeshStandardMaterial({ color: earthy(color), roughness, metalness, map: map ?? grain('color') });
  m.roughnessMap = grain('data', map?.repeat.x ?? 1, map?.repeat.y ?? 1);
  m.bumpMap = map ?? grain('data'); m.bumpScale = bump || 0.6;
  return m;
}

export function box(parent: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function rbox(parent: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.28), m);
  mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh);
  return mesh;
}

function capsule(parent: THREE.Object3D, radius: number, width: number, m: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, width - radius * 2, 4, 10).rotateZ(Math.PI / 2), m);
  mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh);
}

/** kaca depan miring, bumper, grill, lampu, spion, garis bodi, dan bayangan ban; depan mobil di arah +x */
function trimCar(g: THREE.Object3D, x: number, z: number, len: number, width: number, tall: number, glass: THREE.Material) {
  const black = mat('#1b1d1f', 0.6), stripe = mat('#d8d2c2', 0.4, 0.3);
  const front = x + len / 2;
  box(g, 0.08, tall * 1.15, width - 0.35, glass, front - 0.52, 1.4 + tall / 2, z).rotation.z = 0.42;
  box(g, 0.08, 0.34, width * 0.45, mat('#ffffff', 0.35, 0.7, grillTex()), front + 0.02, 0.88, z);
  for (const s of [-1, 1]) {
    rbox(g, 0.34, 0.3, width + 0.05, black, x + s * len / 2, 0.55, z);
    rbox(g, 0.1, 0.22, 0.42, mat('#f4f0e2', 0.15, 0.5), front + 0.02, 1.05, z + s * width * 0.34);
    rbox(g, 0.1, 0.36, 0.24, mat('#8e2a22', 0.2, 0.3), x - len / 2 - 0.02, 1.1, z + s * width * 0.38);
    rbox(g, 0.18, 0.42, 0.3, black, front - 0.55, 1.7, z + s * (width / 2 + 0.2));
    box(g, len - 0.6, 0.12, 0.04, stripe, x, 1.12, z + s * (width / 2 + 0.01));
    for (const dx of [-len * 0.32, len * 0.32]) {
      cylinder(g, 0.26, 0.26, 0.05, mat('#b9bec2', 0.25, 0.9), x + dx, 0.5, z + s * (width / 2 + 0.13), 12).rotation.x = Math.PI / 2;
      decal(g, 1.5, 1, softTex(), '#000000', 0.85, x + dx, 0.05, z + s * width * 0.46);
    }
  }
}

function cylinder(parent: THREE.Object3D, rTop: number, rBottom: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 16) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** bidang rebah transparan: bayangan lembut, sorot lampu, atau penanda pilihan */
function decal(parent: THREE.Object3D, w: number, d: number, map: THREE.Texture, color: THREE.ColorRepresentation,
  opacity: number, x: number, y: number, z: number, additive = false) {
  const m = new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.name = 'fx'; // diabaikan saat mengetuk bus
  parent.add(mesh);
  return mesh;
}

export function label(text: string) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(52,58,62,0.92)'); grad.addColorStop(1, 'rgba(24,28,31,0.92)');
  g.fillStyle = grad;
  g.beginPath(); g.roundRect(0, 8, 512, 112, 28); g.fill();
  g.fillStyle = '#efe6d2'; g.font = '600 66px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 66, 480);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, toneMapped: false }));
  s.scale.set(4, 1, 1);
  return s;
}

/** warna pilihan pemain dibuat sedikit kalem agar tidak terlihat neon */
function natural(color: THREE.ColorRepresentation) {
  const c = new THREE.Color(color);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl, THREE.SRGBColorSpace);
  return c.setHSL(hsl.h, Math.min(hsl.s * 0.6, 0.48), THREE.MathUtils.clamp(hsl.l * 0.93, 0.07, 0.82), THREE.SRGBColorSpace);
}

export function dispose(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const material = m.material as THREE.MeshStandardMaterial | undefined;
    if (material?.map && !material.map.userData.shared) material.map.dispose();
    material?.dispose();
  });
}

/**
 * Gabungkan mesh diam yang materialnya sama menjadi satu, supaya GPU jauh lebih ringan.
 * Mesh bernama yang tidak lolos `include` (lampu strobo, cincin pilihan, dll.) dibiarkan.
 */
function merge(root: THREE.Group, include: (m: THREE.Mesh) => boolean) {
  root.updateMatrixWorld(true);
  const groups = new Map<string, THREE.Mesh[]>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (o as THREE.InstancedMesh).isInstancedMesh || !include(mesh)) return;
    const m = mesh.material as THREE.MeshStandardMaterial;
    const key = [m.type, m.color.getHex(), m.map?.uuid, m.roughness, m.metalness, m.opacity, m.blending, m.transparent,
      m.emissive?.getHex(), m.vertexColors, mesh.castShadow, mesh.receiveShadow].join('|');
    const list = groups.get(key);
    if (list) list.push(mesh); else groups.set(key, [mesh]);
  });
  groups.forEach((list) => {
    if (list.length < 2) return;
    const parts = list.map((mesh) => {
      const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      return geo.applyMatrix4(mesh.matrixWorld);
    });
    const geometry = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    if (!geometry) return;
    const merged = new THREE.Mesh(geometry, list[0].material);
    merged.castShadow = list[0].castShadow;
    merged.receiveShadow = list[0].receiveShadow;
    list.forEach((mesh) => { mesh.removeFromParent(); mesh.geometry.dispose(); });
    root.add(merged);
  });
}

/** pita livery dan nama PO; rasio kanvas disamakan dengan bidangnya agar huruf tidak gepeng */
function liveryTex(accent: THREE.Color, name: string) {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 144;
  const g = c.getContext('2d')!;
  g.fillStyle = '#' + accent.getHexString(); g.fillRect(0, 100, 2048, 22);
  g.fillStyle = '#e9e6dc'; g.fillRect(0, 128, 2048, 7);
  g.font = 'italic 800 76px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#f6f3ea'; g.fillText(name, 1024, 50, 900);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

const honeyTex = () => texture('honey', 256, 3, 1, (g, s) => {
  g.fillStyle = '#4b5054'; g.fillRect(0, 0, s, s);
  g.fillStyle = '#050607';
  const w = s / 8, h = s / 9;
  for (let row = -1; row < 10; row++) for (let col = -1; col < 9; col++) {
    const x = col * w + (row % 2 ? w / 2 : 0), y = row * h;
    g.beginPath();
    for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; g.lineTo(x + Math.cos(a) * w * 0.48, y + Math.sin(a) * w * 0.48); }
    g.fill();
  }
});

// ---------- bus modular: sasis, dinding, kabin, kaca, atap, wajah, roda ----------
export function makeBus(bus: Bus, poName = 'NUSANTARA') {
  const g = new THREE.Group();
  const double = bus.chassisId.includes('double');
  const top = double ? 5.7 : 4.45;
  const dirty = (bus.cleanliness ?? 100) < 50;
  const paintColor = natural(bus.liveryColor);
  if (dirty) paintColor.lerp(new THREE.Color('#7a6248'), 0.45);
  const paint = new THREE.MeshPhysicalMaterial({ color: paintColor, roughness: dirty ? 0.6 : 0.28, metalness: 0.4,
    clearcoat: dirty ? 0.15 : 1, clearcoatRoughness: 0.08, envMap: skyEnvTex(), envMapIntensity: dirty ? 0.3 : 0.8 });
  const glass = new THREE.MeshStandardMaterial({ color: '#52697a', transparent: true, opacity: 0.45, roughness: 0.05,
    metalness: 0.9, depthWrite: false, side: THREE.DoubleSide, emissive: '#ffd9a0', emissiveIntensity: 0 });
  const black = mat('#141618', 0.9), rubber = mat('#0d0e0f', 0.95), chrome = mat('#d4d8db', 0.2, 1);
  const white = mat('#e6e6e1', 0.35, 0.2), seat = mat('#8a4038', 0.85), cover = mat('#e8e2d2', 0.9);
  const lamp = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.1, emissive: '#fff4d6', emissiveIntensity: 1.2 });
  const lens = new THREE.MeshStandardMaterial({ color: '#dfefff', transparent: true, opacity: 0.25, roughness: 0.02, metalness: 0.9, depthWrite: false });
  const tail = new THREE.MeshStandardMaterial({ color: '#8c1c18', roughness: 0.2, emissive: '#e0140c', emissiveIntensity: 0.6 });

  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = !m.transparent; g.add(o);
    return o;
  };
  const B = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z);
  /** batang lurus dari titik a ke titik b */
  const rod = (a: [number, number, number], b: [number, number, number], r: number, m: THREE.Material) =>
    add(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)), 1, r, 8), m);
  /** silinder dengan sumbu melintang (searah gandar) */
  const disc = (r: number, len: number, m: THREE.Material, x: number, y: number, z: number, seg = 24) =>
    add(new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2), m, x, y, z);

  decal(g, 6, 14, softRectTex(), '#000000', 0.6, 0, 0.04, 0);

  const AXLES = [-4.15, -2.35, 3.2], WHEEL_Y = 0.82, ARCH = 0.96;
  const BELT = 2.45, WIN_TOP = top - 0.45, REAR = -5.65;

  // dinding samping bawah dengan lengkung roda yang benar-benar berlubang
  const wall = (s: number, z0: number, z1: number, y0: number, y1: number, m: THREE.Material) => {
    const shape = new THREE.Shape();
    shape.moveTo(z0, y0);
    const half = Math.sqrt(ARCH * ARCH - (y0 - WHEEL_Y) ** 2);
    const a0 = Math.asin((y0 - WHEEL_Y) / ARCH);
    if (y0 < WHEEL_Y + ARCH) for (const z of AXLES) if (z > z0 && z < z1) {
      shape.lineTo(z - half, y0); shape.absarc(z, WHEEL_Y, ARCH, Math.PI - a0, a0, true);
    }
    shape.lineTo(z1, y0); shape.lineTo(z1, y1); shape.lineTo(z0, y1);
    add(new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false }).rotateY(-Math.PI / 2), m, s > 0 ? 1.7 : -1.6, 0, 0);
  };
  // pintu di sisi kiri bus (+x): depan dan belakang
  const DOORS: [number, number][] = [[-1.3, -0.35], [4.35, 5.45]];
  for (const s of [-1, 1]) {
    const spans: [number, number][] = s > 0 ? [[REAR, -1.3], [-0.35, 4.35], [5.45, 5.65]] : [[REAR, 5.65]];
    for (const [z0, z1] of spans) {
      wall(s, z0, z1, 0.55, 0.95, black); // rok bawah hitam matte
      wall(s, z0, z1, 0.95, BELT, paint);
    }
    // lis karet atas-bawah kaca dan tiang jendela
    for (const y of [BELT, WIN_TOP, ...(double ? [3.45, 3.8] : [])]) B(0.13, 0.09, 11.3, rubber, s * 1.65, y, 0);
    for (let z = REAR + 0.05; z < 5.6; z += 1.4) B(0.11, WIN_TOP - BELT, 0.09, black, s * 1.64, (BELT + WIN_TOP) / 2, z);
    if (double) B(0.1, 0.35, 11.3, paint, s * 1.65, 3.62, 0);
    B(0.03, WIN_TOP - BELT, 11.25, glass, s * 1.69, (BELT + WIN_TOP) / 2, 0);

    // bagasi: dua pintu dengan celah, engsel, dan gagang
    for (const z of [0.25, 1.6]) {
      for (const y of [1.0, 1.76]) B(0.02, 0.03, 1.25, rubber, s * 1.71, y, z);
      for (const dz of [-0.625, 0.625]) B(0.02, 0.79, 0.03, rubber, s * 1.71, 1.38, z + dz);
      for (const dz of [-0.4, 0.4]) B(0.06, 0.07, 0.18, chrome, s * 1.72, 1.76, z + dz);
      B(0.07, 0.08, 0.34, chrome, s * 1.73, 1.18, z);
    }
    const art = new THREE.MeshStandardMaterial({ map: liveryTex(natural(bus.liveryStripe), poName), transparent: true,
      roughness: 0.3, metalness: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const sheet = add(new THREE.PlaneGeometry(4.6, 0.62), art, s * 1.712, 2.1, 1.5);
    sheet.rotation.y = s * Math.PI / 2; sheet.name = 'fx'; sheet.castShadow = false;

    // rongga roda gelap di dalam bodi
    const well = mat('#050505', 1);
    well.side = THREE.DoubleSide;
    for (const z of AXLES) {
      add(new THREE.CylinderGeometry(ARCH, ARCH, 0.75, 24, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), well, s * 1.3, WHEEL_Y, z);
      B(0.05, 1.3, 1.9, well, s * 0.92, 1.15, z);
      add(new THREE.TorusGeometry(ARCH + 0.02, 0.045, 8, 28, Math.PI).rotateY(Math.PI / 2), black, s * 1.71, WHEEL_Y, z);
    }
  }
  for (const [z0, z1] of DOORS) {
    const z = (z0 + z1) / 2, w = z1 - z0 - 0.08;
    B(0.04, 1.3, w, paint, 1.67, 1.42, z);
    B(0.03, WIN_TOP - 2.1, w - 0.14, glass, 1.69, (2.1 + WIN_TOP) / 2, z);
    for (const dz of [-w / 2, w / 2]) B(0.08, WIN_TOP - 0.77, 0.07, rubber, 1.69, (0.77 + WIN_TOP) / 2, z + dz);
    for (const y of [0.77, 2.1]) B(0.08, 0.07, w, rubber, 1.69, y, z);
    B(0.07, 0.07, 0.24, chrome, 1.73, 1.75, z - w / 4);
    B(0.5, 0.08, w, black, 1.45, 0.66, z); // anak tangga
  }

  // sasis, lantai kabin, kursi, dasbor, setir
  B(1.8, 0.6, 11.1, black, 0, 0.9, 0);
  const chair = (x: number, y: number, z: number) => {
    B(0.46, 0.16, 0.46, seat, x, y + 0.3, z);
    B(0.46, 0.75, 0.13, seat, x, y + 0.72, z - 0.24).rotation.x = -0.12;
    B(0.34, 0.2, 0.15, cover, x, y + 1.08, z - 0.29);
  };
  for (const y of double ? [1.95, 3.55] : [2.05]) {
    B(3.15, 0.08, 9.3, black, 0, y, -0.95);
    for (let z = -5.1; z < 3.5; z += 0.85) for (const x of [-1.3, -0.75, 0.75, 1.3]) chair(x, y, z);
  }
  B(3.15, 0.08, 1.9, black, 0, 1.55, 4.65);
  chair(-0.9, 1.65, 4.35); // sopir di kanan
  B(3.1, 0.3, 0.45, black, 0, 2.02, 5.35);
  B(0.9, 0.22, 0.3, mat('#2b3036', 0.6), -0.9, 2.24, 5.3);
  add(new THREE.TorusGeometry(0.34, 0.045, 8, 28), mat('#3a3d41', 0.5), -0.9, 2.3, 4.95).rotation.x = -1.0;
  rod([-0.9, 2.3, 4.95], [-0.9, 2.0, 5.2], 0.05, black);

  // wajah depan: kaca rata sedikit miring, bingkai karet, wiper
  const zAt = (y: number) => 5.72 - (y - 2.0) * 0.12;
  const pane = B(3.2, (WIN_TOP - 2.0) * 1.007, 0.03, glass, 0, (2.0 + WIN_TOP) / 2, zAt((2.0 + WIN_TOP) / 2));
  pane.rotation.x = -Math.atan(0.12);
  for (const x of [-1.64, 1.64]) rod([x, 2.0, zAt(2.0)], [x, WIN_TOP, zAt(WIN_TOP)], 0.075, rubber);
  for (const y of [2.0, WIN_TOP, ...(double ? [3.65] : [])]) rod([-1.64, y, zAt(y)], [1.64, y, zAt(y)], 0.075, rubber);
  for (const x of [-0.9, 0.45]) {
    rod([x, 2.08, zAt(2.08) + 0.07], [x + 0.55, 2.65, zAt(2.65) + 0.08], 0.022, black);
    rod([x + 0.1, 2.68, zAt(2.68) + 0.08], [x + 1.0, 2.62, zAt(2.62) + 0.08], 0.035, rubber);
  }
  B(3.4, 1.4, 0.14, paint, 0, 1.28, 5.62);
  B(2.0, 0.62, 0.05, chrome, 0, 1.45, 5.7);
  add(new THREE.PlaneGeometry(1.88, 0.52), new THREE.MeshStandardMaterial({ map: honeyTex(), bumpMap: honeyTex(), bumpScale: 2, roughness: 0.5, metalness: 0.5 }), 0, 1.45, 5.73);
  // lampu: rumah hitam, reflektor krom, bohlam menyala, lensa kaca
  for (const x of [-1.38, 1.38]) {
    B(0.56, 0.42, 0.06, black, x, 1.42, 5.7);
    for (const dx of [-0.13, 0.13]) {
      add(new THREE.CircleGeometry(0.125, 20), chrome, x + dx, 1.42, 5.735);
      add(new THREE.SphereGeometry(0.06, 12, 8), lamp, x + dx, 1.42, 5.75);
    }
    B(0.5, 0.05, 0.04, lamp, x, 1.67, 5.71);
    B(0.58, 0.44, 0.03, lens, x, 1.42, 5.83);
  }
  for (const [z, d] of [[5.68, 0.34], [-5.65, 0.3]]) add(new RoundedBoxGeometry(3.5, 0.55, d, 2, 0.08), black, 0, 0.82, z);
  for (const z of [5.87, -5.82]) B(0.9, 0.24, 0.02, white, 0, 0.82, z);

  // belakang
  B(3.4, BELT - 0.6, 0.1, paint, 0, (BELT + 0.6) / 2, REAR + 0.05);
  B(3.0, WIN_TOP - BELT, 0.03, glass, 0, (BELT + WIN_TOP) / 2, REAR + 0.02);
  for (const x of [-1.55, 1.55]) {
    B(0.3, WIN_TOP - BELT, 0.1, paint, x, (BELT + WIN_TOP) / 2, REAR + 0.05);
    B(0.22, 0.8, 0.05, tail, x * 0.9, 1.75, REAR - 0.02);
  }

  // atap putih dan unit AC dengan dua kipas serta kisi
  add(new RoundedBoxGeometry(3.46, 0.42, 11.35, 3, 0.18), white, 0, top - 0.24, -0.02);
  add(new RoundedBoxGeometry(2.3, 0.36, 3.6, 3, 0.14), white, 0, top + 0.14, -1.2);
  for (const z of [-2.15, -0.95]) {
    add(new THREE.CylinderGeometry(0.46, 0.46, 0.05, 24), black, 0, top + 0.33, z);
    for (const r of [0.2, 0.34, 0.47]) add(new THREE.TorusGeometry(r, 0.018, 6, 24).rotateX(Math.PI / 2), chrome, 0, top + 0.37, z);
    for (const a of [0, Math.PI / 2]) B(0.94, 0.02, 0.035, chrome, 0, top + 0.38, z).rotation.y = a;
  }
  for (let z = -0.25; z < 0.5; z += 0.16) B(1.8, 0.02, 0.07, black, 0, top + 0.325, z);

  // spion bertangkai
  for (const s of [-1, 1]) {
    rod([s * 1.66, WIN_TOP, 5.35], [s * 2.02, WIN_TOP - 0.1, 5.95], 0.045, black);
    rod([s * 2.02, WIN_TOP - 0.1, 5.95], [s * 2.02, WIN_TOP - 0.55, 5.98], 0.045, black);
    add(new RoundedBoxGeometry(0.28, 0.62, 0.18, 2, 0.07), black, s * 2.02, WIN_TOP - 0.8, 5.98);
    B(0.22, 0.5, 0.02, chrome, s * 2.02, WIN_TOP - 0.8, 5.88);
  }

  // roda: ban berprofil dengan telapak, velg aluminium, baut
  const tire = mat('#1d1d1e', 0.95, 0, treadTex(), 1.5), alloy = mat('#e4e8ec', 0.35, 0.55);
  const profile = [[0.52, -0.27], [0.7, -0.29], [0.8, -0.22], [0.82, -0.15], [0.82, 0.15], [0.8, 0.22], [0.7, 0.29], [0.52, 0.27]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  for (const s of [-1, 1]) for (const z of AXLES) {
    const at = (dx: number) => s * (1.47 + dx);
    add(new THREE.LatheGeometry(profile, 36).rotateZ(Math.PI / 2), tire, at(0), WHEEL_Y, z);
    for (const t of [-0.08, 0.08]) add(new THREE.TorusGeometry(0.82, 0.012, 4, 36).rotateY(Math.PI / 2), rubber, at(t), WHEEL_Y, z);
    disc(0.52, 0.42, alloy, at(0.02), WHEEL_Y, z);
    add(new THREE.TorusGeometry(0.49, 0.045, 8, 32).rotateY(Math.PI / 2), chrome, at(0.25), WHEEL_Y, z);
    disc(0.17, 0.14, chrome, at(0.28), WHEEL_Y, z);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2, b = a + Math.PI / 8;
      disc(0.075, 0.02, rubber, at(0.232), WHEEL_Y + Math.sin(a) * 0.36, z + Math.cos(a) * 0.36, 10);
      disc(0.032, 0.07, chrome, at(0.26), WHEEL_Y + Math.sin(b) * 0.24, z + Math.cos(b) * 0.24, 6);
    }
    decal(g, 1.2, 2, softTex(), '#000000', 0.85, at(0), 0.05, z);
  }

  // aksesori dan bengkel mengikuti data bus
  if (bus.hasWingSpoiler) B(3.3, 0.12, 0.7, paint, 0, top + 0.25, -5.4);
  if (bus.hasUprightExhaust) for (const x of [-1.4, 1.4]) add(new THREE.CylinderGeometry(0.12, 0.12, 2.4, 16), chrome, x, top - 0.5, -5.85);
  if (bus.hasStrobo) for (const x of [-1, 1]) {
    B(0.5, 0.2, 0.4, new THREE.MeshStandardMaterial({ color: x < 0 ? '#a82a24' : '#2a4c9c', emissive: x < 0 ? '#e01808' : '#1448d0', emissiveIntensity: 1.6 }), x, top + 0.07, 4.6).name = 'strobo';
  }
  if (bus.status === 'perbaikan') {
    const cone = mat('#c0601c', 0.7);
    for (const z of [-3, 0, 3]) cylinder(g, 0.05, 0.32, 0.9, cone, 2.7, 0.5, z);
  }
  const beam = decal(g, 7, 12, softTex(), '#ffdca0', 0, 0, 0.07, 11, true);
  const ring = decal(g, 10, 15, softTex(), '#e8b765', 0.55, 0, 0.06, 0, true);
  ring.name = 'ring';
  const tag = label(bus.hullNumber);
  tag.position.set(0, top + 1.3, 0);
  g.add(tag);

  merge(g, (m) => !m.name || (m.name === 'fx' && m !== beam));

  g.userData.night = (n: number) => {
    glass.emissiveIntensity = 0.18 * n;
    glass.envMapIntensity = 1.6 - 1.3 * n;
    lamp.emissiveIntensity = 1.2 + 1.8 * n;
    tail.emissiveIntensity = 0.6 + 1.2 * n;
    (beam.material as THREE.MeshBasicMaterial).opacity = 0.45 * n;
  };
  return g;
}

// ---------- lingkungan ----------
function makeTrees(world: THREE.Group) {
  const r = rng(4242);
  const spots: [number, number, number][] = [];
  for (let i = 0; i < 120; i++) { // sabuk pohon di kejauhan, di luar jalur bus
    const side = i % 2 ? 1 : -1;
    spots.push([r() * 320 - 160, side * (90 + r() * 45), 1 + r() * 0.9]);
  }
  for (let i = 0; i < 24; i++) spots.push([(i % 2 ? 1 : -1) * (125 + r() * 40), r() * 130 - 65, 1 + r()]);
  for (const x of [-27, -24.5, 21, 24]) spots.push([x, r() * 3 - 1.5, 0.75]);

  // tajuk tersusun dari ratusan helai daun, bukan bola polos
  const verts: number[] = [], norms: number[] = [];
  const v = () => new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1);
  for (let i = 0; i < 150; i++) {
    const c = v().normalize().multiplyScalar(0.45 + r() * 0.6);
    const tri = [0, 1, 2].map(() => v().multiplyScalar(0.2).add(c));
    const n = c.clone().normalize().add(new THREE.Vector3(0, 0.35, 0)).normalize();
    for (const k of [0, 1, 2, 0, 2, 1]) { verts.push(...tri[k].toArray()); norms.push(...n.toArray()); }
  }
  const leaves = new THREE.BufferGeometry();
  leaves.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  leaves.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
  // jalan raya harus bebas pohon
  for (const spot of spots) if (Math.abs(Math.abs(spot[0]) - HIGHWAY_X) < 13) spot[0] += Math.sign(spot[0]) * 26;
  const pine = (i: number) => i < 144 && i % 5 === 0;
  const broad = spots.filter((_, i) => !pine(i)).length, pines = spots.length - broad;
  const clumps = 6;
  const crown = new THREE.InstancedMesh(leaves, mat('#ffffff', 0.85), broad * clumps);
  const needle = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 11, 3, true), mat('#ffffff', 0.95), pines * 4);
  needle.material.side = THREE.DoubleSide; needle.material.flatShading = true;
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.38, 3.4, 8), mat('#5a4634', 1), spots.length);
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  const offsets = [[0, 4.6, 0, 1.7], [1.3, 3.8, 0.4, 1.25], [-1.25, 3.9, -0.3, 1.3], [0.2, 3.8, -1.2, 1.2], [-0.3, 3.9, 1.2, 1.2], [0.3, 5.5, 0.2, 1.1]];
  const tones = [[0.27, 0.45, 0.24], [0.31, 0.4, 0.2], [0.21, 0.55, 0.3], [0.25, 0.5, 0.27], [0.04, 0.72, 0.45], [0.13, 0.75, 0.45]];
  let b = 0, p = 0;
  const put = (mesh: THREE.InstancedMesh, i: number, h: number, sat: number, l: number) => {
    dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.setHSL(h + r() * 0.02, sat, l + r() * 0.07, THREE.SRGBColorSpace));
  };
  spots.forEach(([x, z, s], i) => {
    dummy.position.set(x, 1.7 * s, z); dummy.scale.setScalar(s); dummy.rotation.set(0, r() * 6, 0); dummy.updateMatrix();
    trunk.setMatrixAt(i, dummy.matrix);
    if (pine(i)) {
      for (let k = 0; k < 4; k++) {
        dummy.position.set(x, (2.8 + k * 1.15) * s, z); dummy.scale.set((2.1 - k * 0.4) * s, 2.1 * s, (2.1 - k * 0.4) * s);
        put(needle, p++, 0.37, 0.35, 0.19 + k * 0.015);
      }
    } else {
      // sebagian besar hijau; sesekali flamboyan (jingga) dan angsana (kuning)
      const [h, sat, l] = tones[i % 11 === 3 ? 4 : i % 13 === 6 ? 5 : i % 4];
      offsets.forEach(([ox, oy, oz, size]) => {
        dummy.position.set(x + ox * s, oy * s, z + oz * s); dummy.scale.set(size * s, size * s * 0.85, size * s);
        dummy.rotation.set(r(), r() * 6, r());
        put(crown, b++, h, sat, l);
      });
    }
    decal(world, 6 * s, 6 * s, softTex(), '#000000', 0.3, x, -0.05, z);
  });
  for (const m of [crown, needle, trunk]) m.castShadow = m.receiveShadow = true;
  world.add(trunk, crown, needle);
}

// ---------- fasilitas khas terminal Indonesia ----------
/** papan nama berteks, terbaca dari kedua sisi */
function board(parent: THREE.Object3D, text: string, w: number, h: number, rawBg: string, fg: string,
  x: number, y: number, z: number, rotY = 0) {
  const bg = '#' + earthy(rawBg).getHexString();
  const c = document.createElement('canvas');
  c.width = 1024; c.height = Math.max(64, Math.round((1024 * h) / w));
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, bg); grad.addColorStop(1, '#' + new THREE.Color(bg).multiplyScalar(0.75).getHexString());
  g.fillStyle = grad; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${Math.round(c.height * 0.55)}px sans-serif`;
  g.fillText(text, c.width / 2, c.height / 2, c.width - 40);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const face = new THREE.MeshStandardMaterial({ map, roughness: 0.7 });
  const group = new THREE.Group();
  for (const side of [0, Math.PI]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), side ? face.clone() : face);
    m.rotation.y = side; m.position.z = side ? -0.04 : 0.04;
    group.add(m);
  }
  group.position.set(x, y, z); group.rotation.y = rotY;
  parent.add(group);
}

/** angka cat di aspal */
function groundText(parent: THREE.Object3D, text: string, x: number, z: number) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d6d1c0'; g.font = '700 84px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 64, 68);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.85 }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.035, z);
  m.receiveShadow = true;
  parent.add(m);
}

/** atap limasan bergenteng (empat sisi miring) */
function limasan(parent: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) {
  const geo = new THREE.CylinderGeometry(0.3, 1, 1, 4, 1);
  geo.rotateY(Math.PI / 4);
  geo.scale(w / Math.SQRT2, h, d / Math.SQRT2);
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
}

const DESTINATIONS = ['JAKARTA', 'BANDUNG', 'SEMARANG', 'YOGYAKARTA', 'SOLO', 'SURABAYA'];

function makeFacilities(world: THREE.Group, m: { wall: THREE.Material; roof: THREE.Material; steel: THREE.Material;
  concrete: THREE.Material; glass: THREE.Material; line: THREE.Material }) {
  const r = rng(777);
  const curbA = mat('#e4e2da', 0.8), curbB = mat('#23231f', 0.8);

  const jacketA = mat('#3d4f66', 0.85), jacketB = mat('#7a3b34', 0.85), face = mat('#a8785a', 0.85);
  // peron: kanstin hitam-putih dan jalur keberangkatan beratap
  for (const d of [-1, 1]) {
    for (let x = -38.5, i = 0; x < 35; x += 1.5, i++) box(world, 1.5, 0.34, 0.2, i % 2 ? curbA : curbB, x, 0.17, 6.35 * d);
    DESTINATIONS.forEach((city, i) => {
      const x = -30 + i * 11, n = (d > 0 ? 0 : 6) + i + 1;
      board(world, `JALUR ${n} · ${d > 0 ? 'AKAP ' + city : 'AKDP'}`, 8.6, 0.85, d > 0 ? '#1f4a7a' : '#2f6b4a', '#f1ede2', x, 7.35, 13.55 * d);
    });
  }

  // atap jalur keberangkatan: tiang hanya di sisi peron supaya bus bebas bermanuver
  const sheet = new THREE.MeshStandardMaterial({ color: '#b9c6c8', roughness: 0.35, metalness: 0.2, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide });
  for (const d of [-1, 1]) {
    for (let i = 0; i <= 6; i++) {
      const x = -35.5 + i * 11;
      cylinder(world, 0.13, 0.17, 7.6, m.steel, x, 3.8, 8.15 * d, 10);
      box(world, 0.16, 0.22, 5.4, m.steel, x, 7.75, 10.85 * d).castShadow = false;
      decal(world, 1.4, 1.4, softTex(), '#000000', 0.6, x, 0.05, 8.15 * d);
    }
    for (const z of [8.15, 13.5]) box(world, 66.3, 0.18, 0.16, m.steel, -2.5, 7.75, z * d).castShadow = false;
    const cover = box(world, 66.6, 0.06, 5.7, sheet, -2.5, 7.92, 10.85 * d);
    cover.castShadow = false;
    // kanstin hitam-putih di belakang petak
    for (let x = -35.5, i = 0; x < 30.4; x += 1.1, i++) box(world, 1.1, 0.3, 0.35, i % 2 ? curbA : curbB, x + 0.55, 0.15, 8.3 * d);
  }

  // petak parkir bus bernomor, tiga baris per sisi
  const flat = (w: number, depth: number, x: number, z: number) => { box(world, w, 0.02, depth, m.line, x, 0.025, z).castShadow = false; };
  for (const d of [-1, 1]) for (let row = 0; row < 3; row++) {
    const z = (12.5 + row * 16) * d;
    for (let i = 0; i <= 6; i++) {
      const stripe = box(world, 10, 0.02, 0.14, m.line, -35.5 + i * 11, 0.025, z);
      stripe.rotation.y = -d * Math.PI / 6; stripe.castShadow = false;
    }
    for (let i = 0; i < 6; i++) groundText(world, String(row * 12 + (d > 0 ? 0 : 6) + i + 1), -32 + i * 11, z + 3.2 * d);
    // panah arah di jalur masuk-keluar
    for (let x = -44; x <= 42; x += 21.5) {
      flat(2.2, 0.22, x, z + 8 * d);
      for (const k of [-1, 1]) box(world, 1.1, 0.02, 0.22, m.line, x + 0.8, 0.026, z + 8 * d + k * 0.34).rotation.y = k * 0.65;
    }
  }

  // gapura masuk dan keluar
  for (const [x, text] of [[-52, 'SELAMAT DATANG'], [52, 'SELAMAT JALAN']] as const) {
    for (const z of [-24, 24]) {
      box(world, 2.2, 10, 2.2, m.wall, x, 5, z);
      limasan(world, 4, 1.8, 4, m.roof, x, 10, z);
      decal(world, 5, 5, softTex(), '#000000', 0.6, x, 0.05, z);
    }
    box(world, 0.6, 0.5, 48, m.steel, x, 10.3, 0);
    board(world, text, 30, 2.6, '#7c2620', '#f4ead2', x, 8.9, 0, Math.PI / 2);
  }

  // pos petugas dan palang pintu
  const barA = mat('#b8322a', 0.6), barB = mat('#e6e2d6', 0.6);
  for (const [x, z] of [[-57, 27.5], [57, -27.5]]) {
    box(world, 3, 3, 3, m.wall, x, 1.5, z);
    box(world, 3.05, 1.1, 2.2, m.glass, x, 2, z);
    limasan(world, 4.4, 1.3, 4.4, m.roof, x, 3, z);
    board(world, 'DISHUB · POS PETUGAS', 3, 0.5, '#1f4a7a', '#f1ede2', x, 2.85, z - Math.sign(z) * 1.55);
    for (let i = 0; i < 6; i++) box(world, 0.18, 0.18, 0.9, i % 2 ? barA : barB, x, 1.2, z - Math.sign(z) * (2 + i * 0.9));
  }

  // musala berkubah
  const musalaStart = world.children.length;
  box(world, 9, 4.2, 9, m.wall, 62, 2.1, 0);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat('#3f7563', 0.35, 0.5));
  dome.position.set(62, 4.2, 0); dome.castShadow = true; world.add(dome);
  cylinder(world, 0.08, 0.08, 1.2, m.steel, 62, 7.5, 0, 8);
  board(world, 'MUSALA', 5, 0.9, '#2f5d4c', '#f4ead2', 57.45, 3.3, 0, -Math.PI / 2);
  decal(world, 13, 13, softRectTex(), '#000000', 0.5, 62, 0.04, 0);

  for (const o of world.children.slice(musalaStart)) { o.position.x -= 4; o.position.z -= 68; }

  // tiang bendera merah putih
  box(world, 3, 0.5, 3, m.concrete, -61, 0.25, 0);
  cylinder(world, 0.08, 0.14, 13, m.steel, -61, 6.5, 0, 10);
  box(world, 2.8, 0.9, 0.05, mat('#b3241f', 0.8), -59.55, 12.4, 0);
  box(world, 2.8, 0.9, 0.05, mat('#eae7de', 0.8), -59.55, 11.5, 0);

  // deretan warung, agen tiket, toilet
  const shops = ['WARUNG NASI PADANG', 'AGEN TIKET BUS', 'BAKSO & SOTO', 'OLEH-OLEH', 'KOPI & ES TEH', 'PULSA', 'TOILET', 'RUMAH MAKAN'];
  const awnings = ['#8c3b2c', '#2d5a73', '#8a6a2a', '#4d6b3c'].map((c) => mat(c, 0.75));
  for (const d of [-1, 1]) {
    shops.forEach((name, i) => {
      const x = -38 + i * 10, z = 77 * d;
      box(world, 8.6, 3.4, 5, m.wall, x, 1.7, z);
      box(world, 7.4, 2.1, 0.1, curbB, x, 1.1, z - 2.52 * d);
      box(world, 9.2, 0.14, 2.6, awnings[(i + (d > 0 ? 0 : 2)) % 4], x, 3, z - 3.5 * d).rotation.x = -0.18 * d;
      limasan(world, 9.6, 1.5, 6.4, m.roof, x, 3.4, z);
      board(world, name, 7.6, 0.8, '#e5dcc3', '#3a2a1c', x, 2.55, z - 4.75 * d);
      decal(world, 12, 9, softRectTex(), '#000000', 0.45, x, -0.04, z - d);
    });
  }

  // penumpang menunggu di peron
  const count = 0;
  const bodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.27, 0.8, 4, 8), mat('#ffffff', 0.9), count);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.21, 12, 8), mat('#a8785a', 0.85), count);
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  const clothes = ['#3d4f66', '#7a3b34', '#56624a', '#c2bba8', '#2f2f33', '#8a6a44'];
  for (let i = 0; i < count; i++) {
    const x = r() * 70 - 37, z = (i % 2 ? 1 : -1) * (4.2 + r() * 1.8), k = (0.85 + r() * 0.25) * 1.3;
    dummy.position.set(x, 0.3 + 0.67 * k, z); dummy.scale.setScalar(k); dummy.updateMatrix();
    bodies.setMatrixAt(i, dummy.matrix);
    bodies.setColorAt(i, color.set(clothes[Math.floor(r() * clothes.length)]));
    dummy.position.y = 0.3 + 1.55 * k; dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
    decal(world, 1.1, 1.1, softTex(), '#000000', 0.5, x, 0.32, z);
  }
  bodies.castShadow = heads.castShadow = true;
  world.add(bodies, heads);

  // suasana terminal kota: loket tiket, spanduk, pedagang, ojek, tiang listrik
  const stallColors = ['#a8322a', '#1f6a8c', '#c08a1e', '#3f7a45'];
  const stall = stallColors.map((c) => mat(c, 0.7));
  const wood = mat('#7a5a3c', 0.8), dark = mat('#26221e', 0.8), skin = mat('#a8785a', 0.85);
  for (const d of [-1, 1]) {
    DESTINATIONS.forEach((city, i) => {
      const x = -30 + i * 11, c = (i + (d > 0 ? 0 : 2)) % 4;
      box(world, 4, 1.1, 0.8, stall[c], x, 0.85, 3.6 * d);
      box(world, 4.2, 0.1, 1, wood, x, 1.45, 3.6 * d);
      for (const dx of [-1.95, 1.95]) box(world, 0.1, 2.6, 0.1, m.steel, x + dx, 1.6, 4 * d);
      board(world, `TIKET ${city}`, 4.2, 0.75, stallColors[c], '#fbf3dc', x, 3.05, 4.05 * d, d > 0 ? 0 : Math.PI);
    });
    for (const [x, text] of [[-24, 'SELAMAT SAMPAI TUJUAN'], [20, 'AWAS COPET, JAGA BARANG ANDA']] as const) {
      board(world, text, 19, 1.5, d > 0 ? '#e4dcc4' : '#a8322a', d > 0 ? '#8c201a' : '#fbf3dc', x, 6.4, 3.5 * d, d > 0 ? 0 : Math.PI);
    }
  }

  // gerobak pedagang dengan payung
  for (const [x, z, c, text] of [[-42, 7, 0, 'BAKSO'], [38, 7, 1, 'ES CENDOL'], [-42, -7, 2, 'SIOMAY'], [38, -7, 3, 'GORENGAN']] as const) {
    box(world, 2.4, 1, 1.2, stall[c], x, 1.1, z);
    box(world, 2.2, 0.7, 1, m.glass, x, 1.95, z);
    for (const dz of [-0.65, 0.65]) cylinder(world, 0.42, 0.42, 0.12, dark, x - 0.6, 0.42, z + dz, 16).rotation.x = Math.PI / 2;
    cylinder(world, 0.05, 0.05, 2.6, m.steel, x + 1.3, 2, z, 6);
    cylinder(world, 0.1, 1.9, 0.6, stall[(c + 1) % 4], x + 1.3, 3.4, z, 10);
    board(world, text, 2.3, 0.45, '#e5dcc3', '#3a2a1c', x, 1.15, z + Math.sign(z) * 0.66, z > 0 ? 0 : Math.PI);
    decal(world, 4, 2.6, softRectTex(), '#000000', 0.55, x, 0.04, z);
  }

  // tong sampah dan petugas
  for (let x = -35; x <= 31; x += 22) for (const d of [-1, 1]) {
    cylinder(world, 0.3, 0.24, 0.85, stall[3], x + 1, 0.73, 6 * d, 10);
    box(world, 0.5, 0.85, 0.3, mat('#1f3552', 0.8), x + 2.2, 1.25, 5.9 * d);
    cylinder(world, 0.2, 0.2, 0.32, skin, x + 2.2, 1.9, 5.9 * d, 10);
    box(world, 0.34, 0.6, 0.26, dark, x + 2.2, 0.6, 5.9 * d);
  }

}

// ---------- jalur bus: parkir <-> jalan raya ----------
/** posisi tengah kedua jalan raya di luar pagar */
const HIGHWAY_X = 92;
/** saat mulai berhenti dan lama berhenti, sebagai bagian dari 60 menit keluar/masuk terminal */
const V = (x: number, z: number) => new THREE.Vector3(x, 0, z);

/** garis lurus dengan belokan membulat */
function road(points: THREE.Vector3[]) {
  const path = new THREE.CurvePath<THREE.Vector3>();
  let from = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i], a = points[i - 1], b = points[i + 1];
    const radius = Math.min(6, p.distanceTo(a) / 2, p.distanceTo(b) / 2);
    const start = p.clone().lerp(a, radius / p.distanceTo(a)), end = p.clone().lerp(b, radius / p.distanceTo(b));
    path.add(new THREE.LineCurve3(from, start));
    path.add(new THREE.QuadraticBezierCurve3(start, p, end));
    from = end;
  }
  path.add(new THREE.LineCurve3(from, points[points.length - 1]));
  return path;
}

/** bagian panjang jalur yang paling dekat dengan titik berhenti */
function nearest(path: THREE.Curve<THREE.Vector3>, p: THREE.Vector3) {
  let best = 0, gap = Infinity;
  for (let i = 0; i <= 300; i++) {
    const g = path.getPointAt(i / 300).distanceTo(p);
    if (g < gap) { gap = g; best = i / 300; }
  }
  return best;
}

/** maju sampai titik henti, diam selama BOARD_SPAN, lalu lanjut */
function withStop(k: number, stop: number) {
  const from = 0.4, to = from + BOARD_SPAN / 0.7;
  return k < from ? stop * (k / from) : k < to ? stop : stop + (1 - stop) * ((k - to) / (1 - to));
}

/** t = 0 parkir, t = 1 sudah pergi */
export function place(g: THREE.Group, slot: number, t: number, leaving: boolean) {
  const x = -30 + (slot % 6) * 11;
  const d = slot % 12 < 6 ? 1 : -1;
  const z = [28.5, 44.5, 12.5][Math.floor(slot / 12) % 3] * d;
  const aisle = z + 8 * d;
  const bay = new THREE.CubicBezierCurve3(V(x + 16, aisle), V(x + 10, aisle), V(x + 5.2, z + 3 * d), V(x, z));
  let curve: THREE.Curve<THREE.Vector3> = bay;
  let u: number;
  if (leaving) {
    if (t < 0.3) u = 1 - t / 0.3; // mundur keluar petak
    else {
      curve = road([V(x + 16, aisle), V(-46, aisle), V(-46, 53), V(95.5, 53), V(95.5, 150)]);
      u = withStop((t - 0.3) / 0.7, nearest(curve, V(0, 53)));
    }
  } else {
    const a = 1 - t;
    if (a < 0.7) {
      curve = road([V(-88.5, -150), V(-88.5, -53), V(46, -53), V(46, aisle), V(x + 16, aisle)]);
      u = withStop(a / 0.7, nearest(curve, V(0, -53)));
    } else u = (a - 0.7) / 0.3;
  }
  u = THREE.MathUtils.clamp(u, 0, 1);
  const tan = curve.getTangentAt(u);
  g.position.copy(curve.getPointAt(u));
  g.scale.set(0.74, 0.86, 0.86); // lebar 2,5; tinggi sekitar 3,7; panjang sekitar 10,4
  g.rotation.y = Math.atan2(tan.x, tan.z);
  g.visible = t < 1;
}

/** apakah dua bus (dilihat dari atas, panjang 10,6 x lebar 2,7) saling bertumpuk */
export function busesOverlap(a: THREE.Object3D, b: THREE.Object3D) {
  const dx = b.position.x - a.position.x, dz = b.position.z - a.position.z;
  const axes = [a, b].flatMap((o) => {
    const s = Math.sin(o.rotation.y), c = Math.cos(o.rotation.y);
    return [[s, c], [c, -s]];
  });
  const reach = (o: THREE.Object3D, ux: number, uz: number) => {
    const s = Math.sin(o.rotation.y), c = Math.cos(o.rotation.y);
    return 5.3 * Math.abs(ux * s + uz * c) + 1.35 * Math.abs(ux * c - uz * s);
  };
  return axes.every(([ux, uz]) => Math.abs(dx * ux + dz * uz) < reach(a, ux, uz) + reach(b, ux, uz));
}

// ---------- pagar, jalan raya, dan lalu lintas ----------
function makeRoadside(world: THREE.Group, asphalt: THREE.Material, line: THREE.Material, concrete: THREE.Material) {
  const iron = mat('#2f3a36', 0.5, 0.6), post = mat('#8c2b25', 0.7);
  const yellow = mat('#c9a227', 0.8);
  // hanya dua bukaan, pas di jalur bus: masuk (barat) dan keluar (timur)
  const gateZ = (side: number) => side * 53;
  const fence = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const alongX = Math.abs(x2 - x1) > Math.abs(z2 - z1);
    const piece = (h: number, thick: number, y: number, m: THREE.Material) =>
      box(world, alongX ? len : thick, h, alongX ? thick : len, m, cx, y, cz);
    piece(0.8, 0.5, 0.4, concrete);
    for (const y of [1.15, 2.2]) piece(0.1, 0.1, y, iron);
    for (let i = 0, n = Math.ceil(len / 1.2); i <= n; i++) {
      const k = i / n;
      box(world, 0.1, 1.7, 0.1, iron, x1 + (x2 - x1) * k, 1.65, z1 + (z2 - z1) * k);
    }
    for (const [px, pz] of [[x1, z1], [x2, z2]]) box(world, 0.8, 2.9, 0.8, post, px, 1.45, pz);
  };
  for (const z of [-86, 86]) fence(-78, z, 78, z);
  for (const x of [-78, 78]) {
    let from = -86;
    const z = gateZ(Math.sign(x));
    fence(x, from, x, z - 4.5); from = z + 4.5;
    fence(x, from, x, 86);
  }

  const flat = (w: number, depth: number, x: number, z: number, m: THREE.Material, y = 0.03) => {
    box(world, w, 0.02, depth, m, x, y, z).castShadow = false;
  };
  for (const side of [-1, 1]) {
    // jalan penghubung dari pintu pagar ke jalan raya
    flat(8, 8.4, side * 81, gateZ(side), asphalt, 0.004);
    const hx = side * HIGHWAY_X;
    flat(16, 340, hx, 0, asphalt, 0.008);
    for (const dx of [-0.2, 0.2]) flat(0.14, 340, hx + dx, 0, yellow);
    for (const dx of [-7.6, 7.6]) {
      for (let z = -168; z < 170; z += 2) {
        if (Math.sign(dx) !== side && Math.abs(gateZ(side) - z) < 5) continue; // mulut jalan masuk
        flat(0.14, 2, hx + dx, z, line);
      }
    }
    for (let z = -168; z < 170; z += 8) for (const dx of [-5, 5]) flat(0.14, 3, hx + dx, z, line);
  }
}

/** mobil, truk, dan motor yang melintas di jalan raya */
function makeTraffic() {
  const group = new THREE.Group();
  const glass = mat('#1c2a33', 0.1, 0.8), tyre = mat('#161616', 0.9), skin = mat('#a8785a', 0.85);
  const paints = ['#8c2b25', '#27496b', '#d8d5cc', '#2b2e31', '#8a8f93', '#b08a2e', '#3f6b4a'].map((c) => mat(c, 0.3, 0.45));
  const head = new THREE.MeshStandardMaterial({ color: '#e8e6de', emissive: '#ffe6b0', emissiveIntensity: 0.1 });
  const tail = new THREE.MeshStandardMaterial({ color: '#7c1c18', emissive: '#c0140c', emissiveIntensity: 0.1 });
  const vehicles: { g: THREE.Group; dir: number; speed: number }[] = [];
  const wheel = (g: THREE.Group, r: number, x: number, z: number) => {
    cylinder(g, r, r, 0.3, tyre, x, r, z, 12).rotation.z = Math.PI / 2;
  };
  const make = (kind: 'mobil' | 'truk' | 'motor', i: number) => {
    const g = new THREE.Group(), paint = paints[i % paints.length];
    if (kind === 'mobil') {
      rbox(g, 2.2, 0.8, 4.4, paint, 0, 0.85, 0);
      for (const z of [-2.2, 2.2]) rbox(g, 2.25, 0.28, 0.3, tyre, 0, 0.55, z);
      rbox(g, 2.05, 0.8, 2.5, glass, 0, 1.55, -0.3);
      box(g, 2.1, 0.12, 2.1, paint, 0, 2, -0.35);
      for (const x of [-1.05, 1.05]) for (const z of [-1.4, 1.4]) wheel(g, 0.45, x, z);
    } else if (kind === 'truk') {
      rbox(g, 2.8, 2.3, 2, paint, 0, 1.9, 3);
      box(g, 1.8, 0.6, 0.08, mat('#ffffff', 0.35, 0.7, grillTex()), 0, 1.45, 4.03);
      rbox(g, 2.9, 0.4, 0.35, tyre, 0, 0.8, 4.05);
      for (const x of [-1.6, 1.6]) rbox(g, 0.18, 0.7, 0.25, tyre, x, 2.4, 3.7);
      box(g, 2.6, 0.8, 0.05, glass, 0, 2.5, 4.02);
      box(g, 2.9, 2.6, 5.4, paints[(i + 3) % paints.length], 0, 2.4, -0.9);
      box(g, 2.4, 0.4, 7.6, tyre, 0, 0.95, 0.2);
      for (const x of [-1.35, 1.35]) for (const z of [-2.8, -1.5, 3]) wheel(g, 0.65, x, z);
    } else {
      box(g, 0.4, 0.45, 1.4, paint, 0, 0.65, 0);
      box(g, 0.6, 0.9, 0.4, paint, 0, 1.45, -0.15);
      cylinder(g, 0.2, 0.2, 0.3, skin, 0, 2.05, -0.15, 8);
      cylinder(g, 0.25, 0.27, 0.25, paints[3], 0, 2.25, -0.15, 8);
      for (const z of [-0.75, 0.75]) wheel(g, 0.36, 0, z);
    }
    const front = kind === 'truk' ? 4.05 : kind === 'mobil' ? 2.22 : 0.72, back = kind === 'truk' ? -3.65 : kind === 'mobil' ? -2.22 : -0.72;
    for (const x of kind === 'motor' ? [0] : [-0.75, 0.75]) {
      box(g, 0.35, 0.2, 0.06, head, x, 1, front);
      box(g, 0.35, 0.2, 0.06, tail, x, 1, back);
    }
    g.traverse((o) => { o.castShadow = false; }); // bergerak terus: cukup bayangan lembut di bawahnya
    const wide = kind === 'motor' ? 1.4 : 3.8, long = kind === 'truk' ? 11 : kind === 'mobil' ? 6 : 2.8;
    decal(g, wide, long, softRectTex(), '#000000', 0.5, 0, 0.06, 0);
    merge(g, () => true);
    return g;
  };
  // tiap lajur satu kecepatan, supaya kendaraan tidak saling menembus
  for (const hx of [-HIGHWAY_X, HIGHWAY_X]) for (const dir of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const g = make((i + (dir > 0 ? 1 : 0)) % 4 === 0 ? 'truk' : 'mobil', vehicles.length);
      g.position.set(hx + 3.5 * dir, 0, -170 + i * 37.7 + (hx > 0 ? 25 : 0));
      vehicles.push({ g, dir, speed: 17 });
    }
    for (let i = 0; i < 9; i++) {
      const g = make('motor', vehicles.length);
      g.position.set(hx + 6.4 * dir, 0, -160 + i * 37.7 + (dir > 0 ? 30 : 0));
      vehicles.push({ g, dir, speed: 22 });
    }
  }
  for (const v of vehicles) { v.g.rotation.y = v.dir > 0 ? 0 : Math.PI; group.add(v.g); }
  return {
    group,
    yieldTo(buses: THREE.Object3D[]) {
      for (const v of vehicles) v.g.visible = !buses.some((b) => Math.abs(b.position.x - v.g.position.x) < 4 && Math.abs(b.position.z - v.g.position.z) < 12);
    },
    move(dt: number) {
      for (const v of vehicles) v.g.position.z = THREE.MathUtils.euclideanModulo(v.g.position.z + v.dir * v.speed * dt + 170, 340) - 170;
    },
    night(n: number) {
      head.emissiveIntensity = 0.1 + 2 * n;
      tail.emissiveIntensity = 0.1 + 1.4 * n;
    },
  };
}

export function makeWorld() {
  const world = new THREE.Group();
  const r = rng(99);

  const grass = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), mat('#ffffff', 1, 0, grassTex(), 1));
  grass.rotation.x = -Math.PI / 2; grass.position.y = -0.12; grass.receiveShadow = true;
  const asphalt = mat('#ffffff', 0.9, 0, asphaltTex(), 1.2);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(156, 172), asphalt);
  road.rotation.x = -Math.PI / 2; road.receiveShadow = true;
  world.add(grass, road);

  const paintLine = new THREE.MeshStandardMaterial({ color: '#c9c5b6', roughness: 0.85, transparent: true, opacity: 0.72 });
  const concrete = mat('#ffffff', 0.9, 0, pavingTex(), 1);
  const wall = mat('#ffffff', 0.92, 0, plasterTex(), 0.6);
  const stone = mat('#6d665c', 0.9, 0, pavingTex(), 1);
  const roof = mat('#ffffff', 0.62, 0.25, roofTex(), 3);
  const steel = mat('#4c5456', 0.45, 0.75);
  const frame = mat('#3b4245', 0.5, 0.6);
  const glass = glossy();
  glass.emissive.set('#ffc878'); glass.emissiveIntensity = 0;

  // gedung terminal utama: dua lantai dengan atap limasan dan joglo di tengah
  decal(world, 86, 16, softRectTex(), '#000000', 0.5, -2, 0.03, 0);
  box(world, 72, 9, 6, wall, -2, 4.5, 0);
  box(world, 72.3, 0.9, 6.3, stone, -2, 0.45, 0);
  box(world, 72.6, 0.35, 6.7, stone, -2, 5.2, 0);
  for (const x of [-25, 21]) limasan(world, 30, 2.8, 9, roof, x, 9, 0);
  box(world, 18, 3, 7.4, wall, -2, 10.5, 0);
  limasan(world, 25, 2.6, 13, roof, -2, 12, 0);
  box(world, 10, 1.6, 5, wall, -2, 15, 0);
  limasan(world, 15, 3, 9, roof, -2, 15.7, 0);
  for (let x = -34; x <= 30; x += 4) for (const z of [-3.05, 3.05]) {
    for (const [y, h] of [[2.3, 2.2], [7.1, 2.3]]) {
      box(world, 2.85, h + 0.25, 0.08, frame, x, y, z);
      box(world, 2.6, h, 0.1, glass, x, y, z * 1.01);
      box(world, 0.08, h, 0.14, frame, x, y, z * 1.012);
    }
  }
  const column = mat('#cfc6b2', 0.85), gutter = mat('#5d6466', 0.4, 0.8);
  for (let x = -36; x <= 32; x += 4) for (const d of [-1, 1]) {
    rbox(world, 0.42, 8.9, 0.42, column, x, 4.45, 3.12 * d);
    box(world, 0.7, 0.55, 0.62, column, x, 0.28, 3.14 * d);
  }
  for (const d of [-1, 1]) {
    for (const x of [-25, 21]) capsule(world, 0.17, 30, gutter, x, 9, 4.55 * d);
    for (const x of [-39.6, -10.5, 6.5, 35.6]) cylinder(world, 0.1, 0.1, 8.8, gutter, x, 4.5, 4.5 * d, 8);
    decal(world, 82, 2.4, softRectTex(), '#000000', 0.7, -2, 0.33, 3.3 * d);
  }
  for (const z of [-3.8, 3.8]) {
    for (let x = -8; x <= 4; x += 3) box(world, 2.2, 1.9, 0.1, glass, x, 10.6, z * 0.99);
  }
  for (const d of [-1, 1]) {
    board(world, 'TERMINAL TIPE A', 16, 1.7, '#e9e1ca', '#6e1f19', -2, 8.95, 4.3 * d, d > 0 ? 0 : Math.PI);
    board(world, 'LOKET TIKET', 9, 0.8, '#7c2620', '#f4ead2', -22, 4, 3.3 * d, d > 0 ? 0 : Math.PI);
    board(world, 'RUANG TUNGGU', 9, 0.8, '#1f4a7a', '#f1ede2', 18, 4, 3.3 * d, d > 0 ? 0 : Math.PI);
  }
  makeFacilities(world, { wall, roof, steel, concrete, glass, line: paintLine });

  // tempat naik (+z) dan tempat turun (-z), masing-masing dengan jalur khusus
  const seat = mat('#1f4a7a', 0.7), shirts = ['#7a3b34', '#3d4f66', '#2f6b4a', '#b98a2e'].map((c) => mat(c, 0.85));
  const skin = mat('#a8785a', 0.85);
  for (const d of [1, -1]) {
    const tone = d > 0 ? '#1f4a7a' : '#7c2620';
    box(world, 110, 0.02, 4.4, mat(tone, 0.9), 12, 0.02, 53 * d).castShadow = false;
    for (const dz of [-2.4, 2.4]) box(world, 110, 0.03, 0.18, paintLine, 12, 0.03, 53 * d + dz).castShadow = false;
    box(world, 40, 0.3, 7, concrete, 0, 0.15, 60 * d);
    box(world, 40, 3.8, 0.3, wall, 0, 2.2, 63.4 * d);
    for (let x = -18; x <= 18; x += 7.2) cylinder(world, 0.14, 0.14, 4.4, steel, x, 2.5, 57 * d, 8);
    limasan(world, 43, 2.2, 9, roof, 0, 4.7, 60 * d);
    board(world, d > 0 ? 'TEMPAT NAIK PENUMPANG' : 'TEMPAT TURUN PENUMPANG', 22, 1.3, tone, '#f4ead2', 0, 4.2, 56.4 * d);
    for (let i = 0; i < 18; i++) {
      const x = -17 + i * 2, front = i % 3 === 0, z = (front ? 58 : 62) * d, y = front ? 0.3 : 0.65;
      if (!front) box(world, 1.6, 0.14, 0.8, seat, x, 0.85, 62 * d);
      box(world, 0.5, 0.8, 0.34, shirts[i % 4], x, y + 0.4, z);
      box(world, 0.36, 0.36, 0.34, skin, x, y + 1.02, z);
      if (front) box(world, 0.45, 0.45, 0.3, seat, x + 0.6, 0.5, z);
    }
  }

  for (const d of [-1, 1]) {
    box(world, 74, 0.3, 3, concrete, -2, 0.15, 4.8 * d);
    box(world, 74, 0.12, 2.9, mat('#ffffff', 0.55, 0.45, zincTex(), 3), -2, 4.7, 4.5 * d).rotation.x = 0.09 * d; // kanopi peron
    for (let x = -35.5; x <= 31; x += 11) {
      cylinder(world, 0.11, 0.14, 4.4, steel, x, 2.5, 5.7 * d, 10);
      decal(world, 1.4, 1.4, softTex(), '#000000', 0.6, x, 0.32, 5.7 * d);
    }
    for (let x = -30; x <= 25; x += 11) { // bangku tunggu
      decal(world, 3.6, 1.6, softRectTex(), '#000000', 0.55, x, 0.32, 4.9 * d);
      box(world, 2.6, 0.14, 0.7, mat('#7a5a3c', 0.7), x, 0.85, 4.9 * d);
      for (const dx of [-1.1, 1.1]) box(world, 0.14, 0.5, 0.55, steel, x + dx, 0.55, 4.9 * d);
    }
    for (let x = -70; x <= 70; x += 7) box(world, 3.5, 0.02, 0.22, paintLine, x, 0.02, 15.5 * d).castShadow = false;
    for (let i = 0; i < 8; i++) decal(world, 1.5 + r() * 3, 1 + r() * 2.5, softTex(), '#0d0c0a', 0.25 + r() * 0.3, r() * 66 - 36, 0.025, d * (9 + r() * 5)); // noda oli
  }

  // tiang lampu
  const bulb = new THREE.MeshStandardMaterial({ color: '#e9e2cf', roughness: 0.3, emissive: '#ffcf80', emissiveIntensity: 0 });
  const pools: THREE.Mesh[] = [];
  for (const x of [-36, -12, 12, 34]) for (const d of [-1, 1]) {
    cylinder(world, 0.12, 0.22, 9, steel, x, 4.5, 6.8 * d, 10);
    box(world, 0.14, 0.14, 2, steel, x, 8.95, 7.7 * d);
    box(world, 0.5, 0.22, 0.8, bulb, x, 8.85, 8.7 * d);
    decal(world, 2, 2, softTex(), '#000000', 0.6, x, 0.04, 6.8 * d);
    pools.push(decal(world, 15, 15, softTex(), '#ffc474', 0, x, 0.08, 9.5 * d, true));
  }

  makeTrees(world);

  makeMountains(world);
  makeStreetDetails(world);

  // aspal tidak rata: tambalan, warna belang, retakan, dan bekas ban di jalur bus
  asphalt.bumpScale = 2.6;
  const q = rng(2026);
  for (let i = 0; i < 90; i++) {
    decal(world, 3 + q() * 9, 2 + q() * 7, softTex(), i % 3 ? '#14130f' : '#8a867c', 0.1 + q() * 0.16, q() * 140 - 70, 0.008 + q() * 0.002, q() * 150 - 75);
  }
  for (let i = 0; i < 22; i++) { // tambalan aspal baru
    decal(world, 1.5 + q() * 4, 1 + q() * 2.5, softRectTex(), '#0b0b0c', 0.4, q() * 130 - 65, 0.011, q() * 100 - 50);
  }
  for (let i = 0; i < 70; i++) { // retakan: tiga potong garis bersambung
    let x = q() * 130 - 65, z = q() * 130 - 65, dir = q() * Math.PI * 2;
    for (let k = 0; k < 3; k++) {
      const len = 0.7 + q() * 1.4, m = box(world, len, 0.006, 0.045, mat('#232220', 1), x + Math.cos(dir) * len / 2, 0.012, z - Math.sin(dir) * len / 2);
      m.rotation.y = dir; m.castShadow = false;
      x += Math.cos(dir) * len; z -= Math.sin(dir) * len; dir += q() * 1.2 - 0.6;
    }
  }
  for (const z of [-53, 53, -36.5, 36.5]) for (let i = 0; i < 8; i++) for (const w of [-0.9, 0.9]) {
    decal(world, 8 + q() * 8, 0.55, tyreMarkTex(), '#ffffff', 0.45, q() * 90 - 40, 0.034, z + w);
  }
  for (const x of [-46, 46]) for (let i = 0; i < 5; i++) for (const w of [-0.9, 0.9]) {
    decal(world, 11, 0.55, tyreMarkTex(), '#ffffff', 0.4, x + w, 0.035, -40 + i * 20).rotation.z = Math.PI / 2;
  }

  // properti peron naik dan turun
  const bin = [mat('#2f7a48', 0.7), mat('#d0a21c', 0.7)], wood = mat('#7a5a3c', 0.75);
  const soil = mat('#4a3524', 1), leaf = mat('#3f6b32', 0.9), pot = mat('#9a5a40', 0.85);
  for (const d of [-1, 1]) {
    for (const x of [-30, -25, 25, 30]) { // kursi tunggu
      box(world, 3.6, 0.15, 0.8, wood, x, 0.75, 60 * d);
      box(world, 3.6, 0.7, 0.12, wood, x, 1.3, 60.5 * d);
      for (const dx of [-1.6, 1.6]) box(world, 0.15, 0.7, 0.7, steel, x + dx, 0.35, 60 * d);
    }
    for (const x of [-22, 22, 34]) for (const k of [0, 1]) { // tempat sampah organik dan anorganik
      cylinder(world, 0.36, 0.3, 0.95, bin[k], x + k * 0.85, 0.48, 58 * d, 12);
      cylinder(world, 0.4, 0.4, 0.12, steel, x + k * 0.85, 1, 58 * d, 12);
    }
    ([[-27, d > 0 ? 'PERON 1 · JAKARTA' : 'TURUN · AKAP'], [27, d > 0 ? 'PERON 2 · SURABAYA' : 'PINTU KELUAR']] as const).forEach(([x, text]) => {
      for (const dx of [-3.2, 3.2]) cylinder(world, 0.08, 0.08, 3.6, steel, x + dx, 1.8, 57 * d, 8);
      board(world, text, 7, 0.9, '#1f4a7a', '#f1ede2', x, 3.3, 57 * d);
    });
    for (const x of [-44, -21, 21, 44]) { // lampu PJU
      cylinder(world, 0.12, 0.2, 9, steel, x, 4.5, 56.6 * d, 10);
      box(world, 0.14, 0.14, 2.4, steel, x, 8.95, 55.5 * d);
      box(world, 0.5, 0.22, 0.8, bulb, x, 8.85, 54.3 * d);
      pools.push(decal(world, 13, 13, softTex(), '#ffc474', 0, x, 0.085, 53 * d, true));
    }
  }
  // pot tanaman di area kosong depan
  for (const x of [59, 66, 73]) for (const z of [-42, -18, -6, 6, 24, 42]) {
    cylinder(world, 0.95, 0.7, 1.1, pot, x, 0.55, z, 12);
    cylinder(world, 0.85, 0.85, 0.08, soil, x, 1.12, z, 12);
    cylinder(world, 0.12, 0.16, 0.9, wood, x, 1.55, z, 6);
    cylinder(world, 0.25, 1.05, 1.5, leaf, x, 2.5, z, 9);
    decal(world, 3, 3, softTex(), '#000000', 0.55, x, 0.04, z);
  }
  const detailStart = world.children.length;
  makeMusalaDetails(world, glass, concrete);
  for (const o of world.children.slice(detailStart)) { o.position.x -= 4; o.position.z -= 68; }
  makeBustle(world, glossy(true));

  makeRoadside(world, asphalt, paintLine, concrete);
  merge(world, () => true);
  const traffic = makeTraffic();
  world.add(traffic.group);
  const people = makePeople();
  world.add(people.group);
  const parked = makeParked();
  world.add(parked.group);

  return {
    group: world,
    move(dt: number) { traffic.move(dt); people.move(dt); },
    occupy: parked.occupy,
    yieldTo: traffic.yieldTo,
    update(night: number, wet: boolean) {
      parked.night(night);
      traffic.night(night);
      glass.emissiveIntensity = 0.65 * night;
      glass.envMapIntensity = (wet ? 1.1 : 2.2) * (1 - 0.85 * night);
      bulb.emissiveIntensity = 2.5 * night;
      for (const p of pools) (p.material as THREE.MeshBasicMaterial).opacity = 0.4 * night;
      asphalt.roughness = wet ? 0.28 : 0.9;
      asphalt.metalness = wet ? 0.3 : 0;
      asphalt.color.setScalar(wet ? 0.62 : 1);
    },
  };
}

// ---------- pegunungan ----------
function makeMountains(world: THREE.Group) {
  const r = rng(31);
  const grid = Array.from({ length: 4096 }, () => r());
  const noise = (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const at = (i: number, j: number) => grid[((i & 63) * 64 + (j & 63))];
    const u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy);
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(at(ix, iy), at(ix + 1, iy), u), THREE.MathUtils.lerp(at(ix, iy + 1), at(ix + 1, iy + 1), u), w);
  };
  const fbm = (x: number, y: number) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3) * 0.12 + noise(x * 9, y * 9) * 0.06;
  const inner = 205, outer = 375;
  const geo = new THREE.RingGeometry(inner, outer, 240, 24);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colors = new Float32Array(pos.count * 3);
  const grass = new THREE.Color('#4f7036'), forest = new THREE.Color('#2f4d2c'), soil = new THREE.Color('#8a6a48'), rock = new THREE.Color('#8b867c');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const k = THREE.MathUtils.clamp((Math.hypot(x, z) - inner) / (outer - inner), 0, 1);
    const ridge = 1 - Math.abs(fbm(x / 48 + 20, z / 48 + 20) * 2 - 1);
    const h = Math.pow(Math.sin(k * Math.PI), 1.2) * (8 + 78 * Math.pow(fbm(x / 95 + 7, z / 95 + 7), 1.8) + 20 * ridge * ridge);
    pos.setY(i, h - 0.6);
    const n = fbm(x / 17, z / 17);
    c.copy(grass).lerp(forest, THREE.MathUtils.smoothstep(n, 0.4, 0.62));
    c.lerp(soil, THREE.MathUtils.smoothstep(h + n * 40, 48, 66));
    c.lerp(rock, THREE.MathUtils.smoothstep(h + n * 25, 62, 76));
    c.toArray(colors, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const m = mat('#ffffff', 1, 0, rockTex(), 2);
  m.vertexColors = true;
  const mesh = new THREE.Mesh(geo, m);
  mesh.receiveShadow = true;
  world.add(mesh);
}

// ---------- aspal, zebra cross, kanstin ----------
function makeStreetDetails(world: THREE.Group) {
  const r = rng(515);
  for (const d of [-1, 1]) for (const lane of [19, 35, 51]) for (let i = 0; i < 5; i++) {
    decal(world, 9 + r() * 16, 2.7, tyreMarkTex(), '#ffffff', 0.3 + r() * 0.3, r() * 80 - 40, 0.012, lane * d + r() * 1.6 - 0.8)
      .rotation.z = (r() - 0.5) * 0.08;
  }
  for (const d of [-1, 1]) for (let i = 0; i < 6; i++) { // bekas belok di mulut petak
    decal(world, 9, 2.6, tyreMarkTex(), '#ffffff', 0.45, -24 + i * 11, 0.013, 15 * d).rotation.z = 0.5 * d;
  }
  // jembatan penyeberangan (pengganti zebra cross), tinggi agar bus bebas lewat di bawahnya
  const deck = mat('#9a9890', 0.85), iron = mat('#2f5d7c', 0.5, 0.5), top = mat('#8a3a2c', 0.6, 0.2);
  for (const x of [-39.5, 36]) {
    box(world, 3, 0.35, 113, deck, x, 8.45, 0);
    box(world, 3.6, 0.12, 113, top, x, 11.3, 0); // atap
    for (const dx of [-1.45, 1.45]) {
      box(world, 0.1, 0.12, 113, iron, x + dx, 9.7, 0); // pegangan
      for (let z = -56; z <= 56; z += 2) box(world, 0.08, 1.1, 0.08, iron, x + dx, 9.15, z);
      for (let z = -56; z <= 56; z += 8) box(world, 0.1, 2.7, 0.1, iron, x + dx, 9.95, z);
      for (const z of [-56.2, -5.8, 5.8, 56.2]) box(world, 0.3, 8.4, 0.3, iron, x + dx, 4.2, z);
    }
    for (const d of [-1, 1]) for (let i = 0; i < 24; i++) { // tangga
      const h = 8.6 - i * 0.355, z = d * (56.7 + i * 0.5);
      box(world, 3, 0.36, 0.55, deck, x, h - 0.18, z);
      for (const dx of [-1.45, 1.45]) box(world, 0.1, 1, 0.55, iron, x + dx, h + 0.5, z);
    }
  }
  // trotoar berkanstin di sekitar bangunan
  const paving = mat('#d8d3c6', 0.9, 0, pavingTex(), 1), edge = mat('#e4e2da', 0.8);
  const walk = (x: number, z: number, w: number, d: number) => {
    box(world, w, 0.14, d, paving, x, 0.07, z).castShadow = false;
    for (const k of [-1, 1]) {
      box(world, w, 0.22, 0.22, edge, x, 0.11, z + k * d / 2);
      box(world, 0.22, 0.22, d, edge, x + k * w / 2, 0.11, z);
    }
  };
  for (const d of [-1, 1]) {
    walk(-3, 61 * d, 80, 10.6); // ruang tunggu naik / turun
    walk(-3, 75 * d, 80, 8); // deretan warung
  }
  walk(-40.4, 0, 2.6, 12.6); walk(36.4, 0, 2.6, 12.6); // ujung gedung utama
  walk(62, 0, 14, 14); walk(58, -68, 17, 17); // kubah dan musala
  for (const [x, z] of [[-57, 27.5], [57, -27.5]]) walk(x, z, 6, 6); // pos petugas
  const a = mat('#f0eee6', 0.75), b = mat('#1c1c1a', 0.75);
  const curb = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.round(len / 1.1);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      box(world, len / n, 0.34, 0.26, i % 2 ? a : b, x1 + (x2 - x1) * k, 0.17, z1 + (z2 - z1) * k)
        .rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    }
  };
  for (const x of [-39.2, 35.2]) curb(x, -6.3, x, 6.3); // ujung peron gedung utama
  for (const z of [-75, -61]) curb(51, z, 65, z); // keliling musala
  curb(51, -75, 51, -61);
  for (const d of [-1, 1]) curb(-43, 70.8 * d, 37, 70.8 * d); // depan deretan warung
}

/** pintu lengkung dan jendela musala */
function makeMusalaDetails(world: THREE.Group, glass: THREE.Material, concrete: THREE.Material) {
  const white = mat('#f3efe2', 0.7), wood = mat('#6b4226', 0.55), green = mat('#2f5d4c', 0.6), brass = mat('#c8a24a', 0.3, 0.9);
  const arch = (x: number, z: number, turn: number, w: number, h: number, y: number, door: boolean) => {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = turn;
    const fill = door ? wood : glass;
    for (const [pad, depth, m] of [[0.17, 0.08, white], [0, 0.14, fill]] as const) {
      box(g, w + pad * 2, h, depth, m, 0, h / 2, 0);
      const half = new THREE.Mesh(new THREE.CircleGeometry(w / 2 + pad, 24, 0, Math.PI), m);
      half.position.set(0, h, depth / 2 + 0.002); g.add(half);
    }
    box(g, 0.07, h + w / 2, 0.06, door ? brass : white, 0, (h + w / 2) / 2, 0.09);
    if (door) {
      for (const dx of [-0.2, 0.2]) box(g, 0.08, 0.3, 0.08, brass, dx, h * 0.55, 0.12);
      for (const dx of [-w / 4, w / 4]) for (const dy of [0.5, 1.35]) box(g, w / 2 - 0.3, 0.6, 0.05, wood, dx, dy, 0.09);
    } else {
      box(g, w, 0.07, 0.06, white, 0, h * 0.55, 0.09);
      box(g, w + 0.5, 0.14, 0.3, white, 0, -0.07, 0.08);
    }
    world.add(g);
  };
  arch(57.47, 0, -Math.PI / 2, 1.8, 1.8, 0.05, true);
  for (const z of [-2.9, 2.9]) arch(57.47, z, -Math.PI / 2, 1.3, 1.5, 1, false);
  for (const d of [-1, 1]) for (const x of [59.3, 62, 64.7]) arch(x, 4.53 * d, d > 0 ? 0 : Math.PI, 1.3, 1.6, 1.1, false);
  for (const z of [-2.5, 0, 2.5]) arch(66.53, z, Math.PI / 2, 1.2, 1.5, 1.1, false);
  box(world, 9.5, 0.3, 9.5, green, 62, 4.25, 0);
  box(world, 9.15, 0.5, 9.15, green, 62, 0.25, 0);
  box(world, 1.4, 0.16, 3.4, concrete, 56.9, 0.08, 0); // teras dan sandal jamaah
  for (let i = 0; i < 6; i++) box(world, 0.34, 0.07, 0.15, i % 3 ? green : wood, 56.6 + (i % 2) * 0.35, 0.2, -1.4 + i * 0.55);
}

// ---------- penumpang dan kru yang beraktivitas ----------
function makePeople() {
  const r = rng(2024);
  type Kind = 'asongan' | 'agen' | 'duduk' | 'penumpang' | 'sopir' | 'porter' | 'petugas' | 'kondektur';
  const list: { kind: Kind; x: number; z: number; from: number; to: number; speed: number; dir: number; phase: number; turn: number; cross?: boolean }[] = [];
  const add = (kind: Kind, x: number, z: number, walk = 0, turn = 0) => list.push({ kind, x, z, from: Math.max(-38, x - walk),
    to: Math.min(33, x + walk), speed: walk ? 0.8 + r() * 0.8 : 0, dir: r() < 0.5 ? 1 : -1, phase: r() * 6, turn });
  for (const d of [-1, 1]) {
    for (let i = 0; i < 8; i++) add('penumpang', r() * 68 - 36, (5.45 + r() * 0.1) * d, 6 + r() * 16);
    for (let i = 0; i < 6; i++) {
      const x = -30 + i * 11;
      if (i % 2 === 0) add('sopir', x + 1.8, 8.8 * d, 0, d > 0 ? 0 : Math.PI);
      if (i % 2) add('porter', x, (7.4 + r() * 0.5) * d, 3 + r() * 3);
      if (i % 2) add('petugas', x + 5.2, 9 * d, 0, -Math.PI / 2);
    }
  }
  for (const d of [-1, 1]) {
    const face = d > 0 ? 0 : Math.PI;
    for (let i = 0; i < 6; i++) {
      const x = -30 + i * 11;
      add('kondektur', x + 4.1, 11 * d - 2.5, 0, Math.PI); // di depan pintu bus
      if (i % 2) add('agen', x + 1.2, 4.35 * d, 0, face); // di depan loket
      if (i % 2 === 0) for (const dx of [-0.6, 0.6]) add('duduk', x + dx, 4.95 * d, 0, face);
    }
    for (const cx of [-35, -13.5, 8, 30]) for (let k = 0; k < 2; k++) add('penumpang', cx + (k - 1) * 0.7, (7.5 + (k % 2) * 0.7) * d, 0, (k - 1) * -1.1 + face);
    for (let i = 0; i < 2; i++) add('asongan', -22 + i * 36, 8.3 * d, 8);
  }
  for (const x of [45, 54, 63, 71]) for (const dx of [-1.1, 1.1]) add('duduk', x + dx, 66, 0, -Math.sign(dx) * Math.PI / 2);
  for (const d of [-1, 1]) {
    for (let i = 0; i < 6; i++) for (let k = 1; k <= 2; k++) add('penumpang', -25.9 + i * 11 + (r() - 0.5) * 0.25, 11 * d - 2.5 - 0.85 * k);
    // menunggu bus di ruang tunggu naik / turun
    for (let i = 0; i < 6; i++) add('penumpang', -14 + i * 5.6 + (r() - 0.5), (59.4 + r() * 0.8) * d, 0, d > 0 ? Math.PI : 0);
    for (let i = 0; i < 8; i += 2) add('duduk', -38 + i * 10, 72.4 * d, 0, d > 0 ? Math.PI : 0);
  }
  const n = list.length;
  const group = new THREE.Group();
  const part = (geo: THREE.BufferGeometry, per = 1) => {
    const m = new THREE.InstancedMesh(geo, mat('#ffffff', 0.85), n * per);
    m.frustumCulled = false; m.receiveShadow = true; group.add(m);
    return m;
  };
  const limb = (w: number, h: number) => new THREE.CapsuleGeometry(w, h, 3, 8).translate(0, -h / 2, 0);
  const legs = part(mergeGeometries([limb(0.095, 0.64), new THREE.BoxGeometry(0.17, 0.09, 0.3).translate(0, -0.77, 0.07)])!, 2);
  const arms = part(limb(0.065, 0.56), 2);
  const torso = part(mergeGeometries([new THREE.CylinderGeometry(0.24, 0.18, 0.62, 10).scale(1, 1, 0.62),
    new THREE.CapsuleGeometry(0.1, 0.34, 3, 8).rotateZ(Math.PI / 2).translate(0, 0.27, 0)])!);
  const heads = part(mergeGeometries([new THREE.SphereGeometry(0.145, 14, 12).scale(0.88, 1.15, 0.95),
    new THREE.CylinderGeometry(0.058, 0.07, 0.16, 8).translate(0, -0.19, 0)])!);
  const hats = part(new THREE.SphereGeometry(0.155, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45).scale(0.92, 1.12, 1));
  const bags = part(new THREE.BoxGeometry(0.44, 0.42, 0.26));
  const shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: softTex(), color: '#000000', transparent: true, opacity: 0.5, depthWrite: false }), n);
  shadow.frustumCulled = false; group.add(shadow);
  const shirts = ['#2f6fb0', '#b23a32', '#3f7a4a', '#e6e0d0', '#d99a2b', '#6b4a86', '#2f2f35', '#2a9d9a'];
  const uniform: Partial<Record<Kind, [string, string, string]>> = { // baju, celana, topi
    agen: ['#f2f2ee', '#1c2740', '#b23a32'],
    sopir: ['#dfe8f2', '#1c2740', '#1c2740'], kondektur: ['#2c5f9e', '#20242c', '#20242c'],
    porter: ['#e0701c', '#3a3f48', '#b23a32'], petugas: ['#d6e23c', '#1f2d4a', '#1f2d4a'] };
  const color = new THREE.Color();
  const paint = (m: THREE.InstancedMesh, i: number, c: string) => m.setColorAt(i, color.set(c));
  list.forEach((p, i) => {
    const u = uniform[p.kind];
    const shirt = u?.[0] ?? shirts[Math.floor(r() * shirts.length)], pants = u?.[1] ?? ['#2b3448', '#4a4038', '#23252a', '#7b745f'][i % 4];
    paint(torso, i, shirt); paint(heads, i, ['#c08a66', '#a8714e', '#8d5a3c'][i % 3]);
    paint(hats, i, u?.[2] ?? ['#17120f', '#2a1c14', '#7a3b52', '#e8e4da'][i % 4]);
    paint(bags, i, p.kind === 'porter' ? '#a9845a' : shirts[(i * 3) % shirts.length]);
    for (let k = 0; k < 2; k++) { paint(legs, i * 2 + k, pants); paint(arms, i * 2 + k, shirt); }
  });
  const base = new THREE.Object3D(), o = new THREE.Object3D(), m4 = new THREE.Matrix4();
  const set = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, rx = 0, show = true) => {
    o.position.set(x, y, z); o.rotation.set(rx, 0, 0); o.scale.setScalar(show ? 1 : 0); o.updateMatrix();
    mesh.setMatrixAt(i, m4.multiplyMatrices(base.matrix, o.matrix));
  };
  let time = 0;
  const move = (dt: number) => {
    time += dt;
    list.forEach((p, i) => {
      if (p.speed) {
        const at = (p.cross ? p.z : p.x) + p.dir * p.speed * dt;
        if (p.cross) p.z = at; else p.x = at;
        if (at > p.to) p.dir = -1; else if (at < p.from) p.dir = 1;
      }
      const sit = p.kind === 'duduk';
      const ground = Math.abs(p.z) < 6.3 || (Math.abs(p.z) > 56.5 && Math.abs(p.z) < 63.5) ? 0.3 : 0.03;
      const swing = p.speed ? Math.sin(time * p.speed * 5 + p.phase) * 0.55 : 0;
      base.position.set(p.x, ground - (sit ? (ground > 0.1 ? 0.2 : 0.3) : 0), p.z);
      base.rotation.y = p.cross ? (p.dir > 0 ? 0 : Math.PI) : p.speed ? p.dir * Math.PI / 2 : p.turn + Math.sin(time * 0.5 + p.phase) * 0.25;
      base.scale.setScalar(1.1);
      base.updateMatrix();
      const carry = p.kind === 'porter';
      for (const k of [0, 1]) {
        const s = k ? 1 : -1;
        set(legs, i * 2 + k, s * 0.13, 0.82, 0, sit ? -1.45 : swing * s);
        // porter memanggul kardus; kondektur dan petugas melambai memberi aba-aba
        const wave = k === 1 && (p.kind === 'kondektur' || p.kind === 'petugas') ? -2.4 + Math.sin(time * 4 + p.phase) * 0.5 : null;
        set(arms, i * 2 + k, s * 0.31, 1.4, 0, carry ? -2.3 : wave ?? -swing * s * 0.8 + 0.05);
      }
      set(torso, i, 0, 1.17, 0); set(heads, i, 0, 1.73, 0); set(hats, i, 0, 1.75, -0.015);
      const tray = p.kind === 'asongan';
      set(bags, i, carry || tray ? 0 : 0.42, carry ? 2.08 : tray ? 1.15 : 0.45, carry ? 0.12 : tray ? 0.36 : 0, 0,
        carry || tray || (p.kind === 'penumpang' && i % 2 === 0));
      o.position.set(p.x, ground + 0.02, p.z); o.rotation.set(0, 0, 0); o.scale.setScalar(1.1); o.updateMatrix();
      shadow.setMatrixAt(i, o.matrix);
    });
    for (const m of [legs, arms, torso, heads, hats, bags, shadow]) m.instanceMatrix.needsUpdate = true;
  };
  move(0);
  return { group, move };
}

// ---------- keramaian terminal: angkot, ojek, pedagang, kargo ----------
function makeBustle(world: THREE.Group, glass: THREE.Material) {
  const r = rng(808);
  const dark = mat('#1a1a1c', 0.85), steel = mat('#8b9194', 0.4, 0.7), white = mat('#f1efe8', 0.6), orange = mat('#f26a1b', 0.6);
  const green = mat('#139a43', 0.7), skin = mat('#a8714e', 0.85), kardus = mat('#a67c4e', 0.9), tape = mat('#d9bd86', 0.6);
  const paints = ['#1769c2', '#1f9a4c', '#f2bd14'].map((c) => mat(c, 0.25, 0.3));
  const vehicle = (x: number, z: number, paint: THREE.Material, len: number, tall: number, sign: string) => {
    rbox(world, len, 0.95, 2.2, paint, x, 0.95, z);
    trimCar(world, x, z, len, 2.2, tall, glass);
    box(world, len - 1.2, tall, 2.12, glass, x - 0.45, 1.42 + tall / 2, z);
    rbox(world, len - 1, 0.3, 2.2, paint, x - 0.5, 1.52 + tall, z);
    for (let dx = -len / 2 + 0.2; dx < len / 2 - 0.8; dx += 1.15) box(world, 0.1, tall, 2.18, paint, x + dx, 1.42 + tall / 2, z);
    for (const dx of [-len * 0.32, len * 0.32]) for (const dz of [-1.05, 1.05]) cylinder(world, 0.48, 0.48, 0.32, dark, x + dx, 0.48, z + dz, 16).rotation.x = Math.PI / 2;
    board(world, sign, 2.2, 0.42, '#111418', '#ffe04a', x - 0.4, 1.82 + tall, z);
    decal(world, len + 1.4, 3.6, softRectTex(), '#000000', 0.55, x, 0.04, z);
  };
  const routes = ['CICAHEUM', 'LEDENG', 'KOPO', 'MALIOBORO', 'IMOGIRI'];

  // gerobak kaki lima
  const cloth = ['#c92a25', '#1668b0', '#e8a617', '#2f8a4d'].map((c) => mat(c, 0.7));
  const cart = (x: number, z: number, text: string, i: number) => {
    box(world, 2.3, 0.95, 1.1, cloth[i % 4], x, 1.05, z);
    box(world, 2.1, 0.7, 0.95, glass, x, 1.88, z);
    for (const dz of [-0.62, 0.62]) cylinder(world, 0.45, 0.45, 0.1, dark, x - 0.5, 0.45, z + dz, 16).rotation.x = Math.PI / 2;
    for (const dx of [-1.05, 1.05]) box(world, 0.07, 1.2, 0.07, steel, x + dx, 2.8, z);
    box(world, 2.6, 0.12, 1.5, cloth[(i + 2) % 4], x, 3.4, z);
    board(world, text, 2.4, 0.5, '#fff3d0', '#8c201a', x, 3.15, z + 0.78);
    cylinder(world, 0.3, 0.3, 0.4, steel, x + 1.6, 0.9, z, 12); // dandang
    decal(world, 4, 2.4, softRectTex(), '#000000', 0.5, x, 0.04, z);
  };
  (['BAKSO URAT', 'KOPI SEDUH', 'MIE AYAM', 'BATAGOR', 'ES TEH'] as const).forEach((t, i) => cart(-66 + (i % 2) * 5, 40 + i * 6, t, i));
  cart(70, 14, 'CILOK', 3);

  // warung tenda dengan meja dan kursi plastik
  const names = ['SOTO AYAM', 'PECEL LELE', 'ANGKRINGAN', 'NASI GORENG'];
  [45, 54, 63, 71].forEach((x, i) => {
    for (const dx of [-3.4, 3.4]) for (const dz of [-2.4, 2.4]) cylinder(world, 0.07, 0.07, 3, steel, x + dx, 1.5, 66 + dz, 6);
    limasan(world, 7.4, 1.1, 5.4, cloth[i], x, 3, 66);
    board(world, names[i], 6.8, 0.8, ['#1668b0', '#e8a617', '#2f8a4d', '#c92a25'][i], '#ffffff', x, 2.75, 63.5, Math.PI);
    box(world, 1.3, 0.1, 1.8, white, x, 0.95, 66); box(world, 0.14, 0.9, 0.14, steel, x, 0.48, 66);
    for (const dx of [-1.1, 1.1]) for (const dz of [-0.7, 0.7]) cylinder(world, 0.24, 0.3, 0.55, cloth[(i + 1) % 4], x + dx, 0.3, 66 + dz, 8);
  });

  // bangku plastik di depan kios
  for (const d of [-1, 1]) for (let i = 0; i < 8; i++) box(world, 4.6, 0.14, 0.6, cloth[i % 4], -38 + i * 10, 0.55, 72.4 * d);

  // kardus paket dan koper
  const parcel = (x: number, y: number, z: number, w: number) => {
    const turn = r() - 0.5;
    box(world, w, w * 0.7, w * 0.8, kardus, x, y + w * 0.35, z).rotation.y = turn;
    box(world, w * 1.02, 0.04, w * 0.16, tape, x, y + w * 0.71, z).rotation.y = turn;
  };
  for (const d of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const x = -24.5 + k * 11;
      for (const dx of [-0.45, 0.4]) parcel(x + dx, 0.3, 4.45 * d, 0.75);
      parcel(x, 0.83, 4.45 * d, 0.6);
    }
    for (let i = 0; i < 22; i++) {
      const x = r() * 66 - 36, z = (7.1 + r() * 0.3) * d;
      box(world, 0.5, 0.75, 0.3, cloth[i % 4], x, 0.45, z);
      box(world, 0.26, 0.3, 0.05, dark, x, 0.95, z);
    }
    // papan nomor jalur
    for (let i = 0; i < 6; i++) {
      const x = -34.8 + i * 11;
      cylinder(world, 0.07, 0.07, 3, steel, x, 1.5, 8.7 * d, 6);
      board(world, `${d > 0 ? 'AKAP' : 'AKDP'} ${d > 0 ? i + 1 : i + 7}`, 2.8, 0.9, d > 0 ? '#0d4a94' : '#14713f', '#ffffff', x, 3.3, 8.7 * d);
    }
  }

  // barrier oranye-putih
  const barrier = (x: number, z: number, i: number) => {
    const m = i % 2 ? white : orange;
    box(world, 1.6, 0.4, 0.6, m, x, 0.2, z); box(world, 1.5, 0.55, 0.3, m, x, 0.66, z);
  };
  for (let i = 0; i < 8; i++) { barrier(41.5 + i * 1.75, 15.6, i); barrier(58 + i * 1.75, 22.4, i); barrier(58 + i * 1.75, -22.4, i); }
  for (let i = 0; i < 18; i++) barrier(41 + i * 1.9, 53.8, i);

  // noda dan tambalan aspal acak, tidak berulang
  for (let i = 0; i < 110; i++) {
    decal(world, 3 + r() * 12, 2 + r() * 8, i % 4 ? softTex() : softRectTex(), i % 3 ? '#0e0e10' : '#a39d90',
      0.08 + (i % 3) * 0.05, r() * 146 - 73, 0.006, r() * 162 - 81).rotation.z = r() * 3;
  }
}

// ---------- kendaraan ngetem di petak yang belum dipakai armada ----------
function makeParked() {
  return { group: new THREE.Group(), occupy(_count: number) {}, night(_v: number) {} };
}

// ---------- langit, kabut, matahari ----------
export function makeAtmosphere(scene: THREE.Scene) {
  const uniforms = { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) }, cloud: { value: new THREE.Color() }, cover: { value: 0.5 }, glow: { value: 1 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 cloud;
      uniform float cover; uniform float glow; varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.07; a *= 0.5; } return v; }
      void main() {
        vec3 dir = normalize(vDir);
        float y = max(dir.y, 0.0);
        vec3 col = mix(horizon, top, pow(y, 0.5));
        float s = max(dot(dir, sunDir), 0.0);
        col += vec3(1.0, 0.82, 0.52) * (pow(s, 900.0) * 4.0 + pow(s, 14.0) * 0.28) * glow;
        vec2 uv = dir.xz / (y + 0.22) * 1.7;
        float c = smoothstep(1.0 - cover, 1.3 - cover * 0.7, fbm(uv + fbm(uv * 1.9) * 0.6));
        col = mix(col, cloud * (0.82 + 0.25 * fbm(uv * 3.1)), c * smoothstep(0.0, 0.14, y) * 0.92);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -1;
  const hemi = new THREE.HemisphereLight('#ffffff', '#5a5244', 1);
  const sun = new THREE.DirectionalLight('#ffffff', 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -100, right: 100, top: 100, bottom: -100, near: 1, far: 380 });
  const fog = new THREE.FogExp2('#b9c3c6', 0.002);
  scene.fog = fog;
  scene.add(sky, hemi, sun);

  const c = (hex: string) => new THREE.Color(hex);
  const nightTop = c('#070d1a'), nightHorizon = c('#1a2335'), dayTop = c('#1f6fd6'), dayHorizon = c('#b5dcfa');
  const duskTop = c('#46508c'), duskHorizon = c('#ff8838'), overcast = c('#8d9598'), mist = c('#b4bab9');
  const noon = c('#ffe6bd'), golden = c('#ff9a4a'), moon = c('#8fa6d0');

  return {
    /** light: 0 malam, 1 siang */
    update(hour: number, light: number, weather: string) {
      const rainy = weather === 'hujan' || weather === 'gelombang';
      const foggy = weather === 'kabut';
      const dusk = Math.max(0, 1 - Math.abs(hour - 6) / 1.6, THREE.MathUtils.smoothstep(hour, 15, 16.5) * (1 - THREE.MathUtils.smoothstep(hour, 18.3, 19.3))) * (rainy || foggy ? 0.25 : 1);
      uniforms.top.value.copy(nightTop).lerp(dayTop, light).lerp(duskTop, dusk * 0.7);
      uniforms.horizon.value.copy(nightHorizon).lerp(dayHorizon, light).lerp(duskHorizon, dusk * 0.85);
      if (rainy || foggy) {
        const grey = (foggy ? mist : overcast).clone().multiplyScalar(0.08 + 0.92 * light);
        uniforms.horizon.value.lerp(grey, 0.9);
        uniforms.top.value.lerp(grey, 0.7);
      }
      fog.color.copy(uniforms.horizon.value);
      fog.density = foggy ? 0.011 : rainy ? 0.005 : 0.0021;

      // matahari terbit di timur, terbenam di barat; malam diganti cahaya bulan
      const angle = THREE.MathUtils.clamp((hour - 6) / 12, 0.06, 0.94) * Math.PI;
      if (light > 0.05) sun.position.set(Math.cos(angle) * 140, 20 + Math.sin(angle) * 80, 34);
      else sun.position.set(-55, 100, -45);
      sun.color.copy(moon).lerp(noon, light).lerp(golden, dusk);
      sun.intensity = (0.35 + 3.7 * light) * (rainy ? 0.4 : foggy ? 0.55 : 1);
      sun.shadow.radius = rainy || foggy ? 6 : 3;
      uniforms.sunDir.value.copy(sun.position).normalize();
      uniforms.glow.value = rainy || foggy ? 0 : light;
      uniforms.cover.value = rainy ? 0.95 : foggy ? 0.8 : 0.5;
      uniforms.cloud.value.copy(rainy ? overcast : noon).lerp(golden, dusk * 0.8).multiplyScalar(0.1 + 0.9 * light);
      hemi.color.copy(uniforms.top.value).lerp(noon, 0.45);
      hemi.intensity = 0.3 + 0.1 * light;
      scene.environmentIntensity = 0.15 + 0.45 * light;
    },
  };
}
