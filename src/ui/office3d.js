// Panel de administración en 3D (propuesta, sólo diseño):
// - fondaStage(s): la fachada de la fonda viva en Operación (chefs, vitrinas con platillos, comensales).
// - upgradeShot(key): foto 3D de cada mejora (refri, estufa, rockola…).
// - truckShot() / marketShot(): la camioneta de la compra directa y el puesto de la Central.
// - bodegaStage(rows, slots, opts): alacena y refri abiertos con cada insumo en su recipiente.
import * as THREE from '../vendor/three.module.js';
import { uiDpr } from './stage.js';
import { setMorph } from './morph.js';
import { studio, shadowCatcher, snap, canvasTex, mesh, M, lathe, cache, buildChef, buildDish, hasDish3D } from './look3d.js';
import { RoundedBoxGeometry } from '../vendor/three-roundedbox.js';
// Esquinas redondeadas con poco detalle: a la distancia del lobby no se nota y son 5 veces menos triángulos.
const RB = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 1, r);
import { ingSvg, dishArt } from './art.js';

const INK = '#0d1a40';
const glass = (o = {}) => new THREE.MeshStandardMaterial({ color: '#dff3ff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false, ...o });
const glow = (c, i = 1.2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.4 });
const steel = () => M('#c9d0dc', { metalness: 0.75, roughness: 0.25 });

// Ícono SVG del insumo → textura (se carga una vez).
const iconTex = new Map();
function ingTex(ing) {
  if (iconTex.has(ing)) return iconTex.get(ing);
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const img = new Image();
  img.onload = () => { c.getContext('2d').drawImage(img, 0, 0, 96, 96); t.needsUpdate = true; };
  let sv = ingSvg(ing, 96); if (!sv.includes('xmlns=')) sv = sv.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sv);
  iconTex.set(ing, t);
  return t;
}
function svgTex(svg, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const img = new Image();
  img.onload = () => { c.getContext('2d').drawImage(img, 0, 0, w, h); t.needsUpdate = true; };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.includes('xmlns=') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'));
  return t;
}
const sprite = (tex, s, to, x, y, z) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true })); sp.scale.set(s, s, 1); sp.position.set(x, y, z); to.add(sp); return sp; };

// ───────────────────────── Mejoras ─────────────────────────
const UP = {
  refri(g) {
    mesh(RB(1.1, 2.0, 0.9, 0.12), M('#e9f4fb', { roughness: 0.3 }), 0, 1.0, 0, { to: g });
    mesh(RB(1.02, 0.02, 0.02, 0.01), M('#b8c4d6'), 0, 1.32, 0.46, { to: g });
    [[0.36, 1.7], [0.36, 0.85]].forEach(([x, y]) => mesh(RB(0.06, 0.4, 0.06, 0.02), steel(), x, y, 0.5, { to: g }));
    // Puerta de abajo entreabierta: se asoma la luz fría y las charolas.
    const door = new THREE.Group(); door.position.set(-0.55, 0.66, 0.45); door.rotation.y = -0.55; g.add(door);
    mesh(RB(1.08, 1.28, 0.1, 0.06), M('#e9f4fb', { roughness: 0.3 }), 0.54, 0, 0.05, { to: door });
    mesh(new THREE.PlaneGeometry(0.9, 1.1), glow('#bfe8ff', 0.9), 0, 0.66, 0.42, { to: g });
    [0.35, 0.75].forEach((y) => mesh(RB(0.9, 0.03, 0.5, 0.01), glass({ opacity: 0.5 }), 0, y, 0.2, { to: g }));
    [['#d62839', -0.25], ['#f2c14e', 0.05], ['#2fa84f', 0.28]].forEach(([c, x]) => mesh(new THREE.SphereGeometry(0.1, 14, 10), M(c, { roughness: 0.4 }), x, 0.47, 0.25, { to: g }));
    mesh(new THREE.CircleGeometry(0.12, 6), M('#7fd1ff'), -0.2, 1.7, 0.46, { to: g });
  },
  cuchillos(g) {
    mesh(RB(0.6, 0.75, 0.45, 0.06), M('#8a5a2b', { roughness: 0.6 }), -0.35, 0.37, 0, { to: g, rz: 0.15 });
    [-0.18, -0.05, 0.08, 0.21].forEach((dx, i) => { mesh(RB(0.07, 0.3, 0.1, 0.03), M(['#1c1c1c', '#d62839', '#1c1c1c', '#f2c14e'][i]), -0.42 + dx + 0.05, 0.9, 0, { to: g, rz: 0.15 }); });
    const mol = new THREE.Group(); mol.position.set(0.5, 0, 0.1); g.add(mol);
    mesh(lathe([[0, 0.18], [0.36, 0.2], [0.44, 0.4], [0.42, 0.52], [0.34, 0.5], [0.3, 0.38], [0, 0.34]]), M('#5c606b', { roughness: 1 }), 0, 0, 0, { to: mol });
    [0, 2.1, 4.2].forEach((a) => mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.22, 8), M('#5c606b', { roughness: 1 }), Math.cos(a) * 0.25, 0.1, Math.sin(a) * 0.25, { to: mol }));
    mesh(new THREE.SphereGeometry(0.25, 16, 10, 0, Math.PI * 2, 0, 1.2), M('#c0263a', { roughness: 0.6 }), 0, 0.36, 0, { to: mol, s: [1, 0.4, 1] });
    mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.36, 10), M('#6b6f7a', { roughness: 1 }), 0.1, 0.62, 0, { to: mol, rz: -0.5 });
  },
  estufa(g) {
    mesh(RB(1.8, 0.8, 1.0, 0.06), M('#2b2f3a', { metalness: 0.4, roughness: 0.4 }), 0, 0.4, 0, { to: g });
    mesh(RB(1.75, 0.04, 0.95, 0.02), M('#1c1c1c', { metalness: 0.5, roughness: 0.3 }), 0, 0.82, 0, { to: g });
    [[-0.45, -0.2], [0.45, -0.2], [-0.45, 0.25], [0.45, 0.25]].forEach(([x, z], i) => {
      mesh(new THREE.TorusGeometry(0.17, 0.03, 8, 20), steel(), x, 0.86, z, { to: g, rx: Math.PI / 2 });
      for (let f = 0; f < 10; f++) { const a = f * Math.PI / 5; mesh(new THREE.ConeGeometry(0.028, 0.12, 6), glow(i === 1 ? '#ff9a2a' : '#4fa3ff', 1.6), x + Math.cos(a) * 0.15, 0.93, z + Math.sin(a) * 0.15, { to: g }); }
    });
    mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 32), M('#1c1c1c', { roughness: 0.5 }), -0.45, 0.98, 0.25, { to: g });
    [0.2, -0.1].forEach((dx, i) => mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.01, 24), M(i ? '#f2e2b0' : '#efe0aa', { roughness: 0.8 }), -0.45 + dx, 1.01 + i * 0.012, 0.25, { to: g }));
    mesh(lathe([[0, 0], [0.28, 0], [0.32, 0.3], [0.3, 0.36]]), M('#b5562a', { roughness: 0.7 }), 0.45, 0.86, -0.2, { to: g });
    [-0.6, -0.2, 0.2, 0.6].forEach((x) => mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12), steel(), x, 0.6, 0.52, { to: g, rx: Math.PI / 2 }));
  },
  servicio(g) {
    mesh(RB(1.4, 0.06, 0.8, 0.02), M('#8a5a2b'), 0, 0.03, 0, { to: g });
    mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.04, 20), M('#3a2418'), -0.35, 0.08, 0.1, { to: g });
    mesh(new THREE.SphereGeometry(0.17, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M('#f2c14e', { metalness: 0.85, roughness: 0.2 }), -0.35, 0.1, 0.1, { to: g });
    mesh(new THREE.SphereGeometry(0.035, 10, 8), M('#f2c14e', { metalness: 0.85, roughness: 0.2 }), -0.35, 0.29, 0.1, { to: g });
    mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 8), steel(), 0.35, 0.33, -0.1, { to: g });
    ['#fff6e6', '#fff3c4', '#ffe0ec', '#e3f2ff'].forEach((c, i) => mesh(new THREE.BoxGeometry(0.34, 0.01, 0.42), M(c), 0.35, 0.12 + i * 0.07, -0.1, { to: g, ry: i * 0.45 }));
    mesh(RB(0.5, 0.03, 0.66, 0.02), M('#fffdf7'), 0.15, 0.08, 0.2, { to: g, ry: -0.3 });
  },
  letrero(g) {
    const t = canvasTex(512, 200, (c, w, h) => {
      c.fillStyle = '#e4007c'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff6e6'; c.fillRect(14, 14, w - 28, h - 28);
      c.fillStyle = '#e4007c'; c.font = '900 92px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('MEXCLA', w / 2, h / 2 + 4);
    });
    mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 10), M('#1c1c1c'), 0, 1.75, -0.1, { to: g, rz: Math.PI / 2 });
    [-0.75, 0.75].forEach((x) => mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.3, 6), M('#1c1c1c'), x, 1.6, -0.05, { to: g }));
    mesh(RB(2.0, 0.85, 0.14, 0.05), [M('#e4007c'), M('#e4007c'), M('#e4007c'), M('#e4007c'), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }), M('#e4007c')], 0, 1.0, 0, { to: g });
    for (let i = 0; i < 14; i++) { const u = i / 13; mesh(new THREE.SphereGeometry(0.045, 10, 8), glow(i % 2 ? '#fff3b0' : '#ffd45a', 2), -0.95 + u * 1.9, 1.44, 0.08, { to: g }); mesh(new THREE.SphereGeometry(0.045, 10, 8), glow(i % 2 ? '#ffd45a' : '#fff3b0', 2), -0.95 + u * 1.9, 0.56, 0.08, { to: g }); }
  },
  proveedor(g) {
    const crate = (x, y, z, fill) => {
      mesh(RB(0.8, 0.42, 0.55, 0.02), M('#c98b4f', { roughness: 0.8 }), x, y + 0.21, z, { to: g });
      [0.12, 0.3].forEach((dy) => mesh(new THREE.BoxGeometry(0.82, 0.04, 0.57), M('#8a5a2e'), x, y + dy, z, { to: g }));
      for (let i = 0; i < 6; i++) mesh(new THREE.SphereGeometry(0.11, 12, 10), M(fill, { roughness: 0.4 }), x - 0.25 + (i % 3) * 0.25, y + 0.46, z - 0.1 + Math.floor(i / 3) * 0.2, { to: g });
    };
    crate(-0.45, 0, 0, '#d62839'); crate(0.45, 0, 0.05, '#2fa84f'); crate(0, 0.46, 0, '#f2c14e');
    mesh(lathe([[0, 0], [0.32, 0.02], [0.36, 0.4], [0.28, 0.68], [0.16, 0.76], [0, 0.78]]), M('#c9a26a', { roughness: 0.95 }), 1.05, 0, 0.1, { to: g });
  },
  extractor(g) {
    mesh(new THREE.CylinderGeometry(0.4, 1.05, 0.6, 4, 1), steel(), 0, 1.3, 0, { to: g, ry: Math.PI / 4 });
    mesh(new THREE.BoxGeometry(0.5, 0.8, 0.5), steel(), 0, 2.0, 0, { to: g });
    mesh(RB(1.5, 0.12, 1.5, 0.02), M('#9aa3b5', { metalness: 0.7, roughness: 0.3 }), 0, 0.98, 0, { to: g });
    [-0.35, 0.35].forEach((x) => mesh(new THREE.CircleGeometry(0.06, 12), glow('#fff3c4', 1.5), x, 0.91, 0.3, { to: g, rx: Math.PI / 2 }));
    mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 32), M('#1c1c1c'), 0, 0.03, 0, { to: g });
    for (let i = 0; i < 4; i++) mesh(new THREE.SphereGeometry(0.12 + i * 0.04, 10, 8), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 - i * 0.05 }), Math.sin(i) * 0.1, 0.25 + i * 0.18, 0, { to: g });
  },
  banomaria(g) {
    mesh(RB(1.9, 0.35, 0.8, 0.04), steel(), 0, 0.18, 0, { to: g });
    [-0.6, 0, 0.6].forEach((x, i) => {
      mesh(lathe([[0, 0], [0.24, 0], [0.27, 0.28], [0.29, 0.3]]), steel(), x, 0.3, 0, { to: g });
      mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.02, 24), M(['#8a3a1a', '#d9a23a', '#3f7a2a'][i], { roughness: 0.4 }), x, 0.55, 0, { to: g });
      for (let s = 0; s < 3; s++) mesh(new THREE.SphereGeometry(0.1 + s * 0.04, 10, 8), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.3 - s * 0.07 }), x + Math.sin(s + i) * 0.06, 0.72 + s * 0.17, 0, { to: g });
    });
  },
  vitroleros(g) {
    [['#f4ecdc', -0.6], ['#c0123a', 0], ['#7ccf4a', 0.6]].forEach(([c, x]) => {
      mesh(lathe([[0, 0], [0.24, 0], [0.28, 0.12], [0.28, 0.72], [0.22, 0.84], [0.2, 0.9]]), glass({ opacity: 0.32 }), x, 0.06, 0, { to: g });
      mesh(new THREE.CylinderGeometry(0.255, 0.23, 0.6, 24), M(c, { roughness: 0.15, transparent: true, opacity: 0.88 }), x, 0.38, 0, { to: g });
      mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 24), M('#e4007c'), x, 0.98, 0, { to: g });
      for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), glass({ opacity: 0.6 }), x - 0.08 + i * 0.08, 0.62, 0.05, { to: g, ry: i });
    });
    mesh(RB(2.0, 0.06, 0.7, 0.02), M('#2fa84f'), 0, 0.03, 0, { to: g });
    mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 8), M('#b08050'), 0.25, 0.75, 0.05, { to: g, rz: -0.4 });
  },
  rockola(g, o = {}) {
    const body = o.color || '#9b1d4a', metal = o.color === '#d9a520' ? { metalness: 0.8, roughness: 0.25 } : { roughness: 0.35 };
    mesh(RB(1.2, 1.3, 0.7, 0.06), M(body, metal), 0, 0.65, 0, { to: g });
    mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.7, 32, 1, false, 0, Math.PI), M(body, metal), 0, 1.3, 0, { to: g, rz: Math.PI / 2, ry: Math.PI / 2 });
    mesh(new THREE.TorusGeometry(0.5, 0.05, 8, 32, Math.PI), glow('#ffcf3a', 1.6), 0, 1.3, 0.36, { to: g });
    mesh(new THREE.TorusGeometry(0.38, 0.04, 8, 32, Math.PI), glow('#3fd0ff', 1.6), 0, 1.3, 0.36, { to: g });
    mesh(new THREE.PlaneGeometry(0.8, 0.4), glass({ color: '#ffe6b0', opacity: 0.7 }), 0, 1.05, 0.36, { to: g });
    [-0.2, 0, 0.2].forEach((x, i) => mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.01, 24), M(i === 1 ? '#e4007c' : '#1c1c1c', { roughness: 0.2 }), x, 1.05, 0.33, { to: g, rx: Math.PI / 2 }));
    for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(0.06, 0.5, 0.02), glow(['#e4007c', '#f2c14e', '#2fa84f', '#3fd0ff', '#ff7a2a', '#9b5de5'][i], 1.2), -0.375 + i * 0.15, 0.45, 0.36, { to: g });
    mesh(RB(1.0, 0.08, 0.08, 0.03), steel(), 0, 0.82, 0.37, { to: g });
  },
  capacitacion(g) {
    mesh(RB(0.9, 0.14, 0.65, 0.03), M('#1f4fa8'), 0, 0.07, 0, { to: g, ry: 0.2 });
    mesh(RB(0.86, 0.1, 0.6, 0.02), M('#fff6e6'), 0.02, 0.17, 0, { to: g, ry: 0.2 });
    mesh(RB(0.9, 0.1, 0.65, 0.03), M('#d62839'), 0, 0.26, 0, { to: g, ry: 0.1 });
    mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 24), M('#ffffff', { roughness: 0.8 }), 0.05, 0.42, 0, { to: g });
    [[-0.13, 0], [0.13, 0], [0, -0.1], [0, 0.1], [0, 0]].forEach(([dx, dz]) => mesh(new THREE.SphereGeometry(0.2, 14, 10), M('#ffffff', { roughness: 0.8 }), 0.05 + dx, 0.62, dz, { to: g }));
    mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 24), M('#f2c14e', { metalness: 0.8, roughness: 0.25 }), 0.72, 0.4, 0.1, { to: g, rx: Math.PI / 2 - 0.2 });
    mesh(new THREE.BoxGeometry(0.1, 0.36, 0.02), M('#2fa84f'), 0.72, 0.68, 0.08, { to: g });
  },
};
export function upgradeShot(key, w = 220, h = 160) {
  const k = `u:${key}:${w}`;
  if (cache.has(k)) return cache.get(k);
  const scene = new THREE.Scene(); studio(scene); shadowCatcher(scene, 1.6);
  const g = new THREE.Group(); g.rotation.y = -0.45; scene.add(g);
  (UP[key] || UP.servicio)(g);
  const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const dist = Math.max(sz.x * 1.15, sz.y * 1.6, 1.4) * 1.9;
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 50); cam.position.set(c.x, c.y + dist * 0.4, c.z + dist); cam.lookAt(c.x, c.y, c.z);
  const url = snap(scene, cam, w, h); cache.set(k, url); return url;
}

// ───────────────────────── Abasto: camioneta y puesto ─────────────────────────
function wheel(g, x, z) { mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 20), M('#1c1c1c', { roughness: 0.8 }), x, 0.22, z, { to: g, rx: Math.PI / 2 }); mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.17, 14), steel(), x, 0.22, z, { to: g, rx: Math.PI / 2 }); }
export function buildTruck(g) {
  mesh(RB(1.0, 0.75, 1.0, 0.12), M('#1fb5c9', { roughness: 0.35 }), 0.95, 0.65, 0, { to: g });
  mesh(RB(0.55, 0.3, 0.9, 0.06), glass({ color: '#bfe8ff', opacity: 0.7 }), 1.1, 0.9, 0, { to: g });
  mesh(RB(1.9, 0.18, 1.0, 0.04), M('#2b2f3a'), -0.35, 0.36, 0, { to: g });
  for (let i = 0; i < 6; i++) { const x = -1.25 + i * 0.36; mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), M('#8a5a2b'), x, 0.7, 0.48, { to: g }); mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), M('#8a5a2b'), x, 0.7, -0.48, { to: g }); }
  [0.6, 0.85].forEach((y) => [0.48, -0.48].forEach((z) => mesh(new THREE.BoxGeometry(1.85, 0.05, 0.04), M('#a8702e'), -0.35, y, z, { to: g })));
  [['#d62839', -0.9], ['#2fa84f', -0.35], ['#f2c14e', 0.15]].forEach(([c, x]) => { mesh(RB(0.45, 0.3, 0.7, 0.02), M('#c98b4f'), x, 0.6, 0, { to: g }); for (let i = 0; i < 4; i++) mesh(new THREE.SphereGeometry(0.1, 10, 8), M(c, { roughness: 0.4 }), x - 0.1 + (i % 2) * 0.2, 0.8, -0.15 + Math.floor(i / 2) * 0.3, { to: g }); });
  [[0.95, 0.5], [0.95, -0.5], [-0.9, 0.5], [-0.9, -0.5]].forEach(([x, z]) => wheel(g, x, z));
  mesh(new THREE.SphereGeometry(0.07, 10, 8), glow('#fff3b0', 1.5), 1.46, 0.6, 0.32, { to: g });
  return g;
}
export function truckShot(w = 220, h = 150) {
  if (cache.has('truck' + w)) return cache.get('truck' + w);
  const scene = new THREE.Scene(); studio(scene); shadowCatcher(scene, 2.2);
  const g = new THREE.Group(); g.rotation.y = -0.6; scene.add(g);
  buildTruck(g);
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 50); cam.position.set(0, 2.0, 5.0); cam.lookAt(0, 0.55, 0);
  const url = snap(scene, cam, w, h); cache.set('truck' + w, url); return url;
}
export function marketShot(w = 220, h = 150) {
  if (cache.has('market' + w)) return cache.get('market' + w);
  const scene = new THREE.Scene(); studio(scene); shadowCatcher(scene, 2.2);
  const g = new THREE.Group(); g.rotation.y = -0.35; scene.add(g);
  const stripes = canvasTex(256, 64, (c, w2, h2) => { for (let x = 0; x < w2; x += 32) { c.fillStyle = (x / 32) % 2 ? '#fff6e6' : '#e4007c'; c.fillRect(x, 0, 32, h2); } });
  [-1, 1].forEach((sx) => [-0.4, 0.4].forEach((z) => mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 8), M('#6b4a2e'), sx * 1.0, 0.75, z, { to: g })));
  mesh(new THREE.BoxGeometry(2.3, 0.04, 1.2), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.8 }), 0, 1.52, 0.05, { to: g, rx: 0.18 });
  mesh(RB(2.1, 0.08, 0.9, 0.02), M('#8a5a2b'), 0, 0.6, 0, { to: g });
  const bowl = (x, z, c) => { mesh(lathe([[0, 0], [0.24, 0.02], [0.3, 0.14]]), M('#d9a35c', { roughness: 0.9 }), x, 0.64, z, { to: g }); for (let i = 0; i < 5; i++) mesh(new THREE.SphereGeometry(0.09, 10, 8), M(c, { roughness: 0.45 }), x + Math.cos(i * 1.3) * 0.12, 0.75 + (i === 4 ? 0.06 : 0), z + Math.sin(i * 1.3) * 0.08, { to: g }); };
  bowl(-0.65, 0, '#d62839'); bowl(0, -0.1, '#f2c14e'); bowl(0.65, 0, '#2fa84f'); bowl(-0.3, 0.25, '#f28c28'); bowl(0.35, 0.25, '#7a2a5a');
  mesh(lathe([[0, 0], [0.32, 0.02], [0.36, 0.4], [0.28, 0.62], [0, 0.66]]), M('#c9a26a', { roughness: 0.95 }), 1.35, 0, 0.3, { to: g });
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 50); cam.position.set(0, 2.1, 5.0); cam.lookAt(0, 0.75, 0);
  const url = snap(scene, cam, w, h); cache.set('market' + w, url); return url;
}

// ───────────────────────── Bucle vivo con limpieza automática ─────────────────────────
function live(w, h, setup, opts = {}) {
  const PF = new URLSearchParams(location.search).get('perf') || '';
  const r = new THREE.WebGLRenderer({ antialias: opts.aa !== false && !PF.includes('noaa'), alpha: !!opts.alpha });
  // Densidad: la de la pantalla por la escala del escenario (src/ui/stage.js), para que nunca se vea borroso al crecer.
  const maxRf = () => (PF.includes('half') ? 0.5 : uiDpr(opts.maxDpr || 2));
  r.setPixelRatio(maxRf());
  r.shadowMap.enabled = !PF.includes('nosh'); r.shadowMap.type = PF.includes('basicsh') ? THREE.BasicShadowMap : opts.shadowEvery || opts.staticShadow ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  if (opts.shadowEvery || opts.staticShadow) r.shadowMap.autoUpdate = false;
  let maxR = maxRf(), ratio = maxR, acc = 0, accN = 0, calm = 20, ceil = maxR, ceilT = 0;
  // Piso de nitidez: nunca baja de 85% en pantallas normales (ni de 65% de la densidad en pantallas retina).
  const floorR = () => Math.min(maxR, Math.max(0.85, maxR * 0.65));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  const el = r.domElement; el.__r = r; el.style.width = '100%'; el.style.height = '100%'; el.style.display = 'block';
  const scene = new THREE.Scene(); el.__scene = scene;
  const cam = new THREE.PerspectiveCamera(opts.fov || 26, w / h, 0.1, 200);
  const tick = setup(scene, cam, el);
  el.snapshot = (q = 0.82, c2 = null, sw = 0, sh = 0, type = 'image/jpeg') => {
    const pw = el.width, ph = el.height, pr = r.getPixelRatio();
    if (sw) { r.setPixelRatio(1); r.setSize(sw, sh, false); }
    r.render(scene, c2 || cam); const u = el.toDataURL(type, q);
    if (sw) { r.setPixelRatio(pr); r.setSize(pw / pr, ph / pr, false); }
    if (c2) r.render(scene, cam); return u;
  };
  let last = performance.now(), born = last, alive = true, cw = 0, ch = 0, seen = false, frame = 0;
  const loop = (now) => {
    if (!alive) return;
    // Se libera en cuanto sale de la pantalla (o a los 3 s si nunca entró): nunca quedan dos escenas pesadas a la vez.
    if (el.isConnected) seen = true;
    else if (seen || now - born > 3000) { alive = false; r.dispose(); r.forceContextLoss?.(); return; }
    if (document.hidden) { last = now; requestAnimationFrame(loop); return; }
    if (opts.shadowEvery && frame % opts.shadowEvery === 0) r.shadowMap.needsUpdate = true;
    if (opts.staticShadow && (frame < 3 || el.shadowDirty)) { r.shadowMap.needsUpdate = true; el.shadowDirty = false; }
    frame++;
    // Resolución adaptable: si no se sostienen ~40 cuadros por segundo baja la resolución interna; en cuanto vuelve
    // a ir al ritmo de la pantalla (60 Hz o más) la sube otra vez. Los tirones sueltos (cambiar de tamaño, fotos,
    // compilar) no cuentan, y al cambiar de tamaño arranca de nuevo en la máxima nitidez.
    const W2 = el.clientWidth || w, H2 = el.clientHeight || h;
    if (W2 !== cw || H2 !== ch) {
      const resized = cw !== 0; cw = W2; ch = H2;
      maxR = maxRf(); if (opts.adaptive ? resized || ratio > maxR : true) { ratio = maxR; ceil = maxR; r.setPixelRatio(ratio); }
      r.setSize(W2, H2, false); cam.aspect = W2 / H2; cam.updateProjectionMatrix(); tick.resize?.(W2, H2);
      calm = frame + 30; acc = 0; accN = 0;
    }
    // Sólo cuentan los cuadros con la cámara quieta: mover o acercar la cámara nunca baja la nitidez.
    if (opts.adaptive && frame > calm && !el.moving) { const d = now - last; if (d < 120) { acc += d; accN++; }
      if (accN >= 30) { const avg = acc / accN; acc = 0; accN = 0;
        let nr = ratio;
        if (avg > 25) { ceil = ratio; ceilT = now + 8000; nr = Math.max(floorR(), ratio * 0.88); }
        else if (avg < 18.5) nr = Math.max(ratio, Math.min(maxR, now < ceilT ? ceil * 0.97 : maxR, ratio * 1.15));
        if (Math.abs(nr - ratio) > 0.01) { ratio = nr; r.setPixelRatio(ratio); r.setSize(W2, H2, false); calm = frame + 10; } } }
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    const q0 = performance.now(); tick(now / 1000, dt); const q1 = performance.now(); if (el.customRender) el.customRender(r, scene, cam); else if (!PF.includes("norender")) r.render(scene, cam);
    if (PF) { const q2 = performance.now(); el.__ms = el.__ms || { t: 0, r: 0, n: 0 }; el.__ms.t += q1 - q0; el.__ms.r += q2 - q1; el.__ms.n++; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return el;
}

// ───────────────────────── Operación: la fonda viva ─────────────────────────
// Cara con más gesto: ojos con brillo, cejas, nariz, chapitas, orejas y sonrisa. Se pega a un grupo en la altura y.
const HAIR_C = ['#2b1a10', '#1c1410', '#5a3220', '#3a2416', '#8a5a2b', '#9a9a9a'];
function faceOn(to, y, skin, hairC, o = {}) {
  const sk = new THREE.Color(skin), dark = '#' + sk.clone().multiplyScalar(0.82).getHexString();
  [-1, 1].forEach((sx) => {
    mesh(new THREE.SphereGeometry(0.042, 8, 6), M('#fffdf6', { roughness: 0.3 }), sx * 0.074, y + 0.02, 0.168, { to, s: [1, 1.22, 0.6] });
    mesh(new THREE.SphereGeometry(0.026, 7, 5), M(INK, { roughness: 0.2 }), sx * 0.072, y + 0.016, 0.19, { to });
    mesh(new THREE.BoxGeometry(0.07, 0.016, 0.02), M(hairC), sx * 0.076, y + 0.083, 0.178, { to, rz: -sx * (o.worried ? -0.25 : 0.18) });
    mesh(new THREE.SphereGeometry(0.036, 7, 5), M('#f28a8a', { roughness: 0.9 }), sx * 0.122, y - 0.045, 0.142, { to, s: [1, 0.7, 0.4] });
    mesh(new THREE.SphereGeometry(0.046, 7, 5), M(skin, { roughness: 0.5 }), sx * 0.198, y, 0, { to, s: [0.55, 1, 0.8] });
  });
  mesh(new THREE.SphereGeometry(0.032, 7, 5), M(dark, { roughness: 0.5 }), 0, y - 0.025, 0.2, { to });
  if (o.mustache) mesh(RB(0.13, 0.035, 0.03, 0.012), M(hairC), 0, y - 0.07, 0.19, { to });
  mesh(new THREE.TorusGeometry(0.055, 0.013, 4, 10, Math.PI), M('#7a2a1a'), 0, y - 0.085, 0.172, { to, rz: Math.PI });
}
// Gente del lobby: cada quien con su cara, peinado y ropa (falda, cinturón, cuello, mandil…) según su semilla.
function person(shirt, skin, hat, o = {}) {
  const seed = o.seed ?? Math.floor(Math.random() * 1000);
  const fem = o.fem ?? seed % 2 === 1, hairC = HAIR_C[seed % HAIR_C.length];
  const g = new THREE.Group();
  const sk = M(skin, { roughness: 0.5 }), sh = M(shirt, { roughness: 0.8 });
  const pantsC = ['#2b3a67', '#3d3d46', '#6b4f2a', '#1f4f6b'][(seed >> 1) % 4];
  const legs = [-0.09, 0.09].map((x) => { const hp = new THREE.Group(); hp.position.set(x, 0.42, 0); g.add(hp);
    mesh(new THREE.CapsuleGeometry(0.07, 0.26, 2, 6), fem ? sk : M(pantsC), 0, -0.2, 0, { to: hp });
    mesh(RB(0.12, 0.07, 0.2, 0.02), M(fem ? ['#c8102e', '#3a2418', '#1c1c1c'][seed % 3] : '#3a2418'), 0, -0.38, 0.04, { to: hp }); return hp; });
  mesh(new THREE.CapsuleGeometry(0.21, 0.28, 3, 10), sh, 0, 0.72, 0, { to: g });
  // cuello de la camisa y cinturón (o falda)
  mesh(new THREE.TorusGeometry(0.11, 0.03, 4, 12), M(o.collar || '#fffdf6', { roughness: 0.7 }), 0, 0.98, 0.02, { to: g, rx: Math.PI / 2 - 0.25 });
  if (fem) mesh(new THREE.CylinderGeometry(0.2, 0.32, 0.36, 12), M(o.skirt || ['#c8102e', '#1f4fa8', '#2fa84f', '#9b5de5', '#f28c28'][(seed >> 1) % 5], { roughness: 0.8 }), 0, 0.42, 0, { to: g });
  else { mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.05, 12), M('#3a2418'), 0, 0.52, 0, { to: g }); mesh(new THREE.BoxGeometry(0.07, 0.05, 0.02), M('#e9b949', { roughness: 0.4 }), 0, 0.52, 0.21, { to: g }); }
  if (o.apron) mesh(RB(0.3, 0.42, 0.03, 0.01), M(o.apron, { roughness: 0.8 }), 0, 0.5, 0.2, { to: g });
  for (let k = 0; k < 3 && !o.apron; k++) mesh(new THREE.SphereGeometry(0.016, 5, 4), M('#fffdf6'), 0, 0.88 - k * 0.11, 0.212, { to: g });
  const arms = [-1, 1].map((sx) => { const a = new THREE.Group(); a.position.set(sx * 0.26, 0.9, 0); g.add(a); mesh(new THREE.CapsuleGeometry(0.06, 0.26, 2, 6), sh, 0, -0.17, 0, { to: a }); mesh(new THREE.SphereGeometry(0.06, 6, 4), sk, 0, -0.34, 0, { to: a }); a.rotation.z = sx * 0.15; return a; });
  mesh(new THREE.SphereGeometry(0.2, 14, 10), sk, 0, 1.18, 0, { to: g });
  faceOn(g, 1.18, skin, hairC, { mustache: !fem && seed % 3 === 0 && !o.kid });
  const hairM = M(hairC, { roughness: 0.8 });
  mesh(new THREE.SphereGeometry(0.212, 12, 6, 0, Math.PI * 2, 0, 1.25), hairM, 0, 1.2, -0.02, { to: g });
  if (fem) {
    const style = (seed >> 2) % 3;
    if (style === 0) [-1, 1].forEach((sx) => mesh(new THREE.CapsuleGeometry(0.045, 0.3, 2, 6), hairM, sx * 0.13, 0.98, -0.08, { to: g, rz: sx * 0.12 })); // trenzas
    else if (style === 1) mesh(new THREE.SphereGeometry(0.1, 8, 6), hairM, 0, 1.33, -0.13, { to: g }); // chongo
    else mesh(RB(0.36, 0.34, 0.1, 0.05), hairM, 0, 1.05, -0.14, { to: g }); // pelo suelto
    if (!hat) mesh(new THREE.SphereGeometry(0.045, 6, 5), M(['#e4007c', '#f2c14e', '#ff7ab8'][seed % 3]), 0.15, 1.3, 0.06, { to: g }); // flor
  }
  if (hat) { mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.03, 14), M('#e9c46a', { roughness: 0.9 }), 0, 1.36, 0, { to: g }); mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.2, 10), M('#e9c46a', { roughness: 0.9 }), 0, 1.47, 0, { to: g }); mesh(new THREE.CylinderGeometry(0.192, 0.192, 0.04, 10), M('#c8102e'), 0, 1.4, 0, { to: g }); }
  return { g, legs, arms };
}
const SHIRTS = ['#2fa84f', '#7fb2ff', '#f28c28', '#9b5de5', '#e4007c', '#f2c14e'];
const SKINS = ['#c98a5c', '#a8704a', '#f0c7a0', '#7a4a2e'];

let decorTick = null;
// Al pasar de día, la fonda nueva amanece con las cortinas abajo y las sube.
let pendingDawn = false;
export const markDawn = () => { pendingDawn = true; };
// Fechas mexicanas: el adorno de la fachada cambia con el mes del juego.
export const FESTIVO = {
  1: { msg: ['¡Feliz Día', 'de Reyes!'], pic: ['#f2c14e', '#c8102e', '#1f4fa8', '#2fa84f'] },
  2: { msg: ['Hoy hay', 'tamales'], pic: ['#2fa84f', '#f2c14e', '#fff6e6', '#e4007c'] },
  3: { msg: ['¡Llegó la', 'primavera!'], pic: ['#9b5de5', '#c9a0ff', '#ff7ab8', '#fff6e6'] },
  4: { msg: ['Jacarandas', 'en flor'], pic: ['#9b5de5', '#c9a0ff', '#7fb2ff', '#fff6e6'] },
  5: { msg: ['¡Feliz día,', 'mamá!'], pic: ['#ff7ab8', '#e4007c', '#fff6e6', '#f2c14e'] },
  9: { msg: ['¡Viva', 'México!'], pic: ['#1f8a4c', '#ffffff', '#c8102e'] },
  11: { msg: ['Día de', 'Muertos'], pic: ['#f28c28', '#9b5de5', '#e4007c', '#f2c14e'] },
  12: { msg: ['¡Felices', 'fiestas!'], pic: ['#c8102e', '#1f8a4c', '#f2c14e', '#fff6e6'] },
};
function decorate(scene, month, picT) {
  decorTick = null;
  const ticks = [];
  const add = (f) => ticks.push(f);
  const flowerPot = (x, z, col, n = 9) => { mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.4, 16), M('#b5562a'), x, 0.2, z, { to: scene }); mesh(new THREE.SphereGeometry(0.34, 12, 8), M('#2f6a2b'), x, 0.6, z, { to: scene }); for (let i = 0; i < n; i++) mesh(new THREE.SphereGeometry(0.11, 8, 6), M(col, { roughness: 0.7 }), x + Math.cos(i * 2.3) * 0.26, 0.66 + Math.sin(i * 1.7) * 0.14, z + Math.sin(i * 2.3) * 0.26, { to: scene }); };
  if (month === 1) { // Rosca de Reyes en su mesita
    mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 20), M('#8a5a2b'), 1.9, 0.75, 2.0, { to: scene });
    mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.75, 8), M('#6b3e1f'), 1.9, 0.37, 2.0, { to: scene });
    mesh(new THREE.TorusGeometry(0.4, 0.13, 12, 28), M('#d9963f', { roughness: 0.6 }), 1.9, 0.86, 2.0, { to: scene, rx: Math.PI / 2, s: [1, 0.85, 1] });
    for (let i = 0; i < 10; i++) { const a = i * 0.63; mesh(new THREE.BoxGeometry(0.12, 0.03, 0.06), M(['#c8102e', '#2fa84f', '#f2c14e'][i % 3], { roughness: 0.3 }), 1.9 + Math.cos(a) * 0.4, 0.98, 2.0 + Math.sin(a) * 0.34, { to: scene, ry: -a }); }
  } else if (month === 2) { // Candelaria: olla tamalera humeando
    mesh(lathe([[0, 0], [0.45, 0], [0.5, 0.7], [0.46, 0.78]]), M('#9aa3b5', { metalness: 0.6, roughness: 0.3 }), 1.9, 0, 2.0, { to: scene });
    for (let i = 0; i < 7; i++) { const a = i * 0.9; mesh(new THREE.ConeGeometry(0.1, 0.36, 8), M('#cfc08a', { roughness: 0.8 }), 1.9 + Math.cos(a) * 0.25, 0.9, 2.0 + Math.sin(a) * 0.25, { to: scene, rx: Math.sin(a) * 0.4, rz: Math.cos(a) * -0.4 }); }
    const puffs = []; for (let i = 0; i < 5; i++) { const p = mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff', transparent: true, opacity: 0.4 }), 1.9, 1.2, 2.0, { to: scene }); p.userData.anim = true; puffs.push(p); }
    add((t) => puffs.forEach((p, i) => { const u = (t * 0.4 + i / 5) % 1; p.position.set(1.9 + Math.sin(t + i) * 0.15, 1.1 + u * 1.4, 2.0); p.material.opacity = 0.45 * (1 - u); p.scale.setScalar(0.8 + u * 1.4); }));
  } else if (month === 3 || month === 4) { // Jacarandas con pétalos que caen
    [-7.2, 7.2].forEach((x) => { mesh(new THREE.CylinderGeometry(0.12, 0.18, 2.6, 8), M('#5a4030'), x, 1.3, 0.9, { to: scene }); for (let i = 0; i < 7; i++) mesh(new THREE.SphereGeometry(0.6 + (i % 2) * 0.2, 12, 8), M(i % 3 ? '#9b6bd6' : '#b98ae8', { roughness: 0.9 }), x + Math.cos(i * 1.6) * 0.7, 2.9 + (i % 3) * 0.3, 0.9 + Math.sin(i * 1.6) * 0.4, { to: scene }); });
    const pet = []; for (let i = 0; i < 40; i++) { const pm = mesh(new THREE.CircleGeometry(0.05, 5), M('#b98ae8', { side: THREE.DoubleSide }), 0, 0, 0, { to: scene }); pm.userData.anim = true; pet.push(pm); }
    add((t) => pet.forEach((p, i) => { const u = (t * 0.12 + i / 40) % 1; const side = i % 2 ? 7.2 : -7.2; p.position.set(side + Math.sin(t + i) * 1.4 - (i % 2 ? 1 : -1) * u * 2, 3.2 - u * 3.2, 1.2 + (i % 5) * 0.2); p.rotation.set(t * 2 + i, t + i, 0); }));
  } else if (month === 5) { // 10 de mayo: arco de flores en la puerta
    for (let i = 0; i <= 16; i++) { const a = Math.PI * (i / 16); mesh(new THREE.SphereGeometry(0.16, 10, 8), M(['#ff7ab8', '#e4007c', '#fff6e6', '#f2c14e'][i % 4], { roughness: 0.6 }), Math.cos(a) * -1.05, 0.2 + Math.sin(a) * 2.6, 0.5, { to: scene }); }
    flowerPot(-1.5, 1.6, '#ff7ab8'); flowerPot(1.5, 1.6, '#f2c14e');
  } else if (month === 9) { // Fiestas patrias: banderas y luces tricolor
    [-6.4, 6.4].forEach((x) => { mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 8), M('#8a5a2b'), x, 3.9, 0.6, { to: scene, rz: x < 0 ? -0.6 : 0.6 }); const f = new THREE.Group(); f.position.set(x + (x < 0 ? 0.55 : -0.55), 4.4, 0.6); scene.add(f); ['#1f8a4c', '#ffffff', '#c8102e'].forEach((c, i) => mesh(new THREE.PlaneGeometry(0.3, 0.6), M(c, { side: THREE.DoubleSide }), -0.3 + i * 0.3, 0, 0, { to: f })); add((t) => { f.rotation.y = Math.sin(t * 2 + x) * 0.15; }); });
    for (let i = 0; i < 24; i++) mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshStandardMaterial({ color: ['#1f8a4c', '#ffffff', '#c8102e'][i % 3], emissive: ['#1f8a4c', '#ffffff', '#c8102e'][i % 3], emissiveIntensity: 0.8 }), -5.5 + i * 0.48, 2.45 - Math.sin((i / 23) * Math.PI) * 0.15, 1.35, { to: scene });
  } else if (month === 11) { // Día de Muertos: altar, cempasúchil y camino de pétalos
    const alt = new THREE.Group(); alt.position.set(4.3, 0, 1.6); scene.add(alt);
    [[1.6, 0.4, 0.2], [1.2, 0.35, 0.55], [0.8, 0.3, 0.88]].forEach(([w, hh, y]) => mesh(RB(w, hh, 0.7, 0.03), M('#7a2a5a', { roughness: 0.8 }), 0, y, 0, { to: alt }));
    mesh(new THREE.PlaneGeometry(1.0, 0.7), new THREE.MeshStandardMaterial({ map: picT('#f28c28'), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }), 0, 1.5, -0.3, { to: alt });
    const flames = [];
    [-0.6, 0.6, -0.35, 0.35].forEach((x, i) => { const y = i < 2 ? 0.4 : 0.73; mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.25, 10), M('#fff6e6'), x, y + 0.12, 0.25, { to: alt }); flames.push(mesh(new THREE.ConeGeometry(0.04, 0.12, 8), new THREE.MeshStandardMaterial({ color: '#ffb02a', emissive: '#ff8a00', emissiveIntensity: 2 }), x, y + 0.31, 0.25, { to: alt })); });
    [-0.2, 0.2].forEach((x) => { const sk = new THREE.Group(); sk.position.set(x, 1.13, 0.15); alt.add(sk); mesh(new THREE.SphereGeometry(0.13, 14, 10), M('#fffdf6', { roughness: 0.4 }), 0, 0, 0, { to: sk }); [-0.045, 0.045].forEach((ex) => mesh(new THREE.SphereGeometry(0.03, 8, 6), M('#e4007c'), ex, 0.01, 0.11, { to: sk })); });
    mesh(new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M('#d9963f'), 0, 0.73, 0.2, { to: alt });
    for (let i = 0; i < 14; i++) mesh(new THREE.SphereGeometry(0.09, 8, 6), M('#ff8c00', { roughness: 0.7 }), -0.75 + (i % 7) * 0.25, 0.25 + Math.floor(i / 7) * 0.33, 0.33, { to: alt });
    for (let i = 0; i < 40; i++) mesh(new THREE.CircleGeometry(0.06, 6), M('#ff8c00', { side: THREE.DoubleSide }), 3.4 - i * 0.09 + Math.sin(i) * 0.1, 0.01, 1.3 + Math.cos(i * 1.7) * 0.2, { to: scene, rx: -Math.PI / 2 });
    flowerPot(-6.0, 1.3, '#ff8c00', 12);
    flames.forEach((f) => { f.userData.anim = true; });
    add((t) => flames.forEach((f, i) => { f.scale.y = 0.85 + Math.sin(t * 14 + i * 2) * 0.2; }));
  } else if (month === 12) { // Navidad mexicana: piñata de estrella, nochebuenas y luces
    const pin = new THREE.Group(); pin.userData.anim = true; pin.position.set(4.4, 2.0, 1.9); scene.add(pin);
    mesh(new THREE.SphereGeometry(0.32, 16, 12), M('#e4007c', { roughness: 0.6 }), 0, 0, 0, { to: pin });
    for (let i = 0; i < 7; i++) { const dir = new THREE.Vector3(Math.cos(i * 0.9), Math.sin(i * 0.9) * 0.8, Math.sin(i * 2.1) * 0.6).normalize(); const c = mesh(new THREE.ConeGeometry(0.12, 0.55, 10), M(['#f2c14e', '#2fa84f', '#1fb5c9', '#ff7a2a'][i % 4]), dir.x * 0.5, dir.y * 0.5, dir.z * 0.5, { to: pin }); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); }
    mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.9, 4), M('#fff'), 0, 0.75, 0, { to: pin });
    add((t) => { pin.rotation.z = Math.sin(t * 1.4) * 0.15; pin.rotation.y = t * 0.4; });
    [[-1.6, 1.6], [1.6, 1.6]].forEach(([x, z]) => flowerPot(x, z, '#c8102e', 12));
    const lights = []; for (let i = 0; i < 30; i++) { const c = ['#c8102e', '#2fa84f', '#f2c14e', '#1fb5c9'][i % 4]; lights.push(mesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1 }), -5.5 + i * 0.38, 2.45 - Math.sin((i / 29) * Math.PI) * 0.18, 1.35, { to: scene })); }
    lights.forEach((l) => { l.userData.anim = true; });
    add((t) => lights.forEach((l, i) => { l.material.emissiveIntensity = Math.sin(t * 4 + i) > 0 ? 1.8 : 0.3; }));
  }
  decorTick = ticks.length ? (t) => ticks.forEach((f) => f(t)) : null;
}
const lerpHex = (a, b, u) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), u).getHexString();

export function fondaStage({ dishes = [], crew = [], open = true, fiesta = false, guests = 3, month = 0 }) {
  const fest = FESTIVO[month];
  return live(680, 250, (scene, cam, el) => {
    cam.fov = 24; cam.position.set(0, 2.6, 15); cam.lookAt(0, 2.05, 0);
    const skyC = document.createElement('canvas'); skyC.width = 4; skyC.height = 128;
    const sg = skyC.getContext('2d');
    const sky = new THREE.CanvasTexture(skyC); sky.colorSpace = THREE.SRGBColorSpace; scene.background = sky;
    const DAYSKY = fiesta ? ['#ff9f7a', '#ffd7a8'] : ['#5fb3ea', '#cfeefc'];
    const paintSky = (a, b) => { const gr = sg.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, a); gr.addColorStop(1, b); sg.fillStyle = gr; sg.fillRect(0, 0, 4, 128); sky.needsUpdate = true; };
    paintSky(...DAYSKY);
    const hemi = new THREE.HemisphereLight('#fff4e0', '#8a6a8a', 1.1); scene.add(hemi);
    const sun = new THREE.DirectionalLight('#ffe2b8', 2.3); sun.position.set(6, 9, 10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 1024);
    Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 7, bottom: -3, near: 1, far: 40 }); scene.add(sun);
    // Banqueta y calle
    mesh(new THREE.BoxGeometry(40, 0.2, 3.2), M('#d9c3a5', { roughness: 0.9 }), 0, -0.1, 1.6, { to: scene });
    mesh(new THREE.BoxGeometry(40, 0.2, 6), M('#8a7f78', { roughness: 0.95 }), 0, -0.25, 6.2, { to: scene });
    // Fachada: muro naranja con guardapolvo de talavera
    const wallT = canvasTex(1024, 256, (c, w, h) => {
      c.fillStyle = '#f28c28'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 600; i++) { c.fillStyle = `rgba(150,60,20,${Math.random() * 0.07})`; c.fillRect(Math.random() * w, Math.random() * h, 6, 6); }
      for (let x = 0; x < w; x += 32) { c.fillStyle = (x / 32) % 2 ? '#1f4fa8' : '#f7f0e1'; c.fillRect(x, h - 46, 32, 46); }
      c.fillStyle = '#e4007c'; c.fillRect(0, h - 52, w, 6);
    });
    mesh(new THREE.BoxGeometry(17, 4.6, 0.6), new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.9 }), 0, 2.3, -0.3, { to: scene });
    mesh(new THREE.BoxGeometry(17.4, 0.3, 0.8), M('#fff6e6'), 0, 4.75, -0.25, { to: scene });
    // Letrero con foquitos
    const signT = canvasTex(1024, 180, (c, w, h) => { c.fillStyle = '#1f4fa8'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2c14e'; c.font = '900 110px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('FONDA MEXCLA', w / 2, h / 2 + 6); });
    mesh(RB(6.4, 1.1, 0.2, 0.08), [M('#1f4fa8'), M('#1f4fa8'), M('#1f4fa8'), M('#1f4fa8'), new THREE.MeshStandardMaterial({ map: signT, roughness: 0.5 }), M('#1f4fa8')], 0, 4.05, 0.15, { to: scene });
    const bulbs = [];
    for (let i = 0; i < 22; i++) { const u = i / 21; const b = mesh(new THREE.SphereGeometry(0.07, 10, 8), glow('#fff3b0', 1.4), -3.1 + u * 6.2, 4.65, 0.28, { to: scene }); bulbs.push(b); const b2 = mesh(new THREE.SphereGeometry(0.07, 10, 8), glow('#fff3b0', 1.4), -3.1 + u * 6.2, 3.45, 0.28, { to: scene }); bulbs.push(b2); }
    // Toldo a rayas
    const toldo = canvasTex(512, 64, (c, w, h) => { for (let x = 0; x < w; x += 32) { c.fillStyle = (x / 32) % 2 ? '#fff6e6' : '#e4007c'; c.fillRect(x, 0, 32, h); } });
    toldo.wrapS = THREE.RepeatWrapping; toldo.repeat.set(3, 1);
    mesh(new THREE.BoxGeometry(11, 0.05, 1.4), new THREE.MeshStandardMaterial({ map: toldo, roughness: 0.8 }), 0, 3.05, 0.6, { to: scene, rx: 0.32 });
    for (let i = 0; i < 22; i++) mesh(new THREE.ConeGeometry(0.25, 0.22, 3), M(i % 2 ? '#e4007c' : '#fff6e6'), -5.25 + i * 0.5, 2.7, 1.28, { to: scene, rx: Math.PI });
    // Puerta con letrero ABIERTO / CERRADO
    mesh(RB(1.7, 2.5, 0.2, 0.05), M('#6b3e1f', { roughness: 0.7 }), 0, 1.25, 0.02, { to: scene });
    mesh(new THREE.PlaneGeometry(1.2, 1.2), glass({ color: '#ffe6b0', opacity: 0.55 }), 0, 1.65, 0.13, { to: scene });
    const openT = canvasTex(256, 96, (c, w, h) => { c.fillStyle = open ? '#2fa84f' : '#d62839'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '900 52px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(open ? 'ABIERTO' : 'CERRADO', w / 2, h / 2 + 3); });
    const sgn = new THREE.Group(); sgn.position.set(0, 2.05, 0.2); scene.add(sgn);
    mesh(RB(0.9, 0.34, 0.04, 0.03), [M('#fff'), M('#fff'), M('#fff'), M('#fff'), new THREE.MeshStandardMaterial({ map: openT }), M('#fff')], 0, -0.2, 0, { to: sgn });
    // Vitrinas con platillos girando
    const spins = [];
    [-3.3, 3.3].forEach((x, i) => {
      mesh(RB(2.4, 1.6, 0.3, 0.05), M('#6b3e1f'), x, 1.6, 0.0, { to: scene });
      mesh(new THREE.PlaneGeometry(2.1, 1.3), glow('#ffe6b0', 0.35), x, 1.6, 0.16, { to: scene });
      mesh(RB(2.2, 0.1, 0.6, 0.03), M('#fff6e6'), x, 0.95, 0.4, { to: scene });
      const n = dishes[i % Math.max(1, dishes.length)];
      const holder = new THREE.Group(); holder.position.set(x, 1.0, 0.45); scene.add(holder);
      if (n && hasDish3D(n.n || n)) { const d = buildDish(n.n || n); d.scale.setScalar(0.85); holder.add(d); }
      else if (n) { const sp = sprite(svgTex(dishArt(n, 200), 256, 192), 1.3, holder, 0, 0.45, 0.05); sp.scale.set(1.5, 1.1, 1); }
      spins.push(holder);
      mesh(new THREE.PlaneGeometry(2.1, 1.3), glass({ opacity: 0.18 }), x, 1.6, 0.75, { to: scene });
    });
    // Macetas
    [[-8, 'flor'], [8, 'nopal'], [-5.2, 'nopal'], [5.2, 'flor']].forEach(([x, k]) => {
      mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.55, 18), M('#b5562a'), x, 0.28, 0.8, { to: scene });
      if (k === 'flor') { mesh(new THREE.SphereGeometry(0.5, 14, 10), M('#3f8a3a'), x, 0.85, 0.8, { to: scene }); for (let i = 0; i < 10; i++) mesh(new THREE.SphereGeometry(0.1, 8, 6), M('#e4007c'), x + Math.cos(i * 2.3) * 0.4, 0.9 + Math.sin(i * 1.7) * 0.2, 0.8 + Math.sin(i * 2.3) * 0.4, { to: scene }); }
      else { [[0, 0.9, 0], [0.25, 1.3, -0.5], [-0.25, 1.25, 0.5]].forEach(([dx, y, rz]) => mesh(new THREE.SphereGeometry(0.26, 12, 8), M('#4f9a3a'), x + dx, y, 0.8, { to: scene, rz, s: [1, 1.35, 0.35] })); }
    });
    // Papel picado
    const COLS = ['#e4007c', '#f2c14e', '#2fa84f', '#f28c28', '#9b5de5', '#1fb5c9'];
    const flags = [];
    const picT = (col) => canvasTex(64, 80, (c) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.lineTo(64, 0); c.lineTo(64, 64); for (let x = 64; x > 0; x -= 8) c.lineTo(x - 4, x % 16 ? 80 : 70); c.lineTo(0, 64); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(32, 26, 9, 0, 7); c.fill(); for (const [x, y] of [[14, 48], [50, 48], [32, 52]]) { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); } });
    const picTex = (fest ? fest.pic : COLS).map(picT);
    for (let i = 0; i < (fiesta ? 34 : 24); i++) {
      const n = fiesta ? 34 : 24, x = -8.2 + i * (16.4 / (n - 1));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.7), new THREE.MeshStandardMaterial({ map: picTex[i % picTex.length], transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }));
      m.position.set(x, 5.25 - Math.sin((i / (n - 1)) * Math.PI) * 0.25, 1.4); scene.add(m); flags.push(m);
    }
    // Cocineros a los lados (alineados con sus globos y niveles)
    const chefs = crew.slice(0, 2).map((look, i) => { const c = buildChef(look); c.scale.setScalar(1.25); scene.add(c); return c; });
    // Comensales que llegan y entran
    const people = Array.from({ length: Math.max(0, guests) }, (_, i) => { const p = person(SHIRTS[i % SHIRTS.length], SKINS[(i * 3) % 4], i % 3 === 0, { seed: i * 5 + 1 }); p.g.scale.setScalar(1.15); scene.add(p.g); return { ...p, off: i / Math.max(1, guests) }; });
    const place = () => {
      // Posición en el mundo para un % horizontal del recuadro (como .cook-at.left/.right en CSS).
      const dist = cam.position.z, hw = Math.tan((cam.fov * Math.PI) / 360) * dist * cam.aspect;
      chefs.forEach((c, i) => { c.position.set((i ? 0.853 : 0.162) * 2 * hw - hw, 0, 1.7); c.rotation.y = i ? -0.35 : 0.35; });
      return hw;
    };
    // Cortinas metálicas sobre la puerta y las vitrinas (enrolladas arriba, bajo el toldo).
    const corrT = canvasTex(64, 64, (c, w, h) => { c.fillStyle = '#9aa3b5'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { c.fillStyle = '#7f8899'; c.fillRect(0, y, w, 3); c.fillStyle = '#c9d0dc'; c.fillRect(0, y + 3, w, 1); } });
    corrT.repeat.set(1, 6);
    const shutters = [[-3.3, 2.3, 1.75], [0, 1.8, 2.6], [3.3, 2.3, 1.75]].map(([x, w, top]) => {
      const m = mesh(new THREE.BoxGeometry(w + 0.1, 1, 0.06), new THREE.MeshStandardMaterial({ map: corrT, metalness: 0.5, roughness: 0.4 }), x, 0, 0.95, { to: scene });
      mesh(new THREE.CylinderGeometry(0.12, 0.12, w + 0.2, 12), M('#7f8899', { metalness: 0.5 }), x, top + 0.18, 0.95, { to: scene, rz: Math.PI / 2 });
      return { m, top, h: top };
    });
    const setShut = (u) => shutters.forEach((sh) => { const hh = Math.max(0.001, sh.h * u); sh.m.scale.y = hh; sh.m.position.y = sh.top - hh / 2 + 0.1; sh.m.visible = u > 0.01; });
    // Estrellas y luna (sólo de noche).
    const night = new THREE.Group(); night.visible = false; scene.add(night);
    for (let i = 0; i < 60; i++) mesh(new THREE.SphereGeometry(0.03 + (i % 3) * 0.015, 6, 4), new THREE.MeshBasicMaterial({ color: '#fff6d8' }), -16 + (i * 7.3) % 32, 5.4 + ((i * 3.7) % 4), -4, { to: night });
    mesh(new THREE.SphereGeometry(0.55, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff3c4' }), 6.5, 7.2, -4, { to: night });
    // Farol de la calle y vitrinas que se iluminan de noche.
    const lamp = new THREE.PointLight('#ffcf7a', 0, 14, 1.6); lamp.position.set(0, 3.0, 2.6); scene.add(lamp);
    const winGlow = [];
    scene.traverse((o) => { if (o.material?.emissive && o.material.color?.getHexString() === 'ffe6b0' && o.geometry?.type === 'PlaneGeometry') winGlow.push(o); });
    const sunDisk = mesh(new THREE.SphereGeometry(0.7, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff1a8' }), 0, 0, -6, { to: scene });
    sunDisk.visible = false;
    decorate(scene, month, picT);
    const myDecor = decorTick;
    // Pizarrón en la banqueta con el mensaje del mes.
    if (fest) {
      const bt = canvasTex(256, 200, (c, w, h) => { c.fillStyle = '#1f2a22'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff6e6'; c.font = '900 40px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText(fest.msg[0], w / 2, 82); c.fillStyle = '#f2c14e'; c.fillText(fest.msg[1], w / 2, 134); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.strokeRect(10, 10, w - 20, h - 20); });
      const bg = new THREE.Group(); bg.position.set(-3.1, 0, 2.2); bg.rotation.y = 0.3; bg.scale.setScalar(0.85); scene.add(bg);
      mesh(new THREE.BoxGeometry(1.25, 1.0, 0.06), [M('#8a5a2b'), M('#8a5a2b'), M('#8a5a2b'), M('#8a5a2b'), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.9 }), M('#8a5a2b')], 0, 0.75, 0, { to: bg, rx: -0.22 });
      mesh(new THREE.BoxGeometry(1.2, 1.1, 0.04), M('#8a5a2b'), 0, 0.55, -0.3, { to: bg, rx: 0.35 });
    }
    // Ciclo de día: anochece (el sol baja, se prenden foquitos, bajan cortinas) y amanece (suben).
    let anim = null;
    const dawn = pendingDawn; pendingDawn = false;
    if (dawn) anim = { kind: 'dawn', t: 0, dur: 1.8 };
    else setShut(open ? 0 : 1);
    el.dayChange = (done) => { if (anim) return; anim = { kind: 'dusk', t: 0, dur: 2.2, done }; };
    const ambient = (u) => { // u: 0 día → 1 noche
      const mid = Math.min(1, u * 2), late = Math.max(0, u * 2 - 1);
      paintSky(lerpHex(lerpHex(DAYSKY[0], '#ff7a59', mid), '#141b3d', late), lerpHex(lerpHex(DAYSKY[1], '#ffc27a', mid), '#2b2a5a', late));
      sun.intensity = 2.3 * (1 - u * 0.96); sun.color.set(lerpHex('#ffe2b8', '#ff9a5a', mid));
      hemi.intensity = 1.1 - u * 0.85; hemi.color.set(lerpHex('#fff4e0', '#6a7ad0', u));
      lamp.intensity = u * 9; winGlow.forEach((w) => { w.material.emissiveIntensity = 0.35 + u * 1.6; });
      night.visible = u > 0.6;
    };
    let hw = 8;
    const tick = (t, dt) => {
      if (anim) {
        anim.t += dt; const u = Math.min(1, anim.t / anim.dur);
        sunDisk.visible = u < 1;
        if (anim.kind === 'dusk') {
          ambient(u);
          sunDisk.position.set(-6 + u * 2, 6.5 - u * 6, -6);
          setShut(Math.max(0, Math.min(1, (u - 0.35) / 0.4)));
          if (u >= 1 && !anim.fired) { anim.fired = true; setTimeout(() => anim?.done?.(), 250); }
        } else {
          ambient(1 - u);
          sunDisk.position.set(6 - u * 2, 0.5 + u * 5, -6);
          setShut(1 - Math.max(0, Math.min(1, (u - 0.25) / 0.55)));
          if (u >= 1) { anim = null; sunDisk.visible = false; setShut(open ? 0 : 1); }
        }
      }
      if (myDecor) myDecor(t);
      flags.forEach((f, i) => { f.rotation.x = Math.sin(t * 1.6 + i * 0.7) * 0.2; });
      bulbs.forEach((b, i) => { b.material.emissiveIntensity = (Math.sin(t * 3 + i * 0.9) > (fiesta ? -0.6 : 0) ? 1.6 : 0.3); });
      spins.forEach((s, i) => { s.rotation.y = t * 0.6 + i; });
      sgn.rotation.z = Math.sin(t * 1.3) * 0.05;
      chefs.forEach((c, i) => { c.position.y = Math.abs(Math.sin(t * 2 + i)) * 0.04; c.rotation.y = (i ? -0.35 : 0.35) + Math.sin(t * 0.6 + i * 2) * 0.15; });
      // Comensales: caminan por la banqueta hacia la puerta y entran; vuelven a salir por un lado.
      people.forEach((p, i) => {
        const u = (t / 11 + p.off) % 1;
        const x = -hw - 1 + u * (hw + 1);
        const atDoor = x > -0.2;
        p.g.position.set(Math.min(x, 0), 0, atDoor ? 1.4 - (x + 0.2) * 2 : 2.3);
        p.g.visible = !(atDoor && x > 0.5);
        p.g.rotation.y = atDoor ? Math.PI : Math.PI / 2;
        const st = Math.sin(t * 7 + i);
        p.legs[0].rotation.x = st * 0.6; p.legs[1].rotation.x = -st * 0.6;
        p.arms[0].rotation.x = -st * 0.5; p.arms[1].rotation.x = st * 0.5;
      });
    };
    tick.resize = () => { hw = place(); };
    if (dawn) { ambient(1); setShut(1); }
    return tick;
  });
}

// ───────────────────────── Bodega: alacena y refri abiertos ─────────────────────────
const KIND = { masa: 'canasta', grano: 'costal', verdura: 'huacal', fruta: 'huacal', citrico: 'huacal', especia: 'frasco', dulce: 'frasco', carne: 'charola', marisco: 'charola', lacteo: 'charola' };
const FILL = { chile_seco: '#a8281e', achiote: '#d9481c', aceituna: '#5b6b2a', membrillo: '#c8623a', chocolate: '#5a2e1a', piloncillo: '#a8611d', harina: '#f3ead6', frijol: '#4a2a22', arroz: '#f4f1e6', maiz_pozolero: '#f1e3b5', pepita: '#7da35a', nuez: '#9a6a3c', ajonjoli: '#e9d6a6' };
function containerMesh(kind, ing, f) {
  const g = new THREE.Group();
  const n = f <= 0 ? 0 : Math.max(1, Math.round(f * 6));
  const pile = (y0, s = 0.26) => { const P = [[-0.18, 0], [0, 0], [0.18, 0], [-0.09, 0.15], [0.09, 0.15], [0, 0.3]]; P.slice(0, n).forEach(([x, dy], i) => sprite(ingTex(ing), s, g, x, y0 + dy, 0.05 + (i % 2) * 0.02)); };
  switch (kind) {
    case 'canasta': {
      const weave = canvasTex(128, 32, (c, w, h) => { c.fillStyle = '#d9a35c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a8702e'; c.lineWidth = 3; for (let y = 4; y < h; y += 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } for (let x = 0; x < w; x += 12) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 3, h); c.stroke(); } });
      weave.repeat.set(3, 1);
      mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.26, 24, 1, true), new THREE.MeshStandardMaterial({ map: weave, roughness: 0.9, side: THREE.DoubleSide }), 0, 0.13, 0, { to: g });
      mesh(new THREE.CircleGeometry(0.28, 24), M('#c99050'), 0, 0.01, 0, { to: g, rx: -Math.PI / 2 });
      mesh(new THREE.TorusGeometry(0.36, 0.03, 8, 28), M('#e9bf7a'), 0, 0.26, 0, { to: g, rx: Math.PI / 2 });
      pile(0.3); break;
    }
    case 'huacal':
      [0.06, 0.18, 0.3].forEach((y) => { mesh(new THREE.BoxGeometry(0.72, 0.08, 0.04), M('#c98b4f'), 0, y, 0.22, { to: g }); mesh(new THREE.BoxGeometry(0.72, 0.08, 0.04), M('#c98b4f'), 0, y, -0.22, { to: g }); });
      [-0.34, 0.34].forEach((x) => mesh(new THREE.BoxGeometry(0.05, 0.36, 0.48), M('#8a5a2e'), x, 0.18, 0, { to: g }));
      mesh(new THREE.BoxGeometry(0.7, 0.03, 0.46), M('#a8702e'), 0, 0.02, 0, { to: g });
      pile(0.36); break;
    case 'costal': {
      const hh = 0.3 + 0.45 * Math.max(0.12, f);
      mesh(lathe([[0, 0], [0.3, 0.01], [0.36, hh * 0.35], [0.33, hh * 0.85], [0.26, hh], [0, hh]]), M('#c9a26a', { roughness: 0.95 }), 0, 0, 0, { to: g });
      mesh(new THREE.CircleGeometry(0.26, 24), M(FILL[ing] || '#d9b36a', { roughness: 0.9 }), 0, hh + 0.005, 0, { to: g, rx: -Math.PI / 2 });
      mesh(new THREE.TorusGeometry(0.27, 0.025, 6, 24), M('#a8803e'), 0, hh - 0.02, 0, { to: g, rx: Math.PI / 2 });
      sprite(ingTex(ing), 0.26, g, 0, hh * 0.45, 0.38); break;
    }
    case 'frasco': {
      const fh = 0.5 * Math.max(0, Math.min(1, f));
      mesh(lathe([[0, 0], [0.24, 0], [0.26, 0.06], [0.26, 0.5], [0.2, 0.58], [0.18, 0.62]]), glass({ opacity: 0.3 }), 0, 0, 0, { to: g });
      if (fh > 0) mesh(new THREE.CylinderGeometry(0.235, 0.235, fh, 24), M(FILL[ing] || '#c8623a', { roughness: 0.5 }), 0, fh / 2 + 0.01, 0, { to: g });
      mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 24), M('#e4007c'), 0, 0.66, 0, { to: g });
      sprite(ingTex(ing), 0.24, g, 0, 0.3, 0.3); break;
    }
    default: // charola del refri
      mesh(RB(0.8, 0.08, 0.46, 0.02), M('#7f8ca3', { metalness: 0.5, roughness: 0.3 }), 0, 0.04, 0, { to: g });
      mesh(RB(0.72, 0.02, 0.38, 0.01), M('#e9f0f8', { roughness: 0.4 }), 0, 0.09, 0, { to: g });
      pile(0.2, 0.3);
  }
  return g;
}

// rows: filas del inventario · slots: botones HTML (etiqueta + detalle) del mismo orden · cold(row) dice si va al refri.
export function bodegaStage(rows, slots, { cold, refriLvl = 0 }) {
  const wrap = document.createElement('div'); wrap.className = 'bd3';
  const tags = document.createElement('div'); tags.className = 'bd3-tags';
  const dry = [], frio = [];
  rows.forEach((r, i) => (cold(r) ? frio : dry).push(i));
  const PER = 4, DRY_ROWS = Math.max(1, Math.ceil(dry.length / PER)), COLD_ROWS = Math.max(1, Math.ceil(frio.length / 2));
  const SH = 1.15, AH = DRY_ROWS * SH + 0.5, RH = Math.max(AH + 0.3, COLD_ROWS * 1.0 + 1.0);
  const items = [];
  const canvas = live(720, 380, (scene, cam) => {
    scene.background = new THREE.Color('#f4e6cc');
    studio(scene);
    const fill = new THREE.PointLight('#fff1d6', 6, 20); fill.position.set(-2, 3, 5); scene.add(fill);
    // Pared de azulejo y piso
    const wallT = canvasTex(256, 256, (c, w) => { c.fillStyle = '#fbf3e2'; c.fillRect(0, 0, w, w); c.strokeStyle = '#e3d3b4'; c.lineWidth = 3; for (let x = 0; x <= w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, w); c.stroke(); c.beginPath(); c.moveTo(0, x); c.lineTo(w, x); c.stroke(); } c.fillStyle = '#6f93d6'; for (let x = 32; x < w; x += 64) for (let y = 32; y < w; y += 64) { c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); } });
    wallT.repeat.set(8, 3);
    mesh(new THREE.PlaneGeometry(24, 9), new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.6 }), 0, 4, -0.8, { to: scene });
    mesh(new THREE.PlaneGeometry(24, 6), M('#b5562a', { roughness: 0.8 }), 0, 0, 2, { to: scene, rx: -Math.PI / 2 });
    // ── Alacena de madera con puertas abiertas
    const wood = M('#8a5a2b', { roughness: 0.6 }), woodD = M('#6b3e1f', { roughness: 0.7 });
    const AW = 4.6, ax = -1.6;
    mesh(new THREE.BoxGeometry(AW, AH, 0.1), woodD, ax, AH / 2 + 0.15, -0.5, { to: scene });
    [-1, 1].forEach((sx) => mesh(new THREE.BoxGeometry(0.14, AH + 0.3, 1.0), wood, ax + sx * (AW / 2), AH / 2 + 0.15, 0, { to: scene }));
    mesh(new THREE.BoxGeometry(AW + 0.4, 0.18, 1.1), wood, ax, AH + 0.38, 0, { to: scene });
    const crownT = canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#6b3e1f'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2c14e'; c.font = '900 40px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ALACENA', w / 2, h / 2 + 2); });
    mesh(new THREE.PlaneGeometry(2.2, 0.32), new THREE.MeshStandardMaterial({ map: crownT }), ax, AH + 0.6, 0.3, { to: scene });
    mesh(RB(2.4, 0.42, 0.12, 0.04), wood, ax, AH + 0.6, 0.22, { to: scene });
    for (let r = 0; r <= DRY_ROWS; r++) mesh(new THREE.BoxGeometry(AW - 0.1, 0.08, 1.0), wood, ax, 0.15 + r * SH, 0, { to: scene });
    mesh(new THREE.BoxGeometry(AW, 0.3, 1.0), woodD, ax, 0.0, 0, { to: scene });
    [-1, 1].forEach((sx) => {
      const d = new THREE.Group(); d.position.set(ax + sx * (AW / 2 + 0.05), AH / 2 + 0.15, 0.5); d.rotation.y = sx * 2.55; scene.add(d);
      mesh(RB(AW / 2 - 0.1, AH + 0.2, 0.08, 0.03), wood, -sx * (AW / 4 - 0.05), 0, 0, { to: d });
      mesh(RB(AW / 2 - 0.6, AH - 0.5, 0.04, 0.02), M('#1f4fa8', { roughness: 0.6 }), -sx * (AW / 4 - 0.05), 0, 0.05, { to: d });
      mesh(new THREE.CircleGeometry(0.22, 6), M('#f2c14e'), -sx * (AW / 4 - 0.05), 0, 0.08, { to: d });
    });
    // ── Refri con la puerta abierta y luz fría adentro
    const RW = 2.4, rx2 = 4.1;
    const white = M('#eef6fb', { roughness: 0.25 });
    // Gabinete abierto al frente (fondo, costados, techo y piso) para que se vea lo de adentro.
    mesh(RB(RW, RH, 0.12, 0.05), white, rx2, RH / 2, -0.64, { to: scene });
    [-1, 1].forEach((sx) => mesh(RB(0.14, RH, 1.1, 0.05), white, rx2 + sx * (RW / 2 - 0.07), RH / 2, -0.15, { to: scene }));
    mesh(RB(RW, 0.2, 1.1, 0.05), white, rx2, RH - 0.1, -0.15, { to: scene });
    mesh(RB(RW, 0.3, 1.1, 0.05), white, rx2, 0.15, -0.15, { to: scene });
    mesh(new THREE.PlaneGeometry(RW - 0.3, RH - 0.5), glow('#d6f1ff', 0.35), rx2, RH / 2, -0.57, { to: scene });
    const coldLight = new THREE.PointLight('#bfe8ff', 4, 4); coldLight.position.set(rx2, RH - 0.5, 0.8); scene.add(coldLight);
    for (let r = 0; r <= COLD_ROWS; r++) mesh(RB(RW - 0.3, 0.04, 0.9, 0.01), glass({ opacity: 0.45 }), rx2, 0.35 + r * 1.0, 0.0, { to: scene });
    const door = new THREE.Group(); door.position.set(rx2 + RW / 2, RH / 2, 0.42); door.rotation.y = 1.9; scene.add(door);
    mesh(RB(RW, RH, 0.16, 0.14), white, RW / 2, 0, -0.05, { to: door });
    mesh(RB(0.08, 0.9, 0.08, 0.03), M('#c9d0dc', { metalness: 0.8, roughness: 0.2 }), RW - 0.2, 0.3, 0.1, { to: door });
    const panelT = canvasTex(256, 96, (c, w, h) => { c.fillStyle = '#1f4fa8'; c.fillRect(0, 0, w, h); c.fillStyle = '#7fd1ff'; c.font = '900 46px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`❄ ${4 - Math.min(3, refriLvl)}°C`, w / 2, h / 2 - 8); c.font = '800 22px Nunito, sans-serif'; c.fillStyle = '#fff'; c.fillText(`Refri nivel ${refriLvl}`, w / 2, h - 18); });
    mesh(new THREE.PlaneGeometry(0.9, 0.34), new THREE.MeshStandardMaterial({ map: panelT }), rx2 - 0.5, RH - 0.1, 0.42, { to: scene });
    // Escarcha: puntitos que flotan en el refri
    const frost = [];
    for (let i = 0; i < 26; i++) { const sp = sprite(canvasTex(16, 16, (c) => { const g2 = c.createRadialGradient(8, 8, 0, 8, 8, 8); g2.addColorStop(0, 'rgba(255,255,255,1)'); g2.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g2; c.fillRect(0, 0, 16, 16); }), 0.08, scene, rx2 - 1 + Math.random() * 2, Math.random() * RH, 0.5); frost.push(sp); }
    // Insumos en su lugar
    dry.forEach((ri, j) => {
      const r = rows[ri], col = j % PER, row = Math.floor(j / PER);
      const f = r.stock ? (r.need ? Math.min(1, r.stock / r.need) : 1) : 0;
      const m = containerMesh(KIND[r.info.cat] || 'huacal', r.ing, f);
      m.position.set(ax - AW / 2 + 0.6 + col * ((AW - 1.2) / (PER - 1)), 0.19 + (DRY_ROWS - 1 - row) * SH, 0.05);
      m.scale.setScalar(1.3); scene.add(m); items.push({ m, ri, y0: m.position.y });
    });
    frio.forEach((ri, j) => {
      const r = rows[ri], col = j % 2, row = Math.floor(j / 2);
      const f = r.stock ? (r.need ? Math.min(1, r.stock / r.need) : 1) : 0;
      const m = containerMesh('charola', r.ing, f);
      m.position.set(rx2 - 0.55 + col * 1.1, 0.38 + (COLD_ROWS - 1 - row) * 1.0, 0.05);
      m.scale.setScalar(1.15); scene.add(m); items.push({ m, ri, y0: m.position.y });
    });
    items.forEach((it) => { if (!rows[it.ri].stock) it.m.traverse((o) => { if (o.material && !o.isSprite) { o.material = o.material.clone(); o.material.color?.multiplyScalar(0.55); } if (o.isSprite) o.material.opacity = 0.3; }); });
    const midY = Math.max(AH, RH) / 2;
    const fitCam = () => { cam.fov = 26; const span = 12.2; const dist = (span / 2) / Math.tan((cam.fov * Math.PI) / 360) / cam.aspect * 1.02; const dy = Math.max(AH, RH) + 1.4; cam.userData.dist = Math.max(dist, (dy / 2) / Math.tan((cam.fov * Math.PI) / 360)); };
    let mx = 0, my = 0;
    wrap.addEventListener('pointermove', (e) => { const b = wrap.getBoundingClientRect(); mx = (e.clientX - b.left) / b.width - 0.5; my = (e.clientY - b.top) / b.height - 0.5; });
    wrap.addEventListener('pointerleave', () => { mx = my = 0; });
    const v = new THREE.Vector3();
    const tick = (t, dt) => {
      const dist = cam.userData.dist || 14;
      cam.position.x += ((1.3 + mx * 1.4) - cam.position.x) * Math.min(1, dt * 4);
      cam.position.y += ((midY + 0.9 - my * 0.8) - cam.position.y) * Math.min(1, dt * 4);
      cam.position.z = dist; cam.lookAt(1.3, midY + 0.2, 0);
      frost.forEach((f, i) => { f.position.y += dt * (0.12 + (i % 3) * 0.05); f.position.x += Math.sin(t + i) * dt * 0.05; if (f.position.y > RH) f.position.y = 0.2; });
      // Lo que se acaba late; al pasar el mouse por su etiqueta se levanta.
      const W2 = wrap.clientWidth, H2 = wrap.clientHeight;
      items.forEach((it) => {
        const r = rows[it.ri], el = slots[it.ri];
        const hot = el.matches(':hover') || el.classList.contains('open');
        const low = r.st !== 'OK' && r.stock;
        it.m.position.y += ((it.y0 + (hot ? 0.18 : 0) + (low ? Math.abs(Math.sin(t * 5)) * 0.05 : 0)) - it.m.position.y) * Math.min(1, dt * 10);
        it.m.rotation.y = hot ? Math.sin(t * 3) * 0.25 : 0;
        v.set(it.m.position.x, it.y0 - 0.02, it.m.position.z + 0.5).project(cam);
        el.style.left = `${((v.x + 1) / 2) * W2}px`; el.style.top = `${((1 - v.y) / 2) * H2}px`;
      });
    };
    tick.resize = fitCam;
    return tick;
  });
  slots.forEach((s) => tags.append(s));
  wrap.append(canvas, tags);
  return wrap;
}

// ───────────────────────── Versión B: la fonda por dentro (todo el panel en una escena) ─────────────────────────
// Casita de muñecas: bodega, cocina, oficina y comedor sin muro de enfrente. Cada parte es un acceso a su sección
// (marcas flotantes). Las mejoras son muebles: las instaladas se ven sólidas y las que faltan, como fantasmas.
// ── Rendimiento: fusiona las piezas fijas que comparten material en una sola malla (una llamada de dibujo).
// root: el grupo dentro del cual se fusiona (las mallas resultantes quedan en su espacio local, así root puede moverse).
// keep: nodos animados o especiales; nada bajo ellos se toca.
// Materiales lisos (sin textura ni brillo propio) se agrupan aunque tengan distinto color: el color viaja en cada vértice.
const plain = (m) => m.isMeshStandardMaterial && !m.map && !m.transparent && (!m.emissive || m.emissive.getHex() === 0 || !m.emissiveIntensity);
const q = (v) => Math.round(v * 2) / 2;
const matKey = (m) => (plain(m) ? ['vc', q(m.roughness), q(m.metalness), m.side, m.flatShading] : [m.uuid]).join('|');
function mergeInto(root, keep = new Set(), receive = true) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const walk = (o) => {
    if (keep.has(o) || o.userData.anim) return;
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && (!o.material.transparent || o.material.userData.mergeable) && o.visible && o.geometry.attributes.position) {
      const k = matKey(o.material);
      if (!buckets.has(k)) buckets.set(k, { mat: o.material, vc: plain(o.material), list: [], cast: false });
      const bk = buckets.get(k); bk.list.push(o); bk.cast ||= o.castShadow;
    }
    for (const c of o.children) walk(c);
  };
  for (const c of root.children) walk(c);
  const mtx = new THREE.Matrix4();
  for (const { mat, vc, list, cast } of buckets.values()) {
    if (list.length < 2) continue;
    let n = 0; const parts = list.map((o) => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); mtx.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(mtx); n += g.attributes.position.count; return [g, o.material.color]; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = vc ? new Float32Array(n * 3) : null;
    let off = 0;
    for (const [g, c] of parts) {
      const cnt = g.attributes.position.count; pos.set(g.attributes.position.array, off * 3);
      if (g.attributes.normal) nor.set(g.attributes.normal.array, off * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, off * 2);
      if (col) for (let i = 0; i < cnt; i++) { col[(off + i) * 3] = c.r; col[(off + i) * 3 + 1] = c.g; col[(off + i) * 3 + 2] = c.b; }
      off += cnt; g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    const m2 = vc ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: mat.roughness, metalness: mat.metalness, side: mat.side, flatShading: mat.flatShading }) : mat;
    const mm = new THREE.Mesh(geo, m2); mm.castShadow = cast; mm.receiveShadow = receive; mm.matrixAutoUpdate = false; root.add(mm);
    for (const o of list) o.parent?.remove(o);
  }
}
let hubBack = null;
const hubShots = {}; // fotos de la fonda: '__all' la vista completa; por sección, el acercamiento al entrar
export const hubShot = (id) => hubShots[id] || null;
let enterFx = false;
export const setHubBack = (id) => { hubBack = id; };
export const takeEnterFx = () => { const v = enterFx; enterFx = false; return v; }; // marca de la que venimos: la escena arranca cerca de ahí y se aleja
// Mariachi: traje de charro negro con botonadura de plata, moño rojo, sombrero grande y su instrumento.
function mariachi(inst, skin) {
  const g = new THREE.Group();
  const suit = M('#14161f', { roughness: 0.6 }), silver = M('#d9dde6', { metalness: 0.9, roughness: 0.25 }), sk = M(skin, { roughness: 0.5 });
  const legs = [-0.09, 0.09].map((x) => { const hp = new THREE.Group(); hp.position.set(x, 0.42, 0); g.add(hp); mesh(new THREE.CapsuleGeometry(0.07, 0.27, 2, 6), suit, 0, -0.2, 0, { to: hp }); for (let k = 0; k < 4; k++) mesh(new THREE.SphereGeometry(0.014, 4, 3), silver, x > 0 ? 0.07 : -0.07, -0.05 - k * 0.08, 0, { to: hp }); mesh(RB(0.12, 0.07, 0.2, 0.02), M('#1a0f08'), 0, -0.38, 0.04, { to: hp }); return hp; });
  mesh(new THREE.CapsuleGeometry(0.21, 0.28, 3, 10), suit, 0, 0.72, 0, { to: g });
  mesh(new THREE.BoxGeometry(0.16, 0.26, 0.02), M('#fff6e6'), 0, 0.78, 0.2, { to: g });
  [-0.04, 0.04].forEach((x) => mesh(new THREE.SphereGeometry(0.05, 8, 6), M('#d62839'), x, 0.9, 0.22, { to: g, s: [1.4, 1, 1] }));
  [-0.15, 0.15].forEach((x) => { for (let k = 0; k < 3; k++) mesh(new THREE.SphereGeometry(0.016, 4, 3), silver, x, 0.85 - k * 0.09, 0.19, { to: g }); });
  const arms = [-1, 1].map((sx) => { const a = new THREE.Group(); a.position.set(sx * 0.26, 0.9, 0); g.add(a); mesh(new THREE.CapsuleGeometry(0.06, 0.26, 2, 6), suit, 0, -0.17, 0, { to: a }); mesh(new THREE.SphereGeometry(0.06, 6, 4), sk, 0, -0.34, 0, { to: a }); return a; });
  const head = new THREE.Group(); head.position.y = 1.18; g.add(head);
  mesh(new THREE.SphereGeometry(0.2, 14, 10), sk, 0, 0, 0, { to: head });
  faceOn(head, 0, skin, '#1c1410', { mustache: true });
  mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.03, 18), suit, 0, 0.19, 0, { to: head });
  mesh(new THREE.TorusGeometry(0.53, 0.025, 6, 18), silver, 0, 0.21, 0, { to: head, rx: Math.PI / 2 });
  mesh(new THREE.TorusGeometry(0.36, 0.02, 4, 16), M('#e9b949', { metalness: 0.8, roughness: 0.3 }), 0, 0.21, 0, { to: head, rx: Math.PI / 2 });
  mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.28, 18), suit, 0, 0.34, 0, { to: head });
  mesh(new THREE.TorusGeometry(0.19, 0.018, 4, 12), silver, 0, 0.23, 0, { to: head, rx: Math.PI / 2 });
  const ins = new THREE.Group(); g.add(ins);
  const wood = M('#a0582a', { roughness: 0.45 }), dark = M('#3a1f10');
  if (inst === 'guitarron' || inst === 'guitarra') {
    ins.position.set(0, 0.72, 0.28); ins.rotation.z = -0.5; ins.scale.setScalar(inst === 'guitarron' ? 1.35 : 0.85);
    mesh(RB(0.42, 0.5, 0.14, 0.12), wood, 0, 0, 0, { to: ins }); mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 14), dark, 0, 0.05, 0.075, { to: ins, rx: Math.PI / 2 });
    mesh(new THREE.BoxGeometry(0.06, 0.42, 0.04), dark, 0, 0.45, 0, { to: ins });
    arms[0].rotation.set(-0.9, 0, -0.5); arms[1].rotation.set(-1.1, 0, 0.6);
  } else if (inst === 'violin') {
    ins.position.set(-0.16, 1.02, 0.2); ins.rotation.set(0.2, 0.3, 1.2); ins.scale.setScalar(0.55);
    mesh(RB(0.3, 0.46, 0.1, 0.1), wood, 0, 0, 0, { to: ins }); mesh(new THREE.BoxGeometry(0.05, 0.3, 0.04), dark, 0, 0.36, 0, { to: ins });
    ins.userData.bow = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.62, 4), M('#e9d6a6'), 0.26, 0.98, 0.3, { to: g, rz: 1.3 });
    arms[0].rotation.set(-1.6, 0, -0.6); arms[1].rotation.set(-1.2, 0, 0.9);
  } else {
    ins.position.set(0, 1.12, 0.34); ins.rotation.x = Math.PI / 2 - 0.2;
    const gold = M('#e9b949', { metalness: 0.85, roughness: 0.25, side: THREE.DoubleSide });
    mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 10), gold, 0, 0, 0, { to: ins }); mesh(new THREE.ConeGeometry(0.09, 0.14, 16, 1, true), gold, 0, 0.24, 0, { to: ins });
    arms[0].rotation.set(-1.4, 0, -0.35); arms[1].rotation.set(-1.4, 0, 0.35);
  }
  return { g, legs, arms, head, ins, inst };
}
function trophyCase(to) {
  const g = new THREE.Group(); to.add(g);
  mesh(RB(1.1, 1.9, 0.45, 0.04), M('#6b3e1f'), 0, 0.95, 0, { to: g });
  const gold = M('#e9b949', { metalness: 0.85, roughness: 0.25 });
  [0.55, 1.15, 1.7].forEach((y, row) => { mesh(new THREE.BoxGeometry(1.0, 0.04, 0.4), M('#8a5a2b'), 0, y - 0.18, 0.05, { to: g }); [-0.3, 0, 0.3].forEach((x, k) => { if ((row + k) % 3 === 2) { mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 16), M('#e4007c'), x, y - 0.03, 0.2, { to: g, rx: Math.PI / 2 }); return; } mesh(lathe([[0, 0], [0.07, 0], [0.07, 0.03], [0.02, 0.05], [0.02, 0.12], [0.09, 0.16], [0.1, 0.28], [0, 0.26]]), gold, x, y - 0.16, 0.08, { to: g }); }); });
  mesh(new THREE.BoxGeometry(0.98, 1.72, 0.02), glass({ opacity: 0.15 }), 0, 0.98, 0.23, { to: g });
  return g;
}
function signpost(to) {
  const g = new THREE.Group(); to.add(g);
  mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 10), M('#5a3a1c'), 0, 1.1, 0, { to: g });
  [['CDMX', '#2fa84f', 1.85, 0.5], ['OAXACA', '#e4007c', 1.5, -0.4], ['MAPA', '#1f4fa8', 1.15, 0.2]].forEach(([t, c, y, ry]) => {
    const tex = canvasTex(256, 64, (cx, w, h) => { cx.fillStyle = c; cx.fillRect(0, 0, w, h); cx.fillStyle = '#fff'; cx.font = '900 38px Nunito, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(`${t} ➜`, w / 2, h / 2 + 2); });
    const a = new THREE.Group(); a.position.y = y; a.rotation.y = ry; g.add(a);
    const face = new THREE.MeshStandardMaterial({ map: tex });
    mesh(new THREE.BoxGeometry(0.95, 0.24, 0.04), [M(c), M(c), M(c), M(c), face, face], 0.42, 0, 0, { to: a });
  });
  return g;
}
// ── Decoración: lugares fijos del lobby [x, y, z, giro] y cómo se ve cada adorno.
const DECOR_AT = {
  'pared-a': [-7.05, 1.9, 2.4, Math.PI / 2], // pared izquierda, junto a las mesas
  'pared-b': [-7.05, 1.9, -0.6, Math.PI / 2], // pared izquierda, junto a la cocina
  'piso-a': [-6.35, 0, 3.85, 0.6], // esquina de adelante a la izquierda
  'piso-b': [6.5, 0, -0.45, -Math.PI / 2, 0.75], // a la derecha, entre la vitrina y la rockola
  'calle-a': [-7.4, 0, 5.75, 0.3], // banqueta a la izquierda
  'calle-b': [6.9, 0, 5.1, -0.3], // banqueta a la derecha
  'cocina-a': [1.2, 1.45, -4.5, 0, 1.1], // repisa en la pared del fondo, a la derecha de la campana
  'cocina-b': [2.6, 1.45, -4.5, 0, 1.1], // repisa bajo la ventana, junto al calendario
};
// Repisa de madera para los adornos de cocina (se cuelga en la pared; lo de encima va en y = 0.04).
const shelf = (g, w = 1.0) => {
  mesh(RB(w, 0.06, 0.34, 0.015), M('#a8703e'), 0, 0, 0.17, { to: g });
  [-1, 1].forEach((s) => mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), M('#5a3a1c'), s * (w / 2 - 0.12), -0.12, 0.06, { to: g, rx: 0.6 }));
};
const clay = (c = '#c4622d') => M(c, { roughness: 0.85 });
const frameOn = (g, w, h, tex, wood = '#6b3e1f') => {
  mesh(RB(w + 0.14, h + 0.14, 0.06, 0.02), M(wood), 0, 0, 0, { to: g });
  mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), 0, 0, 0.035, { to: g });
};
const DECOR3D = {
  loteria(g) {
    const names = [['EL SOL', '#f2c14e'], ['LA LUNA', '#7fb2ff'], ['EL CORAZÓN', '#e4007c'], ['LA SIRENA', '#2fa84f']];
    const tex = canvasTex(512, 300, (c, w, h) => { c.fillStyle = '#f7f0e1'; c.fillRect(0, 0, w, h);
      names.forEach(([n, col], i) => { const x = 14 + i * 124; c.fillStyle = '#fff'; c.fillRect(x, 16, 112, 268); c.strokeStyle = '#0d1a40'; c.lineWidth = 4; c.strokeRect(x, 16, 112, 268);
        c.fillStyle = col; c.beginPath(); c.arc(x + 56, 130, 38, 0, 7); c.fill(); c.fillStyle = '#0d1a40'; c.font = '900 18px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText(n, x + 56, 258); c.font = '800 20px Nunito, sans-serif'; c.fillText(String(i * 7 + 1), x + 18, 42); }); });
    frameOn(g, 1.7, 1.0, tex);
  },
  hojalata(g) {
    const gold = M('#e9b949', { metalness: 0.85, roughness: 0.3 });
    mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 24), gold, 0, 0, 0.03, { to: g, rx: Math.PI / 2 });
    mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 24), M('#e4007c', { metalness: 0.4, roughness: 0.4 }), 0, 0, 0.06, { to: g, rx: Math.PI / 2 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; mesh(new THREE.ConeGeometry(0.09, i % 2 ? 0.32 : 0.46, 4), gold, Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0.02, { to: g, rz: a - Math.PI / 2 }); }
  },
  talavera(g) {
    const tex = canvasTex(256, 192, (c, w, h) => { for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) { const X = x * 64, Y = y * 64; c.fillStyle = '#f7f0e1'; c.fillRect(X, Y, 64, 64); c.fillStyle = (x + y) % 2 ? '#1f4fa8' : '#e4007c'; c.beginPath(); c.arc(X + 32, Y + 32, 18, 0, 7); c.fill(); c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(X + 32, Y + 32, 7, 0, 7); c.fill(); c.strokeStyle = '#1f4fa8'; c.lineWidth = 3; c.strokeRect(X + 2, Y + 2, 60, 60); for (const [dx, dy] of [[4, 4], [60, 4], [4, 60], [60, 60]]) { c.fillStyle = '#2fa84f'; c.beginPath(); c.arc(X + dx, Y + dy, 6, 0, 7); c.fill(); } } });
    frameOn(g, 2.0, 1.5, tex, '#1f4fa8');
  },
  nopal(g) {
    mesh(lathe([[0, 0], [0.26, 0], [0.32, 0.4], [0.34, 0.44], [0, 0.44]]), M('#c4622d'), 0, 0, 0, { to: g });
    mesh(new THREE.TorusGeometry(0.31, 0.03, 6, 20), M('#1f4fa8'), 0, 0.3, 0, { to: g, rx: Math.PI / 2 });
    const green = M('#4f9a3a', { roughness: 0.8 });
    [[0, 0.75, 0, 0, 0.5], [-0.22, 1.1, 0, 0.5, 0.36], [0.2, 1.15, 0.02, -0.45, 0.38], [0.05, 1.45, 0, 0.1, 0.3]].forEach(([x, y, z, rz, sz]) => { const p = mesh(new THREE.SphereGeometry(1, 14, 10), green, x, y, z, { to: g, rz }); p.scale.set(sz * 0.55, sz, 0.08); });
    mesh(new THREE.SphereGeometry(0.06, 8, 6), M('#e4007c'), 0.05, 1.74, 0, { to: g });
  },
  guacamaya(g) {
    mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.5, 8), M('#6b3e1f'), 0, 0.75, 0, { to: g });
    mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.06, 16), M('#6b3e1f'), 0, 0.03, 0, { to: g });
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), M('#8a5a2b'), 0, 1.5, 0, { to: g, rz: Math.PI / 2 });
    const bird = new THREE.Group(); bird.position.set(0.05, 1.53, 0); g.add(bird);
    const red = M('#d62839', { roughness: 0.5 });
    mesh(new THREE.CapsuleGeometry(0.1, 0.18, 4, 10), red, 0, 0.18, 0, { to: bird, rz: -0.25 });
    mesh(new THREE.SphereGeometry(0.09, 12, 10), red, 0.06, 0.38, 0, { to: bird });
    mesh(new THREE.ConeGeometry(0.035, 0.09, 8), M('#f2e6c8'), 0.14, 0.36, 0, { to: bird, rz: -1.9 });
    [-1, 1].forEach((sd) => { mesh(new THREE.SphereGeometry(0.018, 6, 4), M(INK), 0.1, 0.41, sd * 0.06, { to: bird }); const w = mesh(new THREE.SphereGeometry(1, 10, 8), M(sd > 0 ? '#1f4fa8' : '#f2c14e'), -0.02, 0.17, sd * 0.1, { to: bird, rz: -0.3 }); w.scale.set(0.06, 0.16, 0.03); });
    const tail = mesh(new THREE.BoxGeometry(0.05, 0.42, 0.04), M('#1f4fa8'), -0.08, -0.08, 0, { to: bird, rz: 0.25 });
    void tail;
    bird.userData.tick = (t) => { bird.rotation.z = Math.sin(t * 1.3) * 0.06; bird.position.y = 1.53 + Math.max(0, Math.sin(t * 2.1)) * 0.015; };
    return bird;
  },
  fuente(g) {
    const tile = canvasTex(128, 64, (c, w, h) => { c.fillStyle = '#f7f0e1'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { c.fillStyle = '#1f4fa8'; c.beginPath(); c.arc(x + 16, 32, 11, 0, 7); c.fill(); c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(x + 16, 32, 4, 0, 7); c.fill(); } });
    tile.wrapS = THREE.RepeatWrapping; tile.repeat.set(4, 1);
    const tm = new THREE.MeshStandardMaterial({ map: tile, roughness: 0.4 });
    mesh(new THREE.CylinderGeometry(0.7, 0.75, 0.45, 28, 1, true), tm, 0, 0.22, 0, { to: g });
    mesh(new THREE.TorusGeometry(0.71, 0.05, 6, 28), M('#f7f0e1'), 0, 0.45, 0, { to: g, rx: Math.PI / 2 });
    mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.04, 28), M('#5fb8e6', { roughness: 0.1, metalness: 0.2 }), 0, 0.38, 0, { to: g });
    mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.7, 10), tm, 0, 0.7, 0, { to: g });
    mesh(new THREE.CylinderGeometry(0.3, 0.1, 0.12, 20), tm, 0, 1.06, 0, { to: g });
    const water = mesh(new THREE.ConeGeometry(0.28, 0.5, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#bfe8ff', transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }), 0, 0.82, 0, { to: g, rx: Math.PI });
    water.userData.tick = (t) => { water.scale.set(1 + Math.sin(t * 6) * 0.04, 1, 1 + Math.cos(t * 6) * 0.04); };
    return water;
  },
  sombrilla(g) {
    mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 20), M('#f7f0e1'), 0, 0.72, 0, { to: g });
    mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.1, 8), M('#c9d0dc', { metalness: 0.6, roughness: 0.3 }), 0, 1.05, 0, { to: g });
    mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.05, 12), M('#5a3a1c'), 0, 0.03, 0, { to: g });
    const st = canvasTex(256, 32, (c, w, h) => { const cols = ['#e4007c', '#f2c14e', '#2fa84f', '#1fb5c9']; for (let i = 0; i < 8; i++) { c.fillStyle = cols[i % 4]; c.fillRect(i * 32, 0, 32, h); } });
    mesh(new THREE.ConeGeometry(1.1, 0.5, 16, 1, true), new THREE.MeshStandardMaterial({ map: st, side: THREE.DoubleSide, roughness: 0.8 }), 0, 2.0, 0, { to: g });
    [[-0.6, 0.3], [0.6, -0.2]].forEach(([x, z]) => { mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 14), M('#e4007c'), x, 0.45, z, { to: g }); mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.43, 6), M('#5a3a1c'), x, 0.22, z, { to: g }); });
  },
  farolitos(g) {
    [-0.9, 0.9].forEach((x) => mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.4, 8), M('#5a3a1c'), x, 1.2, 0, { to: g }));
    mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.8, 4), M(INK), 0, 2.3, 0, { to: g, rz: Math.PI / 2 });
    ['#e4007c', '#f2c14e', '#2fa84f', '#f28c28', '#1fb5c9'].forEach((c, i) => { const x = -0.72 + i * 0.36, y = 2.26 - Math.sin(((i + 0.5) / 5) * Math.PI) * 0.12;
      mesh(new THREE.SphereGeometry(0.14, 12, 10), glow(c, 0.5), x, y - 0.12, 0, { to: g }).scale.y = 1.2; });
  },
  reloj(g) {
    mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 32), M('#c8102e'), 0, 0, 0.04, { to: g, rx: Math.PI / 2 });
    const face = canvasTex(256, 256, (c, w) => { c.fillStyle = '#fffdf6'; c.beginPath(); c.arc(128, 128, 128, 0, 7); c.fill(); c.fillStyle = '#0d1a40'; c.font = '900 34px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; c.fillText(String(i), 128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); } });
    mesh(new THREE.CircleGeometry(0.36, 32), new THREE.MeshStandardMaterial({ map: face, roughness: 0.5 }), 0, 0, 0.085, { to: g });
    const hand = (len, w, rz) => mesh(new THREE.BoxGeometry(w, len, 0.015), M(INK), Math.sin(-rz) * len / 2, Math.cos(rz) * len / 2, 0.1, { to: g, rz });
    hand(0.22, 0.03, -0.9); const big = hand(0.3, 0.02, 0);
    big.userData.tick = (t) => { const a = -t * 0.4; big.rotation.z = a; big.position.set(Math.sin(-a) * 0.15, Math.cos(a) * 0.15, 0.1); };
    const cock = new THREE.Group(); cock.position.set(0, 0.5, 0.04); g.add(cock);
    mesh(new THREE.SphereGeometry(0.1, 12, 10), M('#f2c14e'), 0, 0, 0, { to: cock, s: [1.3, 1, 0.6] });
    mesh(new THREE.SphereGeometry(0.06, 10, 8), M('#f2c14e'), 0.1, 0.09, 0, { to: cock });
    mesh(new THREE.ConeGeometry(0.04, 0.08, 6), M('#c8102e'), 0.1, 0.17, 0, { to: cock });
    mesh(new THREE.ConeGeometry(0.07, 0.16, 6), M('#2fa84f'), -0.14, 0.05, 0, { to: cock, rz: 0.9 });
    return big;
  },
  pizarron(g) {
    const tex = canvasTex(512, 340, (c, w, h) => { c.fillStyle = '#1d3b2c'; c.fillRect(0, 0, w, h); c.fillStyle = '#f7f0e1'; c.font = '900 46px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('RECETAS', w / 2, 62);
      c.font = '700 26px Nunito, sans-serif'; c.textAlign = 'left'; ['• Mole: 26 ingredientes', '• Salsa: tatemar primero', '• Tortilla: 3 vueltas', '• ¡Con cariño!'].forEach((t, i) => c.fillText(t, 40, 128 + i * 52));
      c.strokeStyle = '#f2c14e'; c.lineWidth = 3; c.beginPath(); c.moveTo(150, 80); c.lineTo(362, 80); c.stroke(); });
    frameOn(g, 1.6, 1.05, tex, '#8a5a2b');
    mesh(new THREE.BoxGeometry(1.5, 0.04, 0.1), M('#8a5a2b'), 0, -0.6, 0.05, { to: g });
    mesh(new THREE.BoxGeometry(0.12, 0.03, 0.03), M('#fffdf6'), 0.4, -0.57, 0.07, { to: g });
  },
  ristra(g) {
    mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.5, 4), M('#d9c49a'), 0, 0, 0.08, { to: g });
    mesh(new THREE.TorusGeometry(0.08, 0.015, 6, 12), M('#d9c49a'), 0, 0.78, 0.06, { to: g });
    for (let i = 0; i < 16; i++) { const a = i * 2.1, y = 0.6 - i * 0.08; mesh(new THREE.ConeGeometry(0.06, 0.32, 8), M(i % 5 ? '#8f1414' : '#b81d1d', { roughness: 0.45 }), Math.cos(a) * 0.1, y, 0.12 + Math.sin(a) * 0.06, { to: g, rx: Math.PI + Math.sin(a) * 0.4, rz: Math.cos(a) * 0.5 }); }
    mesh(new THREE.SphereGeometry(0.06, 8, 6), M('#2fa84f'), 0, 0.68, 0.12, { to: g });
  },
  barril(g) {
    mesh(lathe([[0, 0], [0.4, 0], [0.47, 0.35], [0.4, 0.72], [0, 0.72]]), M('#8a5a2b', { roughness: 0.8 }), 0, 0, 0, { to: g });
    [0.08, 0.36, 0.64].forEach((y) => mesh(new THREE.TorusGeometry(y === 0.36 ? 0.47 : 0.42, 0.02, 6, 24), M('#3a3a42', { metalness: 0.6 }), 0, y, 0, { to: g, rx: Math.PI / 2 }));
    [[-0.18, '#fbf3df'], [0.18, '#a8154f']].forEach(([x, col]) => {
      mesh(lathe([[0, 0], [0.13, 0], [0.17, 0.2], [0.15, 0.36], [0.12, 0.4], [0, 0.4]]), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, roughness: 0.05 }), x, 0.72, 0, { to: g });
      mesh(lathe([[0, 0], [0.12, 0], [0.155, 0.18], [0.14, 0.3], [0, 0.3]]), M(col, { roughness: 0.2 }), x, 0.74, 0, { to: g });
    });
    mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 10), M('#e4007c'), 0, 0.75, 0.25, { to: g });
  },
  tinaja(g) {
    [[-0.3, -0.25], [0.3, -0.25], [0, 0.3]].forEach(([x, z]) => mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.32, 6), M('#5a3a1c'), x, 0.16, z, { to: g }));
    mesh(new THREE.TorusGeometry(0.33, 0.04, 6, 20), M('#6b3e1f'), 0, 0.32, 0, { to: g, rx: Math.PI / 2 });
    mesh(lathe([[0, 0], [0.22, 0.02], [0.44, 0.3], [0.42, 0.6], [0.24, 0.82], [0.2, 0.9], [0.26, 0.94], [0, 0.94]], 28), clay(), 0, 0.3, 0, { to: g });
    mesh(new THREE.TorusGeometry(0.44, 0.025, 6, 28), M('#fffdf6'), 0, 0.62, 0, { to: g, rx: Math.PI / 2 });
    mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8), M('#6b3e1f'), 0.2, 1.35, 0, { to: g, rz: 0.6 });
    mesh(new THREE.SphereGeometry(0.1, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), M('#6b3e1f'), 0.3, 1.28, 0, { to: g, rx: Math.PI, rz: 0.6 });
  },
  alebrije(g) {
    const body = new THREE.Group(); body.position.y = 0.55; g.add(body);
    const cols = ['#e4007c', '#1fb5c9', '#f2c14e', '#2fa84f', '#7a3fb5'];
    mesh(new THREE.CapsuleGeometry(0.28, 0.7, 6, 14), M('#f28c28', { roughness: 0.5 }), 0, 0.15, 0, { to: body, rz: Math.PI / 2 });
    for (let i = 0; i < 14; i++) { const a = i * 1.7; mesh(new THREE.SphereGeometry(0.06, 8, 6), M(cols[i % 5]), -0.4 + (i % 7) * 0.13, 0.15 + Math.sin(a) * 0.24, Math.cos(a) * 0.24, { to: body, s: [1, 1, 0.5] }); }
    const head = new THREE.Group(); head.position.set(0.62, 0.4, 0); body.add(head);
    mesh(new THREE.SphereGeometry(0.25, 16, 12), M('#f28c28', { roughness: 0.5 }), 0, 0, 0, { to: head });
    [-1, 1].forEach((s) => { mesh(new THREE.ConeGeometry(0.08, 0.16, 8), M('#e4007c'), -0.05, 0.22, s * 0.14, { to: head });
      mesh(new THREE.SphereGeometry(0.05, 8, 6), M('#fffdf6'), 0.2, 0.06, s * 0.1, { to: head }); mesh(new THREE.SphereGeometry(0.025, 6, 4), M(INK), 0.24, 0.06, s * 0.1, { to: head }); });
    mesh(new THREE.SphereGeometry(0.06, 8, 6), M('#e4007c'), 0.25, -0.04, 0, { to: head });
    [[-0.35, -0.18], [-0.35, 0.18], [0.35, -0.18], [0.35, 0.18]].forEach(([x, z], i) => mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.5, 8), M(cols[i]), x, -0.2, z, { to: body }));
    const tail = mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.7, 8), M('#1fb5c9'), -0.75, 0.4, 0, { to: body, rz: 0.8 });
    tail.userData.tick = (t) => { tail.rotation.z = 0.8 + Math.sin(t * 2) * 0.15; };
    return tail;
  },
  elotes(g) {
    mesh(RB(1.1, 0.6, 0.7, 0.05), M('#f2c14e'), 0, 0.65, 0, { to: g });
    mesh(RB(1.14, 0.08, 0.74, 0.02), M('#c8102e'), 0, 0.96, 0, { to: g });
    [-1, 1].forEach((s) => mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 18), M(INK), s * 0.42, 0.22, 0.36, { to: g }));
    mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), M('#c9d0dc'), -0.75, 0.75, 0, { to: g, rz: Math.PI / 2 });
    for (let i = 0; i < 6; i++) { const e = mesh(new THREE.CapsuleGeometry(0.06, 0.22, 4, 10), M('#f5d33a', { roughness: 0.6 }), -0.35 + i * 0.14, 1.12, -0.1 + (i % 2) * 0.18, { to: g, rx: 0.4 }); e.castShadow = true; mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 4), M('#d9c49a'), -0.35 + i * 0.14, 0.98, -0.16 + (i % 2) * 0.18, { to: g, rx: 0.4 }); }
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 8), M('#c9d0dc'), 0.45, 1.6, -0.25, { to: g });
    const st = canvasTex(128, 16, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fffdf6' : '#2fa84f'; c.fillRect(i * 16, 0, 16, h); } });
    mesh(new THREE.ConeGeometry(0.8, 0.35, 12, 1, true), new THREE.MeshStandardMaterial({ map: st, side: THREE.DoubleSide }), 0.45, 2.3, -0.25, { to: g });
  },
  bici(g) {
    const blk = M('#1f4fa8', { metalness: 0.4, roughness: 0.4 });
    [-0.55, 0.55].forEach((x) => { mesh(new THREE.TorusGeometry(0.32, 0.035, 8, 24), M(INK), x, 0.34, 0, { to: g }); mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.6, 4), M('#c9d0dc'), x, 0.34, 0, { to: g, rx: Math.PI / 2 }); });
    mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8), blk, 0, 0.62, 0, { to: g, rz: Math.PI / 2 });
    mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 8), blk, -0.25, 0.48, 0, { to: g, rz: 0.75 });
    mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 8), blk, 0.5, 0.6, 0, { to: g, rz: -0.25 });
    mesh(RB(0.24, 0.06, 0.12, 0.02), M('#6b3e1f'), -0.42, 0.82, 0, { to: g });
    mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), M(INK), 0.56, 0.88, 0, { to: g, rx: Math.PI / 2 });
    mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.25, 12, 1, true), M('#c49a5a', { side: THREE.DoubleSide }), 0.8, 0.82, 0, { to: g });
    [['#2fa84f', 0], ['#c8102e', 0.1], ['#f28c28', -0.1]].forEach(([c, z], i) => mesh(new THREE.SphereGeometry(0.09, 10, 8), M(c), 0.75 + i * 0.05, 0.95, z, { to: g }));
  },
  picado(g) {
    [-1.0, 1.0].forEach((x) => mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.6, 8), M('#5a3a1c'), x, 1.3, 0, { to: g }));
    const cols = ['#e4007c', '#f2c14e', '#2fa84f', '#1fb5c9', '#7a3fb5', '#f28c28'];
    const flags = [], hold = new THREE.Group(); g.add(hold);
    for (let i = 0; i < 9; i++) { const x = -0.85 + i * 0.21, y = 2.5 - Math.sin(((i + 0.5) / 9) * Math.PI) * 0.18;
      const f = mesh(new THREE.PlaneGeometry(0.18, 0.24), new THREE.MeshStandardMaterial({ color: cols[i % 6], side: THREE.DoubleSide, roughness: 0.8 }), x, y - 0.13, 0, { to: hold }); flags.push(f); }
    hold.userData.tick = (t) => flags.forEach((f, i) => { f.rotation.x = Math.sin(t * 2.2 + i) * 0.25; });
    return hold;
  },
  comal(g) {
    shelf(g, 1.0);
    mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 28), M('#2a2420', { roughness: 0.7 }), -0.1, 0.38, 0.06, { to: g, rx: Math.PI / 2 - 0.15 });
    mesh(new THREE.TorusGeometry(0.34, 0.02, 6, 28), M('#6b3e1f'), -0.1, 0.38, 0.08, { to: g, rx: -0.15 });
    for (let i = 0; i < 3; i++) mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.012, 20), M('#e8d6a8'), 0.32, 0.05 + i * 0.014, 0.18, { to: g });
  },
  molcajete(g) {
    shelf(g, 1.0);
    const st = M('#4a4a52', { roughness: 0.95 });
    mesh(lathe([[0, 0.05], [0.18, 0.06], [0.26, 0.18], [0.27, 0.26], [0.22, 0.26], [0.16, 0.14], [0, 0.12]], 24), st, -0.1, 0.06, 0.18, { to: g });
    [0, 2.1, 4.2].forEach((a) => mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.08, 6), st, -0.1 + Math.cos(a) * 0.14, 0.07, 0.18 + Math.sin(a) * 0.14, { to: g }));
    mesh(new THREE.SphereGeometry(0.11, 12, 10), M('#c8102e', { roughness: 0.5 }), -0.1, 0.26, 0.18, { to: g, s: [1, 0.4, 1] });
    mesh(new THREE.CapsuleGeometry(0.04, 0.16, 4, 8), st, 0.08, 0.32, 0.18, { to: g, rz: -0.8 });
    mesh(new THREE.SphereGeometry(0.06, 8, 6), M('#2fa84f'), 0.3, 0.1, 0.16, { to: g });
    mesh(new THREE.SphereGeometry(0.06, 8, 6), M('#f7f0e1'), 0.38, 0.1, 0.24, { to: g });
  },
  campanita(g) {
    shelf(g, 0.8);
    mesh(new THREE.BoxGeometry(0.04, 0.4, 0.04), M('#5a3a1c'), -0.15, 0.24, 0.1, { to: g });
    mesh(new THREE.BoxGeometry(0.3, 0.04, 0.04), M('#5a3a1c'), -0.02, 0.44, 0.1, { to: g });
    const bell = new THREE.Group(); bell.position.set(0.08, 0.42, 0.1); g.add(bell);
    mesh(lathe([[0, 0], [0.05, -0.02], [0.08, -0.12], [0.12, -0.2], [0, -0.2]], 20), M('#d9a520', { metalness: 0.85, roughness: 0.25 }), 0, 0, 0, { to: bell });
    mesh(new THREE.SphereGeometry(0.025, 8, 6), M('#8a6a10'), 0, -0.2, 0, { to: bell });
    bell.userData.tick = (t) => { bell.rotation.z = Math.sin(t * 9) * 0.25 * Math.max(0, Math.sin(t * 0.7)); };
    mesh(new THREE.BoxGeometry(0.03, 0.14, 0.005), M('#fffdf6'), 0.28, 0.1, 0.18, { to: g, rz: 0.1 });
    return bell;
  },
  alacena(g) {
    mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 8), M('#5a3a1c'), 0, 0.3, 0.12, { to: g, rz: Math.PI / 2 });
    [-0.5, 0, 0.5].forEach((x, i) => { mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 4), M(INK), x, 0.2, 0.12, { to: g });
      const r = [0.16, 0.2, 0.14][i]; mesh(lathe([[0, 0], [r * 0.6, 0], [r, r * 0.6], [r * 0.85, r * 1.2], [r * 0.6, r * 1.3], [0, r * 1.3]], 20), clay(['#c4622d', '#a8502a', '#d4743a'][i]), x, 0.1 - r * 1.3, 0.16, { to: g });
      mesh(new THREE.TorusGeometry(r * 0.88, 0.012, 6, 20), M('#fffdf6'), x, 0.1 - r * 0.6, 0.16, { to: g, rx: Math.PI / 2 }); });
  },
  radio(g) {
    shelf(g, 0.9);
    mesh(RB(0.5, 0.36, 0.24, 0.08), M('#8a5a2b', { roughness: 0.5 }), 0, 0.22, 0.17, { to: g });
    const grill = canvasTex(128, 96, (c, w, h) => { c.fillStyle = '#e8d6a8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a5a2b'; c.lineWidth = 4; for (let x = 8; x < w; x += 12) { c.beginPath(); c.moveTo(x, 6); c.lineTo(x, h - 6); c.stroke(); } });
    mesh(new THREE.PlaneGeometry(0.28, 0.22), new THREE.MeshStandardMaterial({ map: grill }), -0.06, 0.23, 0.295, { to: g });
    [0.06, 0.12].forEach((y) => mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), M('#f2c14e', { metalness: 0.6 }), 0.17, 0.12 + y, 0.3, { to: g, rx: Math.PI / 2 }));
    const note = new THREE.Group(); note.position.set(0.25, 0.5, 0.2); g.add(note);
    mesh(new THREE.SphereGeometry(0.03, 8, 6), M('#e4007c'), 0, 0, 0, { to: note }); mesh(new THREE.BoxGeometry(0.01, 0.09, 0.01), M('#e4007c'), 0.025, 0.045, 0, { to: note });
    note.userData.tick = (t) => { const k = (t * 0.5) % 1; note.position.set(0.25 + k * 0.15, 0.45 + k * 0.35, 0.2); note.scale.setScalar(k < 0.85 ? 1 : (1 - k) * 6.6); };
    return note;
  },
  cazo(g) {
    shelf(g, 1.0);
    mesh(lathe([[0, 0.02], [0.2, 0.03], [0.34, 0.12], [0.4, 0.28], [0.37, 0.29], [0.31, 0.14], [0.18, 0.06], [0, 0.05]], 32), M('#c56a3a', { metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide }), 0, 0.04, 0.17, { to: g });
    [-1, 1].forEach((s) => mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 12, Math.PI), M('#8a4a24', { metalness: 0.8 }), s * 0.42, 0.3, 0.17, { to: g, rz: s * -Math.PI / 2 }));
    mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.01, 28), M('#7a3a12', { roughness: 0.6 }), 0, 0.27, 0.17, { to: g });
  },
  banca(g) {
    const iron = M('#2b3a2e', { metalness: 0.5, roughness: 0.4 });
    [-0.6, 0.6].forEach((x) => { mesh(new THREE.BoxGeometry(0.06, 0.45, 0.5), iron, x, 0.22, 0, { to: g }); mesh(new THREE.BoxGeometry(0.06, 0.55, 0.06), iron, x, 0.75, -0.22, { to: g }); mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 12), iron, x, 0.55, 0.22, { to: g, ry: Math.PI / 2 }); });
    for (let i = 0; i < 4; i++) mesh(RB(1.4, 0.04, 0.1, 0.01), M('#a8703e'), 0, 0.47, -0.18 + i * 0.12, { to: g });
    for (let i = 0; i < 3; i++) mesh(RB(1.4, 0.1, 0.035, 0.01), M('#a8703e'), 0, 0.68 + i * 0.13, -0.24, { to: g });
  },
};
// Foto de un adorno para la tienda.
export function decorShot(id, w = 220, h = 180) {
  const k = `d:${id}:${w}x${h}`;
  if (cache.has(k)) return cache.get(k);
  const scene = new THREE.Scene(); studio(scene); shadowCatcher(scene, 1.6);
  const g = new THREE.Group(); scene.add(g); (DECOR3D[id] || DECOR3D.nopal)(g);
  const wall = DECOR_KIND_WALL.has(id); g.rotation.y = wall ? 0 : -0.45;
  const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const dist = Math.max(sz.x * 1.15, sz.y * 1.6, 1.0) * 1.9;
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 50); cam.position.set(c.x, c.y + dist * (wall ? 0.1 : 0.35), c.z + dist); cam.lookAt(c.x, c.y, c.z);
  const url = snap(scene, cam, w, h); cache.set(k, url); return url;
}
const DECOR_KIND_WALL = new Set(['loteria', 'hojalata', 'talavera', 'reloj', 'pizarron', 'ristra', 'comal', 'molcajete', 'campanita', 'alacena', 'radio', 'cazo']);
function tourBus() {
  const g = new THREE.Group();
  mesh(RB(4.6, 1.9, 1.7, 0.2), M('#f7f0e1'), 0, 1.25, 0, { to: g });
  mesh(RB(4.62, 0.35, 1.72, 0.05), M('#1fb5c9'), 0, 0.55, 0, { to: g });
  mesh(RB(4.62, 0.18, 1.72, 0.05), M('#e4007c'), 0, 1.6, 0, { to: g });
  for (let i = 0; i < 6; i++) mesh(new THREE.PlaneGeometry(0.56, 0.5), new THREE.MeshBasicMaterial({ color: '#2a4a6a' }), -1.75 + i * 0.66, 1.95, 0.861, { to: g });
  mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ color: '#2a4a6a' }), -2.31, 1.6, 0, { to: g, ry: -Math.PI / 2 });
  const sign = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#f2c14e'; c.fillRect(0, 0, w, h); c.fillStyle = '#0d1a40'; c.font = '900 40px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('TOUR MÉXICO', w / 2, 46); });
  mesh(new THREE.PlaneGeometry(1.8, 0.42), new THREE.MeshStandardMaterial({ map: sign }), 0.6, 1.25, 0.862, { to: g });
  [-1.5, 1.4].forEach((x) => [-0.86, 0.86].forEach((z) => mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 16), M('#1c1c1c'), x, 0.34, z, { to: g, rx: Math.PI / 2 })));
  return g;
}
// Boda: manteles blancos, pastel de tres pisos en la mesa del centro y una manta en la pared del fondo.
function weddingDecor(scene) {
  const cloth = M('#fffaf2', { roughness: 0.9 }), pink = M('#ffd1e8');
  [[-3.0, 2.2], [0.4, 2.9], [3.6, 2.0]].forEach(([x, z]) => {
    mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.03, 32), cloth, x, 0.825, z, { to: scene });
    mesh(new THREE.CylinderGeometry(0.93, 1.0, 0.42, 32, 1, true), cloth, x, 0.61, z, { to: scene });
    mesh(new THREE.TorusGeometry(0.93, 0.025, 6, 32), pink, x, 0.8, z, { to: scene, rx: Math.PI / 2 });
  });
  const cake = new THREE.Group(); cake.position.set(0.4, 0.84, 2.9); scene.add(cake);
  [[0.34, 0.18], [0.25, 0.16], [0.16, 0.14]].reduce((y, [rr, hh]) => { mesh(new THREE.CylinderGeometry(rr, rr, hh, 24), M('#fffdf6'), 0, y + hh / 2, 0, { to: cake }); mesh(new THREE.TorusGeometry(rr, 0.02, 6, 24), pink, 0, y + 0.02, 0, { to: cake, rx: Math.PI / 2 }); return y + hh; }, 0);
  mesh(new THREE.SphereGeometry(0.06, 10, 8), M('#e4007c'), -0.04, 0.53, 0, { to: cake }); mesh(new THREE.SphereGeometry(0.06, 10, 8), M('#e4007c'), 0.05, 0.53, 0.02, { to: cake });
  const ban = canvasTex(512, 80, (c, w, h) => { c.fillStyle = '#fffaf2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e4007c'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8); c.fillStyle = '#c2006a'; c.font = '900 44px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('¡VIVAN LOS NOVIOS!', w / 2, 56); });
  mesh(new THREE.PlaneGeometry(2.6, 0.4), new THREE.MeshStandardMaterial({ map: ban }), 0, 3.12, -4.55, { to: scene });
  ['#ffffff', '#ffd1e8', '#fff3c4', '#ffffff', '#ffd1e8'].forEach((c, i) => mesh(new THREE.SphereGeometry(0.11, 10, 8), M(c), -1.55 + i * 0.775, 2.86, -4.5, { to: scene }));
}
const ghostMat = () => new THREE.MeshLambertMaterial({ color: '#8fc1ff', emissive: '#3f7ad0', emissiveIntensity: 0.35, transparent: true, opacity: 0.28, depthWrite: false });
export function hubStage(m) {
  const wrap = document.createElement('div'); wrap.className = 'hub3';
  const pinsEl = document.createElement('div'); pinsEl.className = 'hub3-pins';
  const tip = document.createElement('div'); tip.className = 'hub3-tip'; tip.style.display = 'none';
  const fest = FESTIVO[m.month];
  const anchors = {}; // id → Vector3
  const hoverables = []; // { obj, key }
  let hoverKey = null, focus = null;
  // Zoom: z va de 0 (vista general) a 1 (pegado a la marca). Al elegir, sube y luego cambia de sección.
  let zoom = { id: hubBack, z: hubBack ? 1 : 0, goal: 0, done: null, hold: hubBack ? 0.6 : 0 };
  hubBack = null;
  let shotFor = () => {};
  const shoot = (id) => { try { hubShots[id] = canvas.snapshot(); } catch { /* sin foto */ } };
  const pick = (id) => { if (id === 'evento') { m.onPick?.(id); return; } if (zoom.goal === 1) return; shoot('__all'); const a = anchors[id] ? id : 'mejoras'; zoom = { id: a, z: 0, goal: 1, done: () => { keepFrame(); shotFor(id); m.onPick?.(id); } }; wrap.classList.add('zooming'); enterFx = true; };
  // La última imagen del acercamiento viaja al encabezado del panel (src/ui/morph.js).
  const keepFrame = () => { try { setMorph({ url: canvas.snapshot(0.9), rect: wrap.getBoundingClientRect() }); } catch { setMorph(null); } };
  const canvas = live(1100, 640, (scene, cam, el) => {
    cam.fov = 34;
    const hemi = new THREE.HemisphereLight('#fff4e0', '#8a6a8a', 1.05); scene.add(hemi);
    const sun = new THREE.DirectionalLight('#ffe2b8', 2.2); sun.position.set(8, 14, 10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 }); sun.shadow.bias = -0.0005; scene.add(sun);
    const DAYBG = new THREE.Color('#bfe3f2'), NIGHTBG = new THREE.Color('#141b3d'), DUSK = new THREE.Color('#ff9f7a');
    scene.background = DAYBG.clone();
    // ── Cielo: un telón pintado detrás de la fonda, de frente a la cámara (la cámara mira hacia abajo y nunca ve el
    // horizonte real). Lleva cielo, cerros, volcán y pueblito; encima pasan nubes, y de noche salen estrellas y luna.
    const BW = 230, BH = 72, HZ = 0.30; // horizonte a 30% desde arriba del telón
    const backdrop = new THREE.Group(); scene.add(backdrop);
    { const P0 = new THREE.Vector3(0.2 + Math.sin(0.42) * 17.5, 11.5, 0.6 + Math.cos(0.42) * 17.5), L0 = new THREE.Vector3(0.2, 0.6, 0.6);
      backdrop.position.copy(L0).addScaledVector(L0.clone().sub(P0).normalize(), 62); backdrop.lookAt(P0); backdrop.translateY(-4.5);
      backdrop.userData.base = { p: backdrop.position.clone(), q: backdrop.quaternion.clone(), L0 }; }
    const skyT = canvasTex(2048, 640, (c, w, h) => {
      const hz = h * HZ, g = c.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#2a6fc4'); g.addColorStop(0.7, '#4ea6e6'); g.addColorStop(0.94, '#b4e0f6'); g.addColorStop(1, '#ffdcb0');
      c.fillStyle = g; c.fillRect(0, 0, w, hz + 2);
      const fg = c.createLinearGradient(0, hz, 0, h); fg.addColorStop(0, '#a9c98a'); fg.addColorStop(0.3, '#8db56c'); fg.addColorStop(1, '#c9a86a'); c.fillStyle = fg; c.fillRect(0, hz, w, h - hz);
      const ridge = (col, base, amp, seed) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 16) c.lineTo(x, base - (Math.sin(x * 0.004 + seed) * 0.6 + Math.sin(x * 0.011 + seed * 2) * 0.4 + 1) * amp); c.lineTo(w, h); c.fill(); };
      ridge('#9fb6c9', hz + 4, 26, 1.3); // cerros lejanos, azulados
      // volcán nevado
      c.fillStyle = '#8f93b0'; c.beginPath(); c.moveTo(1180, hz + 4); c.lineTo(1330, hz - 92); c.lineTo(1372, hz - 96); c.lineTo(1520, hz + 4); c.fill();
      c.fillStyle = '#f6f8ff'; c.beginPath(); c.moveTo(1300, hz - 66); c.lineTo(1330, hz - 92); c.lineTo(1372, hz - 96); c.lineTo(1402, hz - 68); c.lineTo(1380, hz - 74); c.lineTo(1352, hz - 62); c.lineTo(1326, hz - 72); c.fill();
      ridge('#7fa86a', hz + 10, 18, 4.1); // lomas verdes
      // pueblito: casitas de colores y la parroquia
      const cols = ['#f28c28', '#e4007c', '#2fa84f', '#1fb5c9', '#f2c14e', '#9b5de5', '#d62839', '#f7f0e1'];
      for (let i = 0, x = 40; x < 2010; i++) { const bw = 13 + ((i * 7) % 3) * 5, bh = 9 + ((i * 5) % 4) * 4; c.fillStyle = cols[i % cols.length]; c.fillRect(x, hz + 12 - bh, bw, bh); c.fillStyle = '#b65a2a'; c.fillRect(x - 1, hz + 12 - bh - 3, bw + 2, 3); c.fillStyle = 'rgba(40,30,60,.55)'; c.fillRect(x + 3, hz + 12 - bh + 3, 3, 3); c.fillRect(x + bw - 6, hz + 12 - bh + 3, 3, 3); x += bw + 2 + ((i * 3) % 4) * 5; if (i % 9 === 8) x += 60; }
      const cx = 1660; c.fillStyle = '#f4d9b0'; c.fillRect(cx, hz - 26, 52, 38); c.fillRect(cx - 12, hz - 52, 14, 64); c.fillRect(cx + 50, hz - 52, 14, 64);
      c.fillStyle = '#d95f2b'; [cx - 12, cx + 50].forEach((x) => { c.beginPath(); c.moveTo(x - 2, hz - 52); c.lineTo(x + 7, hz - 66); c.lineTo(x + 16, hz - 52); c.fill(); });
      c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(cx + 26, hz - 26, 16, Math.PI, 0); c.fill();
    });
    skyT.wrapS = skyT.wrapT = THREE.ClampToEdgeWrapping;
    const skyMat = new THREE.MeshBasicMaterial({ map: skyT, fog: false, depthWrite: false, toneMapped: false });
    mesh(new THREE.PlaneGeometry(BW, BH), skyMat, 0, 0, 0, { to: backdrop });
    const cloudT = canvasTex(2048, 640, (c, w, h) => { for (let i = 0; i < 16; i++) { const x0 = (i * 131) % w, y0 = h * (0.13 + ((i * 37) % 11) / 100), k = 0.7 + ((i * 13) % 5) / 6; for (let j = 0; j < 6; j++) { const x = x0 + (j - 2.5) * 22 * k, y = y0 + Math.sin(j * 1.7) * 6 * k, rr = (20 + ((j * 7) % 3) * 8) * k; const g = c.createRadialGradient(x, y, rr * 0.2, x, y, rr); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.75, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, rr, 0, 7); c.fill(); } } });
    cloudT.wrapS = THREE.RepeatWrapping;
    const cloudMat = new THREE.MeshBasicMaterial({ map: cloudT, transparent: true, fog: false, depthWrite: false, toneMapped: false });
    // Sólo la franja donde hay nubes (el resto del plano era transparente y costaba pintarlo)
    cloudT.repeat.y = 0.42; cloudT.offset.y = 0.58;
    mesh(new THREE.PlaneGeometry(BW, BH * 0.42), cloudMat, 0, BH * 0.29, 0.5, { to: backdrop }).renderOrder = -9;
    const starT = canvasTex(1024, 320, (c, w, h) => { for (let i = 0; i < 420; i++) { const x = Math.random() * w, y = Math.random() * h * 0.68; c.fillStyle = `rgba(255,255,255,${0.4 + Math.random() * 0.6})`; c.fillRect(x, y, Math.random() < 0.15 ? 2 : 1, Math.random() < 0.15 ? 2 : 1); } });
    const starMat = new THREE.MeshBasicMaterial({ map: starT, transparent: true, opacity: 0, fog: false, depthWrite: false });
    const starMesh = mesh(new THREE.PlaneGeometry(BW, BH * 0.42), starMat, 0, BH * 0.29, 0.3, { to: backdrop }); starMesh.renderOrder = -9; starMesh.visible = false;
    const sunTex = canvasTex(128, 128, (c, w) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, '#fffdf0'); g.addColorStop(0.25, '#fff2b0'); g.addColorStop(0.5, 'rgba(255,220,130,.35)'); g.addColorStop(1, 'rgba(255,220,130,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
    const sunSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, transparent: true, depthWrite: false, fog: false })); sunSp.scale.set(12, 12, 1); sunSp.position.set(-30, 19, 1); sunSp.renderOrder = -8; backdrop.add(sunSp);
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, color: '#cfe0ff', transparent: true, opacity: 0, depthWrite: false, fog: false })); moon.scale.set(8, 8, 1); moon.position.set(28, 19, 1); moon.renderOrder = -8; backdrop.add(moon);
    const clouds = []; const stars = { material: starMat };
    const add = (geo, mat, x, y, z, o = {}) => mesh(geo, mat, x, y, z, { to: scene, ...o });
    const tile = canvasTex(256, 256, (c, w) => { c.fillStyle = '#f7f0e1'; c.fillRect(0, 0, w, w); c.strokeStyle = '#6f93d6'; c.lineWidth = 10; c.beginPath(); c.arc(128, 128, 62, 0, 7); c.stroke(); c.fillStyle = '#6f93d6'; for (let i = 0; i < 4; i++) { c.save(); c.translate(128, 128); c.rotate(i * Math.PI / 2); c.beginPath(); c.ellipse(0, -100, 18, 32, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(128, 128, 26, 0, 7); c.fill(); c.strokeStyle = 'rgba(80,60,40,.25)'; c.lineWidth = 4; c.strokeRect(0, 0, w, w); });
    tile.repeat.set(14, 9);
    const woodT = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#a8703e'; c.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { c.strokeStyle = `rgba(80,40,10,${0.15 + Math.random() * 0.2})`; c.beginPath(); c.moveTo(0, Math.random() * h); c.bezierCurveTo(w / 3, Math.random() * h, w / 2, Math.random() * h, w, Math.random() * h); c.stroke(); } c.fillStyle = 'rgba(60,30,10,.4)'; c.fillRect(0, h - 3, w, 3); });
    woodT.repeat.set(2, 6);
    // Piso: talavera adentro, duela en la oficina, banqueta y calle afuera.
    const grounds = [];
    grounds.push(add(new THREE.BoxGeometry(14.4, 0.2, 9.2), new THREE.MeshStandardMaterial({ map: tile, roughness: 0.4 }), 0, -0.1, 0));
    grounds.push(add(new THREE.BoxGeometry(3.7, 0.02, 3.2), new THREE.MeshStandardMaterial({ map: woodT, roughness: 0.6 }), 5.3, 0.01, -2.9, { cast: false }));
    grounds.push(add(new THREE.BoxGeometry(30, 0.2, 2.2), M('#d9c3a5', { roughness: 0.9 }), 0, -0.12, 5.7));
    grounds.push(add(new THREE.BoxGeometry(30, 0.2, 8), M('#8a7f78', { roughness: 0.95 }), 0, -0.25, 10.8));
    for (let x = -14; x < 15; x += 2.2) add(new THREE.BoxGeometry(1.1, 0.01, 0.16), M('#f7f0e1'), x, -0.14, 10.5, { cast: false });
    // Muros: atrás con ventanas, izquierda completa, y una división baja para la bodega.
    const wallT = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#f28c28'; c.fillRect(0, 0, w, h); for (let i = 0; i < 600; i++) { c.fillStyle = `rgba(150,60,20,${Math.random() * 0.07})`; c.fillRect(Math.random() * w, Math.random() * h, 6, 6); } for (let x = 0; x < w; x += 32) { c.fillStyle = (x / 32) % 2 ? '#1f4fa8' : '#f7f0e1'; c.fillRect(x, h - 56, 32, 56); } c.fillStyle = '#e4007c'; c.fillRect(0, h - 62, w, 6); });
    const wallM = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.9 });
    add(new THREE.BoxGeometry(14.4, 3.4, 0.25), wallM, 0, 1.7, -4.7);
    add(new THREE.BoxGeometry(0.25, 3.4, 9.2), wallM, -7.2, 1.7, 0);
    add(new THREE.BoxGeometry(0.2, 1.4, 3.0), M('#f4d9b0', { roughness: 0.9 }), -3.1, 0.7, -3.1);
    add(new THREE.BoxGeometry(0.2, 0.9, 5), M('#f4d9b0', { roughness: 0.9 }), 7.1, 0.45, 2.0);
    const winM = [];
    [-1.6, 1.6].forEach((x) => { add(RB(1.9, 1.1, 0.12, 0.04), M('#6b3e1f'), x, 2.45, -4.55); winM.push(add(new THREE.PlaneGeometry(1.7, 0.9), new THREE.MeshBasicMaterial({ color: '#bfe8ff' }), x, 2.45, -4.48, { cast: false })); });
    // Papel picado del mes cruzando el comedor
    const COLS = ['#e4007c', '#f2c14e', '#2fa84f', '#f28c28', '#9b5de5', '#1fb5c9'];
    const picT = (col) => canvasTex(64, 80, (c) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.lineTo(64, 0); c.lineTo(64, 64); for (let x = 64; x > 0; x -= 8) c.lineTo(x - 4, x % 16 ? 80 : 70); c.lineTo(0, 64); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(32, 26, 9, 0, 7); c.fill(); for (const [x, y] of [[14, 48], [50, 48], [32, 52]]) { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); } });
    const picTex = (fest ? fest.pic : COLS).map(picT);
    const flags = [];
    [-0.2].forEach((z, row) => { for (let i = 0; i < 16; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), new THREE.MeshStandardMaterial({ map: picTex[(i + row) % picTex.length], transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })); f.position.set(-6.6 + i * 0.88, 3.35 - Math.sin((i / 15) * Math.PI) * 0.2, z); scene.add(f); flags.push(f); } });
    const bulbs = [], lamps = []; // sin lámparas colgantes: estorbaban a media escena
    // Mejoras como muebles (sólidas si están instaladas; fantasmas si faltan).
    const placeUp = (key, x, y, z, s = 1, ry = 0) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = ry; scene.add(g);
      (UP[key])(g, key === 'rockola' ? { color: m.style?.rockola } : {});
      const u = m.upgrades[key];
      if (u && !u.lvl) { const gm = ghostMat(); gm.userData.mergeable = true; g.traverse((o) => { if (o.isMesh) { o.material = gm; o.castShadow = false; } }); }
      g.userData.key = key; hoverables.push(g);
      return g;
    };
    // Cocina: barra de atrás, estufa con campana, cuchillos y baño maría; isla del pase con comandero y vitroleros.
    const counter = (x, z, w, d = 0.9) => { add(RB(w, 0.86, d, 0.03), new THREE.MeshStandardMaterial({ map: woodT, roughness: 0.6 }), x, 0.43, z); add(RB(w + 0.04, 0.06, d + 0.04, 0.02), M('#f7f0e1', { roughness: 0.3 }), x, 0.89, z); };
    counter(-2.15, -4.05, 1.8); counter(2.15, -4.05, 1.8);
    placeUp('estufa', 0, 0, -3.95, 0.8);
    placeUp('extractor', 0, 0.95, -3.95, 0.75);
    placeUp('cuchillos', -2.2, 0.92, -4.0, 0.6, 0.3);
    placeUp('banomaria', 2.2, 0.92, -4.0, 0.55);
    counter(0, -1.3, 3.4);
    placeUp('servicio', -0.9, 0.92, -1.3, 0.6);
    placeUp('vitroleros', 0.9, 0.92, -1.3, 0.45);
    anchors.mejoras = new THREE.Vector3(0, 3.3, -3.9);
    // Bodega: refri y alacena con insumos.
    placeUp('refri', -6.3, 0, -3.85, 0.95);
    add(RB(2.0, 2.2, 0.7, 0.04), M('#8a5a2b'), -4.4, 1.1, -4.2);
    add(new THREE.BoxGeometry(1.8, 2.0, 0.05), M('#5a3a1c'), -4.4, 1.12, -3.86);
    [0.3, 1.0, 1.7].forEach((y) => add(new THREE.BoxGeometry(1.85, 0.05, 0.6), M('#a8703e'), -4.4, y, -4.05));
    (m.ings || []).slice(0, 6).forEach((ing, i) => { const c = containerMesh(i % 2 ? 'frasco' : 'costal', ing, 0.8); c.scale.setScalar(0.55); c.position.set(-5.0 + (i % 3) * 0.6, 0.33 + Math.floor(i / 3) * 0.7, -3.95); scene.add(c); });
    anchors.inventario = new THREE.Vector3(-5.3, 2.8, -3.9);
    // Oficina: escritorio, caja registradora, calendario y mapa en la pared.
    add(RB(2.4, 0.08, 1.1, 0.03), M('#6b3e1f'), 5.3, 0.82, -3.2);
    [[-1.1, -0.45], [1.1, -0.45], [-1.1, 0.45], [1.1, 0.45]].forEach(([dx, dz]) => add(new THREE.BoxGeometry(0.08, 0.8, 0.08), M('#5a3a1c'), 5.3 + dx, 0.4, -3.2 + dz));
    const caja = new THREE.Group(); caja.position.set(4.7, 0.86, -3.2); caja.rotation.y = -0.3; scene.add(caja);
    mesh(RB(0.7, 0.32, 0.55, 0.05), M('#c9a24a', { metalness: 0.7, roughness: 0.3 }), 0, 0.16, 0, { to: caja });
    mesh(RB(0.6, 0.3, 0.3, 0.05), M('#c9a24a', { metalness: 0.7, roughness: 0.3 }), 0, 0.45, -0.1, { to: caja, rx: -0.3 });
    const dispT = canvasTex(256, 96, (c, w, h) => { c.fillStyle = '#10261a'; c.fillRect(0, 0, w, h); c.fillStyle = '#5dff8a'; c.font = '900 52px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m.cash || '$0', w / 2, h / 2 + 3); });
    mesh(new THREE.PlaneGeometry(0.5, 0.18), new THREE.MeshBasicMaterial({ map: dispT }), 0, 0.5, 0.06, { to: caja, rx: -0.3 });
    for (let i = 0; i < 9; i++) mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 10), M(i % 4 ? '#fff6e6' : '#e4007c'), -0.2 + (i % 3) * 0.2, 0.34, 0.08 + Math.floor(i / 3) * 0.08, { to: caja });
    placeUp('capacitacion', 6.1, 0.86, -3.25, 0.45, -0.4);
    const calT = canvasTex(256, 300, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#d62839'; c.fillRect(0, 0, w, 80); c.fillStyle = '#fff'; c.font = '900 40px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText(m.monthName || '', w / 2, 54); c.fillStyle = '#0d1a40'; c.font = '900 150px Nunito, sans-serif'; c.fillText(String(m.day || 1), w / 2, 230); c.font = '800 24px Nunito, sans-serif'; c.fillStyle = '#a35a7a'; c.fillText(m.dayNote || '', w / 2, 280); });
    add(new THREE.PlaneGeometry(0.85, 1.0), new THREE.MeshStandardMaterial({ map: calT, roughness: 0.8 }), 3.75, 2.05, -4.56, { cast: false });
    const mapT = svgTex(m.mapSvg || '<svg xmlns="http://www.w3.org/2000/svg"/>', 600, 400);
    add(RB(2.5, 1.7, 0.08, 0.03), M('#6b3e1f'), 5.6, 2.1, -4.58);
    add(new THREE.PlaneGeometry(2.3, 1.5), new THREE.MeshStandardMaterial({ map: mapT, roughness: 0.8 }), 5.6, 2.1, -4.53, { cast: false });
    anchors.analitica = new THREE.Vector3(4.7, 1.9, -3.2);
    anchors.red = new THREE.Vector3(5.6, 3.2, -4.5);
    // Comedor: mesas pintadas con sus sillas, rockola y comensales.
    const topT = (i) => canvasTex(256, 256, (c, w) => { c.fillStyle = ['#e4007c', '#1fb5c9', '#f2c14e'][i]; c.beginPath(); c.arc(128, 128, 128, 0, 7); c.fill(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; c.fillStyle = ['#fff6e6', '#2fa84f', '#f28c28'][k % 3]; c.beginPath(); c.arc(128 + Math.cos(a) * 80, 128 + Math.sin(a) * 80, 18, 0, 7); c.fill(); } c.fillStyle = '#fff6e6'; c.beginPath(); c.arc(128, 128, 34, 0, 7); c.fill(); });
    const diners = [];
    const CHAIRS = m.style?.sillas || ['#e4007c', '#2fa84f', '#f2c14e', '#1f4fa8'];
    [[-3.0, 2.2], [0.4, 2.9], [3.6, 2.0]].forEach(([x, z], i) => {
      add(new THREE.CylinderGeometry(0.85, 0.85, 0.06, 32), [M('#8a5a2b'), new THREE.MeshStandardMaterial({ map: topT(i), roughness: 0.4 }), M('#8a5a2b')], x, 0.78, z);
      add(new THREE.CylinderGeometry(0.08, 0.12, 0.75, 10), M('#5a3a1c'), x, 0.38, z);
      [0, 1, 2, 3].forEach((k) => { const a = k * Math.PI / 2 + 0.4; const cx = x + Math.cos(a) * 1.15, cz = z + Math.sin(a) * 1.15; const ch = new THREE.Group(); ch.position.set(cx, 0, cz); ch.rotation.y = -a - Math.PI / 2; scene.add(ch); const chC = CHAIRS[(k + i) % 4]; mesh(RB(0.5, 0.06, 0.5, 0.02), M(chC), 0, 0.46, 0, { to: ch }); mesh(RB(0.5, 0.6, 0.06, 0.02), M(chC), 0, 0.78, -0.24, { to: ch }); [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([dx, dz]) => mesh(new THREE.BoxGeometry(0.05, 0.45, 0.05), M('#5a3a1c'), dx, 0.22, dz, { to: ch })); if (m.open && (k + i * 2) % 4 !== 3) { const p = person(SHIRTS[(k + i) % SHIRTS.length], SKINS[(k * 3 + i) % 4], (k + i) % 2 === 0, { seed: k * 7 + i * 3 + 2 }); p.g.position.set(cx, 0.17, cz); p.g.rotation.y = -a - Math.PI / 2; /* mismo giro que la silla: de frente a la mesa, la espalda al respaldo y la cadera sobre el asiento */ p.legs.forEach((l) => { l.rotation.x = -1.4; }); p.g.scale.setScalar(0.9); p.phase = k + i * 4; scene.add(p.g); diners.push(p); } });
    });
    placeUp('rockola', 6.4, 0, 0.6, 0.8, -Math.PI / 2 + 0.3);
    anchors.cartas = new THREE.Vector3(2.6, 2.2, 5.3);
    const tc = trophyCase(scene); tc.position.set(6.6, 0, -1.55); tc.rotation.y = -Math.PI / 2; tc.scale.setScalar(0.85);
    anchors.perfil = new THREE.Vector3(6.6, 2.1, -1.55);
    const sp = signpost(scene); sp.position.set(-6.3, 0, 5.2);
    anchors.mapa = new THREE.Vector3(-6.3, 2.5, 5.2);
    // Mariachi en el comedor, en media luna mirando a las mesas.
    const band = ['guitarron', 'violin', 'trompeta', 'guitarra', 'violin'].map((inst, i) => { const mm = mariachi(inst, SKINS[(i * 3 + 1) % 4]); const x = -3.5 + i * 0.98; mm.g.position.set(x, 0, 5.25 + Math.abs(x + 1.5) * 0.06); mm.g.rotation.y = 0.32 - (x + 1.5) * 0.05; mm.g.scale.setScalar(0.92); mm.base = mm.g.rotation.y; mm.phase = i * 1.3; scene.add(mm.g); return mm; });
    // Mesera que da la vuelta entre las mesas con su charola.
    const waiter = person('#fff6e6', SKINS[1], false, { seed: 4, fem: true, apron: '#1c1c1c', collar: '#c8102e' }); waiter.g.scale.setScalar(0.95); scene.add(waiter.g);
    mesh(RB(0.5, 0.18, 0.06, 0.02), M('#e4007c'), 0, 0.62, 0.2, { to: waiter.g });
    const tray = new THREE.Group(); tray.position.set(0.32, 1.08, 0.12); waiter.g.add(tray);
    mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 20), M('#c9d0dc', { metalness: 0.7, roughness: 0.3 }), 0, 0, 0, { to: tray });
    [[-0.08, 0], [0.09, 0.05]].forEach(([x, z]) => mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.12, 10), glass({ color: '#f2c14e', opacity: 0.8 }), x, 0.07, z, { to: tray }));
    waiter.arms[1].rotation.set(-1.4, 0, 0.3);
    const wk = { d: 0, wait: 0, last: -9 };
    let routeLen = 1;
    const route = new THREE.CatmullRomCurve3([[-1.4, 1.4], [-4.6, 1.0], [-4.6, 3.6], [-1.2, 4.0], [2.0, 4.0], [5.2, 3.4], [5.4, 1.0], [3.0, 1.4]].map(([x, z]) => new THREE.Vector3(x, 0, z)), true);
    routeLen = route.getLength();
    // Gente caminando por la banqueta y la calle.
    // Cada uno camina a su paso: la zancada sigue a la velocidad, con rebote, balanceo y brazos contrarios.
    const LANES = [6.6, 6.6, 9.3, 9.9, 10.5];
    const walkers = [
      { lane: 0, dir: 1, off: 0, sp: 0.62 }, { lane: 0, dir: 1, off: 0.55, sp: 0.62, dz: 0.34 }, // pareja
      { lane: 1, dir: -1, off: 9, sp: 0.7 }, { lane: 1, dir: -1, off: 9.4, sp: 0.7, kid: true, dz: 0.34 }, // mamá con niño
      { lane: 2, dir: 1, off: 15, sp: 0.85 }, { lane: 3, dir: -1, off: 4, sp: 0.55, hat: true }, { lane: 4, dir: 1, off: 22, sp: 0.75 },
      { lane: 3, dir: -1, off: 26, sp: 0.6 },
    ].map((o, i) => { const w = person(SHIRTS[(i + 2) % SHIRTS.length], SKINS[i % 4], !!o.hat || i === 4, { seed: i * 3 + 5, kid: !!o.kid }); Object.assign(w, o); w.z = LANES[o.lane] + (o.dz || 0); w.g.scale.setScalar(o.kid ? 0.6 : 0.9); w.stride = o.kid ? 0.22 : 0.34; scene.add(w.g); return w; });
    // Perrito callejero que sigue a la pareja
    const dog = new THREE.Group(); scene.add(dog);
    { const fur = M('#b07a45', { roughness: 0.9 }); mesh(new THREE.CapsuleGeometry(0.09, 0.26, 4, 8), fur, 0, 0.2, 0, { to: dog, rx: Math.PI / 2 }); mesh(new THREE.SphereGeometry(0.09, 10, 8), fur, 0, 0.28, 0.2, { to: dog }); mesh(new THREE.SphereGeometry(0.03, 6, 4), M(INK), 0, 0.27, 0.29, { to: dog });
      dog.userData.legs = [[-0.05, 0.1], [0.05, 0.1], [-0.05, -0.1], [0.05, -0.1]].map(([x, z]) => mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 5), fur, x, 0.07, z, { to: dog }));
      dog.userData.tail = mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.16, 5), fur, 0, 0.3, -0.2, { to: dog, rx: -0.6 }); }
    // Paletero empujando su carrito
    const pal = person('#fff6e6', SKINS[2], true, { seed: 6, fem: false, apron: '#7fb2ff' }); pal.g.scale.setScalar(0.9); scene.add(pal.g);
    const cart = new THREE.Group(); pal.g.add(cart); cart.position.set(0, 0, 0.75);
    mesh(RB(0.6, 0.5, 0.45, 0.05), M('#f7f0e1'), 0, 0.55, 0, { to: cart }); mesh(new THREE.BoxGeometry(0.62, 0.12, 0.47), M('#1fb5c9'), 0, 0.86, 0, { to: cart });
    [-0.2, 0.2].forEach((x) => mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 14), M('#1c1c1c'), x, 0.13, 0, { to: cart, rz: Math.PI / 2 }));
    mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 6), M('#c9d0dc', { metalness: 0.7 }), 0.27, 1.2, 0, { to: cart });
    mesh(new THREE.ConeGeometry(0.42, 0.22, 10), M('#e4007c'), 0.27, 1.8, 0, { to: cart });
    pal.arms.forEach((a) => a.rotation.set(-1.2, 0, 0));
    Object.assign(pal, { z: 9.6, dir: 1, off: 6, sp: 0.38, stride: 0.26 });
    const stepWalker = (w, t) => {
      const span = 36, d = t * w.sp + w.off, x = (d % span) - span / 2;
      w.g.position.set(x * w.dir, 0, w.z);
      const ph = (d / w.stride) * Math.PI, st = Math.sin(ph);
      w.g.position.y = Math.abs(Math.cos(ph)) * 0.035;
      w.g.rotation.set(0, w.dir > 0 ? Math.PI / 2 : -Math.PI / 2, st * 0.035);
      w.legs[0].rotation.x = st * 0.5; w.legs[1].rotation.x = -st * 0.5;
      if (w !== pal) { w.arms[0].rotation.x = -st * 0.35; w.arms[1].rotation.x = st * 0.35; }
      return x;
    };
    // Dos curiosos leyendo el pizarrón.
    [[2.1, 5.95, 2.9], [3.1, 6.0, -2.8]].forEach(([x, z, ry], i) => { const q = person(SHIRTS[i + 3], SKINS[(i + 2) % 4], i === 0, { seed: i * 11 + 9 }); q.g.position.set(x, 0, z); q.g.rotation.y = ry; q.g.scale.setScalar(0.9); scene.add(q.g); diners.push(Object.assign(q, { standing: true, phase: i * 2 })); });
    // Cocineros en la cocina y tu chef junto al escritorio.
    const CHEF_AT = [[-1.5, -2.6, -2.6], [1.5, -2.6, 2.6], [-4.6, -3.1, -2.6], [3.4, -3.0, 2.85]]; // toda la cuadrilla en la cocina (hasta 4)
    const chefs = (m.crew || []).slice(0, 4).map((look, i) => { const c = buildChef(look); const [x, z, ry] = CHEF_AT[i]; c.position.set(x, 0, z); c.rotation.y = ry; c.userData.ry = ry; c.scale.setScalar(0.95); scene.add(c); return c; });
    anchors.cuadrilla = new THREE.Vector3(-1.5, 2.0, -2.6);
    let boss = null;
    if (m.chef) { boss = buildChef(m.chef); boss.position.set(5.0, 0, -1.9); boss.rotation.y = -0.4; scene.add(boss); anchors.chef = new THREE.Vector3(5.0, 2.5, -1.9); }
    // Afuera: camioneta del proveedor, huacales, letrero y pizarrón de cartas.
    const truck = new THREE.Group(); truck.position.set(-3.6, 0, 7.6); truck.rotation.y = 0.15; truck.scale.setScalar(1.3); scene.add(truck); buildTruck(truck);
    placeUp('proveedor', -4.6, 0, 5.6, 0.7, 0.3);
    anchors.abasto = new THREE.Vector3(-3.6, 2.2, 7.6);
    placeUp('letrero', 5.4, 1.1, 5.0, 0.85, -0.25);
    const menuT = canvasTex(256, 300, (c, w, h) => { c.fillStyle = '#1f2a22'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.strokeRect(10, 10, w - 20, h - 20); c.fillStyle = '#f2c14e'; c.font = '900 34px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('HOY HAY', w / 2, 52); c.fillStyle = '#fff6e6'; c.font = '800 21px Nunito, sans-serif'; (m.dishes || []).slice(0, 6).forEach((d, i) => c.fillText(String(d).slice(0, 20), w / 2, 92 + i * 34)); });
    const board = new THREE.Group(); board.position.set(2.6, 0, 5.3); board.rotation.y = -0.2; scene.add(board);
    mesh(new THREE.BoxGeometry(1.05, 1.25, 0.06), [M('#8a5a2b'), M('#8a5a2b'), M('#8a5a2b'), M('#8a5a2b'), new THREE.MeshStandardMaterial({ map: menuT, roughness: 0.9 }), M('#8a5a2b')], 0, 0.85, 0, { to: board, rx: -0.2 });
    mesh(new THREE.BoxGeometry(1.0, 1.3, 0.04), M('#8a5a2b'), 0, 0.62, -0.32, { to: board, rx: 0.35 });
    // Sin adornos a media escena (rosca, ollas, macetas…): el mes se nota en el papel picado y el calendario.
    const front = new THREE.Group(); scene.add(front); const myDecor = null;
    // Adornos comprados en la tienda de decoración, cada uno en su lugar.
    const decorAnim = [];
    for (const [slot, id] of Object.entries(m.decor || {})) {
      const at = DECOR_AT[slot], build = DECOR3D[id]; if (!at || !build) continue;
      const g = new THREE.Group(); g.position.set(at[0], at[1], at[2]); g.rotation.y = at[3]; g.scale.setScalar(at[4] || 1); scene.add(g);
      const a = build(g); if (a) { a.userData.anim = true; decorAnim.push(a); }
    }
    anchors.decoracion = new THREE.Vector3(-6.9, 2.6, 0.8);
    // Evento sorpresa: se ve en la escena mientras está en oferta o activo.
    const ev = m.event && (m.event.status === 'offer' || m.event.status === 'active') ? m.event.kind : null;
    if (ev === 'turistas') { const bus = tourBus(); bus.position.set(1.6, 0, 8.6); scene.add(bus); anchors.evento = new THREE.Vector3(1.6, 3.2, 8.6); }
    if (ev === 'boda') { weddingDecor(scene); anchors.evento = new THREE.Vector3(0.4, 2.2, 2.9); }
    if (ev === 'critico') {
      const q = person('#2b2b3a', SKINS[0], false, { seed: 31, collar: '#f2c14e' }); q.g.position.set(4.2, 0, 6.05); q.g.rotation.y = -0.9; q.g.scale.setScalar(0.9); scene.add(q.g);
      mesh(RB(0.26, 0.34, 0.03, 0.01), M('#f7f0e1'), 0.05, 0.95, 0.3, { to: q.g, rx: -0.6 }); q.arms[1].rotation.set(-1.1, 0, 0.3);
      mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.08, 16), M('#1c1c1c'), 0, 1.95, -0.02, { to: q.g, rz: 0.15 }); // boina
      diners.push(Object.assign(q, { standing: true, phase: 1.7 }));
      const st = new THREE.Group(); st.position.set(0.4, 0.84, 2.9); scene.add(st);
      const tag = canvasTex(256, 96, (c, w, h) => { c.fillStyle = '#fff6e6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e4007c'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8); c.fillStyle = '#0d1a40'; c.font = '900 36px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText('RESERVADO', w / 2, 60); });
      mesh(new THREE.BoxGeometry(0.42, 0.16, 0.02), [M('#fff6e6'), M('#fff6e6'), M('#fff6e6'), M('#fff6e6'), new THREE.MeshStandardMaterial({ map: tag }), new THREE.MeshStandardMaterial({ map: tag })], 0, 0.09, 0, { to: st, ry: 0.4, rx: -0.25 });
      anchors.evento = new THREE.Vector3(4.2, 2.6, 6.05);
    }
    // ── Fusión de piezas fijas (de ~1100 llamadas de dibujo a unas cuantas decenas).
    const keep = new Set([backdrop, ...flags, ...bulbs, ...winM, ...hoverables, ...chefs, waiter.g, dog, pal.g, ...walkers.map((w) => w.g), ...band.map((mm) => mm.g)]);
    if (boss) keep.add(boss);
    diners.forEach((p) => { if (p.standing) keep.add(p.g); else keep.add(p.arms[1]); });
    grounds.forEach((g) => { g.castShadow = false; keep.add(g); });
    mergeInto(scene, keep, false);
    scene.traverse((o) => { if (o.isMesh && !grounds.includes(o)) o.receiveShadow = false; });
    hoverables.forEach((g) => mergeInto(g));
    chefs.forEach((c) => mergeInto(c)); if (boss) mergeInto(boss);
    band.forEach((mm) => { mergeInto(mm.g, new Set([mm.head, ...mm.arms, mm.ins, mm.ins.userData.bow].filter(Boolean))); mergeInto(mm.head); });
    [waiter, pal, ...walkers].forEach((w) => mergeInto(w.g, new Set([...w.legs, ...w.arms])));
    diners.forEach((p) => { if (p.standing) mergeInto(p.g, new Set([...p.legs, ...p.arms])); });
    // Cada brazo y pierna se junta en una sola pieza (siguen moviéndose como grupo).
    [waiter, pal, ...walkers, ...band, ...diners].forEach((w) => [...(w.legs || []), ...(w.arms || [])].forEach((l) => mergeInto(l, new Set(w.ins && w.ins.userData.bow ? [w.ins.userData.bow] : []))));
    band.forEach((mm) => mergeInto(mm.ins));
    // Sombras: el mapa se calcula una vez (piezas fijas); quien camina lleva una sombra suave redonda.
    const blobT = canvasTex(64, 64, (c, w) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(20,15,30,.42)'); g.addColorStop(1, 'rgba(20,15,30,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
    const blobM = new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false });
    const blobG = new THREE.PlaneGeometry(0.9, 0.9);
    [waiter, pal, ...walkers].forEach((w) => { w.g.traverse((o) => { o.castShadow = false; }); const b = new THREE.Mesh(blobG, blobM); b.rotation.x = -Math.PI / 2; b.position.y = 0.02; if (w === pal) b.scale.set(1.3, 2.2, 1); w.g.add(b); });
    dog.traverse((o) => { o.castShadow = false; }); { const b = new THREE.Mesh(blobG, blobM); b.rotation.x = -Math.PI / 2; b.position.y = 0.02; b.scale.set(0.5, 0.8, 1); dog.add(b); }
    // ── Sombras horneadas: las piezas que proyectan sombra no se mueven, así que se calculan una sola vez sobre una
    // capa pegada al piso y se apaga el cálculo de sombras en vivo (lo más caro por píxel).
    const PFX = new URLSearchParams(location.search).get('perf');
    // Materiales mate → Lambert (sin brillos especulares, que en piezas mate casi no se ven): mucho más barato por píxel.
    scene.traverse((o) => { if (!o.isMesh || backdrop.children.includes(o)) return; const conv = (m0) => (m0.isMeshStandardMaterial && m0.roughness >= 0.45 && m0.metalness < 0.3 && !m0.userData.mergeable)
      ? Object.assign(new THREE.MeshLambertMaterial({ color: m0.color, map: m0.map, emissive: m0.emissive, emissiveIntensity: m0.emissiveIntensity, transparent: m0.transparent, opacity: m0.opacity, side: m0.side, alphaTest: m0.alphaTest, depthWrite: m0.depthWrite, vertexColors: m0.vertexColors }), { userData: m0.userData }) : m0;
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material); });
    const shadowLayer = (() => {
      const r = el.__r; if (!r) return null;
      const X0 = -15, X1 = 15, Z0 = -4.7, Z1 = 14.8, Y = 0.035;
      Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set(2048, 2048);
      const catcher = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), new THREE.ShadowMaterial({ opacity: 0.38 }));
      catcher.rotation.x = -Math.PI / 2; catcher.position.set((X0 + X1) / 2, Y, (Z0 + Z1) / 2); catcher.receiveShadow = true; catcher.layers.set(1); scene.add(catcher);
      const bake = new THREE.OrthographicCamera(X0, X1, -Z0, -Z1, 0.1, 50); bake.position.set(0, 30, 0); bake.up.set(0, 0, -1); bake.lookAt(0, 0, 0); bake.layers.enable(1);
      // el lookAt hacia abajo con up = -z deja x a la derecha y -z arriba: los límites van en ese marco
      bake.left = X0; bake.right = X1; bake.top = -Z0; bake.bottom = -Z1; bake.updateProjectionMatrix();
      const rt = new THREE.WebGLRenderTarget(2048, 1340, { samples: 0 });
      sun.layers.enable(1); // la luz tiene que estar en la capa que ve la cámara del horneado
      scene.updateMatrixWorld(true);
      const prevType = r.shadowMap.type; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.needsUpdate = true;
      const prevBg = scene.background; scene.background = null; const prevTM = r.toneMapping; r.toneMapping = THREE.NoToneMapping;
      // Three sólo proyecta sombras de lo que la cámara ve: todo se ve, pero sólo la capa receptora pinta color.
      const saved = new Map(); scene.traverse((o) => { if ((o.isMesh || o.isSprite || o.isPoints) && o !== catcher) [].concat(o.material).forEach((mt) => { if (!saved.has(mt)) saved.set(mt, [mt.colorWrite, mt.depthWrite]); mt.colorWrite = false; mt.depthWrite = false; }); });
      r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.render(scene, bake); r.setRenderTarget(null);
      saved.forEach(([cw, dw], mt) => { mt.colorWrite = cw; mt.depthWrite = dw; });
      scene.background = prevBg; r.toneMapping = prevTM; r.shadowMap.type = prevType;
      scene.remove(catcher); catcher.geometry.dispose();
      // Apagar sombras en vivo para todo lo demás
      r.shadowMap.enabled = false; sun.castShadow = false; sun.shadow.map?.dispose(); sun.shadow.map = null;
      scene.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      // La sombra se lee dentro del propio sombreado del piso (sin otra capa transparente encima que pintar).
      const shK = { value: 1 }, shT = { value: rt.texture };
      grounds.forEach((g) => {
        const m2 = g.material.clone(); g.material = m2;
        m2.onBeforeCompile = (sh) => {
          sh.uniforms.shT = shT; sh.uniforms.shK = shK;
          sh.vertexShader = 'varying vec2 vSh;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
            vec4 shW = modelMatrix * vec4(transformed, 1.0); vSh = vec2((shW.x - (${X0.toFixed(2)})) / ${(X1 - X0).toFixed(2)}, (${Z1.toFixed(2)} - shW.z) / ${(Z1 - Z0).toFixed(2)});`);
          sh.fragmentShader = 'uniform sampler2D shT; uniform float shK; varying vec2 vSh;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `gl_FragColor.rgb *= 1.0 - texture2D(shT, vSh).a * shK;
            #include <dithering_fragment>`);
        };
        m2.customProgramCacheKey = () => 'mexcla-ground-shadow';
      });
      return { material: { set opacity(v) { shK.value = v; } } };
    })();
    // ── Cámara: vista de casita de muñecas. Se arrastra para girar; con la rueda (o pellizco del touchpad) se acerca
    // hacia donde apunta el mouse, y ya de cerca, arrastrar recorre el local. El encuadre se ajusta al tamaño.
    let yaw = 0, yawT = 0, drag = null, dragMoved = 0;
    let zoomU = 1, zoomT = 1, fitR = 17.5;
    const pan = new THREE.Vector3(), panT = new THREE.Vector3();
    const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), gp = new THREE.Vector3();
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    let ZMIN = 0.42; const ZMAX = 1.18;
    // Modo foto: sin interfaz, cámara libre (giro amplio, inclinación y más zoom) y descarga de la imagen.
    let photo = false, tilt = 1, tiltT = 1;
    const clampPan = () => { const lim = photo ? 1 : Math.max(0, (1 - zoomT) / (1 - ZMIN)); panT.x = Math.max(-6.5 * lim, Math.min(6.5 * lim, panT.x)); panT.z = Math.max(-3.8 * lim, Math.min(5.2 * lim, panT.z)); };
    const toNdc = (cx, cy) => { const b = el.getBoundingClientRect(); ndc.set(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1); };
    const setZoom = (z, cx, cy) => {
      const nz = Math.max(ZMIN, Math.min(ZMAX, z));
      if (cx != null && nz < zoomT) { // acercarse hacia lo que está bajo el mouse
        toNdc(cx, cy); ray.setFromCamera(ndc, cam);
        if (ray.ray.intersectPlane(ground, gp)) { const k = (1 - nz / zoomT) * 1.05; panT.x += (gp.x - look.x) * k; panT.z += (gp.z - look.z) * k; }
      }
      zoomT = nz; clampPan();
    };
    el.addEventListener('wheel', (e) => { if (zoom.id) return; e.preventDefault(); setZoom(zoomT * Math.exp(e.deltaY * (e.ctrlKey ? 0.012 : 0.0016)), e.clientX, e.clientY); }, { passive: false });
    el.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, pan: e.shiftKey || e.button === 2 }; dragMoved = 0; });
    el.addEventListener('contextmenu', (e) => { if (photo) e.preventDefault(); });
    window.addEventListener('pointerup', () => { drag = null; });
    let mouse = null; // el rayo para la ficha de mejoras se lanza a lo más una vez por cuadro, no en cada movimiento
    el.addEventListener('pointermove', (e) => {
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y; dragMoved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
        if (photo && !drag.pan) { yawT = Math.max(-1.15, Math.min(1.15, yawT - dx * 0.005)); tiltT = Math.max(0.45, Math.min(1.35, tiltT + dy * 0.004)); }
        else if (zoomT < 0.92 || photo) { // de cerca: arrastrar recorre el local, como un mapa
          const a = yaw + 0.42, k = fitR * zoomU * 0.0016;
          panT.x -= Math.cos(a) * dx * k; panT.z += Math.sin(a) * dx * k;
          panT.x -= Math.sin(a) * dy * k; panT.z -= Math.cos(a) * dy * k; clampPan();
        } else yawT = Math.max(-0.55, Math.min(0.55, yawT - dx * 0.004));
      }
      mouse = { x: e.clientX, y: e.clientY };
    });
    el.addEventListener('pointerleave', () => { mouse = null; hoverKey = null; tip.style.display = 'none'; });
    const pickHover = () => {
      if (!mouse) return; const e = mouse; mouse = null;
      if (photo) { hoverKey = null; tip.style.display = 'none'; el.style.cursor = drag ? 'grabbing' : 'grab'; return; }
      const b = el.getBoundingClientRect(); toNdc(e.x, e.y); ray.setFromCamera(ndc, cam);
      const hit = ray.intersectObjects(hoverables, true)[0];
      let g = hit?.object; while (g && !g.userData.key) g = g.parent;
      hoverKey = drag && dragMoved > 6 ? null : g?.userData.key || null;
      if (hoverKey) { const u = m.upgrades[hoverKey]; tip.style.display = ''; tip.style.left = `${e.x - b.left + 14}px`; tip.style.top = `${e.y - b.top + 10}px`; tip.innerHTML = `<b>${u.n}</b><span>Nivel ${u.lvl}/${u.max}</span><em>${u.lvl >= u.max ? 'Al máximo ★' : `${u.lvl ? 'Mejorar' : 'Instalar'} · ${u.cost}`}</em>`; el.style.cursor = 'pointer'; }
      else { tip.style.display = 'none'; el.style.cursor = drag ? 'grabbing' : 'grab'; }
    };
    el.addEventListener('click', () => { if (!hoverKey || dragMoved > 6) return; const g = hoverables.find((o) => o.userData.key === hoverKey); anchors.__up = new THREE.Vector3().setFromMatrixPosition(g.matrixWorld).add(new THREE.Vector3(0, 1, 0)); shoot('__all'); zoom = { id: '__up', z: 0, goal: 1, done: () => { keepFrame(); shotFor('mejoras'); m.onPick?.('mejoras'); } }; wrap.classList.add('zooming'); enterFx = true; });
    // Botones de zoom (para quien no usa rueda)
    const zbar = document.createElement('div'); zbar.className = 'hub3-zoom';
    [['＋', 'Acercar', () => setZoom(zoomT * 0.78)], ['−', 'Alejar', () => setZoom(zoomT / 0.78)], ['⤢', 'Ver todo', () => { zoomT = 1; panT.set(0, 0, 0); yawT = 0; }]].forEach(([t, lab, f]) => {
      const bz = document.createElement('button'); bz.type = 'button'; bz.textContent = t; bz.title = lab; bz.setAttribute('aria-label', lab); bz.onclick = (ev) => { ev.stopPropagation(); f(); }; zbar.append(bz); });
    const camBtn = document.createElement('button'); camBtn.type = 'button'; camBtn.className = 'cam'; camBtn.textContent = '📷'; camBtn.title = 'Modo foto'; camBtn.setAttribute('aria-label', 'Modo foto');
    camBtn.onclick = (ev) => { ev.stopPropagation(); setPhoto(true); }; zbar.append(camBtn);
    wrap.append(zbar);
    const pbar = document.createElement('div'); pbar.className = 'hub3-photo';
    pbar.innerHTML = '<span class="ph-help"><b>Modo foto</b> Arrastra para girar e inclinar · Shift + arrastrar para moverte · rueda para acercar</span>';
    const shotBtn = document.createElement('button'); shotBtn.type = 'button'; shotBtn.className = 'ph-shot'; shotBtn.textContent = '📸 Descargar foto';
    const outBtn = document.createElement('button'); outBtn.type = 'button'; outBtn.className = 'ph-out'; outBtn.textContent = 'Salir ✕';
    pbar.append(shotBtn, outBtn); wrap.append(pbar);
    const onKey = (e) => { if (e.key === 'Escape' && photo) setPhoto(false); };
    const setPhoto = (on) => {
      photo = on; ZMIN = on ? 0.26 : 0.42; document.body.classList.toggle('hub-photo', on); wrap.classList.toggle('photo', on);
      if (on) window.addEventListener('keydown', onKey); else { window.removeEventListener('keydown', onKey); tiltT = 1; yawT = Math.max(-0.55, Math.min(0.55, yawT)); setZoom(Math.max(zoomT, 0.42)); }
    };
    outBtn.onclick = (ev) => { ev.stopPropagation(); setPhoto(false); };
    shotBtn.onclick = (ev) => {
      ev.stopPropagation();
      const W = 2400, H = Math.round(W / Math.max(0.5, cam.aspect));
      try {
        const url = el.snapshot(1, null, W, H, 'image/png');
        const a = document.createElement('a'); a.href = url; a.download = `fonda-mexcla-${m.monthName || ''}-dia-${m.day || 1}.png`.toLowerCase().replace(/\s+/g, '-'); document.body.append(a); a.click(); a.remove();
        wrap.classList.add('flash'); setTimeout(() => wrap.classList.remove('flash'), 350);
      } catch { /* sin foto */ }
    };
    wrap.photoMode = setPhoto;
    // Ciclo de día (igual que la fachada).
    let anim = null;
    const dawn = pendingDawn; pendingDawn = false;
    if (dawn) anim = { kind: 'dawn', t: 0, dur: 1.8 };
    wrap.dayChange = (done) => { if (anim) return; anim = { kind: 'dusk', t: 0, dur: 2.2, done }; };
    const warm = new THREE.PointLight('#ffc070', 0, 16, 1.2); warm.position.set(0, 2.6, -0.6); scene.add(warm); lamps.push(warm);
    const ambient = (u) => {
      const mid = Math.min(1, u * 2), late = Math.max(0, u * 2 - 1);
      scene.background.copy(DAYBG).lerp(DUSK, mid).lerp(NIGHTBG, late);
      winM.forEach((w) => w.material.color.copy(scene.background));
      skyMat.color.set('#ffffff').lerp(new THREE.Color('#ffb48a'), mid * (1 - late)).lerp(new THREE.Color('#1a2352'), late);
      cloudMat.color.set('#ffffff').lerp(new THREE.Color('#ffc2a0'), mid * (1 - late)).lerp(new THREE.Color('#3a4374'), late); cloudMat.opacity = 1 - late * 0.6;
      if (shadowLayer) shadowLayer.material.opacity = 1 - u * 0.85;
      sunSp.material.opacity = 1 - u; sunSp.position.y = 19 - u * 14; stars.material.opacity = late; starMesh.visible = late > 0.01; moon.material.opacity = late; moon.visible = late > 0.01;
    };
    if (dawn) ambient(1);
    // ── Capa fija en memoria: el local, los muebles y el piso no se mueven. Se dibujan una vez (color + profundidad)
    // y en cada cuadro sólo se pega esa imagen y encima se dibuja lo que sí se mueve (gente, mariachi, papel picado,
    // cielo). Si la cámara se mueve (zoom, arrastre) se dibuja todo normal hasta que se queda quieta.
    {
      const DYN = 2, dyn = [backdrop, ...flags, ...chefs, boss, waiter.g, dog, pal.g, ...walkers.map((w) => w.g), ...band.map((mm) => mm.g), ...diners.map((p) => (p.standing ? p.g : p.arms[1]))];
      scene.traverse((o) => { if (o.userData.anim) dyn.push(o); });
      dyn.filter(Boolean).forEach((o) => o.traverse((c) => c.layers.set(DYN)));
      scene.traverse((o) => { if (o.isLight) o.layers.enableAll(); });
      cam.layers.enableAll();
      const sz = new THREE.Vector2();
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(1, 1) });
      const comp = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: { tC: { value: rt.texture }, tD: { value: rt.depthTexture } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D tC; uniform sampler2D tD; varying vec2 vUv;\nvoid main() { gl_FragColor = texture2D(tC, vUv); gl_FragDepth = texture2D(tD, vUv).x;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
        depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth,
      }));
      comp.frustumCulled = false; const compScene = new THREE.Scene(); compScene.add(comp);
      const lastM = new Float32Array(32); let still = 0, valid = false;
      el.invalidate = () => { valid = false; };
      el.customRender = (r, sc, c) => {
        c.updateMatrixWorld(); let moved = false; const a = c.matrixWorld.elements, b = c.projectionMatrix.elements;
        for (let i = 0; i < 16; i++) { if (Math.abs(a[i] - lastM[i]) > 1e-5 || Math.abs(b[i] - lastM[16 + i]) > 1e-5) moved = true; lastM[i] = a[i]; lastM[16 + i] = b[i]; }
        r.getDrawingBufferSize(sz);
        // Con la cámara quieta, la capa fija se dibuja una vez al doble de resolución (bordes suaves, sin dientes)
        // y se reduce al pegarla; si la pantalla ya es muy densa no hace falta. Tope: ~8 megapíxeles.
        const ss = r.getPixelRatio() >= 1.8 ? 1 : Math.max(1, Math.min(2, Math.sqrt(8.3e6 / (sz.x * sz.y))));
        const tw = Math.round(sz.x * ss), th = Math.round(sz.y * ss);
        if (rt.width !== tw || rt.height !== th) { rt.setSize(tw, th); valid = false; }
        el.moving = moved || !!anim || !!zoom.id;
        if (moved || anim || (PFX || '').includes('nocache')) { still = 0; valid = false; }
        else still++;
        if (!valid && still < 2) { c.layers.enableAll(); r.render(sc, c); return; }
        const bg = sc.background;
        if (!valid) { c.layers.set(0); sc.background = null; r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.render(sc, c); r.setRenderTarget(null); valid = true; }
        r.render(compScene, c);
        const ac = r.autoClear; r.autoClear = false; sc.background = null; c.layers.set(DYN);
        r.render(sc, c);
        r.autoClear = ac; sc.background = bg; c.layers.enableAll();
      };
    }
    const v = new THREE.Vector3(), look = new THREE.Vector3(0.2, 0.6, 0.6), lookT = new THREE.Vector3();
    // Dónde termina el acercamiento: de frente, a la altura de lo que se mira (el rostro para la cuadrilla y tu chef).
    const FOCUS = { cuadrilla: [2.6, 1.8, 0.2, 28], chef: [2.6, 1.8, 0.2, 28], mejoras: [3.0, 1.1, 0.9, 30], inventario: [3.0, 1.2, 0.8, 30], analitica: [2.6, 1.1, 0.8, 30],
      red: [3.0, 2.1, 0.1, 30], cartas: [2.6, 0.95, 0.6, 30], perfil: [2.6, 1.0, 0.7, 30], mapa: [3.2, 1.5, 0.7, 30], abasto: [4.4, 0.9, 1.0, 30], decoracion: [3.0, 1.9, 0.2, 30], __up: [2.6, null, 0.7, 30] };
    const endPose = (id, from) => {
      const A = anchors[id], [d, fy, up, fov] = FOCUS[id] || [3.0, 1.2, 0.8, 30];
      const target = new THREE.Vector3(A.x, fy == null ? A.y - 0.6 : fy, A.z);
      if (id === 'cuadrilla' && chefs[0]) target.set(chefs[0].position.x, fy, chefs[0].position.z);
      if (id === 'chef' && boss) target.set(boss.position.x, fy, boss.position.z);
      const dir = new THREE.Vector3(from.x - target.x, 0, from.z - target.z).normalize();
      return { pos: target.clone().addScaledVector(dir, d).add(new THREE.Vector3(0, up, 0)), target, fov };
    };
    const frameShot = (id) => {
      const A = anchors[id]; if (!A) return false;
      const c2 = new THREE.PerspectiveCamera(30, 1100 / 300, 0.1, 200); c2.layers.enableAll();
      const dir = new THREE.Vector3(Math.sin(0.42), 0.42, Math.cos(0.42)).normalize();
      const tgt = A.clone(); tgt.y = Math.min(1.3, A.y * 0.45);
      c2.position.copy(tgt).addScaledVector(dir, id === 'abasto' || id === 'mapa' ? 8.5 : 7); c2.lookAt(tgt);
      flags.forEach((f) => { f.visible = false; });
      try { hubShots[id] = canvas.snapshot(0.8, c2, 1100, 300); return true; } catch { return false; } finally { flags.forEach((f) => { f.visible = true; }); }
    };
    shotFor = (id) => { if (!hubShots[id]) frameShot(id); };
    let born = null, frameN = 0; const shotQ = Object.keys(anchors).filter((k) => !k.startsWith('__') && !hubShots[k]);
    const tick = (t, dt) => {
      const ease = (k) => 1 - Math.exp(-dt * k); // suavizado igual a cualquier velocidad de cuadros
      if (anim) {
        anim.t += dt; const u = Math.min(1, anim.t / anim.dur);
        ambient(anim.kind === 'dusk' ? u : 1 - u);
        if (u >= 1) { if (anim.kind === 'dusk') { if (!anim.fired) { anim.fired = true; setTimeout(() => anim?.done?.(), 250); } } else anim = null; }
      }
      if (myDecor) myDecor(t);
      decorAnim.forEach((a, i) => a.userData.tick?.(t + i));
      cloudT.offset.x -= dt * 0.0025;
      flags.forEach((f, i) => { f.rotation.x = Math.sin(t * 0.9 + i * 0.7) * 0.08; });
      // Al acercarte a la cuadrilla (o a tu chef), voltea a verte; al alejarte regresa a lo suyo.
      const faceCam = (o, want, base, wob) => { const tgt = want ? Math.atan2(cam.position.x - o.position.x, cam.position.z - o.position.z) : base;
        o.userData.cur ??= base; let dd = tgt - o.userData.cur; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); o.userData.cur += dd * ease(want ? 5 : 3); o.rotation.y = o.userData.cur + (want ? 0 : wob); };
      chefs.forEach((c, i) => { faceCam(c, zoom.id === 'cuadrilla' && i === 0 && zoom.goal === 1 || (zoom.id === 'cuadrilla' && i === 0 && zoom.z > 0.5), c.userData.ry, Math.sin(t * 0.35 + i * 2) * 0.12); c.scale.set(0.95, 0.95 * (1 + Math.sin(t * 1.7 + i) * 0.008), 0.95); });
      if (boss) { faceCam(boss, zoom.id === 'chef' && (zoom.goal === 1 || zoom.z > 0.5), -0.4, Math.sin(t * 0.25) * 0.12); boss.scale.y = 1 + Math.sin(t * 1.5) * 0.008; }
      diners.forEach((p) => { const u = Math.sin(t * 0.9 + p.phase); if (p.standing) { p.g.rotation.z = u * 0.02; return; } p.arms[1].rotation.x = -0.5 + Math.max(0, u) * 0.35; });
      // El mariachi lleva el compás (≈100 bpm): todos mueven la cabeza y el cuerpo a tiempo, cada quien con su instrumento.
      const beat = t * Math.PI * 1.67;
      band.forEach((mm, i) => { const b = Math.sin(beat + i * 0.15), half = Math.sin(beat / 2 + i * 0.4);
        mm.head.rotation.x = Math.max(0, b) * 0.06; mm.head.rotation.z = half * 0.04; mm.g.rotation.y = mm.base + half * 0.05; mm.g.position.y = Math.max(0, b) * 0.01;
        if (mm.inst === 'violin') mm.ins.userData.bow.position.x = 0.26 + Math.sin(beat / 2 + i) * 0.09;
        else if (mm.inst === 'trompeta') mm.ins.rotation.x = Math.PI / 2 - 0.2 + Math.max(0, half) * 0.12;
        else mm.arms[1].rotation.x = -1.1 + Math.sin(beat * 2 + i) * 0.1; });
      // Mesera: avanza, se detiene un momento en cada mesa y gira con suavidad.
      { const len = routeLen; wk.d += dt * (wk.wait > 0 ? 0 : 0.75); if (wk.wait > 0) wk.wait -= dt;
        const u = (((wk.d / len) % 1) + 1) % 1; const near = [0.08, 0.36, 0.62].some((q) => Math.abs(u - q) < 0.004);
        if (near && wk.wait <= 0 && t - wk.last > 3) { wk.wait = 1.6; wk.last = t; }
        const pt = route.getPointAt(u), ah = route.getPointAt((u + 0.01) % 1); waiter.g.position.copy(pt);
        const goal = Math.atan2(ah.x - pt.x, ah.z - pt.z); let dy = goal - waiter.g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); waiter.g.rotation.y += dy * Math.min(1, dt * 6);
        const moving = wk.wait <= 0, ph = (wk.d / 0.32) * Math.PI, st = moving ? Math.sin(ph) : 0;
        waiter.legs[0].rotation.x += (st * 0.45 - waiter.legs[0].rotation.x) * Math.min(1, dt * 10); waiter.legs[1].rotation.x += (-st * 0.45 - waiter.legs[1].rotation.x) * Math.min(1, dt * 10);
        waiter.arms[0].rotation.x = -st * 0.3; waiter.g.position.y = moving ? Math.abs(Math.cos(ph)) * 0.03 : 0; }
      walkers.forEach((w) => stepWalker(w, t));
      { const lead = walkers[1], x = lead.g.position.x - 0.9 * lead.dir; dog.position.set(x, 0, lead.z + 0.35); dog.rotation.y = lead.dir > 0 ? Math.PI / 2 : -Math.PI / 2; const st = Math.sin(t * 14); dog.userData.legs.forEach((l, k) => { l.rotation.x = (k % 2 ? st : -st) * 0.5; }); dog.userData.tail.rotation.z = Math.sin(t * 12) * 0.5; dog.position.y = Math.abs(st) * 0.02; }
      stepWalker(pal, t);
      yaw += (yawT - yaw) * ease(6); if (Math.abs(yawT - yaw) < 1e-5) yaw = yawT;
      tilt += (tiltT - tilt) * ease(6); if (Math.abs(tiltT - tilt) < 1e-5) tilt = tiltT;
      // El telón del cielo gira con la cámara: al rodear la fonda nunca se le ve la orilla.
      if (backdrop.userData.yaw !== yaw) { const B = backdrop.userData.base, q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
        backdrop.position.copy(B.p).sub(B.L0).applyQuaternion(q).add(B.L0); backdrop.quaternion.copy(q).multiply(B.q); backdrop.userData.yaw = yaw; }
      const ez = ease(8); zoomU += (zoomT - zoomU) * ez; pan.lerp(panT, ez);
      if (Math.abs(zoomT - zoomU) < 1e-4) zoomU = zoomT; if (pan.distanceToSquared(panT) < 1e-8) pan.copy(panT);
      pickHover();
      const f = focus && anchors[focus];
      lookT.set(f ? f.x * 0.5 : 0.2, f ? 0.9 : 0.6, f ? f.z * 0.5 + 0.3 : 0.6).add(pan);
      look.lerp(lookT, ease(3.5)); if (look.distanceToSquared(lookT) < 1e-8) look.copy(lookT);
      const R = (f ? 15.5 : 17.5) * (fitR / 17.5) * zoomU;
      cam.position.set(look.x + Math.sin(yaw + 0.42) * R, look.y + 10.9 * (R / 17.5) * tilt - (f ? 1 : 0), look.z + Math.cos(yaw + 0.42) * R);
      const za = zoom.id && anchors[zoom.id];
      if (za) {
        if (zoom.hold > 0) zoom.hold -= dt; // al volver de una sección, espera a que la foto termine de crecer
        else { zoom.z += Math.sign(zoom.goal - zoom.z) * dt / (zoom.goal ? 1.15 : 1.3); zoom.z = Math.max(0, Math.min(1, zoom.z)); }
        const z0 = zoom.z, e = z0 < 0.5 ? 4 * z0 * z0 * z0 : 1 - Math.pow(-2 * z0 + 2, 3) / 2; // ease in-out cúbica
        const aim = Math.min(1, e * 1.35); // la mirada llega un poco antes que la cámara
        const P = endPose(zoom.id, cam.position);
        const from = v.copy(cam.position);
        cam.position.lerpVectors(from, P.pos, e); cam.position.y += Math.sin(e * Math.PI) * 0.7; // arco suave
        cam.lookAt(look.clone().lerp(P.target, aim));
        cam.fov = 34 + (P.fov - 34) * e; cam.updateProjectionMatrix();
        flags.forEach((f) => { f.visible = e < 0.12 || P.target.z > 1; }); // el papel picado no se atraviesa
        wrap.style.setProperty('--zf', '0');
        if (zoom.goal && zoom.z >= 1 && zoom.done) { const d = zoom.done; zoom.done = null; d(); }
        if (!zoom.goal && zoom.z <= 0) { zoom.id = null; flags.forEach((f) => { f.visible = true; }); }
        pinsEl.style.opacity = String(Math.max(0, 1 - e * 3));
      } else { cam.lookAt(look); pinsEl.style.opacity = '1'; wrap.style.setProperty('--zf', '0'); }
      // Fotos de cada rincón para el encabezado de su sección (una cada pocos cuadros, sin que se note).
      if (t - (born ??= t) > 1.2 && !zoom.id && shotQ.length && (frameN++ % 5 === 0)) {
        if (!frameShot(shotQ.shift())) shotQ.length = 0;
      }
      // Marcas: siguen a su objeto en pantalla.
      const W2 = wrap.clientWidth, H2 = wrap.clientHeight;
      for (const p of pinsEl.children) { const a = anchors[p.dataset.id]; if (!a) { p.style.display = 'none'; continue; } v.copy(a).project(cam); p.style.left = `${((v.x + 1) / 2) * W2}px`; p.style.top = `${((1 - v.y) / 2) * H2}px`; }
    };
    // Encuadre según el tamaño: en pantallas angostas se aleja lo justo para que quepa todo el local.
    tick.resize = () => { const t = Math.tan((34 * Math.PI) / 360); fitR = Math.max(9.2 / (t * cam.aspect), 5.35 / t); };
    return tick;
  }, { maxDpr: 2, adaptive: true, aa: false });
  (m.pins || []).forEach((p) => {
    const b = document.createElement('button'); b.className = `hub3-pin ${p.tone || ''}`; b.dataset.id = p.id;
    b.innerHTML = `<span class="ico">${p.icon || ''}</span><span class="txt"><b>${p.label}</b><small>${p.sub || ''}</small></span>`;
    b.addEventListener('click', () => pick(p.id));
    pinsEl.append(b);
  });
  wrap.append(canvas, pinsEl, tip);
  return wrap;
}
