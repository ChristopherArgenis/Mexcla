// "Turno del Chef" (prototipo): un minuto en primera persona detrás del mostrador.
// Miras el comal, la tabla o el molcajete; tus manos (con tu tono de piel y la manga de tu
// atuendo) hacen el trabajo, y las comandas cuelgan del riel de arriba.
import { h } from './dom.js';
import { ingSvg } from './art.js';
import { blip, music, kitchenLoops, stopKitchen } from './audio.js';
import { toImg, blit } from '../kitchen/sprites.js';
import { ChefShift, FP, STATIONS } from '../kitchen/firstperson.js';
import { SKINS } from '../data/outfits.js';

const W = 1280, H = 720;
const INK = '#0d1a40';
const NAMES = { comal: 'Comal', tabla: 'Tabla', molcajete: 'Molcajete' };
const HINT = { comal: 'Espacio: poner, voltear y sacar tortillas', tabla: 'Espacio: picar cebolla', molcajete: 'Espacio: moler la salsa' };
const SLEEVE = { chef: '#ffffff', ejecutivo: '#ffffff', charro: '#1c1c22', jarocho: '#ffffff', jarocha: '#ffffff', guayabera: '#fff6e6', gala: '#1c1c22', smoking: '#111116', vestido: '#7a1030', china: '#ffffff', tehuana: '#3a1b5a', huipil: '#ffffff', raramuri: '#e4007c' };
const SPOT_X = [-200, 0, 200];
const ITEMS = [['tortilla', 'tortilla'], ['cebolla', 'cebolla'], ['salsa', 'chile_seco']];

function rr(ctx, x, y, w, hh, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r);
  ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function turnoScreen(app, params = {}) {
  const look = app.state?.look || {};
  const [skin, skinDark] = SKINS[look.skin] || SKINS.canela;
  const sleeve = SLEEVE[look.outfit] || '#ffffff';
  const icons = Object.fromEntries(ITEMS.map(([k, ing]) => [k, toImg(ingSvg(ing, 64).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'))]));

  const canvas = h('canvas.turno-cv');
  const ctx = canvas.getContext('2d');
  const over = h('div.turno-over');
  const exit = h('button.turno-exit', { onclick: () => app.go(params.back || 'title') }, '✕ Salir');
  const root = h('div.turno', {}, canvas, over, exit);

  let sim = new ChefShift();
  let cam = W * sim.view; // cámara (se desliza hacia la estación que miras)
  let state = 'count'; // count → play → end
  let countT = 3.2;
  const fx = []; // partículas y textos (x en coordenadas de mundo)
  const anim = { act: 0, kind: null, spot: [0, 0, 0], shake: 0, lastChop: -9, lastGrind: -9, ticketShake: new Map() };
  let scale = 1, offX = 0, offY = 0, dpr = 1;

  const fit = () => {
    dpr = window.devicePixelRatio || 1;
    const vw = window.innerWidth, vh = window.innerHeight;
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    canvas.style.width = `${vw}px`; canvas.style.height = `${vh}px`;
    scale = Math.min(vw / W, vh / H);
    offX = (vw - W * scale) / 2; offY = (vh - H * scale) / 2;
  };
  fit();
  window.addEventListener('resize', fit);

  const sx = (i) => W / 2 + i * W - cam; // centro en pantalla de la estación i
  const add = (p) => fx.push({ life: 1, max: p.life || 1, vx: 0, vy: 0, g: 0, ...p });
  const text = (wx, y, t, col = '#fff', size = 30) => add({ kind: 'text', wx, y, t, col, size, vy: -40, life: 1.3 });

  // ───────── Eventos de la simulación → sonido y efectos ─────────
  function handleEvents() {
    for (const e of sim.events.splice(0)) {
      const st = W / 2 + sim.view * W; // x de mundo de la estación actual
      switch (e.type) {
        case 'chop':
          anim.act = 1; anim.kind = 'chop'; anim.lastChop = sim.time; blip('drop');
          for (let i = 0; i < 6; i++) add({ kind: 'bit', wx: W + W / 2 - 30 + Math.random() * 60, y: 470, vx: (Math.random() - 0.5) * 260, vy: -120 - Math.random() * 120, g: 700, life: 0.6, col: Math.random() < 0.5 ? '#f3e6f5' : '#c98bd6', r: 4 + Math.random() * 4 });
          break;
        case 'grind':
          anim.act = 1; anim.kind = 'grind'; anim.lastGrind = sim.time; blip('drop');
          for (let i = 0; i < 4; i++) add({ kind: 'bit', wx: 2 * W + W / 2 + (Math.random() - 0.5) * 80, y: 470, vx: (Math.random() - 0.5) * 200, vy: -100 - Math.random() * 100, g: 600, life: 0.6, col: '#c4221a', r: 3 + Math.random() * 4 });
          break;
        case 'lay': anim.act = 1; anim.kind = 'flip'; blip('pick'); break;
        case 'flip':
          anim.act = 1; anim.kind = 'flip'; anim.spot[e.spot] = 0.01; blip('drop');
          if (e.perfect) text(W / 2 + SPOT_X[e.spot], 420, '¡Al punto!', '#5fd38a', 28);
          break;
        case 'take':
          anim.act = 1; anim.kind = 'flip'; blip('done');
          text(W / 2 + SPOT_X[e.spot], 420, e.perfect ? '¡Perfecta!' : '+1 tortilla', e.perfect ? '#5fd38a' : '#fff6e6', 26);
          break;
        case 'early': anim.shake = 0.3; text(W / 2 + SPOT_X[e.spot], 420, 'Aún no…', '#f2c14e', 24); break;
        case 'wait': text(st, 400, 'Todo se está cociendo', '#f2c14e', 24); break;
        case 'toss': blip('cancel'); text(W / 2 + SPOT_X[e.spot], 420, 'A la basura', '#ff8a8a', 24); break;
        case 'burn':
          blip('burn');
          for (let i = 0; i < 8; i++) add({ kind: 'smoke', wx: W / 2 + SPOT_X[e.spot] + (Math.random() - 0.5) * 60, y: 500, vx: (Math.random() - 0.5) * 30, vy: -60 - Math.random() * 40, life: 1.4, r: 16 + Math.random() * 14 });
          break;
        case 'ready': blip('done'); text(st, 380, e.what === 'cebolla' ? '+2 cebolla picada' : '+2 salsa', '#fff6e6', 28); break;
        case 'order': blip('order'); break;
        case 'serve':
          blip('serve');
          for (let i = 0; i < 12; i++) add({ kind: 'coin', sx: 640 + (Math.random() - 0.5) * 80, y: 210, vx: (Math.random() - 0.5) * 420, vy: -200 - Math.random() * 160, g: 700, life: 1.1, r: 9 });
          add({ kind: 'stext', sx: 640, y: 250, t: `+$${e.total}`, col: '#5fd38a', size: 44, vy: -50, life: 1.5 });
          if (e.combo >= 2) add({ kind: 'stext', sx: 640, y: 300, t: `¡Racha ×${e.combo}!`, col: '#ff5fa8', size: 30, vy: -40, life: 1.6 });
          break;
        case 'missing':
          blip('cancel');
          anim.ticketShake.set(e.order.id, 0.5);
          add({ kind: 'stext', sx: 640, y: 250, t: `Falta ${e.missing.map((m) => (m === 'tortilla' ? 'tortilla' : m)).join(' y ')}`, col: '#ffb3b3', size: 28, vy: -30, life: 1.4 });
          break;
        case 'nothing': add({ kind: 'stext', sx: 640, y: 250, t: 'Ninguna comanda está completa', col: '#f2c14e', size: 26, vy: -30, life: 1.2 }); break;
        case 'lost': blip('cancel'); add({ kind: 'stext', sx: 640, y: 250, t: `Se fue la comanda #${e.order.id}`, col: '#ff8a8a', size: 28, vy: -30, life: 1.5 }); break;
        case 'end': finish(); break;
        default: break;
      }
    }
  }

  // ───────── Dibujo ─────────
  function drawWall() {
    const p = cam * 0.55; // la pared se mueve menos que el mostrador: profundidad
    ctx.fillStyle = '#f3d9b1'; ctx.fillRect(0, 0, W, 440);
    ctx.save(); ctx.translate(-p, 0);
    const from = Math.floor(p / 160) * 160 - 160, to = p + W + 160;
    // Talavera
    for (let x = from; x < to; x += 40) {
      ctx.fillStyle = (x / 40) % 2 ? '#fff6e6' : '#e9f0ff'; ctx.fillRect(x, 330, 40, 40);
      ctx.fillStyle = '#1f3c88';
      ctx.beginPath(); ctx.moveTo(x + 20, 336); ctx.lineTo(x + 34, 350); ctx.lineTo(x + 20, 364); ctx.lineTo(x + 6, 350); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(x + 20, 350, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#1f3c88'; ctx.fillRect(from, 326, to - from, 4); ctx.fillRect(from, 370, to - from, 4);
    // Repisas con frascos y ollas colgadas
    for (let x = from; x < to; x += 320) {
      const k = Math.abs(Math.round(x / 320)) % 3;
      ctx.fillStyle = '#8a5a2e'; ctx.fillRect(x + 20, 200, 260, 14);
      const cols = [['#c4221a', '#f2c14e', '#2fa84f'], ['#5a2e1a', '#e4007c', '#f28c28'], ['#2fa84f', '#a8611d', '#c4221a']][k];
      cols.forEach((c, i) => {
        const jx = x + 50 + i * 80;
        ctx.fillStyle = 'rgba(255,255,255,.7)'; rr(ctx, jx, 140, 50, 60, 10); ctx.fill();
        ctx.fillStyle = c; rr(ctx, jx + 4, 166, 42, 30, 8); ctx.fill();
        ctx.fillStyle = '#e4007c'; ctx.fillRect(jx + 6, 132, 38, 10);
      });
      // Ollas de barro colgadas
      ctx.strokeStyle = '#5e3620'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 300, 40); ctx.lineTo(x + 300, 70); ctx.stroke();
      ctx.fillStyle = '#c65d3b'; ctx.beginPath(); ctx.ellipse(x + 300, 98, 30, 28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a3f24'; ctx.fillRect(x + 278, 70, 44, 8);
    }
    // Papel picado
    for (let x = from; x < to; x += 70) {
      const c = ['#e4007c', '#f2c14e', '#2fa84f', '#f28c28', '#9b5de5', '#1fb5c9'][Math.abs(Math.round(x / 70)) % 6];
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, 6); ctx.lineTo(x + 56, 6); ctx.lineTo(x + 56, 44); ctx.lineTo(x + 28, 52); ctx.lineTo(x, 44); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f3d9b1'; ctx.beginPath(); ctx.arc(x + 28, 24, 7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawCounter() {
    // Cubierta de azulejo en perspectiva (las juntas convergen al centro de la vista).
    const g = ctx.createLinearGradient(0, 430, 0, 620);
    g.addColorStop(0, '#d9a77a'); g.addColorStop(1, '#f0c79a');
    ctx.fillStyle = g; ctx.fillRect(0, 430, W, 190);
    ctx.strokeStyle = 'rgba(120,70,40,.35)'; ctx.lineWidth = 2;
    for (const y of [455, 492, 545]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    const step = 170, base = -((cam % step) + step) % step;
    for (let x = base - step * 3; x < W + step * 3; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 620); ctx.lineTo(W / 2 + (x - W / 2) * 0.55, 430); ctx.stroke();
    }
    ctx.fillStyle = '#7a4a24'; ctx.fillRect(0, 618, W, 14);
    ctx.fillStyle = '#1f3c88'; ctx.fillRect(0, 632, W, 88);
    for (let x = -((cam % 44) + 44) % 44; x < W; x += 44) {
      ctx.fillStyle = '#fff6e6'; ctx.beginPath(); ctx.moveTo(x + 22, 646); ctx.lineTo(x + 36, 660); ctx.lineTo(x + 22, 674); ctx.lineTo(x + 8, 660); ctx.closePath(); ctx.fill();
    }
  }

  function bar(x, y, w, frac, zones) {
    ctx.fillStyle = 'rgba(13,26,64,.75)'; rr(ctx, x - 3, y - 3, w + 6, 16, 8); ctx.fill();
    for (const [a, b, c] of zones) { ctx.fillStyle = c; ctx.fillRect(x + a * w, y, (b - a) * w, 10); }
    ctx.fillStyle = '#fff'; ctx.fillRect(x + Math.min(1, frac) * w - 2, y - 4, 4, 18);
  }

  function drawComal(cx) {
    if (cx < -500 || cx > W + 500) return;
    // Llamas debajo
    for (let i = 0; i < 9; i++) {
      const fxp = cx - 280 + i * 70, fl = 18 + Math.sin(sim.time * 14 + i) * 6;
      ctx.fillStyle = i % 2 ? '#f28c28' : '#f2c14e';
      ctx.beginPath(); ctx.moveTo(fxp - 14, 590); ctx.quadraticCurveTo(fxp, 590 - fl * 2, fxp + 14, 590); ctx.fill();
    }
    ctx.fillStyle = '#1b1b20'; ctx.beginPath(); ctx.ellipse(cx, 528, 350, 96, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#34343c'; ctx.beginPath(); ctx.ellipse(cx, 520, 330, 84, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, 520, 250, 60, 0, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
    sim.comal.forEach((t, i) => {
      const x = cx + SPOT_X[i], y = 515;
      if (!t) {
        ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.setLineDash([8, 8]); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(x, y, 84, 26, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        return;
      }
      const flip = anim.spot[i];
      const sy = flip > 0 ? Math.abs(Math.cos(flip * Math.PI)) : 1;
      const lift = flip > 0 ? Math.sin(flip * Math.PI) * 50 : 0;
      const cooked = t.burned ? 1 : Math.min(1, t.t);
      const col = t.burned ? '#2a1d16' : `rgb(${241 - cooked * 30},${227 - cooked * 50},${181 - cooked * 90})`;
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x, y + 6, 86, 24, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y - lift, 84, 26 * Math.max(0.15, sy), 0, 0, Math.PI * 2); ctx.fill();
      if (!t.burned && (t.side === 1 || t.t > 0.7)) {
        ctx.fillStyle = 'rgba(120,70,20,.55)';
        for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.ellipse(x - 50 + k * 20, y - lift - 6 + (k % 2) * 10, 7, 3, 0, 0, Math.PI * 2); ctx.fill(); }
      }
      if (!t.burned && t.t > 0.55 && Math.random() < 0.2) add({ kind: 'steam', wx: cam + x + (Math.random() - 0.5) * 90, y: y - 20, vy: -50, life: 0.9, r: 10 });
      if (t.burned && Math.random() < 0.3) add({ kind: 'smoke', wx: cam + x + (Math.random() - 0.5) * 60, y: y - 20, vy: -60, life: 1.2, r: 18 });
      // Indicador del punto: verde = voltéala ya
      const frac = t.burned ? 1 : t.t / FP.BURN;
      bar(x - 60, y + 40, 120, frac, [[0, 1 / FP.BURN, '#8a96b5'], [1 / FP.BURN, FP.PERFECT / FP.BURN, '#2fa84f'], [FP.PERFECT / FP.BURN, 1, '#f28c28']]);
      ctx.font = '900 15px Nunito, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      const tag = t.burned ? '¡Quemada! (tírala)' : t.t >= 1 ? (t.side === 0 ? '¡Voltéala!' : '¡Sácala!') : t.side === 0 ? 'Lado 1' : 'Lado 2';
      ctx.fillText(tag, x, y + 74);
    });
  }

  function drawTabla(cx) {
    if (cx < -500 || cx > W + 500) return;
    ctx.fillStyle = '#7a4a24';
    ctx.beginPath(); ctx.moveTo(cx - 300, 585); ctx.lineTo(cx + 300, 585); ctx.lineTo(cx + 230, 455); ctx.lineTo(cx - 230, 455); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c98b4f';
    ctx.beginPath(); ctx.moveTo(cx - 290, 572); ctx.lineTo(cx + 290, 572); ctx.lineTo(cx + 222, 462); ctx.lineTo(cx - 222, 462); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,30,.35)'; ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) { const y = 462 + i * 22; ctx.beginPath(); ctx.moveTo(cx - 222 - i * 13, y); ctx.lineTo(cx + 222 + i * 13, y); ctx.stroke(); }
    // Cebolla: entera se va achicando, picada se va juntando
    const f = sim.chops / FP.CHOPS;
    if (f < 1) {
      ctx.fillStyle = '#f3e6f5'; ctx.beginPath(); ctx.ellipse(cx - 60, 505, 70 * (1 - f * 0.8), 52 * (1 - f * 0.8), 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c98bd6'; ctx.lineWidth = 3;
      for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.ellipse(cx - 60, 505, 70 * (1 - f * 0.8) * (0.4 + Math.abs(k) * 0.3), 52 * (1 - f * 0.8), 0, -Math.PI / 2, Math.PI / 2); ctx.stroke(); }
    }
    for (let k = 0; k < sim.chops * 5; k++) {
      ctx.fillStyle = k % 3 ? '#f7eef9' : '#d9a5e3';
      ctx.fillRect(cx + 30 + ((k * 37) % 120), 490 + ((k * 23) % 50), 9, 9);
    }
    bar(cx - 80, 600, 160, f, [[0, 1, '#2fa84f']]);
    // Tazón con lo picado
    ctx.fillStyle = '#e4007c'; ctx.beginPath(); ctx.ellipse(cx + 360, 520, 70, 24, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#ff5fa8'; ctx.beginPath(); ctx.ellipse(cx + 360, 510, 70, 22, 0, 0, Math.PI * 2); ctx.fill();
    if (sim.stock.cebolla) { ctx.fillStyle = '#f7eef9'; ctx.beginPath(); ctx.ellipse(cx + 360, 506, 56, 14, 0, 0, Math.PI * 2); ctx.fill(); }
  }

  function drawMolcajete(cx) {
    if (cx < -500 || cx > W + 500) return;
    ctx.fillStyle = '#3d3d44';
    ctx.beginPath(); ctx.moveTo(cx - 150, 590); ctx.lineTo(cx - 110, 610); ctx.lineTo(cx + 110, 610); ctx.lineTo(cx + 150, 590); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#55555e'; ctx.beginPath(); ctx.ellipse(cx, 500, 190, 100, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#2a2a30'; ctx.beginPath(); ctx.ellipse(cx, 500, 190, 52, 0, 0, Math.PI * 2); ctx.fill();
    const f = sim.grinds / FP.GRINDS;
    ctx.fillStyle = '#b3261e'; ctx.beginPath(); ctx.ellipse(cx, 506, 160 * (0.35 + f * 0.6), 40 * (0.35 + f * 0.6), 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.08)';
    for (let k = 0; k < 14; k++) { ctx.beginPath(); ctx.arc(cx - 160 + k * 24, 540 + (k % 3) * 12, 4, 0, Math.PI * 2); ctx.fill(); }
    bar(cx - 80, 596, 160, f, [[0, 1, '#c4221a']]);
    // Jícara con salsa lista
    ctx.fillStyle = '#c65d3b'; ctx.beginPath(); ctx.ellipse(cx - 360, 520, 66, 24, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#e07a50'; ctx.beginPath(); ctx.ellipse(cx - 360, 510, 66, 20, 0, 0, Math.PI * 2); ctx.fill();
    if (sim.stock.salsa) { ctx.fillStyle = '#b3261e'; ctx.beginPath(); ctx.ellipse(cx - 360, 507, 52, 13, 0, 0, Math.PI * 2); ctx.fill(); }
  }

  function drawHands() {
    const st = STATIONS[sim.view];
    const sway = (W * sim.view - cam) * 0.06;
    const a = anim.act;
    const arm = (x, y, ang) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.fillStyle = sleeve; ctx.strokeStyle = INK; ctx.lineWidth = 4;
      rr(ctx, -46, 0, 92, 260, 30); ctx.fill(); ctx.stroke();
      ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(0, -6, 40, 34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = skinDark; ctx.beginPath(); ctx.ellipse(-14, -20, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    };
    // Mano izquierda: sostiene lo que toca según la estación
    if (st === 'tabla') arm(470 + sway, 560, 0.5);
    else arm(250 + sway, 640, 0.25);
    // Mano derecha con su herramienta
    let rx = 860 + sway, ry = 560, ang = -0.45;
    if (st === 'tabla') { ry = 470 + a * 70; rx = 760 + sway; }
    if (st === 'comal') { rx = 900 + sway; ry = 580 - a * 40; ang = -0.6 + a * 0.4; }
    if (st === 'molcajete') { const t = sim.time * 10; rx = 700 + sway + Math.cos(t) * a * 40; ry = 470 + Math.sin(t) * a * 18; ang = -0.25; }
    ctx.save(); ctx.translate(rx, ry); ctx.rotate(ang);
    ctx.strokeStyle = INK; ctx.lineWidth = 4;
    if (st === 'tabla') { // cuchillo
      ctx.fillStyle = '#d7dde8'; ctx.beginPath(); ctx.moveTo(-10, -20); ctx.lineTo(-150, 10); ctx.lineTo(-150, 30); ctx.lineTo(-10, 18); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5e3620'; rr(ctx, -12, -24, 60, 40, 10); ctx.fill(); ctx.stroke();
    } else if (st === 'comal') { // espátula
      ctx.fillStyle = '#c9d2e3'; rr(ctx, -170, -16, 90, 50, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5e3620'; rr(ctx, -84, -4, 100, 22, 8); ctx.fill(); ctx.stroke();
    } else { // tejolote
      ctx.fillStyle = '#55555e'; ctx.beginPath(); ctx.ellipse(-10, 60, 34, 60, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    arm(rx + 40, ry + 30, ang + 0.15);
  }

  function drawHud() {
    // Riel de comandas
    ctx.fillStyle = '#8d97ab'; ctx.fillRect(140, 18, 1000, 10);
    sim.orders.forEach((o, i) => {
      const shake = anim.ticketShake.get(o.id) || 0;
      const x = 160 + i * 330 + Math.sin(sim.time * 60) * shake * 10, y = 30;
      const ok = sim.canServe(o);
      ctx.fillStyle = ok ? '#e9fbef' : '#fffdf7'; ctx.strokeStyle = ok ? '#2fa84f' : INK; ctx.lineWidth = ok ? 5 : 3;
      rr(ctx, x, y, 300, 150, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e4007c'; rr(ctx, x + 12, y + 12, 44, 30, 8); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 20px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), x + 34, y + 34);
      ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.font = '900 20px Nunito, sans-serif';
      ctx.fillText(`#${o.id} · ${o.need.tortilla} taco${o.need.tortilla > 1 ? 's' : ''}`, x + 66, y + 34);
      let ix = x + 16;
      for (const [k] of ITEMS) {
        if (!o.need[k]) continue;
        blit(ctx, icons[k], ix, y + 54, 44, 44);
        const have = sim.stock[k] >= o.need[k];
        ctx.fillStyle = have ? '#2fa84f' : '#d62839'; ctx.font = '900 18px Nunito, sans-serif';
        ctx.fillText(`×${o.need[k]}`, ix + 46, y + 86);
        ix += 92;
      }
      const f = Math.max(0, o.left / o.patience);
      ctx.fillStyle = '#dde1ee'; ctx.fillRect(x + 14, y + 116, 272, 12);
      ctx.fillStyle = f > 0.5 ? '#2fa84f' : f > 0.25 ? '#f28c28' : '#d62839'; ctx.fillRect(x + 14, y + 116, 272 * f, 12);
      if (ok) { ctx.fillStyle = '#2fa84f'; ctx.font = '900 15px Nunito, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(`¡Lista! tecla ${i + 1}`, x + 288, y + 106); }
    });
    // Plato: lo que tienes listo
    ctx.fillStyle = 'rgba(13,26,64,.82)'; rr(ctx, 24, 200, 120, 260, 18); ctx.fill();
    ctx.fillStyle = '#f2c14e'; ctx.font = '900 16px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('LISTO', 84, 228);
    ITEMS.forEach(([k], i) => {
      blit(ctx, icons[k], 44, 244 + i * 70, 48, 48);
      ctx.fillStyle = '#fff'; ctx.font = '900 26px Nunito, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(String(sim.stock[k]), 98, 278 + i * 70);
    });
    // Tiempo y dinero
    ctx.fillStyle = 'rgba(13,26,64,.85)'; rr(ctx, W - 210, 196, 186, 120, 18); ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = sim.left < 10 ? '#ff6b7d' : '#fff'; ctx.font = '400 50px "Lilita One", sans-serif'; ctx.fillText(`0:${String(Math.ceil(sim.left)).padStart(2, '0')}`, W - 117, 252);
    ctx.fillStyle = '#5fd38a'; ctx.font = '400 32px "Lilita One", sans-serif'; ctx.fillText(`$${sim.money}`, W - 117, 296);
    // Flechas y nombre de la estación
    const st = STATIONS[sim.view];
    ctx.fillStyle = 'rgba(13,26,64,.85)'; rr(ctx, W / 2 - 220, 650, 440, 52, 26); ctx.fill();
    ctx.fillStyle = '#f2c14e'; ctx.font = '400 26px "Lilita One", sans-serif'; ctx.fillText(NAMES[st].toUpperCase(), W / 2, 678);
    ctx.fillStyle = '#fff'; ctx.font = '800 14px Nunito, sans-serif'; ctx.fillText(HINT[st], W / 2, 696);
    const arrow = (x, dir, label) => {
      ctx.fillStyle = 'rgba(13,26,64,.8)'; rr(ctx, x - 50, 476, 100, 90, 20); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x + dir * 22, 506); ctx.lineTo(x - dir * 10, 491); ctx.lineTo(x - dir * 10, 521); ctx.closePath(); ctx.fill();
      ctx.font = '900 13px Nunito, sans-serif'; ctx.fillText(label, x, 551);
    };
    if (sim.view > 0) arrow(60, -1, `← ${NAMES[STATIONS[sim.view - 1]]}`);
    if (sim.view < 2) arrow(W - 60, 1, `${NAMES[STATIONS[sim.view + 1]]} →`);
  }

  function drawFx(dt) {
    for (const p of [...fx]) {
      p.life -= dt / p.max;
      if (p.life <= 0) { fx.splice(fx.indexOf(p), 1); continue; }
      p.vy += (p.g || 0) * dt;
      if (p.wx != null) p.wx += p.vx * dt; else p.sx += p.vx * dt;
      p.y += p.vy * dt;
      const x = p.wx != null ? p.wx - cam : p.sx;
      ctx.globalAlpha = Math.min(1, p.life * 1.5);
      if (p.kind === 'bit') { ctx.fillStyle = p.col; ctx.fillRect(x, p.y, p.r, p.r); }
      else if (p.kind === 'smoke' || p.kind === 'steam') {
        ctx.fillStyle = p.kind === 'smoke' ? 'rgba(60,60,70,.55)' : 'rgba(255,255,255,.5)';
        ctx.beginPath(); ctx.arc(x, p.y, p.r * (1.6 - p.life * 0.6), 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'coin') {
        ctx.fillStyle = '#f2c14e'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(x, p.y, p.r * Math.abs(Math.cos(p.life * 12)), p.r, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else {
        ctx.font = `400 ${p.size}px "Lilita One", sans-serif`; ctx.textAlign = 'center';
        ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.strokeText(p.t, x, p.y); ctx.fillStyle = p.col; ctx.fillText(p.t, x, p.y);
      }
      ctx.globalAlpha = 1;
    }
  }

  // ───────── Ciclo ─────────
  let last = performance.now(), raf = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state === 'count') {
      countT -= dt;
      const n = Math.ceil(countT - 0.2);
      countEl.textContent = n > 0 ? String(n) : '¡A darle!';
      if (countT <= 0) { state = 'play'; over.innerHTML = ''; }
    } else if (state === 'play') {
      sim.update(dt);
      handleEvents();
      kitchenLoops({ asar: sim.comal.some((t) => t && !t.burned) ? 0.8 : 0, cortar: sim.time - anim.lastChop < 0.35 ? 1 : 0, moler: sim.time - anim.lastGrind < 0.4 ? 1 : 0 });
    }
    cam += (W * sim.view - cam) * Math.min(1, dt * 9);
    anim.act = Math.max(0, anim.act - dt * 5);
    anim.spot = anim.spot.map((v) => (v > 0 && v + dt * 3 < 1 ? v + dt * 3 : 0));
    for (const [id, v] of anim.ticketShake) { if (v - dt <= 0) anim.ticketShake.delete(id); else anim.ticketShake.set(id, v - dt); }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0d1a40'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    drawWall();
    drawCounter();
    drawComal(sx(0)); drawTabla(sx(1)); drawMolcajete(sx(2));
    drawHands();
    drawFx(dt);
    drawHud();
    ctx.restore();
    raf = requestAnimationFrame(frame);
  }

  // ───────── Inicio y final ─────────
  const countEl = h('b.turno-count', {}, '3');
  const intro = () => {
    over.innerHTML = '';
    over.append(h('div.turno-card', {},
      h('small', {}, 'TURNO DEL CHEF · PRIMERA PERSONA (PRUEBA)'),
      countEl,
      h('div.turno-keys', {},
        h('span', {}, h('kbd', {}, '←'), h('kbd', {}, '→'), ' mirar comal · tabla · molcajete'),
        h('span', {}, h('kbd', {}, 'Espacio'), ' trabajar (picar, moler, voltear tortillas)'),
        h('span', {}, h('kbd', {}, '1'), h('kbd', {}, '2'), h('kbd', {}, '3'), ' servir esa comanda · ', h('kbd', {}, 'Enter'), ' la que esté lista'),
        h('span', {}, 'También con clic o toque: flechas, estación y comandas'))));
  };
  function finish() {
    state = 'end';
    stopKitchen();
    const stars = sim.stars();
    if (stars >= 2) blip('win');
    over.innerHTML = '';
    over.append(h('div.turno-card.res', {},
      h('small', {}, '¡SE ACABÓ EL TURNO!'),
      h('div.turno-stars', {}, [0, 1, 2].map((i) => h(`span${i < stars ? '.on' : ''}`, {}, '★'))),
      h('b.turno-money', {}, `$${sim.money}`),
      h('div.turno-stats', {},
        h('span', {}, h('em', {}, sim.served), 'servidas'),
        h('span', {}, h('em', {}, sim.lost), 'se fueron'),
        h('span', {}, h('em', {}, sim.perfect), 'vueltas al punto'),
        h('span', {}, h('em', {}, `×${sim.best}`), 'mejor racha'),
        h('span', {}, h('em', {}, sim.burned), 'quemadas')),
      h('div.turno-btns', {},
        h('button.rosa', { onclick: restart }, 'Otra vez'),
        h('button.sec', { onclick: () => app.go(params.back || 'title') }, 'Salir'))));
  }
  function restart() {
    sim = new ChefShift();
    fx.length = 0;
    countT = 3.2; state = 'count'; intro();
  }
  intro();

  // ───────── Controles ─────────
  const onKey = (e) => {
    if (state !== 'play') return;
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') sim.look(-1);
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') sim.look(1);
    else if (k === ' ' || k === 'e' || k === 'E') { if (!e.repeat || STATIONS[sim.view] !== 'comal') sim.act(); }
    else if (k === '1' || k === '2' || k === '3') sim.serve(Number(k) - 1);
    else if (k === 'Enter') sim.serve();
    else return;
    e.preventDefault();
    handleEvents();
  };
  const onPointer = (e) => {
    if (state !== 'play') return;
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left - offX) / scale, y = (e.clientY - r.top - offY) / scale;
    if (y >= 30 && y <= 180) {
      const i = Math.floor((x - 160) / 330);
      if (i >= 0 && i < sim.orders.length && (x - 160) % 330 <= 300) { sim.serve(i); handleEvents(); return; }
    }
    if (y > 470 && y < 570 && x < 110) { sim.look(-1); return; }
    if (y > 470 && y < 570 && x > W - 110) { sim.look(1); return; }
    if (y > 400 && y < 640) {
      if (STATIONS[sim.view] === 'comal') {
        const spot = SPOT_X.findIndex((dx) => Math.abs(x - (W / 2 + dx)) < 95);
        sim.act(spot >= 0 ? spot : null);
      } else sim.act();
      handleEvents();
    }
  };
  window.addEventListener('keydown', onKey);
  canvas.addEventListener('pointerdown', onPointer);
  raf = requestAnimationFrame(frame);

  return {
    el: root,
    cleanup: () => {
      cancelAnimationFrame(raf);
      stopKitchen();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', fit);
    },
  };
}
