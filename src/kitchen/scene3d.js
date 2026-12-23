// Cocina en 3D (Three.js) para la vista "Desde arriba": la misma fonda que dibuja render.js, pero con
// volumen, luces y sombras. Sólo dibuja: la simulación sigue en kitchen.js. Encima va un lienzo 2D
// transparente con lo que debe leerse siempre igual (barras, números de comanda, nombres).
// Este módulo se carga sólo si el jugador usa los gráficos 3D (Three.js pesa ~700 KB).
import * as THREE from '../vendor/three.module.js';
import { RoundedBoxGeometry } from '../vendor/three-roundedbox.js';
import { W, H } from './layout.js';
import { PROCESSES } from '../data/ingredients.js';
import { VIEW } from './render.js';

const INK = '#0d1a40';
const TOP = 0.92; // altura de las barras

// ───────── Texturas pintadas en canvas (nada externo) ─────────
function tex(w, h, paint, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...rep);
  t.anisotropy = 4;
  return t;
}
const TEX = {};
function textures() {
  if (TEX.ready) return TEX;
  TEX.talavera = tex(256, 256, (g, w) => {
    g.fillStyle = '#f7f0e1'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#6f93d6'; g.lineWidth = 10;
    g.beginPath(); g.arc(128, 128, 62, 0, 7); g.stroke();
    g.fillStyle = '#6f93d6';
    for (let i = 0; i < 4; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 2); g.beginPath(); g.ellipse(0, -100, 18, 32, 0, 0, 7); g.fill(); g.restore(); }
    g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(128, 128, 26, 0, 7); g.fill();
    for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256]]) { g.fillStyle = '#6f93d6'; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); g.fillStyle = '#f08ab8'; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(80,60,40,.25)'; g.lineWidth = 4; g.strokeRect(0, 0, w, w);
  }, [W - 2, H - 2]);
  TEX.cobble = tex(256, 256, (g, w) => {
    g.fillStyle = '#c4ab80'; g.fillRect(0, 0, w, w);
    let s = 7; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let y = 8; y < w; y += 24) for (let x = (y / 24 % 2) * 14; x < w + 20; x += 30) {
      g.fillStyle = r() < .5 ? '#d4bf98' : '#c9b088'; g.strokeStyle = 'rgba(13,26,64,.18)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(x + r() * 4, y + r() * 4, 12, 9, 0, 0, 7); g.fill(); g.stroke();
    }
  }, [8, 6]);
  TEX.wood = tex(256, 64, (g, w, h) => {
    g.fillStyle = '#b8743a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 34; i++) { g.strokeStyle = `rgba(80,40,10,${0.1 + Math.random() * 0.2})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w / 3, y + 5, w / 2, y - 5, w, y + 2); g.stroke(); }
  });
  TEX.tile = tex(128, 128, (g, w) => {
    g.fillStyle = '#fff6e6'; g.fillRect(0, 0, w, w);
    g.fillStyle = '#1f4fa8'; g.beginPath(); g.moveTo(64, 16); g.lineTo(112, 64); g.lineTo(64, 112); g.lineTo(16, 64); g.closePath(); g.fill();
    g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(64, 64, 14, 0, 7); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 4; g.strokeRect(0, 0, w, w);
  });
  TEX.wall = tex(512, 256, (g, w, h) => {
    g.fillStyle = '#f28c28'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${150 + Math.random() * 80},60,20,${Math.random() * 0.08})`; g.fillRect(Math.random() * w, Math.random() * h, 6, 6); }
    g.fillStyle = '#e4007c'; g.fillRect(0, h - 74, w, 8);
    for (let x = 0; x < w; x += 32) { g.fillStyle = (x / 32) % 2 ? '#1f4fa8' : '#f7f0e1'; g.fillRect(x, h - 66, 32, 66); }
  }, [4, 1]);
  TEX.puff = tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  TEX.ready = true;
  return TEX;
}
const PIC = (COLS) => tex(128, 160, (g, w, h) => {
  g.fillStyle = COLS; g.fillRect(0, 0, w, h - 20);
  for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, h - 20); g.lineTo(x + 8, h); g.lineTo(x + 16, h - 20); g.fill(); }
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.arc(64, 60, 22, 0, 7); g.fill();
  for (const [x, y] of [[30, 112], [98, 112]]) { g.save(); g.translate(x, y); g.rotate(0.78); g.fillRect(-9, -9, 18, 18); g.restore(); }
  for (let x = 24; x < 110; x += 14) g.fillRect(x, 18, 8, 8);
});

// Imagen (SVG ya convertido por sprites.js) → textura; se cachea y se refresca al terminar de cargar.
const imgTex = new WeakMap();
function texOf(img) {
  if (!img) return null;
  let t = imgTex.get(img);
  if (!t) {
    t = new THREE.Texture(img);
    t.colorSpace = THREE.SRGBColorSpace;
    if (img.complete && img.naturalWidth) t.needsUpdate = true;
    else img.addEventListener('load', () => { t.needsUpdate = true; }, { once: true });
    imgTex.set(img, t);
  }
  return t;
}

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const RB = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, r);

export function createKitchen3D(k, { looks }) {
  const T3 = textures();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const canvas = renderer.domElement;
  canvas.className = 'kcanvas3d';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#cbb48c');
  const disposables = [];
  function add(geo, mat, x, y, z, o = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = o.cast !== false; m.receiveShadow = true;
    if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz;
    (o.to || scene).add(m);
    disposables.push(geo);
    return m;
  }

  // ── Suelo: plaza empedrada afuera y talavera adentro
  add(new THREE.PlaneGeometry(60, 50), new THREE.MeshStandardMaterial({ map: T3.cobble, roughness: 0.95 }), W / 2, -0.01, H / 2 + 4, { rx: -Math.PI / 2, cast: false });
  add(new THREE.PlaneGeometry(W - 2, H - 2), new THREE.MeshStandardMaterial({ map: T3.talavera, roughness: 0.35 }), W / 2, 0.002, H / 2, { rx: -Math.PI / 2, cast: false });

  // ── Muros: alto atrás (con ventanas y repisa), bajos a los lados y al frente para ver adentro
  const wallMat = new THREE.MeshStandardMaterial({ map: T3.wall, roughness: 0.9 });
  add(new THREE.BoxGeometry(W, 2.6, 1), wallMat, W / 2, 1.3, 0.5);
  for (const wx of [4.2, W - 4.2]) {
    add(RB(2.4, 1.3, 0.12, 0.05), M('#6b3e1f'), wx, 1.75, 1.02);
    add(new THREE.PlaneGeometry(2.1, 1.05), new THREE.MeshBasicMaterial({ color: '#ffe6a8' }), wx, 1.75, 1.09, { cast: false });
  }
  const sideMat = M('#f4d9b0', { roughness: 0.9 });
  add(new THREE.BoxGeometry(1, 1.1, H - 1), sideMat, 0.5, 0.55, H / 2 + 0.5);
  add(new THREE.BoxGeometry(1, 1.1, H - 1), sideMat, W - 0.5, 0.55, H / 2 + 0.5);
  add(new THREE.BoxGeometry(W, 0.5, 1), sideMat, W / 2, 0.25, H - 0.5);
  add(new THREE.BoxGeometry(W, 0.04, 0.9), new THREE.MeshStandardMaterial({ map: tex(512, 32, (g2, w2, h2) => { for (let x = 0; x < w2; x += 16) { g2.fillStyle = (x / 16) % 2 ? '#1f4fa8' : '#f7f0e1'; g2.fillRect(x, 0, 16, h2); } }), roughness: 0.3 }), W / 2, 0.52, H - 0.5, { cast: false });
  // Papel picado sobre la barra de atrás
  const COLS = ['#e4007c', '#f2c14e', '#2fa84f', '#f28c28', '#9b59d6', '#1fb5c9'];
  const flags = [];
  for (let i = 0; i < 15; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.05), new THREE.MeshStandardMaterial({ map: PIC(COLS[i % 6]), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }));
    m.position.set(1 + i * 1.07, 2.75 - Math.sin((i / 14) * Math.PI) * 0.25, 1.15); m.castShadow = true;
    scene.add(m); flags.push(m);
  }

  // ── Estaciones
  const woodMat = new THREE.MeshStandardMaterial({ map: T3.wood, roughness: 0.7 });
  const tileMat = new THREE.MeshStandardMaterial({ map: T3.tile, roughness: 0.3 });
  const steelMat = M('#9aa3b5', { metalness: 0.6, roughness: 0.35 });
  const darkMat = M('#2b2f3a', { metalness: 0.5, roughness: 0.4 });
  const barro = M('#b5562a', { roughness: 0.8 });
  const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  const glows = new Map(); // estación → luz/brasa que se enciende al cocinar
  const stationGroups = new Map();
  for (const st of k.stations) {
    const g = new THREE.Group(); g.position.set(st.x + 0.5, 0, st.y + 0.5); scene.add(g); stationGroups.set(st, g);
    const base = (mat = woodMat, top = tileMat) => { add(RB(0.98, TOP - 0.06, 0.98, 0.04), mat, 0, (TOP - 0.06) / 2, 0, { to: g }); add(RB(1, 0.07, 1, 0.02), top, 0, TOP - 0.035, 0, { to: g }); };
    switch (st.kind) {
      case 'crate':
        base();
        add(RB(0.8, 0.28, 0.8, 0.03), M('#c98b4f'), 0, TOP + 0.14, 0, { to: g });
        add(new THREE.BoxGeometry(0.66, 0.02, 0.66), M('#7a4a22'), 0, TOP + 0.285, 0, { to: g, cast: false });
        break;
      case 'tabla':
        base();
        add(RB(0.72, 0.06, 0.52, 0.02), M('#e8c28c'), 0, TOP + 0.03, 0, { to: g });
        add(RB(0.36, 0.02, 0.07, 0.01), M('#d9dde6', { metalness: 0.9, roughness: 0.2 }), 0.12, TOP + 0.07, 0.14, { to: g, ry: 0.5 });
        break;
      case 'molcajete':
        base();
        add(lathe([[0, 0], [0.24, 0], [0.33, 0.17], [0.31, 0.25], [0.23, 0.23], [0, 0.15]]), M('#4a4e58', { roughness: 0.95 }), 0, TOP, 0, { to: g });
        add(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 10), M('#6b6f7a', { roughness: 0.95 }), 0.12, TOP + 0.3, -0.05, { to: g, rz: -0.5 });
        break;
      case 'comal': case 'olla': case 'freidora': {
        add(RB(0.98, TOP - 0.06, 0.98, 0.04), darkMat, 0, (TOP - 0.06) / 2, 0, { to: g });
        add(RB(1, 0.07, 1, 0.02), steelMat, 0, TOP - 0.035, 0, { to: g });
        const ember = add(new THREE.CylinderGeometry(0.34, 0.34, 0.01, 24), new THREE.MeshBasicMaterial({ color: '#3a1a0a' }), 0, TOP + 0.005, 0, { to: g, cast: false });
        const light = new THREE.PointLight('#ff8a2a', 0, 2.2, 2); light.position.set(0, TOP + 0.3, 0); g.add(light);
        glows.set(st, { ember, light });
        if (st.kind === 'comal') add(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 32), M('#1a1a1a', { metalness: 0.5, roughness: 0.5 }), 0, TOP + 0.05, 0, { to: g });
        if (st.kind === 'olla') { add(lathe([[0, 0], [0.3, 0.02], [0.38, 0.2], [0.36, 0.4], [0.28, 0.48], [0.31, 0.52]]), barro, 0, TOP + 0.02, 0, { to: g }); add(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 24), M('#7a1e12', { roughness: 0.25 }), 0, TOP + 0.44, 0, { to: g, cast: false }); }
        if (st.kind === 'freidora') { add(RB(0.74, 0.3, 0.64, 0.04), steelMat, 0, TOP + 0.15, 0, { to: g }); add(new THREE.BoxGeometry(0.62, 0.02, 0.52), M('#f2c14e', { roughness: 0.15, metalness: 0.2 }), 0, TOP + 0.29, 0, { to: g, cast: false }); }
        break;
      }
      case 'horno': {
        add(RB(0.98, TOP - 0.06, 0.98, 0.04), M('#9b4a2a', { roughness: 0.9 }), 0, (TOP - 0.06) / 2, 0, { to: g });
        add(new THREE.SphereGeometry(0.46, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M('#c8633a', { roughness: 0.9 }), 0, TOP - 0.04, 0, { to: g });
        const mouth = add(new THREE.CircleGeometry(0.2, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#2a0f06' }), 0, TOP - 0.03, 0.45, { to: g, cast: false });
        const light = new THREE.PointLight('#ff8a2a', 0, 2.2, 2); light.position.set(0, TOP + 0.1, 0.7); g.add(light);
        glows.set(st, { ember: mouth, light });
        break;
      }
      case 'window':
        base(M('#2fa84f'), M('#7fd18f', { roughness: 0.3 }));
        add(new THREE.TorusGeometry(0.42, 0.05, 8, 24, Math.PI), M('#f2c14e', { metalness: 0.3 }), 0, TOP, 0.45, { to: g });
        break;
      case 'register':
        base(M('#e4007c'), M('#ff7ab8', { roughness: 0.3 }));
        add(RB(0.36, 0.04, 0.46, 0.02), M('#fffdf7'), -0.15, TOP + 0.03, 0, { to: g, ry: 0.15 });
        add(new THREE.SphereGeometry(0.13, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M('#f2c14e', { metalness: 0.6, roughness: 0.25 }), 0.22, TOP, 0.1, { to: g });
        break;
      case 'trash':
        add(new THREE.CylinderGeometry(0.34, 0.28, 0.8, 20), M('#7a8199', { metalness: 0.3 }), 0, 0.4, 0, { to: g });
        add(new THREE.CylinderGeometry(0.37, 0.37, 0.06, 20), M('#5c6170'), 0, 0.82, 0, { to: g });
        break;
      default: // counter, plate
        base();
    }
  }

  // ── Luces: cielo cálido, sol con sombras suaves
  scene.add(new THREE.HemisphereLight('#fff2d6', '#6a5a8a', 1.0));
  const sun = new THREE.DirectionalLight('#ffe2b0', 2.1);
  sun.position.set(W / 2 + 5, 14, H + 6); sun.target.position.set(W / 2, 0, H / 2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -11, near: 1, far: 40 });
  sun.shadow.bias = -0.0006;
  scene.add(sun, sun.target);

  // ── Cocineros: redonditos, con su ropa (piel, manga/filipina, mandil y gorro)
  const chefs = new Map();
  for (const a of k.agents) {
    const lk = looks.get(a);
    const g = new THREE.Group(); scene.add(g);
    const skin = M(lk.skin, { roughness: 0.55 });
    const jacket = M(lk.sleeve, { roughness: 0.75 });
    const S = 0.5;
    const part = (geo, mat, x, y, z, o) => add(geo, mat, x * S, y * S, z * S, { to: g, ...o });
    [-0.18, 0.18].forEach((dx) => { part(new THREE.CapsuleGeometry(0.13 * S, 0.5 * S, 4, 10), M(lk.pants), dx, 0.45, 0); part(RB(0.26 * S, 0.14 * S, 0.4 * S, 0.02), M('#3a2418'), dx, 0.07, 0.07); });
    part(new THREE.CapsuleGeometry(0.42 * S, 0.55 * S, 6, 16), jacket, 0, 1.4, 0);
    part(RB(0.62 * S, 0.5 * S, 0.08 * S, 0.015), M(a.color), 0, 1.15, 0.38);
    const armL = part(new THREE.CapsuleGeometry(0.12 * S, 0.48 * S, 4, 10), jacket, -0.5, 1.35, 0.05, { rz: -0.35 });
    const armR = part(new THREE.CapsuleGeometry(0.12 * S, 0.48 * S, 4, 10), jacket, 0.5, 1.35, 0.05, { rz: 0.35 });
    [-1, 1].forEach((s) => part(new THREE.SphereGeometry(0.12 * S, 12, 10), skin, s * 0.64, 1.02, 0.12));
    part(new THREE.SphereGeometry(0.42 * S, 24, 18), skin, 0, 2.38, 0);
    [-0.15, 0.15].forEach((dx) => part(new THREE.SphereGeometry(0.055 * S, 10, 8), M(INK, { roughness: 0.2 }), dx, 2.43, 0.38));
    part(new THREE.SphereGeometry(0.43 * S, 20, 10, 0, Math.PI * 2, 0, 1.2), M(lk.hair, { roughness: 0.8 }), 0, 2.42, -0.03);
    if (lk.santa) {
      part(new THREE.TorusGeometry(0.38 * S, 0.09 * S, 8, 24), M('#fffdf6', { roughness: 0.9 }), 0, 2.7, 0, { rx: Math.PI / 2 });
      part(new THREE.ConeGeometry(0.38 * S, 0.8 * S, 20), M('#c8102e', { roughness: 0.7 }), 0.1, 3.06, -0.05, { rz: -0.45 });
      part(new THREE.SphereGeometry(0.12 * S, 12, 10), M('#fffdf6', { roughness: 0.9 }), 0.45, 3.3, -0.05);
    } else if (lk.hat) {
      part(new THREE.CylinderGeometry(0.36 * S, 0.36 * S, 0.22 * S, 20), M('#ffffff', { roughness: 0.8 }), 0, 2.76, 0);
      [[-0.18, 0], [0.18, 0], [0, -0.15], [0, 0.15], [0, 0]].forEach(([dx, dz]) => part(new THREE.SphereGeometry(0.24 * S, 14, 10), M('#ffffff', { roughness: 0.8 }), dx, 3.0, dz));
    }
    // Aro de color en el piso, como en la vista clásica
    const ring = add(new THREE.RingGeometry(0.3, 0.38, 32), new THREE.MeshBasicMaterial({ color: a.color, transparent: true, opacity: 0.9 }), 0, 0.01, 0, { rx: -Math.PI / 2, cast: false });
    scene.add(ring);
    chefs.set(a, { g, armL, armR, ring });
  }

  // ── Comensales afuera (se reciclan cada cuadro)
  const SHIRTS = ['#2fa84f', '#7fb2ff', '#f28c28', '#9b5de5', '#e4007c', '#f2c14e', '#d62839'];
  const HAIRS = ['#3a2418', '#1c1c1c', '#6b3e1f', '#3a2418', '#2b2b2b'];
  const custPool = [];
  const custMesh = (i) => {
    if (custPool[i]) return custPool[i];
    const g = new THREE.Group(); scene.add(g);
    const shirt = M('#2fa84f');
    add(new THREE.CapsuleGeometry(0.2, 0.32, 4, 12), shirt, 0, 0.42, 0, { to: g });
    const skin = M('#c98a5c', { roughness: 0.55 });
    add(new THREE.SphereGeometry(0.17, 18, 14), skin, 0, 0.88, 0, { to: g });
    [-0.06, 0.06].forEach((dx) => add(new THREE.SphereGeometry(0.022, 8, 6), M(INK, { roughness: 0.2 }), dx, 0.9, 0.16, { to: g }));
    [-1, 1].forEach((s) => add(new THREE.CapsuleGeometry(0.06, 0.22, 3, 8), shirt, s * 0.23, 0.48, 0.02, { to: g, rz: s * 0.25 }));
    const hair = add(new THREE.SphereGeometry(0.18, 16, 8, 0, Math.PI * 2, 0, 1.3), M('#3a2418'), 0, 0.9, -0.02, { to: g });
    const hat = new THREE.Group(); hat.position.y = 1.0; g.add(hat);
    add(new THREE.CylinderGeometry(0.34, 0.36, 0.03, 24), M('#e9c46a', { roughness: 0.9 }), 0, 0, 0, { to: hat });
    add(new THREE.CylinderGeometry(0.12, 0.16, 0.16, 16), M('#e9c46a', { roughness: 0.9 }), 0, 0.09, 0, { to: hat });
    add(new THREE.TorusGeometry(0.15, 0.02, 6, 16), M('#c8102e'), 0, 0.03, 0, { to: hat, rx: Math.PI / 2 });
    custPool[i] = { g, shirt, hair, hat, skin };
    return custPool[i];
  };

  // ── Insumos, platos y vapor: billboards reciclados
  const sprPool = [];
  let sprN = 0;
  const sprite = (texture, x, y, z, s, opacity = 1) => {
    let sp = sprPool[sprN];
    if (!sp) { sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); scene.add(sp); sprPool.push(sp); }
    sprN++;
    sp.visible = true;
    if (sp.material.map !== texture) { sp.material.map = texture; sp.material.needsUpdate = true; }
    sp.material.opacity = opacity;
    sp.position.set(x, y, z); sp.scale.set(s, s, 1);
    return sp;
  };
  const platePool = [];
  let plateN = 0;
  const plateMesh = (x, y, z, s = 1) => {
    let m = platePool[plateN];
    if (!m) { m = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.05, 28), M('#ffffff', { roughness: 0.25 })); m.castShadow = true; scene.add(m); platePool.push(m); }
    plateN++;
    m.visible = true; m.position.set(x, y, z); m.scale.setScalar(s);
    return m;
  };

  // ── Cámara de 3/4, como la vista clásica
  const cam = new THREE.PerspectiveCamera(30, VIEW.CW / VIEW.CH, 0.1, 100);
  cam.position.set(W / 2, 19.5, H + 6.2);
  cam.lookAt(W / 2, 0, H / 2 + 1.05);

  let w0 = 0, h0 = 0;
  const v3 = new THREE.Vector3();
  // Mundo → lienzo lógico (las mismas coordenadas que usan render.js y los globos de diálogo).
  const project = (x, y, z) => { v3.set(x, y, z).project(cam); return { x: (v3.x + 1) / 2 * VIEW.CW, y: (1 - v3.y) / 2 * VIEW.CH }; };
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  // Lienzo lógico → casilla: primero contra la cubierta de las barras, si no, contra el piso.
  const pick = (lx, ly) => {
    ray.setFromCamera(new THREE.Vector2(lx / VIEW.CW * 2 - 1, 1 - ly / VIEW.CH * 2), cam);
    const hit = new THREE.Vector3();
    plane.constant = -TOP;
    if (ray.ray.intersectPlane(plane, hit) && k.layout.stationAt(Math.floor(hit.x), Math.floor(hit.z))) return { x: hit.x, y: hit.z };
    plane.constant = 0;
    ray.ray.intersectPlane(plane, hit);
    return { x: hit.x, y: hit.z };
  };

  // Calidad automática: si la compu no llega a ~40 cuadros por segundo, baja la resolución y las sombras.
  let slow = 0, tier = 0, lastNow = performance.now();
  const lower = () => {
    tier++;
    if (tier === 1) renderer.setPixelRatio(1);
    if (tier === 2) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; renderer.shadowMap.type = THREE.PCFShadowMap; }
    if (tier === 3) renderer.setPixelRatio(0.75);
    w0 = 0;
  };
  function render(dt) {
    const now = performance.now(), fdt = (now - lastNow) / 1000; lastNow = now;
    if (fdt < 0.5 && tier < 3) { slow = fdt > 1 / 40 ? slow + fdt : Math.max(0, slow - fdt * 0.5); if (slow > 2) { slow = 0; lower(); } }
    const rect = canvas.getBoundingClientRect();
    const cw = Math.round(rect.width) || VIEW.CW, ch = Math.round(rect.height) || VIEW.CH;
    if (cw !== w0 || ch !== h0) { renderer.setSize(cw, ch, false); w0 = cw; h0 = ch; }
    const t = k.time;
    sprN = 0; plateN = 0;
    const S = k.sprites;

    flags.forEach((f, i) => { f.rotation.x = Math.sin(t * 1.4 + i * 0.7) * 0.15; });

    // Estaciones: brasa encendida si algo se cocina; insumos y platos encima.
    for (const st of k.stations) {
      const cx = st.x + 0.5, cz = st.y + 0.5;
      const proc = k.stationProc(st.kind);
      const cooking = proc && st.item && !st.item.plate && !PROCESSES[proc].manual && (st.item.hot === proc || k.canProcess(st.item, proc));
      const gl = glows.get(st);
      if (gl) { gl.light.intensity = cooking ? 2.2 + Math.sin(t * 13 + st.x) * 0.5 : 0; gl.ember.material.color.set(cooking ? '#ff6a1a' : st.kind === 'horno' ? '#2a0f06' : '#3a1a0a'); }
      // Algo quemándose: la estación tiembla, como en la vista clásica.
      const sg = stationGroups.get(st);
      sg.position.x = cx + (k.visual ? k.visual.shake(st) : 0) / 40;
      if (st.kind === 'crate' && S) {
        const n = k.portions(st.ing);
        sprite(texOf(S.ing[st.ing]), cx, TOP + 0.55, cz, 0.62, n === 0 ? 0.35 : 1).material.color.set('#fff');
      }
      if (st.kind === 'plate') {
        plateMesh(cx, TOP + 0.03, cz);
        const o = st.order;
        if (o && !st.carried && S) {
          const full = o.comps.every((c) => c.filled);
          const pic = S.dish && S.dish[o.dish.n];
          if (full && pic) sprite(texOf(pic), cx, TOP + 0.38, cz, 0.95 * (k.visual ? k.visual.pop(o) : 1)).material.color.set('#fff');
          else o.comps.forEach((c, i) => {
            const ang = (i / o.comps.length) * Math.PI * 2;
            sprite(texOf(S.ing[c.ing]), cx + Math.cos(ang) * 0.16, TOP + 0.25, cz + Math.sin(ang) * 0.12, 0.3, c.filled ? 1 : 0.3).material.color.set('#fff');
          });
        }
      }
      if (st.item) drawItem(st.item, cx, TOP + 0.3, cz, 0.5);
    }

    // Cocineros
    for (const a of k.agents) {
      const c = chefs.get(a);
      const moving = a.path && a.path.length;
      const bob = a.working ? Math.abs(Math.sin(t * 16)) * 0.03 : moving ? Math.abs(Math.sin(t * 12)) * 0.05 : 0;
      c.g.position.set(a.x, bob, a.y);
      c.ring.position.set(a.x, 0.012, a.y);
      const want = Math.atan2(a.fx, a.fy);
      let d = want - c.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      c.g.rotation.y += d * Math.min(1, dt * 12);
      const swing = a.working ? Math.sin(t * 16) * 0.5 : moving ? Math.sin(t * 12) * 0.4 : 0;
      c.armL.rotation.x = (a.held ? -1.1 : 0) + swing; c.armR.rotation.x = (a.held ? -1.1 : 0) - swing;
      if (a.held) drawItem(a.held, a.x + a.fx * 0.32, 0.62 + bob, a.y + a.fy * 0.32, 0.42);
    }

    // Comensales: fila frente al comandero (izquierda) y los que esperan frente a la ventanilla (derecha)
    const wins = k.stations.filter((s) => s.kind === 'window');
    const win = wins[wins.length - 1];
    const reg = k.stations.find((s) => s.kind === 'register');
    const people = [
      ...k.callingOrders().slice(0, 6).map((o, i) => ({ o, x: (reg ? reg.x : 7) + 0.5 - i * 1.05 })),
      ...k.activeOrders().slice(0, 6).map((o, i) => ({ o, x: (win ? win.x : 8) + 1.1 + i * 1.1 })),
    ];
    people.forEach(({ o, x }, i) => {
      const c = custMesh(i);
      c.g.visible = true;
      c.g.position.set(x, Math.abs(Math.sin(t * 3 + i * 1.7)) * 0.03, H + 0.55);
      c.g.rotation.y = Math.PI;
      c.shirt.color.set(SHIRTS[o.id % SHIRTS.length]);
      c.hair.material.color.set(HAIRS[o.id % HAIRS.length]);
      c.hat.visible = o.id % 3 === 0;
      c.skin.color.set(['#c98a5c', '#a8704a', '#f0c7a0', '#7a4a2e'][o.id % 4]);
    });
    for (let i = people.length; i < custPool.length; i++) custPool[i].g.visible = false;
    k.custPos3d = people.map(({ o, x }) => ({ o, x, calling: k.callingOrders().includes(o) }));

    for (let i = sprN; i < sprPool.length; i++) sprPool[i].visible = false;
    for (let i = plateN; i < platePool.length; i++) platePool[i].visible = false;
    renderer.render(scene, cam);
  }

  function drawItem(it, x, y, z, s) {
    const S = k.sprites;
    if (!S) return;
    if (it.plate) {
      plateMesh(x, y - 0.12, z, s * 1.6);
      const pic = S.dish && S.dish[it.order.dish.n];
      if (pic && it.order.comps.every((c) => c.filled)) sprite(texOf(pic), x, y + 0.08, z, s * 1.6).material.color.set('#fff');
      return;
    }
    if (it.burned) sprite(texOf(S.st.smoke), x, y, z, s).material.color.set('#fff');
    else sprite(texOf(S.ing[it.ing]), x, y, z, s).material.color.set(it.done.length ? '#fff3c4' : '#fff');
  }

  return {
    canvas, render, project, pick, TOP,
    dispose() {
      renderer.dispose();
      disposables.forEach((g) => g.dispose());
      canvas.remove();
    },
  };
}

// ───────── Lo que va encima (2D): barras, conteos, comandas, nombres, globos y textos que flotan ─────────
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function bar(ctx, x, y, w, h, frac, col) {
  ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, h / 2); ctx.fill(); ctx.stroke();
  if (frac > 0) { ctx.fillStyle = col; rr(ctx, x + 1.5, y + 1.5, Math.max(h - 3, (w - 3) * Math.min(1, frac)), h - 3, (h - 3) / 2); ctx.fill(); }
}
const pill = (ctx, txt, x, y, bg, size = 11) => {
  ctx.font = `900 ${size}px Nunito, system-ui, sans-serif`;
  const w = ctx.measureText(txt).width + 10;
  ctx.fillStyle = bg; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  rr(ctx, x - w / 2, y - size * 0.7, w, size * 1.4, size * 0.7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.fillText(txt, x, y + 0.5);
};

export function drawOverlay3D(k, ctx, view) {
  const P = view.project, TOP = view.TOP;
  ctx.clearRect(0, 0, VIEW.CW, VIEW.CH);
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const focus = k.focusStation();
  for (const st of k.stations) {
    const cx = st.x + 0.5, cz = st.y + 0.5;
    if (st === focus || st === k.ctrl.pathTarget) {
      const pts = [[st.x + 0.04, st.y + 0.04], [st.x + 0.96, st.y + 0.04], [st.x + 0.96, st.y + 0.96], [st.x + 0.04, st.y + 0.96]].map(([x, z]) => P(x, TOP + 0.01, z));
      ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 4;
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.stroke();
    }
    if (st.kind === 'crate') {
      const n = k.portions(st.ing);
      const p = P(cx, TOP, cz + 0.5);
      pill(ctx, n === 0 ? 'AGOTADO' : `×${n}`, p.x, p.y, n === 0 ? '#d62839' : n < 5 ? '#f28c28' : INK, n === 0 ? 9 : 11);
    } else if (st.kind === 'plate' && st.order) {
      const o = st.order;
      const p = P(cx, TOP + 0.75, cz);
      const frac = Math.max(0, o.left / o.patience);
      bar(ctx, p.x - 20, p.y - 4, 40, 8, frac, frac > 0.5 ? '#2fa84f' : frac > 0.25 ? '#f28c28' : '#d62839');
      const q = P(cx + 0.28, TOP, cz + 0.4);
      pill(ctx, `#${o.id}`, q.x, q.y, o.comps.every((c) => c.filled) ? '#2fa84f' : '#e4007c', 10);
    } else if (st.kind === 'register') {
      const n = k.callingOrders().length;
      if (n) {
        const p = P(cx + 0.35, TOP + 0.5, cz);
        const pulse = 10 + Math.sin(k.time * 8) * 1.5;
        ctx.fillStyle = '#d62839'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '900 12px Nunito, system-ui, sans-serif'; ctx.fillText(String(n), p.x, p.y + 1);
      }
    }
    if (st.item && !st.item.plate) {
      const proc = k.stationProc(st.kind);
      if (proc && (k.canProcess(st.item, proc) || st.item.hot === proc)) {
        const Pr = PROCESSES[proc];
        let frac, col;
        if (st.item.hot === proc) { frac = st.item.over / Pr.burn; col = frac > 0.6 ? '#d62839' : '#f28c28'; } else { frac = st.item.prog / Pr.t; col = '#2fa84f'; }
        const p = P(cx, TOP + 0.75, cz);
        bar(ctx, p.x - 20, p.y - 4, 40, 9, frac, col);
        if (st.item.hot === proc && Math.sin(k.time * 14) > 0) { ctx.fillStyle = '#d62839'; ctx.font = '900 15px Nunito, sans-serif'; ctx.fillText('!', p.x + 27, p.y); }
      }
    }
  }
  // Efectos compartidos con la vista clásica (chispas, monedas, humo, aceite, cuchillo), en el lugar de cada estación.
  const V = k.visual;
  if (V) {
    V.setGeometry({ top: (st) => { const p = P(st.x + 0.5, TOP + 0.15, st.y + 0.5); return [p.x, p.y]; } });
    for (const st of k.stations) {
      if (st.kind !== 'tabla' && st.kind !== 'molcajete') continue;
      const c = P(st.x + 0.5, TOP, st.y + 0.5);
      const T = P(st.x + 1, TOP, st.y + 0.5).x - P(st.x, TOP, st.y + 0.5).x;
      const TY = P(st.x + 0.5, TOP, st.y + 1).y - P(st.x + 0.5, TOP, st.y).y;
      V.over(ctx, k, st, c.x - T / 2, c.y - TY / 2, T, TY);
    }
    V.draw(ctx);
  }
  // Nombres, indicador de trabajo y globitos de los cocineros
  const proj = new Map();
  for (const a of k.agents) {
    const base = P(a.x, 0, a.y + 0.42);
    pill(ctx, a.name, base.x, base.y + 4, a.color, 10);
    const head = P(a.x, 1.2, a.y);
    proj.set(a, head);
    if (a.working) { ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; const s0 = k.time * 8; ctx.beginPath(); ctx.arc(head.x + 20, head.y + 4, 6, s0, s0 + Math.PI * 1.3); ctx.stroke(); }
    if (a.isBot && a.bubble) {
      const x = head.x - 18, y = head.y - 6;
      ctx.fillStyle = a.bubble === 'cel' ? '#fff0f0' : '#fff'; ctx.strokeStyle = a.bubble === 'cel' ? '#d62839' : INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK; ctx.font = '900 11px Nunito, system-ui, sans-serif';
      ctx.fillText({ duda: '?', zz: 'Zz', espera: '…', cel: '!' }[a.bubble] || '…', x, y + 1);
    }
  }
  k.topProj = proj;
  // Comensales: campana con paciencia (quieren ordenar) o número de comanda (esperan su plato)
  for (const { o, x, calling } of k.custPos3d || []) {
    const p = P(x, 1.25, H + 0.55);
    if (calling) {
      const frac = Math.max(0, o.callLeft / o.callPatience);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      rr(ctx, p.x - 16, p.y - 26, 32, 24, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(p.x, p.y - 12, 7, Math.PI, 0); ctx.lineTo(p.x + 8, p.y - 11); ctx.lineTo(p.x - 8, p.y - 11); ctx.closePath(); ctx.fill(); ctx.stroke();
      bar(ctx, p.x - 14, p.y - 7, 28, 5, frac, frac > 0.5 ? '#2fa84f' : frac > 0.25 ? '#f28c28' : '#d62839');
      if (frac < 0.3 && Math.sin(k.time * 10) > 0) { ctx.fillStyle = '#d62839'; ctx.font = '900 16px Nunito, sans-serif'; ctx.fillText('!', p.x + 22, p.y - 14); }
    } else {
      const frac = Math.max(0, o.left / o.patience);
      pill(ctx, `#${o.id}`, p.x, p.y - 10, frac < 0.3 ? '#d62839' : '#e4007c', 10);
    }
  }
  // Textos que flotan (+$, ¡Listo!, etc.)
  ctx.font = '900 15px Nunito, system-ui, sans-serif';
  for (const f of k.fx) {
    const p = P(f.x, TOP + 0.6 + (f.y0 - f.y), f.y0);
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.strokeText(f.text, p.x, p.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, p.x, p.y);
  }
  ctx.restore();
}
