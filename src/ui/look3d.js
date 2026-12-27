// Panel en 3D (sólo diseño): chefs con su traje y platillos modelados con Three.js.
// - chefStage(look): lienzo vivo con el chef girando sobre una base de talavera (se arrastra para girarlo).
// - chefShot(look) / dishShot(dish): fotos fijas (dataURL) para las tarjetas, con un solo renderer oculto.
import { uiDpr } from './stage.js';
import * as THREE from '../vendor/three.module.js';
import { RoundedBoxGeometry } from '../vendor/three-roundedbox.js';
import { SKINS, HAIRS } from '../data/outfits.js';

const INK = '#0d1a40';
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const RB = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, r);
function mesh(geo, mat, x, y, z, o = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz;
  if (o.s) m.scale.set(...o.s);
  (o.to).add(m);
  return m;
}
const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
function canvasTex(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ───────── Trajes: qué lleva cada uno (sólo apariencia) ─────────
// top: color del torso · trim: ribete/bordado · bottom: pants|skirt|dress · hat: toque|santa|sombrero|flores|cinta|none
const WEAR = {
  chef: { top: '#ffffff', buttons: '#c9cdd6', bottom: 'pants', low: '#2b2f3a', hat: 'toque', apron: true, scarf: '#d62839' },
  ejecutivo: { top: '#1c1f2a', buttons: '#f2c14e', bottom: 'pants', low: '#1c1f2a', hat: 'toque', toque: '#1c1f2a', scarf: '#f2c14e' },
  navidad: { top: '#c8102e', trim: '#fffdf6', buttons: '#fffdf6', bottom: 'pants', low: '#1f8a4c', hat: 'santa' },
  navidena: { top: '#1f8a4c', trim: '#fffdf6', buttons: '#fffdf6', bottom: 'skirt', low: '#c8102e', skirtTrim: '#fffdf6', hat: 'santa', long: true },
  charro: { top: '#1c1c1c', trim: '#c9cdd6', buttons: '#e3e7ef', bottom: 'pants', low: '#1c1c1c', sideButtons: true, hat: 'sombrero', brim: '#d9c49a', band: '#c9cdd6', bow: '#c8102e' },
  china: { top: '#ffffff', trim: '#e4007c', bottom: 'skirt', low: '#c8102e', skirtBand: '#1f8a4c', sequins: true, hat: 'none', braids: true, rebozo: '#1f4fa8', long: true },
  tehuana: { top: '#3a1f4a', trim: '#f2c14e', flowers: true, bottom: 'skirt', low: '#7a1424', skirtTrim: '#ffffff', hat: 'flores', long: true },
  jarocha: { top: '#ffffff', trim: '#ffffff', bottom: 'skirt', low: '#ffffff', skirtTrim: '#f2f2f2', apronBlack: true, hat: 'flores', rebozo: '#c8102e', long: true },
  jarocho: { top: '#ffffff', trim: '#f0f0f0', bottom: 'pants', low: '#ffffff', hat: 'sombrero', brim: '#e9d7a8', band: '#1c1c1c', scarf: '#c8102e' },
  huipil: { top: '#ffffff', trim: '#e4007c', flowers: true, bottom: 'skirt', low: '#ffffff', skirtTrim: '#e4007c', hat: 'flores', long: true },
  raramuri: { top: '#f7e7a8', trim: '#e4007c', bottom: 'skirt', low: '#1fb5c9', layers: ['#e4007c', '#f2c14e', '#1fb5c9'], hat: 'cinta', band: '#c8102e', long: true },
  guayabera: { top: '#eaf4ff', trim: '#cfe2f7', bottom: 'pants', low: '#d8c4a0', hat: 'none' },
  gala: { top: '#2b3a67', trim: '#2b3a67', bottom: 'pants', low: '#2b3a67', tie: '#c8102e', shirt: true, hat: 'none' },
  smoking: { top: '#14161d', trim: '#14161d', bottom: 'pants', low: '#14161d', bowtie: '#14161d', shirt: true, hat: 'none' },
  norteno: { top: '#3a5a8a', trim: '#f2e6c8', buttons: '#f2e6c8', bottom: 'pants', low: '#2b3a67', hat: 'sombrero', brim: '#e9d7a8', band: '#6b3e1f', scarf: '#c8102e' },
  huasteco: { top: '#ffffff', trim: '#f0f0f0', bottom: 'pants', low: '#ffffff', hat: 'sombrero', brim: '#f2e6c8', band: '#1c1c22', scarf: '#c8102e', bag: '#e4007c' },
  purepecha: { top: '#ffffff', trim: '#1f4fa8', bottom: 'skirt', low: '#1c1c22', skirtTrim: '#e4007c', rebozo: '#1f4fa8', braids: true, hat: 'none', long: true },
  chiapaneca: { top: '#1c1c22', trim: '#f2c14e', flowers: true, bottom: 'skirt', low: '#1c1c22', layers: ['#1c1c22', '#2a2a33'], sequins: true, skirtTrim: '#f2c14e', hat: 'flores', long: true },
  taquero: { top: '#ffffff', bottom: 'pants', low: '#2b3a67', apron: true, hat: 'gorra', cap: '#c8102e', scarf: '#2fa84f' },
  panadero: { top: '#fff3dc', buttons: '#c4955a', bottom: 'pants', low: '#6b3e1f', apron: true, hat: 'toque', toque: '#fff3dc' },
  pastelera: { top: '#ffd1e8', buttons: '#ffffff', bottom: 'skirt', low: '#e4007c', skirtTrim: '#ffffff', hat: 'toque', toque: '#ffd1e8', long: true },
  mariachi: { top: '#fffdf6', trim: '#d9a520', buttons: '#d9a520', bottom: 'pants', low: '#fffdf6', sideButtons: true, hat: 'sombrero', brim: '#fffdf6', band: '#d9a520', bow: '#c8102e' },
  dorado: { top: '#d9a520', buttons: '#fffdf6', bottom: 'pants', low: '#14161d', hat: 'toque', toque: '#f2c14e', scarf: '#14161d', gold: true },
  vestido: { top: '#9b1d4a', trim: '#f2c14e', bottom: 'dress', low: '#9b1d4a', hat: 'none', sparkle: true, long: true },
};

// ───────── Chef 3D ─────────
export function buildChef(look) {
  const w = WEAR[look.outfit] || WEAR.chef;
  const [sk] = SKINS[look.skin] || SKINS.canela;
  const hr = HAIRS[look.hair] || HAIRS.negro;
  const g = new THREE.Group();
  const skin = M(sk, { roughness: 0.5 }), hair = M(hr, { roughness: 0.75 });
  const topM = M(w.top, w.gold ? { metalness: 0.55, roughness: 0.35 } : { roughness: 0.7 }), lowM = M(w.low, { roughness: 0.75 });
  const trimM = M(w.trim || w.top, { roughness: 0.6 });
  // Piernas y zapatos
  if (w.bottom === 'pants') {
    [-0.17, 0.17].forEach((x) => {
      mesh(new THREE.CapsuleGeometry(0.13, 0.42, 6, 14), lowM, x, 0.42, 0, { to: g });
      if (w.sideButtons) for (let i = 0; i < 4; i++) mesh(new THREE.SphereGeometry(0.022, 8, 6), M('#e3e7ef', { metalness: 0.9, roughness: 0.2 }), x + Math.sign(x) * 0.13, 0.25 + i * 0.12, 0, { to: g });
    });
  } else {
    // Falda acampanada (con olanes o capas según el traje)
    const len = w.bottom === 'dress' ? 0.82 : 0.68;
    const layers = w.layers || [w.low];
    layers.forEach((col, i) => {
      const y0 = 0.08 + i * (len / layers.length) * 0.55;
      mesh(lathe([[0.2, len], [0.24, len * 0.7], [0.4, 0.12], [0.44, 0.05]].map(([r, y]) => [r - i * 0.03, y * (1 - i * 0.18)]), 32), M(col, { roughness: 0.75, side: THREE.DoubleSide }), 0, y0, 0, { to: g });
    });
    if (w.skirtBand) mesh(lathe([[0.21, 0.66], [0.25, 0.5], [0.33, 0.34]], 32), M(w.skirtBand, { roughness: 0.7, side: THREE.DoubleSide }), 0, 0.09, 0, { to: g });
    if (w.skirtTrim) mesh(new THREE.TorusGeometry(0.43, 0.035, 8, 40), M(w.skirtTrim, { roughness: 0.8 }), 0, 0.12, 0, { to: g, rx: Math.PI / 2 });
    if (w.sequins) for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 0.18 + (i % 5) * 0.08, r = 0.4 - (y - 0.15) * 0.45; mesh(new THREE.SphereGeometry(0.018, 6, 4), M('#f2c14e', { metalness: 0.9, roughness: 0.2 }), Math.cos(a) * r, y, Math.sin(a) * r, { to: g }); }
    if (w.sparkle) for (let i = 0; i < 30; i++) { const a = i * 2.1, y = 0.15 + (i % 6) * 0.11, r = 0.42 - (y - 0.1) * 0.3; mesh(new THREE.OctahedronGeometry(0.015), M('#fff3c4', { metalness: 1, roughness: 0.1, emissive: '#5a4a10' }), Math.cos(a) * r, y, Math.sin(a) * r, { to: g }); }
    if (w.apronBlack) mesh(RB(0.36, 0.42, 0.04, 0.02), M('#1c1c1c', { roughness: 0.5 }), 0, 0.55, 0.3, { to: g, rx: -0.25 });
  }
  [-0.17, 0.17].forEach((x) => mesh(RB(0.2, 0.12, 0.34, 0.05), M(w.bottom === 'pants' ? '#2a1a12' : '#c8102e', { roughness: 0.4 }), x, 0.06, 0.05, { to: g }));
  // Torso
  const torso = mesh(new THREE.CapsuleGeometry(0.34, 0.44, 8, 24), topM, 0, 1.12, 0, { to: g, s: [1, 1, 0.85] });
  if (w.shirt) { mesh(new THREE.BoxGeometry(0.2, 0.36, 0.05), M('#ffffff'), 0, 1.28, 0.27, { to: g, rx: -0.12 }); }
  if (w.buttons) [[-0.1, 1.28], [0.1, 1.28], [-0.1, 1.12], [0.1, 1.12], [-0.1, 0.96], [0.1, 0.96]].forEach(([x, y]) => mesh(new THREE.SphereGeometry(0.03, 10, 8), M(w.buttons, { metalness: 0.7, roughness: 0.25 }), x, y, 0.29, { to: g }));
  if (w.trim && w.trim !== w.top) {
    mesh(new THREE.TorusGeometry(0.33, 0.04, 8, 32), trimM, 0, 0.82, 0, { to: g, rx: Math.PI / 2, s: [1, 0.85, 1] });
    mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 24), trimM, 0, 1.47, 0, { to: g, rx: Math.PI / 2 });
  }
  if (w.flowers) for (let i = 0; i < 9; i++) { const a = -0.9 + i * 0.22; mesh(new THREE.SphereGeometry(0.045, 10, 8), M(['#e4007c', '#f2c14e', '#1fb5c9', '#ff7ab8'][i % 4], { roughness: 0.5 }), Math.sin(a) * 0.33, 1.28 - Math.abs(a) * 0.12, Math.cos(a) * 0.27, { to: g }); }
  if (w.apron) mesh(RB(0.44, 0.5, 0.04, 0.02), M(look.apron || '#2fa84f', { roughness: 0.7 }), 0, 0.84, 0.3, { to: g, rx: -0.08 });
  if (w.scarf) mesh(new THREE.TorusGeometry(0.17, 0.05, 8, 20), M(w.scarf), 0, 1.5, 0.02, { to: g, rx: Math.PI / 2 });
  if (w.tie) mesh(new THREE.ConeGeometry(0.05, 0.3, 4), M(w.tie), 0, 1.25, 0.3, { to: g, rx: Math.PI });
  if (w.bowtie || w.bow) [-1, 1].forEach((s) => mesh(new THREE.ConeGeometry(0.055, 0.1, 4), M(w.bowtie || w.bow), s * 0.05, 1.45, 0.25, { to: g, rz: s * Math.PI / 2 }));
  if (w.bag) { mesh(new THREE.TorusGeometry(0.42, 0.02, 6, 24, Math.PI), M(w.bag), 0.05, 1.05, 0.05, { to: g, rz: -0.9 }); mesh(RB(0.26, 0.28, 0.06, 0.03), M(w.bag, { roughness: 0.8 }), 0.36, 0.72, 0.12, { to: g }); }
  if (w.rebozo) mesh(new THREE.TorusGeometry(0.33, 0.07, 8, 32, Math.PI * 1.3), M(w.rebozo, { roughness: 0.85 }), 0, 1.32, -0.02, { to: g, rx: Math.PI / 2 + 0.25, rz: Math.PI * 0.85 });
  // Brazos
  const arm = (s) => {
    const sh = new THREE.Group(); sh.position.set(s * 0.4, 1.38, 0); sh.rotation.z = s * 0.22; g.add(sh);
    mesh(new THREE.CapsuleGeometry(0.1, 0.42, 6, 12), topM, 0, -0.27, 0, { to: sh });
    if (w.trim && w.trim !== w.top) mesh(new THREE.TorusGeometry(0.1, 0.025, 6, 16), trimM, 0, -0.5, 0, { to: sh, rx: Math.PI / 2 });
    mesh(new THREE.SphereGeometry(0.1, 14, 10), skin, 0, -0.6, 0.02, { to: sh });
    return sh;
  };
  arm(-1); arm(1);
  // Cabeza
  const head = new THREE.Group(); head.position.y = 1.95; g.add(head);
  mesh(new THREE.SphereGeometry(0.36, 32, 24), skin, 0, 0, 0, { to: head });
  [-1, 1].forEach((s) => mesh(new THREE.SphereGeometry(0.07, 12, 10), skin, s * 0.35, -0.02, 0, { to: head }));
  [-0.13, 0.13].forEach((x) => {
    mesh(new THREE.SphereGeometry(0.06, 14, 10), M('#ffffff', { roughness: 0.2 }), x, 0.04, 0.31, { to: head, s: [1, 1.15, 0.6] });
    mesh(new THREE.SphereGeometry(0.035, 12, 10), M(INK, { roughness: 0.15 }), x, 0.035, 0.345, { to: head });
    mesh(new THREE.SphereGeometry(0.012, 6, 4), M('#ffffff', { emissive: '#ffffff' }), x + 0.012, 0.05, 0.375, { to: head });
    mesh(new THREE.CapsuleGeometry(0.014, 0.07, 3, 6), hair, x, 0.14, 0.32, { to: head, rz: Math.PI / 2 + (x > 0 ? -0.15 : 0.15) });
  });
  mesh(new THREE.SphereGeometry(0.045, 12, 10), M(sk, { roughness: 0.45 }), 0, -0.04, 0.36, { to: head });
  mesh(new THREE.TorusGeometry(0.08, 0.016, 6, 16, Math.PI), M('#8a2a1a'), 0, -0.12, 0.31, { to: head, rz: Math.PI, rx: 0.25 });
  [-1, 1].forEach((s) => mesh(new THREE.SphereGeometry(0.05, 10, 8), M('#ff8fa3', { roughness: 0.6, transparent: true, opacity: 0.45 }), s * 0.21, -0.07, 0.27, { to: head }));
  // Cabello
  mesh(new THREE.SphereGeometry(0.375, 28, 14, 0, Math.PI * 2, 0, 1.25), hair, 0, 0.03, -0.02, { to: head });
  if (w.long) {
    mesh(new THREE.CapsuleGeometry(0.26, 0.25, 6, 16), hair, 0, -0.25, -0.16, { to: head, s: [1.2, 1, 0.6] });
  }
  if (w.braids) [-1, 1].forEach((s) => {
    for (let i = 0; i < 4; i++) mesh(new THREE.SphereGeometry(0.06 - i * 0.006, 10, 8), hair, s * 0.28, -0.25 - i * 0.1, 0.02, { to: head });
    mesh(new THREE.TorusGeometry(0.04, 0.015, 6, 12), M('#e4007c'), s * 0.28, -0.66, 0.02, { to: head });
  });
  // Sombreros y tocados
  if (w.hat === 'toque') {
    const tq = M(w.toque || '#ffffff', { roughness: 0.85 });
    mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 28), tq, 0, 0.36, 0, { to: head });
    [[-0.15, 0], [0.15, 0], [0, -0.13], [0, 0.13], [0, 0]].forEach(([x, z]) => mesh(new THREE.SphereGeometry(0.2, 18, 14), tq, x, 0.56, z, { to: head }));
  } else if (w.hat === 'santa') {
    mesh(new THREE.TorusGeometry(0.32, 0.07, 10, 28), M('#fffdf6', { roughness: 0.95 }), 0, 0.28, 0, { to: head, rx: Math.PI / 2 });
    mesh(new THREE.ConeGeometry(0.32, 0.7, 24), M('#c8102e', { roughness: 0.75 }), 0.08, 0.6, -0.04, { to: head, rz: -0.45 });
    mesh(new THREE.SphereGeometry(0.09, 12, 10), M('#fffdf6', { roughness: 0.95 }), 0.38, 0.82, -0.04, { to: head });
  } else if (w.hat === 'sombrero') {
    const br = M(w.brim, { roughness: 0.9 });
    mesh(lathe([[0, 0.02], [0.4, 0.0], [0.72, 0.04], [0.8, 0.12], [0.78, 0.13], [0.7, 0.07], [0.4, 0.04], [0, 0.05]], 40), br, 0, 0.18, 0, { to: head });
    mesh(lathe([[0.27, 0], [0.25, 0.25], [0.18, 0.4], [0, 0.43]], 28), br, 0, 0.2, 0, { to: head });
    mesh(new THREE.TorusGeometry(0.265, 0.03, 8, 28), M(w.band, { metalness: 0.5, roughness: 0.4 }), 0, 0.26, 0, { to: head, rx: Math.PI / 2 });
  } else if (w.hat === 'flores') {
    for (let i = 0; i < 7; i++) { const a = -1.3 + i * 0.43; mesh(new THREE.SphereGeometry(0.08, 12, 10), M(['#e4007c', '#f2c14e', '#c8102e', '#ff7ab8'][i % 4], { roughness: 0.5 }), Math.sin(a) * 0.33, 0.24 + Math.cos(a) * 0.05, Math.cos(a) * 0.12 - 0.05, { to: head }); }
  } else if (w.hat === 'gorra') {
    const cm = M(w.cap || '#c8102e', { roughness: 0.7 });
    mesh(new THREE.SphereGeometry(0.385, 28, 14, 0, Math.PI * 2, 0, 1.35), cm, 0, 0.06, 0, { to: head });
    mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 24, 1, false, -Math.PI / 2, Math.PI), cm, 0, 0.12, 0.2, { to: head, rx: 0.12, s: [1, 1, 1.3] });
    mesh(new THREE.SphereGeometry(0.04, 8, 6), cm, 0, 0.44, 0, { to: head });
  } else if (w.hat === 'cinta') {
    mesh(new THREE.TorusGeometry(0.365, 0.035, 8, 32), M(w.band), 0, 0.12, 0, { to: head, rx: Math.PI / 2 - 0.1 });
  }
  g.userData.torso = torso;
  return g;
}

// ───────── Platillos 3D ─────────
const PLATE_TEX = () => canvasTex(256, 256, (c, w) => {
  c.fillStyle = '#fbf8f0'; c.fillRect(0, 0, w, w);
  c.strokeStyle = '#1f4fa8'; c.lineWidth = 6; c.setLineDash([4, 12]); c.lineCap = 'round';
  c.beginPath(); c.arc(128, 128, 112, 0, 7); c.stroke(); c.setLineDash([]);
  c.lineWidth = 3; c.beginPath(); c.arc(128, 128, 98, 0, 7); c.stroke();
});
function talaveraPlate(g, r = 1) {
  const t = PLATE_TEX();
  const m = new THREE.Mesh(lathe([[0, 0], [0.62 * r, 0], [0.78 * r, 0.06], [1.0 * r, 0.12], [1.02 * r, 0.14], [0.97 * r, 0.13], [0.74 * r, 0.09], [0, 0.07]], 48), new THREE.MeshStandardMaterial({ color: '#fbf8f0', roughness: 0.25 }));
  m.castShadow = m.receiveShadow = true; g.add(m);
  const top = new THREE.Mesh(new THREE.CircleGeometry(1.0 * r, 48), new THREE.MeshStandardMaterial({ map: t, roughness: 0.25, transparent: true }));
  top.rotation.x = -Math.PI / 2; top.position.y = 0.075; top.receiveShadow = true; g.add(top);
}
const blob = (r, h, seg = 24) => lathe([[0, 0], [r, 0], [r * 1.02, h * 0.4], [r * 0.85, h * 0.85], [0, h]], seg);

const DISHES = {
  // Mole negro: salsa espesa brillante, pieza de pollo, ajonjolí, arroz rojo.
  'Mole negro tradicional': (g) => {
    talaveraPlate(g);
    mesh(new THREE.CylinderGeometry(0.72, 0.76, 0.06, 40), M('#2a120c', { roughness: 0.18 }), 0.05, 0.1, 0.02, { to: g });
    mesh(blob(0.34, 0.2), M('#3a1a10', { roughness: 0.2 }), 0.1, 0.11, 0, { to: g, s: [1.3, 1, 0.9] });
    mesh(new THREE.CapsuleGeometry(0.06, 0.3, 4, 8), M('#f0dcc0', { roughness: 0.45 }), 0.48, 0.24, -0.2, { to: g, rz: 1.25, ry: 0.5 });
    mesh(new THREE.SphereGeometry(0.06, 10, 8), M('#f0dcc0', { roughness: 0.45 }), 0.64, 0.25, -0.3, { to: g });
    for (let i = 0; i < 40; i++) { const a = i * 2.39, d = Math.sqrt(i / 40) * 0.5; mesh(new THREE.SphereGeometry(0.026, 6, 4), M('#f6e3b6', { roughness: 0.6 }), 0.1 + Math.cos(a) * d, 0.2 + (d < 0.34 ? 0.12 * (1 - d / 0.34) : 0), Math.sin(a) * d * 0.9, { to: g, s: [1.4, 0.6, 1] }); }
    // Arroz rojo a un lado
    for (let i = 0; i < 60; i++) { const a = i * 2.4, d = Math.sqrt(i / 60) * 0.3; mesh(new THREE.CapsuleGeometry(0.012, 0.03, 2, 4), M('#e8743a', { roughness: 0.6 }), -0.5 + Math.cos(a) * d, 0.12 + (0.3 - d) * 0.25, 0.25 + Math.sin(a) * d * 0.8, { to: g, rz: a, rx: a * 0.7 }); }
    mesh(new THREE.SphereGeometry(0.04, 8, 6), M('#3f9b3a'), -0.45, 0.22, 0.2, { to: g });
  },
  // Tlayuda: tortilla grande tostada, frijol untado, tasajo, quesillo deshebrado y aguacate.
  'Tlayuda con tasajo': (g) => {
    mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.04, 48), M('#b5562a', { roughness: 0.85 }), 0, 0.02, 0, { to: g });
    const tor = canvasTex(256, 256, (c) => { c.fillStyle = '#e2b86a'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(${120 + Math.random() * 60},70,20,${0.25 + Math.random() * 0.3})`; c.beginPath(); c.arc(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 7, 0, 7); c.fill(); } });
    mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.03, 48), new THREE.MeshStandardMaterial({ map: tor, roughness: 0.8 }), 0, 0.06, 0, { to: g });
    mesh(new THREE.CylinderGeometry(0.8, 0.82, 0.015, 40), M('#3a2418', { roughness: 0.5 }), 0, 0.08, 0, { to: g });
    for (let i = 0; i < 6; i++) mesh(RB(0.5, 0.05, 0.13, 0.03), M(['#7a2e1c', '#8a3a22'][i % 2], { roughness: 0.55 }), -0.15 + (i % 3) * 0.18, 0.12 + i * 0.012, -0.25 + Math.floor(i / 3) * 0.3, { to: g, ry: 0.4 + i * 0.3 });
    for (let i = 0; i < 18; i++) mesh(new THREE.TorusGeometry(0.06 + (i % 3) * 0.02, 0.012, 4, 10, Math.PI * 1.3), M('#fffbe9', { roughness: 0.5 }), Math.cos(i * 1.9) * 0.5, 0.15, Math.sin(i * 1.9) * 0.45, { to: g, rx: Math.PI / 2, rz: i });
    for (let i = 0; i < 3; i++) { const s = mesh(new THREE.SphereGeometry(0.16, 16, 10), M('#7cb342', { roughness: 0.4 }), 0.35 + i * 0.12, 0.13, 0.35 - i * 0.1, { to: g, s: [1, 0.35, 0.6], ry: 0.6 }); s.material = M('#9ccc65', { roughness: 0.35 }); }
  },
  // Chiles de agua rellenos sobre salsa de jitomate, con crema y queso.
  'Chiles de agua rellenos': (g) => {
    talaveraPlate(g);
    mesh(new THREE.CylinderGeometry(0.74, 0.78, 0.05, 40), M('#d6402a', { roughness: 0.25 }), 0, 0.1, 0, { to: g });
    [-0.25, 0.25].forEach((x, i) => {
      const ch = mesh(new THREE.CapsuleGeometry(0.14, 0.55, 8, 16), M('#6faa3a', { roughness: 0.3 }), x, 0.2, 0, { to: g, rz: Math.PI / 2, ry: 0.5 + i * 0.25, s: [1, 1, 0.75] });
      mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.12, 8), M('#4a7a2a'), x + Math.cos(0.5 + i * 0.25) * 0.4, 0.24, -Math.sin(0.5 + i * 0.25) * 0.4, { to: g, rz: Math.PI / 2 - 0.4, ry: 0.5 + i * 0.25 });
      void ch;
    });
    for (let i = 0; i < 4; i++) mesh(new THREE.CapsuleGeometry(0.02, 0.4, 3, 8), M('#fffdf3', { roughness: 0.35 }), -0.05 + i * 0.05, 0.34, -0.2 + i * 0.13, { to: g, rz: Math.PI / 2, ry: 0.9 });
    for (let i = 0; i < 20; i++) mesh(RB(0.04, 0.03, 0.04, 0.01), M('#fffbe9'), Math.cos(i * 2.2) * 0.45, 0.3, Math.sin(i * 2.2) * 0.35, { to: g });
    for (let i = 0; i < 6; i++) mesh(new THREE.SphereGeometry(0.035, 8, 6), M('#3f9b3a'), Math.cos(i) * 0.6, 0.15, Math.sin(i * 1.3) * 0.5, { to: g, s: [1.4, 0.5, 1] });
  },
};
export const hasDish3D = (n) => !!DISHES[n];
export function buildDish(n) {
  const g = new THREE.Group();
  (DISHES[n] || ((gg) => talaveraPlate(gg)))(g);
  return g;
}

// ───────── Luz de estudio común ─────────
function studio(scene, warm = true) {
  scene.add(new THREE.HemisphereLight('#fff4e0', '#8a6a8a', 1.1));
  const key = new THREE.DirectionalLight(warm ? '#ffe2b8' : '#ffffff', 2.4);
  key.position.set(2.5, 4.5, 3.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 4;
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1, near: 0.5, far: 12 });
  scene.add(key);
  const rim = new THREE.DirectionalLight('#9fc4ff', 1.2); rim.position.set(-3, 3, -3); scene.add(rim);
}
function shadowCatcher(scene, r = 1.2) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.ShadowMaterial({ opacity: 0.25 }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; scene.add(m);
}
function talaveraBase(scene) {
  const t = canvasTex(512, 512, (c) => {
    c.fillStyle = '#f7f0e1'; c.fillRect(0, 0, 512, 512);
    c.strokeStyle = '#1f4fa8'; c.lineWidth = 14; c.beginPath(); c.arc(256, 256, 230, 0, 7); c.stroke();
    c.fillStyle = '#1f4fa8'; for (let i = 0; i < 12; i++) { c.save(); c.translate(256, 256); c.rotate(i * Math.PI / 6); c.beginPath(); c.ellipse(0, -180, 18, 34, 0, 0, 7); c.fill(); c.restore(); }
    c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(256, 256, 60, 0, 7); c.fill();
  });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.1, 0.14, 48), [M('#1f4fa8', { roughness: 0.4 }), new THREE.MeshStandardMaterial({ map: t, roughness: 0.3 }), M('#1f4fa8')]);
  top.position.y = -0.07; top.receiveShadow = true; scene.add(top);
}

// ───────── Fotos para tarjetas (un renderer oculto para todas) ─────────
let shotR = null;
const cache = new Map();
function shooter() {
  if (shotR) return shotR;
  shotR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  shotR.setPixelRatio(1);
  shotR.shadowMap.enabled = true; shotR.shadowMap.type = THREE.PCFSoftShadowMap;
  shotR.toneMapping = THREE.ACESFilmicToneMapping; shotR.toneMappingExposure = 1.05;
  return shotR;
}
function snap(scene, cam, w, h) {
  const r = shooter();
  r.setSize(w, h, false);
  r.setClearColor(0x000000, 0);
  r.render(scene, cam);
  return r.domElement.toDataURL('image/png');
}
export function chefShot(look, w = 240, h = 340, face = false) {
  const key = `c:${look.outfit}:${look.skin}:${look.hair}:${look.apron || ''}:${w}x${h}:${face ? 'f' : ''}`;
  if (cache.has(key)) return cache.get(key);
  const scene = new THREE.Scene(); studio(scene); shadowCatcher(scene, 0.9);
  const ch = buildChef(look); ch.rotation.y = -0.35; scene.add(ch);
  const cam = new THREE.PerspectiveCamera(26, w / h, 0.1, 50);
  if (face) { ch.rotation.y = -0.2; cam.position.set(0, FACE_Y + 0.15, 2.3); cam.lookAt(0, FACE_Y, 0); } else { cam.position.set(0, 1.6, 5.2); cam.lookAt(0, 1.22, 0); }
  const url = snap(scene, cam, w, h); cache.set(key, url); return url;
}
// Cocinero de la cuadrilla en 3D: filipina blanca y mandil de su color. face = acercamiento a la cara.
const FACE_Y = 2.05;
export function crewShot(bot, w = 200, h = 280, face = false) {
  return chefShot({ outfit: 'chef', apron: bot?.color || '#e4007c', skin: bot?.look?.skin || 'canela', hair: bot?.look?.hair || 'negro' }, w, h, face);
}
export function dishShot(n, w = 300, h = 200) {
  const key = `d:${n}:${w}`;
  if (cache.has(key)) return cache.get(key);
  const scene = new THREE.Scene(); studio(scene); shadowCatcher(scene, 1.4);
  const d = buildDish(n); d.rotation.y = 0.4; scene.add(d);
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 50); cam.position.set(0, 2.1, 2.45); cam.lookAt(0, 0.08, 0);
  const url = snap(scene, cam, w, h); cache.set(key, url); return url;
}

// ───────── Escenario vivo del chef (se arrastra para girarlo) ─────────
export function chefStage(look, w = 260, h = 340) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  r.setPixelRatio(uiDpr()); r.setSize(w, h);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(); studio(scene); talaveraBase(scene);
  const ch = buildChef(look); scene.add(ch);
  const cam = new THREE.PerspectiveCamera(28, w / h, 0.1, 50); cam.position.set(0, 2.0, 7.0); cam.lookAt(0, 1.1, 0);
  let yaw = -0.3, vel = 0.4, drag = null, alive = true;
  const el = r.domElement; el.className = 'look3d'; el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => { drag = e.clientX; el.setPointerCapture?.(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (drag == null) return; vel = (e.clientX - drag) * 0.6; yaw += (e.clientX - drag) * 0.012; drag = e.clientX; });
  el.addEventListener('pointerup', () => { drag = null; });
  let last = performance.now();
  const loop = (now) => {
    if (!alive) return;
    if (!el.isConnected && now - last > 2000) { alive = false; r.dispose(); return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (drag == null) { vel += (0.4 - vel) * dt * 1.5; yaw += vel * dt; }
    ch.rotation.y = yaw;
    ch.position.y = Math.sin(now / 600) * 0.015;
    r.render(scene, cam);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return el;
}
export { studio, shadowCatcher, snap, canvasTex, mesh, M, RB, lathe, talaveraBase, cache };
