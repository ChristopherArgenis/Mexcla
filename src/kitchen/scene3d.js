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
  // Empedrado de la plaza: piedras de río de varios tonos con junta oscura.
  TEX.cobble = tex(512, 512, (g, w) => {
    g.fillStyle = '#8a7456'; g.fillRect(0, 0, w, w);
    let s = 7; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const tones = ['#cdb68e', '#c2a67c', '#d8c4a0', '#b89a70', '#c9ae84', '#a98d68'];
    for (let y = 10; y < w + 20; y += 26) for (let x = (Math.round(y / 26) % 2) * 15; x < w + 20; x += 30) {
      const cx = x + (r() - 0.5) * 6, cy = y + (r() - 0.5) * 5, rx = 11 + r() * 3, ry = 9 + r() * 3, rot = r() * 3;
      for (const [ox, oy] of [[0, 0], [-w, 0], [0, -w], [-w, -w]]) {
        g.fillStyle = tones[Math.floor(r() * tones.length)];
        g.beginPath(); g.ellipse(cx + ox, cy + oy, rx, ry, rot, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,245,220,.25)'; g.beginPath(); g.ellipse(cx + ox - 3, cy + oy - 3, rx * 0.5, ry * 0.4, rot, 0, 7); g.fill();
      }
    }
  }, [10, 8]);
  // Banqueta de cantera rosa en losas.
  TEX.cantera = tex(256, 256, (g, w, h) => {
    const tones = ['#dcb7a4', '#d3ab97', '#e2c2ae', '#cfa48e'];
    for (let y = 0; y < h; y += 128) for (let x = (y / 128) % 2 ? -64 : 0; x < w; x += 128) { g.fillStyle = tones[Math.floor(Math.random() * 4)]; g.fillRect(x, y, 128, 128); }
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${110 + Math.random() * 80},70,55,${Math.random() * 0.1})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); }
    g.strokeStyle = 'rgba(110,70,55,.55)'; g.lineWidth = 3;
    for (let y = 0; y < h; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (y / 128) % 2 ? 64 : 0; x <= w; x += 128) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 128); g.stroke(); } }
  }, [(W + 6) / 1.5, 1]);
  // Bandera de México (franjas y un escudo simplificado).
  TEX.flag = tex(350, 200, (g, w, h) => {
    g.fillStyle = '#006847'; g.fillRect(0, 0, w / 3, h);
    g.fillStyle = '#ffffff'; g.fillRect(w / 3, 0, w / 3, h);
    g.fillStyle = '#ce1126'; g.fillRect((2 * w) / 3, 0, w / 3, h);
    const cx = w / 2, cy = h / 2;
    g.strokeStyle = '#4a7a2a'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy + 4, 34, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    g.fillStyle = '#3d7a3a'; g.beginPath(); g.ellipse(cx, cy + 20, 14, 8, 0, 0, 7); g.fill();
    g.fillRect(cx - 4, cy + 4, 8, 16);
    g.fillStyle = '#6b3e1f'; g.beginPath(); g.ellipse(cx, cy - 4, 13, 18, -0.3, 0, 7); g.fill();
    g.beginPath(); g.moveTo(cx - 10, cy - 10); g.lineTo(cx - 30, cy - 26); g.lineTo(cx - 20, cy + 2); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(cx + 10, cy - 10); g.lineTo(cx + 30, cy - 26); g.lineTo(cx + 20, cy + 2); g.closePath(); g.fill();
    g.beginPath(); g.arc(cx + 6, cy - 22, 6, 0, 7); g.fill();
    g.strokeStyle = '#2f8a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx + 10, cy - 20); g.quadraticCurveTo(cx + 22, cy - 14, cx + 16, cy - 4); g.stroke();
  });
  // Toldo a rayas para la ventanilla.
  TEX.toldo = tex(256, 64, (g, w, h) => { for (let x = 0; x < w; x += 32) { g.fillStyle = (x / 32) % 2 ? '#fff6e6' : '#2fa84f'; g.fillRect(x, 0, 32, h); } g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, h - 8, w, 8); });
  // Tabique de las estufas.
  TEX.brick = tex(128, 128, (g, w) => {
    g.fillStyle = '#e8d6bf'; g.fillRect(0, 0, w, w);
    for (let y = 0; y < w; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < w; x += 32) { g.fillStyle = ['#b5562a', '#a84d24', '#c0623a'][Math.floor(Math.random() * 3)]; g.fillRect(x + 1.5, y + 1.5, 29, 13); }
  });
  // Pizarrón de "Entregas".
  TEX.sign = tex(160, 128, (g, w, h) => {
    g.fillStyle = '#2b3a33'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b8743a'; g.lineWidth = 12; g.strokeRect(0, 0, w, h);
    g.fillStyle = '#fff6e6'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.fillText('ENTREGAS', w / 2, 52);
    g.fillStyle = '#f2c14e'; g.font = 'bold 22px sans-serif'; g.fillText('¡Provecho!', w / 2, 92);
  });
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
  // Manteles de hule: flores grandes sobre color vivo (comandero) y cuadritos con florecitas (ventanilla).
  const flower = (g, x, y, r, petal, center) => {
    g.fillStyle = petal;
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5, r * 0.32, a, 0, 7); g.fill(); }
    g.fillStyle = center; g.beginPath(); g.arc(x, y, r * 0.3, 0, 7); g.fill();
  };
  const leaf = (g, x, y, a, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, 13, 5, 0, 0, 7); g.fill(); g.restore(); };
  TEX.hulePink = tex(256, 256, (g, w) => {
    g.fillStyle = '#e4007c'; g.fillRect(0, 0, w, w);
    for (const [x, y, r] of [[60, 60, 34], [190, 120, 30], [90, 200, 26], [230, 230, 22], [10, 150, 20], [150, 20, 18]]) {
      leaf(g, x - r, y + r * 0.4, 0.6, '#2fa84f'); leaf(g, x + r, y - r * 0.3, -0.5, '#3fbf5f');
      flower(g, x, y, r, '#fff6e6', '#f2c14e');
    }
    for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? '#f2c14e' : '#7fd1ff'; g.beginPath(); g.arc((i * 73) % w, (i * 151) % w, 3, 0, 7); g.fill(); }
  }, [1, 1]);
  TEX.huleGreen = tex(256, 256, (g, w) => {
    g.fillStyle = '#fbfff7'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(47,168,79,.55)'; g.fillRect(i * 32, 0, 16, w); g.fillRect(0, i * 32, w, 16); }
    for (const [x, y] of [[40, 40], [168, 72], [104, 168], [232, 200], [24, 232]]) { leaf(g, x - 14, y + 8, 0.5, '#1f7a3a'); flower(g, x, y, 15, '#d62839', '#f2c14e'); }
  }, [1, 1]);
  // Faldón: el mismo hule con orilla de holanes recortada y encaje.
  const skirtTex = (src) => tex(256, 64, (g, w, h) => {
    g.drawImage(src.image, 0, 0, 256, 256, 0, -40, w, 128);
    g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, h - 16, w, 4);
    g.globalCompositeOperation = 'destination-out';
    for (let x = 0; x < w; x += 16) { g.beginPath(); g.arc(x + 8, h + 2, 8, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  });
  TEX.skirtPink = skirtTex(TEX.hulePink);
  TEX.skirtGreen = skirtTex(TEX.huleGreen);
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
  const bgTop = new THREE.Color('#cbb48c');
  scene.background = bgTop;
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
  add(new THREE.PlaneGeometry(60, 50), new THREE.MeshStandardMaterial({ map: T3.cobble, roughness: 0.9 }), W / 2, -0.01, H / 2 + 4, { rx: -Math.PI / 2, cast: false });
  // Banqueta de cantera al frente, con su guarnición, y macetas a los lados de la fonda.
  add(new THREE.BoxGeometry(W + 6, 0.08, 1.5), new THREE.MeshStandardMaterial({ map: T3.cantera, roughness: 0.8 }), W / 2, 0.04, H + 0.75, { cast: false });
  add(new THREE.BoxGeometry(W + 6, 0.1, 0.12), M('#b89a84', { roughness: 0.85 }), W / 2, 0.05, H + 1.52, { cast: false });
  const pot = (x, z, kind) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    add(new THREE.CylinderGeometry(0.26, 0.19, 0.34, 18), M('#b5562a', { roughness: 0.85 }), 0, 0.17, 0, { to: g });
    add(new THREE.TorusGeometry(0.26, 0.035, 6, 18), M('#9b4a2a'), 0, 0.34, 0, { to: g, rx: Math.PI / 2 });
    if (kind === 'nopal') {
      add(new THREE.SphereGeometry(0.16, 12, 8), M('#4f9a3a', { roughness: 0.7 }), 0, 0.55, 0, { to: g }).scale.set(1, 1.3, 0.35);
      add(new THREE.SphereGeometry(0.12, 12, 8), M('#5aa843', { roughness: 0.7 }), 0.14, 0.8, 0, { to: g, rz: -0.5 }).scale.set(1, 1.3, 0.35);
      add(new THREE.SphereGeometry(0.11, 12, 8), M('#5aa843', { roughness: 0.7 }), -0.13, 0.76, 0, { to: g, rz: 0.5 }).scale.set(1, 1.3, 0.35);
    } else {
      add(new THREE.SphereGeometry(0.3, 14, 10), M('#3f8a3a', { roughness: 0.8 }), 0, 0.55, 0, { to: g });
      for (let i = 0; i < 9; i++) add(new THREE.SphereGeometry(0.07, 8, 6), M(kind === 'flor' ? '#e4007c' : '#f2c14e'), Math.cos(i * 2.4) * 0.24, 0.6 + Math.sin(i * 1.7) * 0.12, Math.sin(i * 2.4) * 0.24, { to: g });
    }
  };
  [[-0.55, 2.4, 'flor'], [-0.55, 5.5, 'nopal'], [-0.55, 8.6, 'amarilla'], [W + 0.55, 2.4, 'nopal'], [W + 0.55, 5.5, 'flor'], [W + 0.55, 8.6, 'amarilla'], [0.6, H + 0.75, 'flor'], [W - 0.6, H + 0.75, 'nopal']].forEach(([x, z, kind]) => pot(x, z, kind));
  add(new THREE.PlaneGeometry(W - 2, H - 2), new THREE.MeshStandardMaterial({ map: T3.talavera, roughness: 0.35 }), W / 2, 0.002, H / 2, { rx: -Math.PI / 2, cast: false });

  // ── Muros: alto atrás (con ventanas y repisa), bajos a los lados y al frente para ver adentro
  // Muro de atrás: delgado y con dos ventanas abiertas de verdad (se ve el callejón y las casas de atrás).
  const WX = [4.2, W - 4.2], WIN = { hw: 1.05, y0: 1.05, y1: 2.25 };
  const wallTex = tex(2048, 320, (g2, w2, h2) => {
    for (let i = 0; i < 4; i++) g2.drawImage(T3.wall.image, i * w2 / 4, 0, w2 / 4, h2);
    for (const wx of WX) g2.clearRect((wx - WIN.hw) / W * w2, (2.6 - WIN.y1) / 2.6 * h2, WIN.hw * 2 / W * w2, (WIN.y1 - WIN.y0) / 2.6 * h2);
  });
  wallTex.wrapS = wallTex.wrapT = THREE.ClampToEdgeWrapping;
  add(new THREE.PlaneGeometry(W, 2.6), new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9, transparent: true, alphaTest: 0.5 }), W / 2, 1.3, 1.0, { cast: false });
  const plaster = M('#e08a3a', { roughness: 0.95 });
  const wallPiece = (x0, x1, y0, y1) => add(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.3), plaster, (x0 + x1) / 2, (y0 + y1) / 2, 0.845);
  wallPiece(0, W, 0, WIN.y0); wallPiece(0, W, WIN.y1, 2.6);
  wallPiece(0, WX[0] - WIN.hw, WIN.y0, WIN.y1); wallPiece(WX[0] + WIN.hw, WX[1] - WIN.hw, WIN.y0, WIN.y1); wallPiece(WX[1] + WIN.hw, W, WIN.y0, WIN.y1);
  const frameM = M('#6b3e1f', { roughness: 0.6 });
  const glassM = new THREE.MeshStandardMaterial({ color: '#d8efff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.12, depthWrite: false });
  for (const wx of WX) {
    const cy = (WIN.y0 + WIN.y1) / 2, hh = WIN.y1 - WIN.y0;
    add(RB(WIN.hw * 2 + 0.16, 0.08, 0.1, 0.02), frameM, wx, WIN.y1 + 0.04, 1.03);
    add(RB(WIN.hw * 2 + 0.3, 0.07, 0.3, 0.02), M('#d9c3a5', { roughness: 0.8 }), wx, WIN.y0 - 0.02, 1.07); // repisón de cantera
    [-1, 1].forEach((sx) => add(RB(0.08, hh + 0.12, 0.1, 0.02), frameM, wx + sx * (WIN.hw + 0.04), cy, 1.03));
    add(new THREE.BoxGeometry(0.04, hh, 0.04), frameM, wx, cy, 0.9); // parteluz
    add(new THREE.BoxGeometry(WIN.hw * 2, 0.04, 0.04), frameM, wx, cy + 0.1, 0.9);
    add(new THREE.PlaneGeometry(WIN.hw * 2, hh), glassM, wx, cy, 0.88, { cast: false });
    // Postigos abiertos de madera, pintados de azul añil.
    [-1, 1].forEach((sx) => {
      const sh = new THREE.Group(); sh.position.set(wx + sx * WIN.hw, cy, 1.02); sh.rotation.y = sx * -1.25; scene.add(sh);
      add(RB(WIN.hw * 0.55, hh, 0.04, 0.01), M('#1f4fa8', { roughness: 0.7 }), sx * WIN.hw * 0.28, 0, 0, { to: sh });
      for (const dy of [-0.3, 0, 0.3]) add(new THREE.BoxGeometry(WIN.hw * 0.45, 0.03, 0.02), M('#f2c14e'), sx * WIN.hw * 0.28, dy, 0.025, { to: sh, cast: false });
    });
    // Afuera, en el repisón de atrás: macetitas con flores (se alcanzan a ver desde arriba).
    for (let i = 0; i < 3; i++) {
      const px = wx - 0.6 + i * 0.6;
      add(new THREE.CylinderGeometry(0.11, 0.08, 0.16, 12), M('#b5562a'), px, WIN.y0 + 0.06, 0.6);
      for (let f = 0; f < 5; f++) add(new THREE.SphereGeometry(0.05, 8, 6), M(['#e4007c', '#f2c14e', '#ff7ab8'][i]), px + Math.cos(f * 1.3) * 0.07, WIN.y0 + 0.2 + (f % 2) * 0.04, 0.6 + Math.sin(f * 1.3) * 0.05, { cast: false });
    }
  }
  // Repisa con jarritos y ollas, y cucharones colgados.
  const shelfMat = M('#6b3e1f', { roughness: 0.7 });
  for (const sx of [1.6, W - 1.6]) {
    add(RB(2.2, 0.06, 0.26, 0.02), shelfMat, sx, 2.15, 1.13);
    [-0.8, -0.35, 0.1, 0.55, 0.9].forEach((dx, i) => {
      const r0 = i % 2 ? 0.1 : 0.13;
      add(new THREE.LatheGeometry([[0, 0], [r0, 0.01], [r0 * 1.25, r0 * 0.9], [r0, r0 * 1.7], [r0 * 1.1, r0 * 1.9]].map(([x, y]) => new THREE.Vector2(x, y)), 16), M(i % 3 ? '#b5562a' : '#2fa84f', { roughness: 0.6 }), sx + dx, 2.18, 1.13);
    });
  }
  add(new THREE.CylinderGeometry(0.02, 0.02, 2.4, 8), M('#5c6170', { metalness: 0.6 }), W / 2, 1.42, 1.08, { rz: Math.PI / 2 });
  [-1, -0.6, -0.2, 0.2, 0.6, 1].forEach((dx, i) => {
    const g = new THREE.Group(); g.position.set(W / 2 + dx, 1.42, 1.1); g.rotation.z = Math.sin(i) * 0.08; scene.add(g);
    add(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 6), M(i % 2 ? '#8a5a2b' : '#9aa3b5', { metalness: i % 2 ? 0 : 0.6 }), 0, -0.2, 0, { to: g });
    if (i % 3 === 2) add(new THREE.CylinderGeometry(0.11, 0.09, 0.03, 16), M('#2b2f3a', { metalness: 0.5 }), 0, -0.4, 0.02, { to: g, rx: Math.PI / 2 });
    else add(new THREE.SphereGeometry(0.06, 10, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M(i % 2 ? '#8a5a2b' : '#9aa3b5', { metalness: i % 2 ? 0 : 0.6 }), 0, -0.38, 0, { to: g });
  });
  // La bandera de México, colgada en la pared entre las dos ventanas, sobre la barra de los insumos.
  const flagG = new THREE.Group(); flagG.position.set(W / 2, 2.12, 1.03); scene.add(flagG);
  add(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 8), M('#8a5a2b'), 0, 0.41, 0, { to: flagG, rz: Math.PI / 2 });
  [-0.82, 0.82].forEach((dx) => add(new THREE.SphereGeometry(0.045, 10, 8), M('#f2c14e', { metalness: 0.6, roughness: 0.3 }), dx, 0.41, 0, { to: flagG }));
  const flagGeo = new THREE.PlaneGeometry(1.4, 0.8, 14, 5);
  const flagMesh = add(flagGeo, new THREE.MeshStandardMaterial({ map: T3.flag, roughness: 0.8, side: THREE.DoubleSide }), 0, 0, 0.02, { to: flagG, cast: false });
  const flagBase = flagGeo.attributes.position.array.slice();
  const sideMat = M('#f4d9b0', { roughness: 0.9 });
  add(new THREE.BoxGeometry(1, 1.1, H - 1), sideMat, 0.5, 0.55, H / 2 + 0.5);
  add(new THREE.BoxGeometry(1, 1.1, H - 1), sideMat, W - 0.5, 0.55, H / 2 + 0.5);
  add(new THREE.BoxGeometry(W, 0.5, 1), sideMat, W / 2, 0.25, H - 0.5);
  add(new THREE.BoxGeometry(W, 0.04, 0.9), new THREE.MeshStandardMaterial({ map: tex(512, 32, (g2, w2, h2) => { for (let x = 0; x < w2; x += 16) { g2.fillStyle = (x / 16) % 2 ? '#1f4fa8' : '#f7f0e1'; g2.fillRect(x, 0, 16, h2); } }), roughness: 0.3 }), W / 2, 0.52, H - 0.5, { cast: false });
  // Papel picado sobre la barra de atrás
  const COLS = ['#e4007c', '#f2c14e', '#2fa84f', '#f28c28', '#9b59d6', '#1fb5c9'];
  const flags = [];
  for (let i = 0; i < 15; i++) {
    if (i >= 6 && i <= 8) continue; // hueco para la bandera
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.05), new THREE.MeshStandardMaterial({ map: PIC(COLS[i % 6]), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }));
    m.position.set(1 + i * 1.07, 2.95 - Math.sin((i / 14) * Math.PI) * 0.12, 1.15); m.castShadow = true;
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
  // Mantel de hule con faldón de holanes que cae por los cuatro lados (con pliegues).
  const mantel = (g, top, skirt) => {
    add(new THREE.BoxGeometry(1.08, 0.01, 1.08), new THREE.MeshStandardMaterial({ map: top, roughness: 0.25, metalness: 0.02 }), 0, TOP + 0.005, 0, { to: g, cast: false });
    const geo = new THREE.PlaneGeometry(1.08, 0.24, 24, 3);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); pos.setZ(i, Math.sin(x * 26) * 0.012 * (0.6 - y * 2)); }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: skirt, roughness: 0.3, side: THREE.DoubleSide, alphaTest: 0.5 });
    for (let i = 0; i < 4; i++) {
      const sg = new THREE.Group(); sg.rotation.y = i * Math.PI / 2; g.add(sg);
      add(geo, mat, 0, TOP - 0.11, 0.545, { to: sg, rx: -0.06, cast: false });
    }
  };
  const stationGroups = new Map();
  for (const st of k.stations) {
    const g = new THREE.Group(); g.position.set(st.x + 0.5, 0, st.y + 0.5); g.userData.st = st; scene.add(g); stationGroups.set(st, g);
    const base = (mat = woodMat, top = tileMat) => { add(RB(0.98, TOP - 0.06, 0.98, 0.04), mat, 0, (TOP - 0.06) / 2, 0, { to: g }); add(RB(1, 0.07, 1, 0.02), top, 0, TOP - 0.035, 0, { to: g }); };
    const deco = (x0, z0) => (st.x * 7 + st.y * 13) % 5 === x0 + z0;
    switch (st.kind) {
      case 'crate': {
        // Huacal de madera: tablillas con rendijas.
        base();
        const slat = M('#c98b4f', { roughness: 0.85 });
        for (const dz of [-0.36, 0.36]) for (const y of [0.06, 0.18]) add(RB(0.8, 0.08, 0.05, 0.01), slat, 0, TOP + y, dz, { to: g });
        for (const dx of [-0.36, 0.36]) for (const y of [0.06, 0.18]) add(RB(0.05, 0.08, 0.72, 0.01), slat, dx, TOP + y, 0, { to: g });
        for (const dx of [-0.38, 0.38]) for (const dz of [-0.38, 0.38]) add(new THREE.BoxGeometry(0.06, 0.26, 0.06), M('#8a5a2b'), dx, TOP + 0.13, dz, { to: g });
        add(new THREE.BoxGeometry(0.7, 0.02, 0.7), M('#7a4a22'), 0, TOP + 0.03, 0, { to: g, cast: false });
        break;
      }
      case 'tabla':
        base();
        add(RB(0.74, 0.07, 0.54, 0.03), M('#e8c28c', { roughness: 0.55 }), 0, TOP + 0.035, 0, { to: g });
        add(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 12), M('#b08050'), -0.3, TOP + 0.04, 0, { to: g });
        // Cuchillo cebollero con mango negro y una cebolla partida.
        add(RB(0.3, 0.015, 0.08, 0.005), M('#e3e7ef', { metalness: 0.9, roughness: 0.18 }), 0.13, TOP + 0.08, 0.17, { to: g, ry: 0.4 });
        add(RB(0.14, 0.04, 0.045, 0.015), M('#1c1c1c'), 0.33, TOP + 0.085, 0.07, { to: g, ry: 0.4 });
        add(new THREE.SphereGeometry(0.06, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M('#f3e6f2', { roughness: 0.4 }), -0.28, TOP + 0.07, 0.19, { to: g });
        add(new THREE.SphereGeometry(0.05, 8, 6), M('#3f8a3a'), 0.3, TOP + 0.08, -0.2, { to: g }).scale.set(1.4, 0.5, 1);
        break;
      case 'molcajete': {
        base();
        const stone = M('#4a4e58', { roughness: 1 });
        add(lathe([[0, 0.06], [0.24, 0.06], [0.33, 0.2], [0.31, 0.29], [0.23, 0.27], [0, 0.19]]), stone, 0, TOP, 0, { to: g });
        for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; add(new THREE.CylinderGeometry(0.04, 0.06, 0.08, 8), stone, Math.cos(a) * 0.16, TOP + 0.04, Math.sin(a) * 0.16, { to: g }); }
        add(new THREE.CylinderGeometry(0.045, 0.07, 0.28, 10), M('#6b6f7a', { roughness: 1 }), 0.3, TOP + 0.14, 0.24, { to: g, rz: -0.25 });
        break;
      }
      case 'comal': case 'olla': case 'freidora': {
        // Estufa de tabique con la boca del fuego al frente.
        add(RB(0.98, TOP - 0.06, 0.98, 0.04), new THREE.MeshStandardMaterial({ map: T3.brick, roughness: 0.9 }), 0, (TOP - 0.06) / 2, 0, { to: g });
        add(RB(1, 0.07, 1, 0.02), M('#3a3f4f', { metalness: 0.4, roughness: 0.5 }), 0, TOP - 0.035, 0, { to: g });
        const ember = add(new THREE.CylinderGeometry(0.34, 0.34, 0.01, 24), new THREE.MeshBasicMaterial({ color: '#3a1a0a' }), 0, TOP + 0.005, 0, { to: g, cast: false });
        const mouth = add(new THREE.PlaneGeometry(0.36, 0.22), new THREE.MeshBasicMaterial({ color: '#3a1a0a' }), 0, 0.28, 0.495, { to: g, cast: false });
        const light = new THREE.PointLight('#ff8a2a', 0, 2.2, 2); light.position.set(0, TOP + 0.3, 0); g.add(light);
        glows.set(st, { ember, light, mouth });
        if (st.kind === 'comal') {
          add(new THREE.CylinderGeometry(0.42, 0.42, 0.035, 36), M('#1a1a1a', { metalness: 0.55, roughness: 0.45 }), 0, TOP + 0.05, 0, { to: g });
          [-1, 1].forEach((sx) => add(new THREE.TorusGeometry(0.06, 0.015, 6, 12, Math.PI), M('#1a1a1a', { metalness: 0.5 }), sx * 0.44, TOP + 0.06, 0, { to: g, rx: Math.PI / 2, rz: sx > 0 ? -Math.PI / 2 : Math.PI / 2 }));
        }
        if (st.kind === 'olla') {
          add(lathe([[0, 0], [0.3, 0.02], [0.38, 0.2], [0.36, 0.4], [0.28, 0.48], [0.31, 0.52]]), barro, 0, TOP + 0.02, 0, { to: g });
          add(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 24), M('#7a1e12', { roughness: 0.25 }), 0, TOP + 0.44, 0, { to: g, cast: false });
          [-1, 1].forEach((sx) => add(new THREE.TorusGeometry(0.07, 0.025, 6, 12), barro, sx * 0.37, TOP + 0.38, 0, { to: g, ry: Math.PI / 2 }));
          // Cucharón de madera recargado en la orilla.
          add(new THREE.CylinderGeometry(0.018, 0.018, 0.6, 8), M('#b08050'), 0.12, TOP + 0.6, -0.12, { to: g, rz: -0.5, rx: 0.3 });
          for (let i = 0; i < 8; i++) add(new THREE.BoxGeometry(0.03, 0.03, 0.03), M('#c8633a'), Math.cos(i * 0.8) * 0.39, TOP + 0.5, Math.sin(i * 0.8) * 0.39, { to: g });
        }
        if (st.kind === 'freidora') {
          // Cazo de cobre para freír, con asas y su canastilla.
          add(lathe([[0, 0], [0.26, 0.01], [0.38, 0.14], [0.42, 0.3], [0.44, 0.32]]), M('#c46a2c', { metalness: 0.85, roughness: 0.3 }), 0, TOP + 0.02, 0, { to: g });
          add(new THREE.CylinderGeometry(0.39, 0.39, 0.02, 28), M('#f2c14e', { roughness: 0.12, metalness: 0.2 }), 0, TOP + 0.26, 0, { to: g, cast: false });
          [-1, 1].forEach((sx) => add(new THREE.TorusGeometry(0.07, 0.02, 6, 12, Math.PI), M('#9a4f1e', { metalness: 0.8 }), sx * 0.46, TOP + 0.3, 0, { to: g, rz: sx > 0 ? -Math.PI / 2 : Math.PI / 2 }));
          add(new THREE.CylinderGeometry(0.015, 0.015, 0.4, 6), M('#5c6170', { metalness: 0.7 }), 0.2, TOP + 0.45, 0.2, { to: g, rx: 0.9, rz: -0.6 });
        }
        break;
      }
      case 'horno': {
        // Horno de adobe con chimenea y leña al lado.
        add(RB(0.98, TOP - 0.06, 0.98, 0.04), new THREE.MeshStandardMaterial({ map: T3.brick, roughness: 0.9 }), 0, (TOP - 0.06) / 2, 0, { to: g });
        add(new THREE.SphereGeometry(0.46, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M('#c8633a', { roughness: 0.95 }), 0, TOP - 0.04, 0, { to: g });
        add(new THREE.CylinderGeometry(0.07, 0.09, 0.3, 10), M('#a84d24', { roughness: 0.95 }), -0.12, TOP + 0.48, -0.12, { to: g });
        const mouth = add(new THREE.CircleGeometry(0.2, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#2a0f06' }), 0, TOP - 0.03, 0.45, { to: g, cast: false });
        add(new THREE.TorusGeometry(0.21, 0.03, 6, 16, Math.PI), M('#9b4a2a'), 0, TOP - 0.03, 0.45, { to: g });
        for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 8), M('#7a4a22', { roughness: 0.95 }), 0.3, TOP + 0.04 + (i === 2 ? 0.06 : 0), 0.3 + (i === 2 ? 0 : (i - 0.5) * 0.08), { to: g, rz: Math.PI / 2 });
        const light = new THREE.PointLight('#ff8a2a', 0, 2.2, 2); light.position.set(0, TOP + 0.1, 0.7); g.add(light);
        glows.set(st, { ember: mouth, light });
        break;
      }
      case 'window': {
        // Ventanilla de entregas: pasaplatos de madera que sale a la banqueta, campanita, toldo y pizarrón.
        base(woodMat, M('#7fd18f', { roughness: 0.3 }));
        mantel(g, T3.huleGreen, T3.skirtGreen);
        add(RB(0.86, 0.03, 0.6, 0.02), M('#fff6e6', { roughness: 0.6 }), 0, TOP + 0.025, 0.05, { to: g, cast: false });
        add(RB(1, 0.07, 1.25, 0.03), woodMat, 0, 0.66, 1.3, { to: g });
        if (st.pass === 0) {
          add(new THREE.CylinderGeometry(0.09, 0.11, 0.02, 18), M('#3a2418'), 0.3, 0.71, 1.55, { to: g });
          add(new THREE.SphereGeometry(0.08, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M('#f2c14e', { metalness: 0.85, roughness: 0.2 }), 0.3, 0.72, 1.55, { to: g });
          add(new THREE.SphereGeometry(0.02, 8, 6), M('#f2c14e', { metalness: 0.85, roughness: 0.2 }), 0.3, 0.81, 1.55, { to: g });
          add(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8), M('#6b3e1f'), -0.47, 0.55 + 0.1, 1.95, { to: g });
          // Pizarrón de pie sobre la banqueta.
          const sg2 = new THREE.Group(); sg2.position.set(-1.0, 0.08, 1.4); sg2.rotation.y = 0.3; sg2.scale.setScalar(1.5); g.add(sg2);
          add(new THREE.PlaneGeometry(0.5, 0.4), new THREE.MeshStandardMaterial({ map: T3.sign, roughness: 0.9 }), 0, 0.42, 0.06, { to: sg2, rx: -0.25 });
          add(new THREE.BoxGeometry(0.52, 0.42, 0.03), M('#8a5a2b'), 0, 0.42, 0.04, { to: sg2, rx: -0.25 });
          add(new THREE.BoxGeometry(0.5, 0.5, 0.02), M('#8a5a2b'), 0, 0.27, -0.12, { to: sg2, rx: 0.35 });
        } else {
          add(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8), M('#6b3e1f'), 0.47, 0.65, 1.95, { to: g });
        }
        // Toldo a rayas (un pedazo por cada lado de la ventanilla).
        add(new THREE.BoxGeometry(1.0, 0.025, 0.55), new THREE.MeshStandardMaterial({ map: T3.toldo, roughness: 0.8 }), 0, 1.12, 1.78, { to: g, rx: 0.5, cast: false });
        for (let i = 0; i < 4; i++) add(new THREE.ConeGeometry(0.11, 0.1, 3), M(i % 2 ? '#2fa84f' : '#fff6e6'), -0.375 + i * 0.25, 0.95, 2.03, { to: g, rx: Math.PI });
        break;
      }
      case 'register':
        // Comandero: libreta, pincho de comandas y la cajita del dinero.
        base(woodMat, M('#ff7ab8', { roughness: 0.3 }));
        mantel(g, T3.hulePink, T3.skirtPink);
        add(RB(0.32, 0.03, 0.42, 0.02), M('#fffdf7'), -0.18, TOP + 0.025, 0.02, { to: g, ry: 0.15 });
        for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.26, 0.004, 0.012), M('#7fb2ff'), -0.18, TOP + 0.04, -0.1 + i * 0.07, { to: g, ry: 0.15, cast: false });
        add(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6), M('#5c6170', { metalness: 0.8 }), 0.2, TOP + 0.12, -0.22, { to: g });
        [0, 1, 2].forEach((i) => add(new THREE.BoxGeometry(0.13, 0.005, 0.16), M(['#fff6e6', '#fff3c4', '#ffe0ec'][i]), 0.2, TOP + 0.05 + i * 0.04, -0.22, { to: g, ry: i * 0.5 }));
        add(RB(0.3, 0.14, 0.22, 0.03), M('#2fa84f'), 0.2, TOP + 0.07, 0.16, { to: g });
        add(new THREE.SphereGeometry(0.06, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M('#f2c14e', { metalness: 0.7, roughness: 0.25 }), 0.2, TOP + 0.14, 0.16, { to: g });
        break;
      case 'trash':
        add(new THREE.CylinderGeometry(0.34, 0.28, 0.8, 20), M('#3f8a3a', { roughness: 0.6 }), 0, 0.4, 0, { to: g });
        for (const y of [0.2, 0.6]) add(new THREE.TorusGeometry(0.33 - y * 0.06, 0.015, 6, 24), M('#2f6a2b'), 0, y, 0, { to: g, rx: Math.PI / 2 });
        add(new THREE.CylinderGeometry(0.37, 0.37, 0.06, 20), M('#2f6a2b'), 0, 0.82, 0, { to: g });
        add(new THREE.TorusGeometry(0.08, 0.018, 6, 12, Math.PI), M('#2f6a2b'), 0, 0.85, 0, { to: g });
        break;
      default: // counter, plate
        base();
        // Detallitos en algunas barras libres: tortillero, salsero, jarrito con cubiertos o un ramo de cilantro.
        if (st.kind === 'counter' && !(st.x === 8 && st.y === 5)) {
          const v = (st.x * 7 + st.y * 13) % 6;
          const px = -0.3, pz = -0.3;
          if (v === 0) { add(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 18), M('#e4007c', { roughness: 0.5 }), px, TOP + 0.04, pz, { to: g }); add(new THREE.CylinderGeometry(0.135, 0.135, 0.02, 18), M('#f2c14e'), px, TOP + 0.09, pz, { to: g }); }
          else if (v === 1) { add(lathe([[0, 0], [0.1, 0.01], [0.12, 0.06], [0.1, 0.1]], 16), M('#1f4fa8', { roughness: 0.3 }), px, TOP, pz, { to: g }); add(new THREE.CylinderGeometry(0.09, 0.09, 0.01, 16), M('#c0263a', { roughness: 0.3 }), px, TOP + 0.08, pz, { to: g }); }
          else if (v === 2) { add(new THREE.CylinderGeometry(0.06, 0.05, 0.14, 12), M('#b5562a'), px, TOP + 0.07, pz, { to: g }); [-0.02, 0.02].forEach((d) => add(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6), M('#9aa3b5', { metalness: 0.7 }), px + d, TOP + 0.18, pz, { to: g, rz: d * 6 })); }
          else if (v === 3) { for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(0.04, 8, 6), M('#3f8a3a'), px + Math.cos(i * 1.3) * 0.05, TOP + 0.04, pz + Math.sin(i * 1.3) * 0.05, { to: g }); }
        }
    }
  }

  // ── Alrededor de la plaza (en primera persona): cielo que cambia con la hora, fachadas con negocios,
  // balcones y tinacos, kiosko, parroquia, árboles, faroles y papel picado. Las casas de atrás se ven por las ventanas.
  const skyCan = document.createElement('canvas'); skyCan.width = 4; skyCan.height = 256;
  const sky = new THREE.CanvasTexture(skyCan); sky.colorSpace = THREE.SRGBColorSpace;
  const paintSky = (a, b, c) => { const g2 = skyCan.getContext('2d'); const gr = g2.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, a); gr.addColorStop(0.55, b); gr.addColorStop(1, c); g2.fillStyle = gr; g2.fillRect(0, 0, 4, 256); sky.needsUpdate = true; };
  paintSky('#5fa8e8', '#a9d4f2', '#ffe2b8');
  const town = new THREE.Group(); town.visible = false; scene.add(town);
  const backTown = new THREE.Group(); scene.add(backTown); // se ve siempre (por las ventanas de atrás)
  const FACADE = ['#e4007c', '#f2c14e', '#1fb5c9', '#2fa84f', '#f28c28', '#9b5de5', '#ff7ab8', '#7fb2ff', '#d62839', '#3fbfa0'];
  const SIGNS = ['ABARROTES', 'TORTILLERÍA', '', 'PANADERÍA', 'FARMACIA', '', 'PAPELERÍA', 'NEVERÍA', '', 'MERCERÍA', 'JUGOS', ''];
  // Ventana con algo adentro: cortinas, lámpara o maceta, y a veces alguien asomado.
  const paintWin = (g2, x, y, w2, h2, v) => {
    g2.fillStyle = '#fff6e6'; g2.fillRect(x - 6, y - 6, w2 + 12, h2 + 12);
    g2.fillStyle = ['#ffe6b0', '#ffd7a0', '#f6e1c6'][v % 3]; g2.fillRect(x, y, w2, h2);
    g2.fillStyle = 'rgba(120,70,40,.35)'; g2.fillRect(x, y + h2 * 0.62, w2, h2 * 0.38);
    if (v % 4 === 1) { g2.fillStyle = '#3a2418'; g2.beginPath(); g2.arc(x + w2 / 2, y + h2 * 0.5, 9, 0, 7); g2.fill(); g2.fillRect(x + w2 / 2 - 12, y + h2 * 0.6, 24, h2 * 0.4); }
    if (v % 4 === 2) { g2.fillStyle = '#b5562a'; g2.fillRect(x + w2 / 2 - 7, y + h2 - 16, 14, 14); g2.fillStyle = '#3f8a3a'; g2.beginPath(); g2.arc(x + w2 / 2, y + h2 - 22, 11, 0, 7); g2.fill(); }
    if (v % 4 === 3) { g2.fillStyle = '#f2c14e'; g2.beginPath(); g2.arc(x + w2 / 2, y + 10, 6, 0, 7); g2.fill(); g2.strokeStyle = '#6b3e1f'; g2.beginPath(); g2.moveTo(x + w2 / 2, y); g2.lineTo(x + w2 / 2, y + 5); g2.stroke(); }
    g2.fillStyle = ['#d62839', '#1f4fa8', '#2fa84f', '#9b5de5'][v % 4];
    g2.beginPath(); g2.moveTo(x, y); g2.quadraticCurveTo(x + w2 * 0.32, y + h2 * 0.5, x + 4, y + h2); g2.lineTo(x, y + h2); g2.fill();
    g2.beginPath(); g2.moveTo(x + w2, y); g2.quadraticCurveTo(x + w2 * 0.68, y + h2 * 0.5, x + w2 - 4, y + h2); g2.lineTo(x + w2, y + h2); g2.fill();
    g2.strokeStyle = '#6b3e1f'; g2.lineWidth = 3; g2.strokeRect(x, y, w2, h2); g2.beginPath(); g2.moveTo(x + w2 / 2, y); g2.lineTo(x + w2 / 2, y + h2); g2.stroke();
  };
  const facadeTex = FACADE.map((col, i) => tex(256, 320, (g2, w2, h2) => {
    g2.fillStyle = col; g2.fillRect(0, 0, w2, h2);
    for (let n = 0; n < 500; n++) { g2.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; g2.fillRect(Math.random() * w2, Math.random() * h2, 5, 5); }
    g2.fillStyle = 'rgba(255,255,255,.9)'; g2.fillRect(0, 0, w2, 16); g2.fillRect(0, 150, w2, 8);
    g2.fillStyle = 'rgba(0,0,0,.18)'; g2.fillRect(0, h2 - 34, w2, 34); // guardapolvo
    // Planta alta: dos ventanas con balcón de herrería.
    for (const x of [30, 168]) {
      paintWin(g2, x, 44, 58, 80, i + x);
      g2.strokeStyle = '#1c1c1c'; g2.lineWidth = 3; g2.strokeRect(x - 10, 104, 78, 26);
      for (let b = x - 6; b < x + 66; b += 9) { g2.beginPath(); g2.moveTo(b, 104); g2.lineTo(b, 130); g2.stroke(); }
      g2.fillStyle = '#3f8a3a'; g2.fillRect(x - 8, 98, 74, 7); g2.fillStyle = '#e4007c'; for (let f = 0; f < 5; f++) { g2.beginPath(); g2.arc(x - 2 + f * 15, 97, 4, 0, 7); g2.fill(); }
    }
    // Planta baja: puerta (o cortina de negocio) y ventana.
    const sign = SIGNS[i % SIGNS.length];
    if (sign) {
      g2.fillStyle = '#9aa3b5'; g2.fillRect(78, 196, 100, h2 - 196 - 6);
      g2.strokeStyle = '#6f7685'; g2.lineWidth = 2; for (let y = 200; y < h2 - 8; y += 7) { g2.beginPath(); g2.moveTo(78, y); g2.lineTo(178, y); g2.stroke(); }
      g2.fillStyle = '#5b3a24'; g2.fillRect(110, 220, 36, h2 - 226); // negocio abierto: se ve adentro
      g2.fillStyle = '#f2c14e'; g2.fillRect(114, 228, 28, 12); g2.fillStyle = '#e4007c'; g2.fillRect(114, 246, 28, 12);
      g2.fillStyle = '#fff6e6'; g2.fillRect(40, 164, 176, 26); g2.strokeStyle = '#1c1c1c'; g2.lineWidth = 2; g2.strokeRect(40, 164, 176, 26);
      g2.fillStyle = '#1c1c1c'; g2.font = '900 19px Nunito, sans-serif'; g2.textAlign = 'center'; g2.fillText(sign, 128, 184);
    } else {
      g2.fillStyle = '#6b3e1f'; g2.beginPath(); g2.moveTo(96, h2 - 6); g2.lineTo(96, 216); g2.arc(128, 216, 32, Math.PI, 0); g2.lineTo(160, h2 - 6); g2.fill();
      g2.fillStyle = '#f2c14e'; g2.beginPath(); g2.arc(150, 262, 3, 0, 7); g2.fill();
      paintWin(g2, 186, 200, 48, 60, i + 3); paintWin(g2, 22, 200, 48, 60, i + 2);
    }
  }));
  let hi = 0;
  const leafy = (to, x, y, z, r, col = '#3f8a3a') => { for (let n = 0; n < 4; n++) add(new THREE.SphereGeometry(r * (0.7 + (n % 2) * 0.3), 10, 8), M(n % 2 ? col : '#4f9a3a', { roughness: 0.85 }), x + Math.cos(n * 1.7) * r * 0.6, y + (n % 3) * r * 0.25, z + Math.sin(n * 1.7) * r * 0.6, { to, cast: false }); };
  const house = (x, z, w, ry, to = town) => {
    const hgt = 3.4 + (hi * 7 % 3) * 0.6;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; to.add(g);
    add(new THREE.BoxGeometry(w, hgt, 1.2), new THREE.MeshStandardMaterial({ map: facadeTex[hi % FACADE.length], roughness: 0.9 }), 0, hgt / 2, 0, { to: g, cast: false });
    add(new THREE.BoxGeometry(w + 0.1, 0.16, 1.3), M('#fff6e6', { roughness: 0.8 }), 0, hgt + 0.08, 0, { to: g, cast: false }); // cornisa
    if (hi % 2) { add(new THREE.CylinderGeometry(0.32, 0.32, 0.55, 14), M('#1c1c1c', { roughness: 0.5 }), w * 0.25, hgt + 0.44, -0.1, { to: g, cast: false }); add(new THREE.CylinderGeometry(0.33, 0.33, 0.05, 14), M('#2b2b2b'), w * 0.25, hgt + 0.74, -0.1, { to: g, cast: false }); }
    if (hi % 3 === 0) { // bugambilia trepando por la esquina
      for (let n = 0; n < 9; n++) add(new THREE.SphereGeometry(0.22 + (n % 3) * 0.06, 8, 6), M(n % 4 ? '#d6157a' : '#3f8a3a', { roughness: 0.9 }), -w / 2 + 0.2 + Math.sin(n) * 0.2, hgt - 0.2 - n * 0.32, 0.7 + (n % 2) * 0.08, { to: g, cast: false });
    }
    if (hi % 4 === 1) { const lamp = add(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffcf6a', emissiveIntensity: 0.6 }), 0.9, 2.2, 0.72, { to: g, cast: false }); lamps.push(lamp); }
    hi++;
  };
  const lamps = [];
  const XS = []; for (let x = -10; x < W + 11; x += 3.1) XS.push(x);
  XS.forEach((x) => house(x, -3.2, 3, 0, backTown));
  XS.forEach((x) => { if (Math.abs(x - W / 2) > 5) house(x, H + 11, 3, Math.PI); });
  for (let z = -1; z < H + 11; z += 3.1) { house(-9.5, z, 3, Math.PI / 2); house(W + 9.5, z, 3, -Math.PI / 2); }
  // Callejón de atrás: macetones y una bugambilia sobre el muro de la fonda.
  for (const bx of [1.2, W / 2, W - 1.2]) leafy(backTown, bx, 2.5, 0.55, 0.35, '#d6157a');
  // Parroquia al fondo de la plaza: fachada de cantera rosa, dos torres con cúpula y su cruz.
  const church = new THREE.Group(); church.position.set(W / 2, 0, H + 12.2); church.rotation.y = Math.PI; town.add(church);
  const cantera = M('#e7b98a', { roughness: 0.9 });
  const churchTex = tex(256, 160, (g2, w2, h2) => {
    g2.fillStyle = '#e7b98a'; g2.fillRect(0, 0, w2, h2);
    g2.fillStyle = '#5b3a24'; g2.beginPath(); g2.moveTo(104, h2); g2.lineTo(104, 92); g2.arc(128, 92, 24, Math.PI, 0); g2.lineTo(152, h2); g2.fill();
    g2.strokeStyle = '#b98a5a'; g2.lineWidth = 5; g2.beginPath(); g2.arc(128, 92, 30, Math.PI, 0); g2.stroke();
    g2.fillStyle = '#7fb2ff'; g2.beginPath(); g2.arc(128, 38, 15, 0, 7); g2.fill(); g2.strokeStyle = '#b98a5a'; g2.lineWidth = 4; g2.stroke();
    for (const x of [64, 192]) { g2.fillStyle = '#c99a6a'; g2.fillRect(x - 12, 70, 24, 46); g2.fillStyle = '#5b3a24'; g2.beginPath(); g2.arc(x, 80, 8, Math.PI, 0); g2.fill(); }
    g2.fillStyle = '#c99a6a'; for (const x of [88, 168]) g2.fillRect(x - 4, 60, 8, h2 - 60);
  });
  add(new THREE.BoxGeometry(6, 5.2, 2.2), new THREE.MeshStandardMaterial({ map: churchTex, roughness: 0.9 }), 0, 2.6, 0, { to: church, cast: false });
  add(new THREE.CylinderGeometry(1.9, 1.9, 2.2, 3), cantera, 0, 5.7, 0, { to: church, rx: Math.PI / 2, rz: Math.PI, cast: false }).scale.set(1.5, 1, 0.5);
  for (const sx of [-1, 1]) {
    const tw = new THREE.Group(); tw.position.set(sx * 3.6, 0, 0); church.add(tw);
    add(new THREE.BoxGeometry(1.6, 6.4, 1.6), cantera, 0, 3.2, 0, { to: tw, cast: false });
    add(new THREE.BoxGeometry(1.3, 1.4, 1.3), cantera, 0, 7.1, 0, { to: tw, cast: false });
    [[0, 0.66], [0, -0.66]].forEach(([dx, dz]) => add(new THREE.PlaneGeometry(0.5, 0.8), M('#2b1a10'), dx, 7.1, dz, { to: tw, cast: false, ry: dz < 0 ? Math.PI : 0 }));
    add(new THREE.SphereGeometry(0.62, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M('#f2c14e', { roughness: 0.4 }), 0, 7.8, 0, { to: tw, cast: false });
    add(new THREE.BoxGeometry(0.06, 0.5, 0.06), M('#1c1c1c'), 0, 8.6, 0, { to: tw, cast: false });
    add(new THREE.BoxGeometry(0.3, 0.06, 0.06), M('#1c1c1c'), 0, 8.66, 0, { to: tw, cast: false });
  }
  // Kiosko en medio de la plaza.
  const kiosk = new THREE.Group(); kiosk.position.set(W / 2, 0, H + 6.4); town.add(kiosk);
  add(new THREE.CylinderGeometry(2.1, 2.2, 0.5, 8), M('#d9c3a5', { roughness: 0.85 }), 0, 0.25, 0, { to: kiosk, cast: false });
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + Math.PI / 8, cx = Math.cos(a) * 1.85, cz = Math.sin(a) * 1.85;
    add(new THREE.CylinderGeometry(0.06, 0.06, 2.1, 8), M('#fff6e6'), cx, 1.55, cz, { to: kiosk, cast: false });
    if (i !== 2) add(new THREE.BoxGeometry(1.35, 0.05, 0.05), M('#2f6a4a'), Math.cos(a + Math.PI / 8) * 1.75, 0.95, Math.sin(a + Math.PI / 8) * 1.75, { to: kiosk, ry: -(a + Math.PI / 8) + Math.PI / 2, cast: false });
  }
  add(new THREE.ConeGeometry(2.45, 1.1, 8), M('#2f7a4a', { roughness: 0.6 }), 0, 3.15, 0, { to: kiosk, ry: Math.PI / 8, cast: false });
  add(new THREE.SphereGeometry(0.16, 12, 8), M('#f2c14e', { metalness: 0.6, roughness: 0.3 }), 0, 3.8, 0, { to: kiosk, cast: false });
  // Árboles podados, bancas de herrería y faroles alrededor del kiosko.
  const tree = (x, z) => { add(new THREE.CylinderGeometry(0.12, 0.16, 1.6, 8), M('#6b4a2e'), x, 0.8, z, { to: town, cast: false }); add(new THREE.CylinderGeometry(0.5, 0.5, 0.25, 10), M('#f7f0e1'), x, 0.12, z, { to: town, cast: false }); leafy(town, x, 2.1, z, 0.75); };
  const bench = (x, z, ry) => { const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = ry; town.add(b); add(new THREE.BoxGeometry(1.4, 0.06, 0.4), M('#2f6a4a'), 0, 0.42, 0, { to: b, cast: false }); add(new THREE.BoxGeometry(1.4, 0.4, 0.05), M('#2f6a4a'), 0, 0.68, -0.2, { to: b, cast: false }); [-0.6, 0.6].forEach((dx) => add(new THREE.BoxGeometry(0.05, 0.42, 0.4), M('#1c1c1c'), dx, 0.21, 0, { to: b, cast: false })); };
  const farol = (x, z) => { add(new THREE.CylinderGeometry(0.05, 0.08, 3, 8), M('#1c2a22'), x, 1.5, z, { to: town, cast: false }); const l = add(new THREE.BoxGeometry(0.28, 0.4, 0.28), new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffcf6a', emissiveIntensity: 0.4, transparent: true, opacity: 0.9 }), x, 3.15, z, { to: town, cast: false }); add(new THREE.ConeGeometry(0.26, 0.2, 4), M('#1c2a22'), x, 3.45, z, { to: town, ry: Math.PI / 4, cast: false }); lamps.push(l); };
  [[-3, H + 5], [W + 3, H + 5], [-3, H + 8.4], [W + 3, H + 8.4], [W / 2 - 5, H + 9.4], [W / 2 + 5, H + 9.4]].forEach(([x, z]) => tree(x, z));
  [[W / 2 - 3.4, H + 6.4, Math.PI / 2], [W / 2 + 3.4, H + 6.4, -Math.PI / 2], [3, H + 4.6, Math.PI], [W - 3, H + 4.6, Math.PI]].forEach(([x, z, ry]) => bench(x, z, ry));
  [[W / 2 - 2.8, H + 4.2], [W / 2 + 2.8, H + 4.2], [W / 2 - 2.8, H + 8.6], [W / 2 + 2.8, H + 8.6], [-1.6, H + 2], [W + 1.6, H + 2]].forEach(([x, z]) => farol(x, z));
  // Papel picado cruzando la plaza.
  const picTown = [];
  for (const [z, y] of [[H + 4.2, 3.6], [H + 8.6, 3.8]]) {
    add(new THREE.CylinderGeometry(0.008, 0.008, W + 8, 4), M('#ffffff'), W / 2, y + 0.33, z, { to: town, rz: Math.PI / 2, cast: false });
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.62), new THREE.MeshStandardMaterial({ map: PIC(COLS[i % 6]), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }));
      m.position.set(-3.5 + i * ((W + 7) / 25), y, z); town.add(m); picTown.push(m);
    }
  }
  // Nubes que pasan despacio.
  const clouds = [];
  for (let i = 0; i < 7; i++) {
    const c = new THREE.Group(); c.position.set(-20 + i * 9, 15 + (i % 3) * 2, (i % 2 ? H + 26 : -16) + (i % 3) * 3); town.add(c);
    const cm = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, fog: false });
    for (let n = 0; n < 5; n++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1.4 + (n % 2) * 0.6, 12, 8), cm); m.position.set(n * 1.4 - 2.8, (n % 2) * 0.5, (n % 3) * 0.4); m.scale.y = 0.55; c.add(m); }
    clouds.push(c);
  }

  // ── Luces: cielo cálido, sol con sombras suaves
  const hemi = new THREE.HemisphereLight('#fff2d6', '#6a5a8a', 1.0);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffe2b0', 2.1);
  sun.position.set(W / 2 + 5, 14, H + 6); sun.target.position.set(W / 2, 0, H / 2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 13, bottom: -13, near: 1, far: 70 });
  scene.fog = new THREE.Fog('#ffe2b8', 1000, 2000);
  // La luz del día según la hora del turno (8 AM → 4 PM): mañana dorada, mediodía blanco y alto,
  // tarde naranja con sombras largas. El sol cruza de oriente (derecha) a poniente (izquierda).
  const DAY = [
    { f: 0, sun: '#ffc48a', si: 1.6, sky: '#ffe2c4', gnd: '#6a5a8a', hi: 0.85, s0: '#79b2e6', s1: '#ffd4a8', s2: '#ffb27f', bg: '#c4aa8a', ex: 1.0 },
    { f: 0.4, sun: '#fff6e8', si: 2.5, sky: '#f2f6ff', gnd: '#7a6a8a', hi: 1.05, s0: '#3f8fe0', s1: '#9fd0f5', s2: '#e6f2ff', bg: '#cdb690', ex: 1.08 },
    { f: 0.62, sun: '#fff0d8', si: 2.4, sky: '#fff4e0', gnd: '#7a6a8a', hi: 1.0, s0: '#4a92dc', s1: '#a9d4f2', s2: '#ffe8c4', bg: '#cbb48c', ex: 1.06 },
    { f: 1, sun: '#ff9550', si: 1.7, sky: '#ffcf9e', gnd: '#5a4a7a', hi: 0.8, s0: '#5a6cc0', s1: '#ff9f7a', s2: '#ffc46b', bg: '#c4967a', ex: 1.0 },
  ];
  const cA = new THREE.Color(), cB = new THREE.Color(), dirV = new THREE.Vector3();
  const mix = (a, b, u) => cA.set(a).lerp(cB.set(b), u);
  let skyKey = -1, dayF = -1;
  function daylight(f) {
    let i = 0; while (i < DAY.length - 2 && f > DAY[i + 1].f) i++;
    const A = DAY[i], B = DAY[i + 1], u = Math.min(1, Math.max(0, (f - A.f) / (B.f - A.f)));
    sun.color.copy(mix(A.sun, B.sun, u)); sun.intensity = A.si + (B.si - A.si) * u;
    hemi.color.copy(mix(A.sky, B.sky, u)); hemi.groundColor.copy(mix(A.gnd, B.gnd, u)); hemi.intensity = A.hi + (B.hi - A.hi) * u;
    bgTop.copy(mix(A.bg, B.bg, u));
    renderer.toneMappingExposure = A.ex + (B.ex - A.ex) * u;
    const el = (16 + 52 * Math.sin(Math.PI * (0.06 + 0.88 * f))) * Math.PI / 180;
    const az = Math.cos(Math.PI * (0.1 + 0.8 * f));
    dirV.set(az * Math.cos(el), Math.sin(el), 0.55 * Math.cos(el)).normalize();
    sun.position.set(W / 2 + dirV.x * 28, dirV.y * 28, H / 2 + dirV.z * 28);
    const key = Math.round(f * 160);
    if (key !== skyKey) {
      skyKey = key;
      const s0 = '#' + mix(A.s0, B.s0, u).getHexString(), s1 = '#' + mix(A.s1, B.s1, u).getHexString(), s2c = mix(A.s2, B.s2, u);
      paintSky(s0, s1, '#' + s2c.getHexString());
      scene.fog.color.copy(s2c);
    }
    // Ya en la tarde, los faroles y las lámparas de las casas se van prendiendo.
    const glow = Math.max(0, (f - 0.78) / 0.22);
    lamps.forEach((l) => { l.material.emissiveIntensity = 0.3 + glow * 1.6; });
  }
  sun.shadow.bias = -0.0006;
  scene.add(sun, sun.target);

  // ── Cocineros: redonditos, con su ropa, y con articulaciones (cadera, hombros, cabeza y gorro) para moverse con física.
  const chefs = new Map();
  for (const a of k.agents) {
    const lk = looks.get(a);
    const S = 0.5;
    const g = new THREE.Group(); scene.add(g);
    const body = new THREE.Group(); g.add(body); // se inclina y rebota
    const skin = M(lk.skin, { roughness: 0.55 });
    const jacket = M(lk.sleeve, { roughness: 0.75 });
    const grp = (parent, x, y, z) => { const n = new THREE.Group(); n.position.set(x * S, y * S, z * S); parent.add(n); return n; };
    const part = (to, geo, mat, x, y, z, o) => add(geo, mat, x * S, y * S, z * S, { to, ...o });
    // Piernas: pivote en la cadera, con zapato al final.
    const legs = [-0.18, 0.18].map((dx) => {
      const hip = grp(body, dx, 0.82, 0);
      part(hip, new THREE.CapsuleGeometry(0.13 * S, 0.5 * S, 4, 10), M(lk.pants), 0, -0.37, 0);
      part(hip, RB(0.26 * S, 0.14 * S, 0.4 * S, 0.02), M('#3a2418'), 0, -0.75, 0.07);
      return hip;
    });
    const torso = grp(body, 0, 0.82, 0);
    part(torso, new THREE.CapsuleGeometry(0.42 * S, 0.55 * S, 6, 16), jacket, 0, 0.58, 0);
    const apron = part(torso, RB(0.62 * S, 0.5 * S, 0.08 * S, 0.015), M(a.color), 0, 0.33, 0.38);
    // Brazos: pivote en el hombro, con codo y mano.
    const arms = [-1, 1].map((sx) => {
      const sh = grp(torso, sx * 0.47, 0.8, 0.02);
      part(sh, new THREE.CapsuleGeometry(0.12 * S, 0.26 * S, 4, 10), jacket, 0, -0.18, 0);
      const el = grp(sh, 0, -0.38, 0);
      part(el, new THREE.CapsuleGeometry(0.11 * S, 0.22 * S, 4, 10), jacket, 0, -0.16, 0);
      part(el, new THREE.SphereGeometry(0.12 * S, 12, 10), skin, 0, -0.36, 0.02);
      return { sh, el, sx };
    });
    // Cabeza (con cuello elástico) y gorro con su propio resorte.
    const head = grp(torso, 0, 1.56, 0);
    part(head, new THREE.SphereGeometry(0.42 * S, 24, 18), skin, 0, 0, 0);
    [-0.15, 0.15].forEach((dx) => {
      part(head, new THREE.SphereGeometry(0.055 * S, 10, 8), M(INK, { roughness: 0.2 }), dx, 0.05, 0.38);
      part(head, new THREE.SphereGeometry(0.018 * S, 6, 4), M('#ffffff', { emissive: '#ffffff' }), dx + 0.02, 0.08, 0.43);
      part(head, new THREE.CapsuleGeometry(0.02 * S, 0.1 * S, 3, 6), M(lk.hair, { roughness: 0.8 }), dx, 0.17, 0.37, { rz: Math.PI / 2 + (dx > 0 ? -0.2 : 0.2) });
    });
    // Sonrisa, con chapitas, como en el dibujo de siempre.
    const smile = part(head, new THREE.TorusGeometry(0.13 * S, 0.028 * S, 6, 18, Math.PI), M('#7a2a1a', { roughness: 0.4 }), 0, -0.1, 0.37, { rz: Math.PI, rx: 0.3 });
    [-1, 1].forEach((sx) => part(head, new THREE.SphereGeometry(0.075 * S, 10, 8), M('#ff8fa3', { roughness: 0.6, transparent: true, opacity: 0.55 }), sx * 0.25, -0.06, 0.32, { cast: false }));
    part(head, new THREE.SphereGeometry(0.43 * S, 20, 10, 0, Math.PI * 2, 0, 1.2), M(lk.hair, { roughness: 0.8 }), 0, 0.04, -0.03);
    const hat = grp(head, 0, 0.3, 0);
    if (lk.santa) {
      part(hat, new THREE.TorusGeometry(0.38 * S, 0.09 * S, 8, 24), M('#fffdf6', { roughness: 0.9 }), 0, 0.02, 0, { rx: Math.PI / 2 });
      part(hat, new THREE.ConeGeometry(0.38 * S, 0.8 * S, 20), M('#c8102e', { roughness: 0.7 }), 0.1, 0.38, -0.05, { rz: -0.45 });
      part(hat, new THREE.SphereGeometry(0.12 * S, 12, 10), M('#fffdf6', { roughness: 0.9 }), 0.45, 0.62, -0.05);
    } else if (lk.hat) {
      part(hat, new THREE.CylinderGeometry(0.36 * S, 0.36 * S, 0.22 * S, 20), M('#ffffff', { roughness: 0.8 }), 0, 0.08, 0);
      [[-0.18, 0], [0.18, 0], [0, -0.15], [0, 0.15], [0, 0]].forEach(([dx, dz]) => part(hat, new THREE.SphereGeometry(0.24 * S, 14, 10), M('#ffffff', { roughness: 0.8 }), dx, 0.32, dz));
    }
    // Aro de color en el piso, como en la vista clásica
    const ring = add(new THREE.RingGeometry(0.3, 0.38, 32), new THREE.MeshBasicMaterial({ color: a.color, transparent: true, opacity: 0.9 }), 0, 0.01, 0, { rx: -Math.PI / 2, cast: false });
    scene.add(ring);
    chefs.set(a, { g, body, torso, legs, arms, head, hat, apron, ring, S, smile,
      // Estado físico: posición anterior, velocidad suavizada, fase del paso y resortes (inclinación, gorro, cuello, lo que carga).
      px: a.x, pz: a.y, vx: 0, vz: 0, speed: 0, phase: 0, lean: 0, leanV: 0, side: 0, sideV: 0, hatX: 0, hatXV: 0, hatZ: 0, hatZV: 0, yawV: 0, nod: 0, nodV: 0, hx: 0, hxV: 0, hz: 0, hzV: 0 });
  }
  // Resorte amortiguado: acerca x a la meta con rigidez kk y fricción cc (devuelve [x, v]).
  const spring = (x, v, goal, kk, cc, dt) => { const acc = (goal - x) * kk - v * cc; v += acc * dt; return [x + v * dt, v]; };
  const hand = new THREE.Vector3();

  // ── Comensales afuera (se reciclan cada cuadro). Cuatro tipos: señor de sombrero, señora de trenzas y falda,
  // señora de rebozo y chongo, y muchacho de gorra. Cada uno con piernas, zapatos, brazos y cara.
  const SHIRTS = ['#2fa84f', '#7fb2ff', '#f28c28', '#9b5de5', '#e4007c', '#f2c14e', '#d62839'];
  const HAIRS = ['#3a2418', '#1c1c1c', '#6b3e1f', '#3a2418', '#2b2b2b'];
  const SKINS = ['#c98a5c', '#a8704a', '#f0c7a0', '#7a4a2e'];
  const PANTS = ['#2b3a67', '#5c4033', '#3a3f4f', '#6b7a3a'];
  const custPool = [];
  const buildPerson = (parent = scene) => {
    const g = new THREE.Group(); parent.add(g);
    const body = new THREE.Group(); g.add(body);
    const shirt = M('#2fa84f', { roughness: 0.8 }), skin = M('#c98a5c', { roughness: 0.55 }), hairM = M('#3a2418', { roughness: 0.8 }), pantsM = M('#2b3a67', { roughness: 0.8 });
    const legs = [-0.07, 0.07].map((dx) => {
      const hip = new THREE.Group(); hip.position.set(dx, 0.3, 0); body.add(hip);
      add(new THREE.CapsuleGeometry(0.055, 0.2, 3, 8), pantsM, 0, -0.13, 0, { to: hip });
      add(RB(0.09, 0.06, 0.15, 0.02), M('#3a2418'), 0, -0.27, 0.03, { to: hip });
      return hip;
    });
    const skirt = add(new THREE.CylinderGeometry(0.15, 0.25, 0.3, 18), M('#c0263a', { roughness: 0.8 }), 0, 0.2, 0, { to: body });
    add(new THREE.CapsuleGeometry(0.17, 0.2, 4, 12), shirt, 0, 0.5, 0, { to: body });
    const arms = [-1, 1].map((sx) => {
      const sh = new THREE.Group(); sh.position.set(sx * 0.2, 0.64, 0); body.add(sh);
      add(new THREE.CapsuleGeometry(0.05, 0.2, 3, 8), shirt, 0, -0.13, 0, { to: sh });
      add(new THREE.SphereGeometry(0.05, 8, 6), skin, 0, -0.27, 0, { to: sh });
      sh.rotation.z = sx * 0.18;
      return sh;
    });
    const rebozo = add(new THREE.TorusGeometry(0.17, 0.05, 6, 16), M('#1f8a9a', { roughness: 0.9 }), 0, 0.66, 0, { to: body, rx: Math.PI / 2 });
    const head = new THREE.Group(); head.position.y = 0.88; body.add(head);
    add(new THREE.SphereGeometry(0.16, 18, 14), skin, 0, 0, 0, { to: head });
    [-0.055, 0.055].forEach((dx) => add(new THREE.SphereGeometry(0.02, 8, 6), M(INK, { roughness: 0.2 }), dx, 0.02, 0.145, { to: head }));
    const mouth = add(new THREE.TorusGeometry(0.04, 0.009, 4, 10, Math.PI), M('#7a2a1a'), 0, -0.05, 0.145, { to: head, rz: Math.PI });
    [-1, 1].forEach((sx) => add(new THREE.SphereGeometry(0.03, 8, 6), M('#ff8fa3', { roughness: 0.6, transparent: true, opacity: 0.5 }), sx * 0.09, -0.03, 0.13, { to: head, cast: false }));
    const moustache = add(new THREE.CapsuleGeometry(0.014, 0.06, 2, 6), hairM, 0, -0.025, 0.15, { to: head, rz: Math.PI / 2 });
    add(new THREE.SphereGeometry(0.17, 16, 8, 0, Math.PI * 2, 0, 1.25), hairM, 0, 0.02, -0.02, { to: head });
    const braids = [-1, 1].map((sx) => add(new THREE.CapsuleGeometry(0.03, 0.22, 3, 6), hairM, sx * 0.13, -0.18, -0.06, { to: head, rz: sx * 0.15 }));
    const bun = add(new THREE.SphereGeometry(0.08, 10, 8), hairM, 0, 0.08, -0.16, { to: head });
    const hat = new THREE.Group(); hat.position.y = 0.12; head.add(hat);
    add(new THREE.CylinderGeometry(0.34, 0.36, 0.025, 24), M('#e9c46a', { roughness: 0.9 }), 0, 0, 0, { to: hat });
    add(new THREE.CylinderGeometry(0.11, 0.15, 0.16, 16), M('#e9c46a', { roughness: 0.9 }), 0, 0.09, 0, { to: hat });
    add(new THREE.TorusGeometry(0.14, 0.02, 6, 16), M('#c8103e'), 0, 0.03, 0, { to: hat, rx: Math.PI / 2 });
    const cap = new THREE.Group(); cap.position.y = 0.07; head.add(cap);
    const capM = M('#d62839', { roughness: 0.7 });
    add(new THREE.SphereGeometry(0.17, 16, 8, 0, Math.PI * 2, 0, 1.2), capM, 0, 0, 0, { to: cap });
    add(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 16, 1, false, -Math.PI / 2, Math.PI), capM, 0, 0.0, 0.12, { to: cap });
    return { g, body, head, arms, legs, mouth, x: null, vx: 0, phase: 0, lean: 0, leanV: 0, o: null, shirt, hairM, skin, pantsM, skirt, rebozo, moustache, braids, bun, hat, cap, capM };
  };
  const custMesh = (i) => custPool[i] || (custPool[i] = buildPerson());
  // Ropa según un número: 0 señor de sombrero · 1 señora de trenzas · 2 señora de rebozo · 3 muchacho de gorra.
  const dress = (c, id) => {
    const type = id % 4, woman = type === 1 || type === 2;
    c.shirt.color.set(SHIRTS[id % SHIRTS.length]);
    c.hairM.color.set(HAIRS[id % HAIRS.length]);
    c.skin.color.set(SKINS[(id * 3) % 4]);
    c.pantsM.color.set(PANTS[id % 4]);
    c.skirt.visible = woman; c.skirt.material.color.set(['#c0263a', '#1f4fa8', '#6b3e1f'][id % 3]);
    c.rebozo.visible = type === 2; c.bun.visible = type === 2;
    c.braids.forEach((b) => { b.visible = type === 1; });
    c.legs.forEach((l) => { l.visible = !woman; });
    c.moustache.visible = type === 0;
    c.hat.visible = type === 0; c.cap.visible = type === 3;
    c.capM.color.set(SHIRTS[(id + 3) % SHIRTS.length]);
  };

  // ── Gente que pasa: por la plaza (al frente), por los lados y por el callejón de atrás (se ve por las ventanas).
  // Unos con bolsa del mandado, otros con sombrilla, un globero, niños y un par de perritos.
  const LANES = [
    { axis: 'x', at: H + 2.5, from: -11, to: W + 11, town: true }, { axis: 'x', at: H + 3.5, from: -11, to: W + 11, town: true },
    { axis: 'x', at: H + 9.6, from: -11, to: W + 11, town: true }, { axis: 'z', at: -2.6, from: -2, to: H + 10, town: true },
    { axis: 'z', at: W + 2.6, from: -2, to: H + 10, town: true }, { axis: 'x', at: -1.5, from: -11, to: W + 11, town: false },
  ];
  const walkers = [];
  let wseed = 7;
  const rnd = () => { wseed = (wseed * 16807) % 2147483647; return wseed / 2147483647; };
  const respawn = (w, first) => {
    w.lane = LANES[w.laneI];
    w.dir = rnd() < 0.5 ? 1 : -1;
    w.speed = (w.dog ? 1.3 : 0.75) + rnd() * 0.45;
    const span = w.lane.to - w.lane.from;
    w.pos = first ? w.lane.from + rnd() * span : w.dir > 0 ? w.lane.from : w.lane.to;
    w.off = (rnd() - 0.5) * 0.5;
    if (w.p) {
      dress(w.p, Math.floor(rnd() * 97));
      w.kid = rnd() < 0.2; w.p.g.scale.setScalar(w.kid ? 0.95 : 1.3);
      const extra = rnd();
      w.bag.visible = !w.kid && extra < 0.3; w.umb.visible = !w.kid && extra >= 0.3 && extra < 0.45; w.balloons.visible = extra >= 0.45 && extra < 0.55;
      w.bag.material.color.set(['#d62839', '#1f4fa8', '#f2c14e', '#2fa84f'][Math.floor(rnd() * 4)]);
    }
  };
  for (let i = 0; i < 18; i++) {
    const laneI = i < 12 ? i % 5 : 5;
    const lane = LANES[laneI];
    const parent = lane.town ? town : scene;
    const w = { laneI, phase: rnd() * 6 };
    if (i === 4 || i === 9) {
      // Perrito callejero.
      const g = new THREE.Group(); parent.add(g); const col = M(i === 4 ? '#c98a5c' : '#3a2a20', { roughness: 0.9 });
      const body = add(new THREE.CapsuleGeometry(0.1, 0.28, 4, 8), col, 0, 0.26, 0, { to: g, rx: Math.PI / 2, cast: false });
      const head = new THREE.Group(); head.position.set(0, 0.36, 0.22); g.add(head);
      add(new THREE.SphereGeometry(0.09, 10, 8), col, 0, 0, 0, { to: head, cast: false });
      add(new THREE.SphereGeometry(0.045, 8, 6), col, 0, -0.02, 0.08, { to: head, cast: false });
      add(new THREE.SphereGeometry(0.018, 6, 4), M('#1c1c1c'), 0, 0, 0.125, { to: head, cast: false });
      [-1, 1].forEach((sx) => add(new THREE.ConeGeometry(0.035, 0.08, 6), col, sx * 0.05, 0.08, -0.01, { to: head, rz: -sx * 0.4, cast: false }));
      const tail = new THREE.Group(); tail.position.set(0, 0.32, -0.22); g.add(tail);
      add(new THREE.CapsuleGeometry(0.02, 0.12, 3, 6), col, 0, 0.06, -0.02, { to: tail, rx: -0.6, cast: false });
      const legs2 = [[-0.06, 0.12], [0.06, 0.12], [-0.06, -0.12], [0.06, -0.12]].map(([dx, dz]) => { const hp = new THREE.Group(); hp.position.set(dx, 0.2, dz); g.add(hp); add(new THREE.CapsuleGeometry(0.025, 0.12, 3, 6), col, 0, -0.1, 0, { to: hp, cast: false }); return hp; });
      Object.assign(w, { dog: { g, body, head, tail, legs: legs2 } });
    } else {
      const p = buildPerson(parent);
      p.g.traverse((m) => { if (m.isMesh) m.castShadow = lane.town ? false : m.castShadow; });
      const bag = add(RB(0.16, 0.18, 0.08, 0.02), M('#d62839', { roughness: 0.8 }), 0, -0.36, 0.02, { to: p.arms[0], cast: false });
      const umb = new THREE.Group(); umb.position.set(0, -0.28, 0); p.arms[1].add(umb);
      add(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 6), M('#3a2418'), 0, 0.24, 0, { to: umb, cast: false });
      add(new THREE.ConeGeometry(0.42, 0.16, 12, 1, true), M(['#e4007c', '#1fb5c9', '#f2c14e'][i % 3], { side: THREE.DoubleSide, roughness: 0.7 }), 0, 0.52, 0, { to: umb, cast: false });
      const balloons = new THREE.Group(); balloons.position.set(0, -0.28, 0); p.arms[1].add(balloons);
      for (let n = 0; n < 6; n++) {
        add(new THREE.CylinderGeometry(0.003, 0.003, 0.9, 3), M('#ffffff'), Math.cos(n) * 0.05, 0.45, Math.sin(n) * 0.05, { to: balloons, cast: false });
        add(new THREE.SphereGeometry(0.11, 10, 8), M(COLS[n % 6], { roughness: 0.25 }), Math.cos(n * 1.1) * 0.16, 0.95 + (n % 3) * 0.12, Math.sin(n * 1.1) * 0.16, { to: balloons, cast: false }).scale.y = 1.2;
      }
      Object.assign(w, { p, bag, umb, balloons });
    }
    respawn(w, true);
    walkers.push(w);
  }
  function updateWalkers(t, sdt) {
    for (const w of walkers) {
      const L = w.lane;
      const g = w.dog ? w.dog.g : w.p.g;
      g.visible = !L.town || !!fpAgent;
      w.pos += w.dir * w.speed * sdt;
      if (w.pos < L.from - 0.5 || w.pos > L.to + 0.5) { respawn(w, false); continue; }
      w.phase += sdt * w.speed * (w.dog ? 11 : 6.5);
      const st = Math.sin(w.phase);
      if (L.axis === 'x') { g.position.set(w.pos, L.at === -1.5 ? 0 : 0.0, L.at + w.off); g.rotation.y = w.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
      else { g.position.set(L.at + w.off, 0, w.pos); g.rotation.y = w.dir > 0 ? 0 : Math.PI; }
      if (w.dog) {
        const d = w.dog;
        d.legs.forEach((l, j) => { l.rotation.x = (j % 3 === 0 ? st : -st) * 0.7; });
        d.tail.rotation.z = Math.sin(t * 14 + w.phase) * 0.6;
        d.body.position.y = 0.26 + Math.abs(Math.cos(w.phase)) * 0.02;
        d.head.rotation.y = Math.sin(t * 0.8 + w.laneI) * 0.4;
        continue;
      }
      const p = w.p;
      p.legs[0].rotation.x = st * 0.6; p.legs[1].rotation.x = -st * 0.6;
      p.body.position.y = Math.abs(Math.cos(w.phase)) * 0.025;
      p.body.rotation.x = 0.06;
      p.skirt.rotation.z = st * 0.05;
      p.arms[0].rotation.set(w.bag.visible ? -0.1 : -st * 0.45, 0, -0.18);
      if (w.umb.visible || w.balloons.visible) p.arms[1].rotation.set(-0.9, 0, 0.35);
      else p.arms[1].rotation.set(st * 0.45, 0, 0.18);
      if (w.balloons.visible) w.balloons.rotation.z = Math.sin(t * 1.3 + w.laneI) * 0.12;
      // De vez en cuando voltean a ver la fonda.
      p.head.rotation.y = Math.sin(t * 0.45 + w.laneI * 2.1) * 0.6;
    }
  }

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

  // Primera persona: los ojos de quien controlas (≈ 62° de campo vertical, como la vista en primera persona clásica).
  const fpCam = new THREE.PerspectiveCamera(62, VIEW.CW / VIEW.CH, 0.05, 80);
  const FP_EYE = 1.42, FP_PITCH = 0.27, FP_BACK = 0.2;
  let fpAgent = null;
  const aimCam = () => (fpAgent ? fpCam : cam);
  const placeFp = (a, t) => {
    const yaw = a.yaw ?? Math.atan2(a.fy, a.fx);
    const pitch = FP_PITCH + (a.pitch || 0);
    const bob = a.path && a.path.length ? Math.sin(t * 11) * 0.03 : 0;
    const cx = Math.cos(yaw), cz = Math.sin(yaw);
    fpCam.position.set(a.x - cx * FP_BACK, FP_EYE + bob, a.y - cz * FP_BACK);
    fpCam.lookAt(fpCam.position.x + cx * Math.cos(pitch), fpCam.position.y - Math.sin(pitch), fpCam.position.z + cz * Math.cos(pitch));
  };

  // Manos en primera persona: brazos 3D pegados a la cámara, con resortes (se quedan atrás al girar,
  // se mecen al caminar) y gestos de trabajo: cuchillo, tejolote, cuchara y espátula.
  scene.add(fpCam);
  const fpHands = new Map();
  const handsFor = (a) => {
    if (fpHands.has(a)) return fpHands.get(a);
    const lk = looks.get(a);
    const root = new THREE.Group(); fpCam.add(root); root.visible = false;
    const skinM = M(lk.skin, { roughness: 0.5 }), sleeveM = M(lk.sleeve, { roughness: 0.75 });
    const mk = (sx) => {
      const g = new THREE.Group(); root.add(g);
      const n = (geo, mat, x, y, z, o = {}) => { const m = add(geo, mat, x, y, z, { to: g, cast: false, ...o }); return m; };
      n(new THREE.CapsuleGeometry(0.055, 0.34, 6, 12), sleeveM, 0, -0.02, 0.22, { rx: Math.PI / 2 });
      n(new THREE.TorusGeometry(0.056, 0.012, 6, 16), M('#ffffff', { roughness: 0.8 }), 0, -0.02, 0.04, {});
      n(RB(0.1, 0.045, 0.11, 0.02), skinM, 0, -0.02, -0.03);
      for (let f = 0; f < 4; f++) n(new THREE.CapsuleGeometry(0.012, 0.05, 3, 6), skinM, -0.033 + f * 0.022, -0.03, -0.11, { rx: Math.PI / 2 + 0.3 });
      n(new THREE.CapsuleGeometry(0.014, 0.04, 3, 6), skinM, sx * -0.055, -0.01, -0.05, { rz: sx * 0.9, rx: Math.PI / 2 });
      const tool = new THREE.Group(); tool.position.set(0, -0.02, -0.08); g.add(tool);
      return { g, tool, x: sx * 0.26, y: -0.3, z: -0.55, vx: 0, vy: 0, vz: 0, rx: 0, sx };
    };
    const L = mk(-1), R = mk(1);
    // Herramientas (se ven sólo al trabajar).
    const T = (geo, mat, x, y, z, o = {}) => add(geo, mat, x, y, z, { to: R.tool, cast: false, ...o });
    const knife = new THREE.Group(); R.tool.add(knife);
    add(RB(0.03, 0.035, 0.11, 0.01), M('#1c1c1c'), 0, 0, 0, { to: knife, cast: false });
    add(RB(0.008, 0.06, 0.2, 0.004), M('#e3e7ef', { metalness: 0.9, roughness: 0.15 }), 0, -0.01, -0.15, { to: knife, cast: false });
    const pestle = add(new THREE.CylinderGeometry(0.028, 0.04, 0.16, 10), M('#6b6f7a', { roughness: 1 }), 0, -0.06, 0, { to: R.tool, cast: false });
    const spoon = new THREE.Group(); R.tool.add(spoon);
    add(new THREE.CylinderGeometry(0.01, 0.01, 0.3, 8), M('#b08050'), 0, -0.1, -0.05, { to: spoon, cast: false, rx: 0.4 });
    add(new THREE.SphereGeometry(0.035, 10, 6), M('#b08050'), 0, -0.24, -0.1, { to: spoon, cast: false });
    const spat = new THREE.Group(); R.tool.add(spat);
    add(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 8), M('#3a2418'), 0, 0, -0.08, { to: spat, cast: false, rx: Math.PI / 2 });
    add(RB(0.07, 0.006, 0.09, 0.003), M('#c9cdd6', { metalness: 0.8, roughness: 0.3 }), 0, 0, -0.22, { to: spat, cast: false });
    void T;
    const H3 = { root, L, R, knife, pestle, spoon, spat, yaw: null, pitch: null, swayX: 0, swayXV: 0, swayY: 0, swayYV: 0 };
    fpHands.set(a, H3);
    return H3;
  };
  const camPt = new THREE.Vector3();
  function updateHands(a, t, sdt) {
    fpHands.forEach((h3, ag) => { h3.root.visible = ag === a; });
    if (!a) return;
    const h3 = handsFor(a), c = chefs.get(a);
    const yaw = a.yaw ?? Math.atan2(a.fy, a.fx), pitch = a.pitch || 0;
    // Inercia al mirar: las manos se quedan un poco atrás del giro.
    const dyaw = h3.yaw == null ? 0 : Math.atan2(Math.sin(yaw - h3.yaw), Math.cos(yaw - h3.yaw));
    const dpitch = h3.pitch == null ? 0 : pitch - h3.pitch;
    h3.yaw = yaw; h3.pitch = pitch;
    [h3.swayX, h3.swayXV] = spring(h3.swayX, h3.swayXV, Math.max(-0.12, Math.min(0.12, dyaw / sdt * 0.02)), 90, 11, sdt);
    [h3.swayY, h3.swayYV] = spring(h3.swayY, h3.swayYV, Math.max(-0.1, Math.min(0.1, dpitch / sdt * 0.02)), 90, 11, sdt);
    const walk = Math.min(1, c.speed / 2.2), ph = c.phase;
    const w = a.working?.kind;
    h3.knife.visible = w === 'tabla'; h3.pestle.visible = w === 'molcajete'; h3.spoon.visible = w === 'olla';
    h3.spat.visible = w === 'comal' || w === 'freidora';
    for (const hd of [h3.L, h3.R]) {
      const sx = hd.sx, right = sx > 0;
      // Meta de cada mano en el espacio de la cámara (x derecha, y arriba, z hacia atrás).
      let gx = sx * 0.2, gy = -0.2, gz = -0.5, rot = 0;
      if (a.held) { gx = sx * 0.12; gy = -0.17; gz = -0.5; rot = -sx * 0.4; }
      else if (w === 'tabla') { if (right) { const ch = Math.abs(Math.sin(t * 15)); gx = 0.1; gy = -0.2 + ch * 0.08; gz = -0.52; rot = -0.2 - ch * 0.5; } else { gx = -0.14; gy = -0.22; gz = -0.55; } }
      else if (w === 'molcajete') { if (right) { gx = 0.06 + Math.cos(t * 8) * 0.05; gy = -0.2; gz = -0.54 + Math.sin(t * 8) * 0.04; } else { gx = -0.16; gy = -0.23; } }
      else if (w === 'olla') { if (right) { gx = 0.05 + Math.cos(t * 5) * 0.06; gy = -0.16; gz = -0.58 + Math.sin(t * 5) * 0.05; } }
      else if (w === 'comal' || w === 'freidora') { if (right) { const fl = Math.max(0, Math.sin(t * 6)); gx = 0.1; gy = -0.19 + fl * 0.05; gz = -0.55; rot = -fl * 0.8; } }
      else if (w) { gx = sx * 0.12; gy = -0.2 + Math.sin(t * 9 + sx) * 0.02; gz = -0.52; }
      // Paso: las manos dibujan un ocho suave, opuestas entre sí.
      gx += Math.cos(ph) * 0.02 * walk * sx - h3.swayX;
      gy += -Math.abs(Math.sin(ph)) * 0.025 * walk + h3.swayY + Math.sin(t * 1.6) * 0.004;
      gz += Math.sin(ph) * 0.02 * walk * sx;
      [hd.x, hd.vx] = spring(hd.x, hd.vx, gx, 260, 22, sdt);
      [hd.y, hd.vy] = spring(hd.y, hd.vy, gy, 260, 22, sdt);
      [hd.z, hd.vz] = spring(hd.z, hd.vz, gz, 260, 22, sdt);
      hd.rx += (rot - hd.rx) * Math.min(1, sdt * 16);
      hd.g.position.set(hd.x, hd.y, hd.z);
      hd.g.rotation.set(hd.rx + 0.15, -sx * 0.18, sx * 0.1);
    }
    // Lo que cargas, entre las dos manos.
    if (a.held) {
      fpCam.updateMatrixWorld(true);
      fpCam.localToWorld(camPt.set((h3.L.x + h3.R.x) / 2, (h3.L.y + h3.R.y) / 2 + 0.07, (h3.L.z + h3.R.z) / 2 - 0.04));
      drawItem(a.held, camPt.x, camPt.y, camPt.z, 0.2);
    }
  }

  let w0 = 0, h0 = 0;
  const v3 = new THREE.Vector3();
  // Mundo → lienzo lógico (las mismas coordenadas que usan render.js y los globos de diálogo).
  // behind = true si el punto queda detrás de la cámara (no se dibuja).
  const project = (x, y, z) => { v3.set(x, y, z).project(aimCam()); return { x: (v3.x + 1) / 2 * VIEW.CW, y: (1 - v3.y) / 2 * VIEW.CH, behind: v3.z > 1 }; };
  // Estación bajo un punto del lienzo (primera persona): la primera pieza que toca el rayo.
  const stationAtScreen = (lx, ly) => {
    ray.setFromCamera(new THREE.Vector2(lx / VIEW.CW * 2 - 1, 1 - ly / VIEW.CH * 2), aimCam());
    const hits = ray.intersectObjects([...stationGroups.values()], true);
    for (const h of hits) { let o = h.object; while (o && !o.userData.st) o = o.parent; if (o && h.distance < 9) return o.userData.st; }
    return null;
  };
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
  function render(dt, opts = {}) {
    fpAgent = opts.fp || null;
    const now = performance.now(), fdt = (now - lastNow) / 1000; lastNow = now;
    if (fdt < 0.5 && tier < 3) { slow = fdt > 1 / 40 ? slow + fdt : Math.max(0, slow - fdt * 0.5); if (slow > 2) { slow = 0; lower(); } }
    const rect = canvas.getBoundingClientRect();
    const cw = Math.round(rect.width) || VIEW.CW, ch = Math.round(rect.height) || VIEW.CH;
    if (cw !== w0 || ch !== h0) { renderer.setSize(cw, ch, false); w0 = cw; h0 = ch; }
    const t = k.time;
    sprN = 0; plateN = 0;
    const S = k.sprites;

    flags.forEach((f, i) => { f.rotation.x = Math.sin(t * 1.4 + i * 0.7) * 0.15; });
    // La bandera ondea suave.
    const fp = flagGeo.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const x = flagBase[i * 3], y = flagBase[i * 3 + 1];
      fp.array[i * 3 + 2] = Math.sin(x * 5 + t * 2.2) * 0.05 * (0.5 + (0.4 - y)) + 0.03;
    }
    fp.needsUpdate = true;

    // Estaciones: brasa encendida si algo se cocina; insumos y platos encima.
    for (const st of k.stations) {
      const cx = st.x + 0.5, cz = st.y + 0.5;
      const proc = k.stationProc(st.kind);
      const cooking = proc && st.item && !st.item.plate && !PROCESSES[proc].manual && (st.item.hot === proc || k.canProcess(st.item, proc));
      const gl = glows.get(st);
      if (gl) { gl.light.intensity = cooking ? 2.2 + Math.sin(t * 13 + st.x) * 0.5 : 0; gl.ember.material.color.set(cooking ? '#ff6a1a' : st.kind === 'horno' ? '#2a0f06' : '#3a1a0a'); if (gl.mouth) gl.mouth.material.color.set(cooking ? (Math.sin(t * 9 + st.x) > 0 ? '#ff8a2a' : '#ff5a12') : '#3a1a0a'); }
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

    // Cocineros: velocidad real → paso (piernas y brazos opuestos), inclinación al acelerar, gorro y cuello con resorte,
    // y gestos de trabajo según la estación (picar, moler, menear, voltear, escribir).
    const sdt = Math.min(0.05, Math.max(0.001, dt || 1 / 60));
    for (const a of k.agents) {
      const c = chefs.get(a);
      c.g.visible = c.ring.visible = a !== fpAgent;
      // La física corre aunque no se vea (para que al cambiar de vista no "salte").
      const vx = (a.x - c.px) / sdt, vz = (a.y - c.pz) / sdt;
      c.px = a.x; c.pz = a.y;
      const ax = (vx - c.vx), az = (vz - c.vz);
      c.vx += (vx - c.vx) * Math.min(1, sdt * 14); c.vz += (vz - c.vz) * Math.min(1, sdt * 14);
      const speed = Math.min(4, Math.hypot(c.vx, c.vz));
      c.speed += (speed - c.speed) * Math.min(1, sdt * 10);
      const walk = Math.min(1, c.speed / 2.2);
      c.phase += sdt * (4 + c.speed * 4.2) * (walk > 0.05 ? 1 : 0);
      if (a === fpAgent) continue;
      c.g.position.set(a.x, 0, a.y);
      c.ring.position.set(a.x, 0.012, a.y);
      // Giro con inercia hacia donde mira.
      const want = Math.atan2(a.fx, a.fy);
      let d = want - c.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      [, c.yawV] = spring(0, c.yawV, d, 160, 22, sdt);
      c.g.rotation.y += c.yawV * sdt;
      // Aceleración en el marco del cocinero: adelante/atrás inclina el cuerpo; a los lados lo ladea.
      const cy = Math.cos(c.g.rotation.y), sy = Math.sin(c.g.rotation.y);
      const fwdAcc = (ax * sy + az * cy) / sdt, sideAcc = (ax * cy - az * sy) / sdt;
      [c.lean, c.leanV] = spring(c.lean, c.leanV, walk * 0.16 + Math.max(-0.25, Math.min(0.25, fwdAcc * 0.004)), 90, 12, sdt);
      [c.side, c.sideV] = spring(c.side, c.sideV, Math.max(-0.2, Math.min(0.2, -sideAcc * 0.004)), 90, 12, sdt);
      const step = Math.sin(c.phase);
      const bob = Math.abs(Math.cos(c.phase)) * 0.035 * walk;
      c.body.position.y = bob - walk * 0.01;
      c.body.rotation.x = c.lean; c.body.rotation.z = c.side + step * 0.04 * walk;
      c.torso.rotation.y = step * 0.12 * walk;
      // Piernas: zancada según la velocidad; en reposo, quietas.
      c.legs[0].rotation.x = step * 0.6 * walk; c.legs[1].rotation.x = -step * 0.6 * walk;
      // Brazos: balanceo opuesto a las piernas, o gestos de trabajo, o cargando.
      const [L, R] = c.arms;
      let lx = -step * 0.5 * walk, rx = step * 0.5 * walk, lz = -0.2, rz = 0.2, le = -0.15, re = -0.15;
      const w = a.working?.kind;
      if (a.held) { lx = rx = -1.15 + step * 0.06 * walk; le = re = -0.35; lz = -0.05; rz = 0.05; }
      else if (w === 'tabla') { const ch = Math.abs(Math.sin(t * 15)); rx = -1.1 + ch * 0.5; re = -0.9 + ch * 0.6; lx = -0.9; le = -0.6; }
      else if (w === 'molcajete') { rx = -1.0 + Math.sin(t * 8) * 0.25; rz = 0.25 + Math.cos(t * 8) * 0.25; re = -0.7; lx = -0.8; le = -0.5; }
      else if (w === 'olla') { rx = -1.2 + Math.sin(t * 5) * 0.2; rz = 0.15 + Math.cos(t * 5) * 0.3; re = -0.5; }
      else if (w === 'comal' || w === 'freidora') { const fl = Math.max(0, Math.sin(t * 6)); rx = -1.0 - fl * 0.4; re = -0.6 + fl * 0.5; }
      else if (w) { rx = -0.9 + Math.sin(t * 9) * 0.15; lx = -0.9 - Math.sin(t * 9) * 0.15; re = le = -0.5; }
      const ease = Math.min(1, sdt * 14);
      L.sh.rotation.x += (lx - L.sh.rotation.x) * ease; R.sh.rotation.x += (rx - R.sh.rotation.x) * ease;
      L.sh.rotation.z += (lz - L.sh.rotation.z) * ease; R.sh.rotation.z += (rz - R.sh.rotation.z) * ease;
      L.el.rotation.x += (le - L.el.rotation.x) * ease; R.el.rotation.x += (re - R.el.rotation.x) * ease;
      // Cabeza: cabecea un poco con el paso; mira hacia lo que trabaja.
      [c.nod, c.nodV] = spring(c.nod, c.nodV, (w ? 0.3 : 0) - c.lean * 0.6, 120, 14, sdt);
      c.head.rotation.x = c.nod + Math.cos(c.phase * 2) * 0.03 * walk;
      // Sonrisa: se ensancha al terminar algo bueno (cuando cargan un plato listo) y se aprieta un poco al trabajar.
      const grin = a.held?.plate ? 1.25 : w ? 0.85 : 1;
      c.smile.scale.x += (grin - c.smile.scale.x) * Math.min(1, sdt * 8);
      // Gorro: resorte que se queda atrás al acelerar y bambolea al pisar.
      [c.hatX, c.hatXV] = spring(c.hatX, c.hatXV, -c.lean * 0.8 - fwdAcc * 0.002, 140, 6, sdt);
      [c.hatZ, c.hatZV] = spring(c.hatZ, c.hatZV, -c.side * 0.9 + step * 0.05 * walk, 140, 6, sdt);
      c.hat.rotation.x = Math.max(-0.4, Math.min(0.4, c.hatX)); c.hat.rotation.z = Math.max(-0.4, Math.min(0.4, c.hatZ));
      // Mandil que se mece con el paso.
      c.apron.rotation.x = -c.lean * 0.8 + Math.abs(step) * 0.08 * walk;
      // Lo que carga va entre las manos y se mece con resorte.
      if (a.held) {
        c.g.updateMatrixWorld(true);
        R.el.localToWorld(hand.set(-0.12 * c.S, -0.36 * c.S, 0.1));
        [c.hx, c.hxV] = spring(c.hx, c.hxV, -c.vx * 0.02, 120, 9, sdt);
        [c.hz, c.hzV] = spring(c.hz, c.hzV, -c.vz * 0.02, 120, 9, sdt);
        drawItem(a.held, a.x + a.fx * 0.3 + c.hx, hand.y + 0.08, a.y + a.fy * 0.3 + c.hz, 0.42);
      }
    }

    // Comensales: fila frente al comandero (izquierda) y los que esperan frente a la ventanilla (derecha)
    const wins = k.stations.filter((s) => s.kind === 'window');
    const win = wins[wins.length - 1];
    const reg = k.stations.find((s) => s.kind === 'register');
    const people = [
      ...k.callingOrders().slice(0, 6).map((o, i) => ({ o, x: (reg ? reg.x : 7) + 0.5 - i * 1.05 })),
      ...k.activeOrders().slice(0, 6).map((o, i) => ({ o, x: (win ? win.x : 8) + 1.1 + i * 1.1 })),
    ];
    const calling = new Set(k.callingOrders());
    // Cada cliente conserva su muñeco mientras esté en la fila: llega caminando desde la orilla y camina a su lugar.
    const here = new Set(people.map((p) => p.o));
    custPool.forEach((c) => {
      if (!c.o || here.has(c.o)) return;
      // Se va: camina hacia la orilla más cercana y desaparece.
      c.leaving = c.leaving ?? (c.x < W / 2 ? -3 : W + 3);
    });
    const meshFor = (o) => {
      let c = custPool.find((m) => m.o === o);
      if (c) return c;
      let i = custPool.findIndex((m) => !m.o);
      if (i < 0) i = custPool.length;
      c = custMesh(i); c.o = o; c.leaving = null;
      c.x = o.id % 2 ? -2.5 : W + 2.5; c.vx = 0;
      return c;
    };
    const stepCust = (c, target, i) => {
      const goal = c.leaving ?? target;
      const dx = goal - c.x;
      const want = Math.max(-1.6, Math.min(1.6, dx * 2.5));
      c.vx += (want - c.vx) * Math.min(1, sdt * 5);
      c.x += c.vx * sdt;
      const walk = Math.min(1, Math.abs(c.vx) / 1.2);
      c.phase += sdt * (3 + Math.abs(c.vx) * 6) * (walk > 0.05 ? 1 : 0);
      [c.lean, c.leanV] = spring(c.lean, c.leanV, walk * 0.12, 80, 11, sdt);
      const step = Math.sin(c.phase);
      c.legs[0].rotation.x = step * 0.7 * walk; c.legs[1].rotation.x = -step * 0.7 * walk;
      c.g.position.x = c.x;
      // Camina de lado (mirando hacia donde va); parado, mira a la fonda.
      const face = walk > 0.25 ? (c.vx > 0 ? Math.PI / 2 : -Math.PI / 2) : Math.PI + (i % 2 ? 0.55 : -0.55);
      let d = face - c.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      c.g.rotation.y += d * Math.min(1, sdt * 8);
      c.body.rotation.x = c.lean;
      return walk;
    };
    custPool.forEach((c, i) => {
      if (!c.o || c.leaving == null) return;
      stepCust(c, 0, i);
      c.arms[0].rotation.set(0, 0, -0.18); c.arms[1].rotation.set(0, 0, 0.18);
      if (Math.abs(c.x - c.leaving) < 0.3) { c.o = null; c.leaving = null; c.g.visible = false; }
    });
    people.forEach(({ o, x }, i) => {
      const c = meshFor(o);
      c.g.visible = true;
      c.g.position.set(c.x, 0.08, H + 0.55);
      const walking = stepCust(c, x, i);
      if (c.dressed !== o.id) { c.dressed = o.id; dress(c, o.id); }
      // Gestos: quien quiere pedir saluda con la mano; quien espera mira alrededor y, si se desespera, taconea.
      const frac = calling.has(o) ? o.callLeft / o.callPatience : o.left / o.patience;
      const ph = t + i * 1.7;
      // Sonríen mientras están a gusto; si se desesperan, la boca se voltea.
      const happy = frac >= 0.35;
      c.mouth.rotation.z = happy ? Math.PI : 0;
      c.mouth.position.y = happy ? -0.05 : -0.075;
      c.body.position.y = walking > 0.1 ? Math.abs(Math.cos(c.phase)) * 0.03 : Math.abs(Math.sin(ph * 2.2)) * 0.02;
      c.head.rotation.y = walking > 0.1 ? 0 : Math.sin(ph * 0.7) * 0.5;
      if (walking > 0.25) { const st2 = Math.sin(c.phase); c.arms[0].rotation.set(-st2 * 0.5, 0, -0.18); c.arms[1].rotation.set(st2 * 0.5, 0, 0.18); return; }
      if (calling.has(o)) { c.arms[1].rotation.z = 2.6 + Math.sin(ph * 9) * 0.35; c.arms[0].rotation.z = -0.18; }
      else if (frac < 0.35) { c.arms[0].rotation.z = -0.9; c.arms[1].rotation.z = 0.9; c.arms[0].rotation.x = c.arms[1].rotation.x = -1.2; c.body.position.y = Math.abs(Math.sin(ph * 12)) * 0.03; }
      else { c.arms[0].rotation.z = -0.18; c.arms[1].rotation.z = 0.18; c.arms[0].rotation.x = c.arms[1].rotation.x = 0; }
      if (calling.has(o)) c.arms[0].rotation.x = c.arms[1].rotation.x = 0;
    });
    custPool.forEach((c) => { if (!c.o) c.g.visible = false; });
    k.custPos3d = people.map(({ o }) => ({ o, x: custPool.find((m) => m.o === o).x, calling: calling.has(o) }));

    for (let i = sprN; i < sprPool.length; i++) sprPool[i].visible = false;
    for (let i = plateN; i < platePool.length; i++) platePool[i].visible = false;
    if (fpAgent) placeFp(fpAgent, t);
    updateHands(fpAgent, t, sdt);
    town.visible = !!fpAgent;
    const f = Math.min(1, Math.max(0, (k.gameMinutes || 0) / 480));
    if (Math.abs(f - dayF) > 0.0005) { dayF = f; daylight(f); }
    scene.background = fpAgent ? sky : bgTop;
    scene.fog.near = fpAgent ? 24 : 1000; scene.fog.far = fpAgent ? 60 : 2000;
    if (fpAgent) {
      clouds.forEach((c, i) => { c.position.x += sdt * (0.25 + (i % 3) * 0.1); if (c.position.x > W + 30) c.position.x = -30; });
      picTown.forEach((m, i) => { m.rotation.x = Math.sin(t * 1.6 + i * 0.9) * 0.25; });
    }
    updateWalkers(t, sdt);
    renderer.render(scene, aimCam());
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
    canvas, render, project, pick, stationAtScreen, TOP,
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
  const custProj = new Map();
  k.custProj3d = custProj;
  // Comensales: campana con paciencia (quieren ordenar) o número de comanda (esperan su plato)
  for (const { o, x, calling } of k.custPos3d || []) {
    const p = P(x, 1.35, H + 0.55);
    custProj.set(o, { x: p.x, y: p.y - 30 });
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
