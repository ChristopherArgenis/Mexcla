// Dibujo de la cocina en vista 3/4: la fonda vista desde arriba y un poco de frente, con su patio,
// la calle de los comensales y las barras con volumen. La simulación vive en kitchen.js.
import { W, H } from './layout.js';
import { INGREDIENTS, PROCESSES } from '../data/ingredients.js';
import { blit } from './sprites.js';

const INK = '#0d1a40';
// Lienzo lógico: T = ancho de casilla, TY = fondo de casilla (perspectiva), BH = alto de las barras.
export const VIEW = (() => {
  const T = 48, TY = 38, BH = 16, MX = 112, MT = 150, MB = 112;
  return { T, TY, BH, MX, MT, MB, CW: W * T + 2 * MX, CH: MT + H * TY + MB };
})();
const { T, TY, BH, MX, MT, CW, CH } = VIEW;
const px = (x) => MX + x * T;
const py = (y) => MT + y * TY;

// Casilla del juego bajo un punto del lienzo lógico (considera la altura de las barras).
export function screenToTile(k, lx, ly) {
  const x = (lx - MX) / T;
  const yTop = (ly - MT + BH) / TY;
  const st = k.layout.stationAt(Math.floor(x), Math.floor(yTop));
  return { x, y: st ? yTop : (ly - MT) / TY };
}

// ───────── Utilidades ─────────
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
function bar(ctx, x, y, w, h, frac, col) {
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill(); ctx.stroke();
  if (frac > 0) {
    ctx.fillStyle = col;
    rr(ctx, x + 1.5, y + 1.5, Math.max(h - 3, (w - 3) * Math.min(1, frac)), h - 3, (h - 3) / 2);
    ctx.fill();
  }
}

// ───────── Escenario fijo (se pinta una vez) ─────────
function bush(ctx, x, y, r, rnd) {
  ctx.fillStyle = '#4f9a3a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  for (const [dx, dy, s] of [[-r * 0.6, 0, 0.7], [r * 0.6, 0, 0.7], [0, -r * 0.35, 0.85]]) {
    ctx.beginPath(); ctx.arc(x + dx, y + dy, r * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // Flores de bugambilia
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * r * 0.9;
    ctx.fillStyle = rnd() < 0.7 ? '#e4007c' : '#ff7ab8';
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y - r * 0.2 + Math.sin(a) * d * 0.7, 3.4 + rnd() * 2, 0, Math.PI * 2); ctx.fill();
  }
}
function agave(ctx, x, y) {
  ctx.fillStyle = '#c8633a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  rr(ctx, x - 13, y - 6, 26, 20, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#6fae8f';
  for (const [dx, h] of [[-12, 20], [-6, 28], [0, 32], [6, 28], [12, 20]]) {
    ctx.beginPath(); ctx.moveTo(x + dx * 0.4 - 3, y - 4); ctx.lineTo(x + dx, y - 4 - h); ctx.lineTo(x + dx * 0.4 + 3, y - 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}
function cobble(ctx, x0, y0, w, h, rnd) {
  ctx.fillStyle = '#cbb48c';
  ctx.fillRect(x0, y0, w, h);
  ctx.strokeStyle = 'rgba(13,26,64,0.16)';
  ctx.lineWidth = 1.5;
  for (let y = y0 + 6; y < y0 + h; y += 16) {
    for (let x = x0 + ((y / 16) % 2) * 10; x < x0 + w; x += 22) {
      ctx.fillStyle = rnd() < 0.5 ? '#d4bf98' : '#c4ab80';
      ctx.beginPath(); ctx.ellipse(x + rnd() * 4, y + rnd() * 3, 9, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
}

export function paintBackdrop(ctx, layout) {
  const rnd = seeded(7);
  // Plaza empedrada alrededor
  cobble(ctx, 0, 0, CW, CH, rnd);
  // Jardines a los lados
  ctx.fillStyle = '#86c06a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  rr(ctx, 10, MT - 10, MX - 30, H * TY - 10, 16); ctx.fill(); ctx.stroke();
  rr(ctx, CW - MX + 20, MT - 10, MX - 30, H * TY - 10, 16); ctx.fill(); ctx.stroke();
  for (const [x, y, r] of [[48, MT + 40, 26], [60, MT + 210, 30], [44, MT + 340, 24], [CW - 50, MT + 70, 28], [CW - 60, MT + 250, 30], [CW - 46, MT + 360, 24]]) bush(ctx, x, y, r, rnd);
  agave(ctx, 66, MT + 140); agave(ctx, CW - 62, MT + 170);

  // Fachada con techo de teja
  const fx0 = MX - 30, fx1 = CW - MX + 30, base = py(1) - BH + 2;
  ctx.fillStyle = '#f4d9b0';
  ctx.fillRect(fx0, 58, fx1 - fx0, base - 58);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(fx0, 58, fx1 - fx0, base - 58);
  // Franja de talavera
  for (let x = fx0; x < fx1; x += 24) {
    ctx.fillStyle = '#fbf6ea';
    ctx.fillRect(x, base - 20, 24, 18);
    ctx.fillStyle = '#1f3c88';
    ctx.beginPath(); ctx.moveTo(x + 12, base - 18); ctx.lineTo(x + 18, base - 11); ctx.lineTo(x + 12, base - 4); ctx.lineTo(x + 6, base - 11); ctx.closePath(); ctx.fill();
  }
  ctx.strokeRect(fx0, base - 20, fx1 - fx0, 18);
  // Ventanas con arco y macetas
  for (const wx of [fx0 + 110, fx1 - 190]) {
    ctx.fillStyle = '#1f3c88';
    ctx.beginPath(); ctx.moveTo(wx, 122); ctx.lineTo(wx, 90); ctx.arc(wx + 40, 90, 40, Math.PI, 0); ctx.lineTo(wx + 80, 122); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9fd8ef';
    ctx.beginPath(); ctx.moveTo(wx + 8, 118); ctx.lineTo(wx + 8, 92); ctx.arc(wx + 40, 92, 32, Math.PI, 0); ctx.lineTo(wx + 72, 118); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(wx + 40, 60); ctx.lineTo(wx + 40, 118); ctx.moveTo(wx + 8, 96); ctx.lineTo(wx + 72, 96); ctx.stroke();
    ctx.fillStyle = '#c8633a';
    rr(ctx, wx + 4, 118, 72, 10, 3); ctx.fill(); ctx.stroke();
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#e4007c' : '#f2c14e'; ctx.beginPath(); ctx.arc(wx + 14 + i * 13, 114, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  }
  // Letrero
  ctx.fillStyle = '#1f3c88';
  rr(ctx, CW / 2 - 110, 76, 220, 38, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.font = '24px "Lilita One", Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FONDA MEXCLA', CW / 2, 96);
  // Techo de teja
  ctx.fillStyle = '#b5562a';
  ctx.fillRect(fx0 - 16, 0, fx1 - fx0 + 32, 62);
  for (let row = 0; row < 3; row++) {
    for (let x = fx0 - 16 + (row % 2) * 13; x < fx1 + 16; x += 26) {
      ctx.fillStyle = row === 2 ? '#d6703f' : row ? '#c8633a' : '#b5562a';
      ctx.beginPath(); ctx.arc(x + 13, 14 + row * 20, 13, 0, Math.PI); ctx.lineTo(x, 2 + row * 20); ctx.lineTo(x + 26, 2 + row * 20); ctx.fill(); ctx.stroke();
    }
  }
  ctx.beginPath(); ctx.moveTo(fx0 - 16, 62); ctx.lineTo(fx1 + 16, 62); ctx.stroke();
  // Papel picado
  const flags = ['#e4007c', '#f2c14e', '#2fa84f', '#7fb2ff', '#f28c28'];
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(fx0, 66); ctx.quadraticCurveTo(CW / 2, 86, fx1, 66); ctx.stroke();
  for (let i = 0; i < 22; i++) {
    const t = (i + 0.5) / 22, x = fx0 + (fx1 - fx0) * t, y = 66 + 20 * 4 * t * (1 - t) * 0.5 + 2;
    ctx.fillStyle = flags[i % flags.length];
    ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y); ctx.lineTo(x + 9, y + 14); ctx.lineTo(x, y + 10); ctx.lineTo(x - 9, y + 14); ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // Piso de barro de la cocina
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!layout.isFloor(x, y)) continue;
    ctx.fillStyle = (x + y) % 2 ? '#e7b98a' : '#dcaa78';
    ctx.fillRect(px(x), py(y), T, TY);
    ctx.strokeStyle = 'rgba(13,26,64,0.12)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px(x) + 0.5, py(y) + 0.5, T - 1, TY - 1);
  }
  // Calle de enfrente: banqueta y macetones
  ctx.fillStyle = '#e9dcc2';
  ctx.fillRect(MX - 30, py(H) - 4, CW - 2 * MX + 60, 22);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(MX - 30, py(H) - 4, CW - 2 * MX + 60, 22);
  bush(ctx, MX - 10, CH - 40, 30, rnd);
  bush(ctx, CW - MX + 10, CH - 40, 30, rnd);
}

// ───────── Bloques con volumen ─────────
const FRONT = { register: '#a3005a', counter: '#b77a45', plate: '#b77a45', crate: '#9c6233', window: '#1f7a3a', trash: '#5b6278',
  tabla: '#b77a45', molcajete: '#b77a45', comal: '#23262f', olla: '#23262f', freidora: '#8d97ab', horno: '#7a3a20', wall: '#b9693f' };

function block(ctx, x, y, kind, top) {
  const X = px(x), Y = py(y) - BH;
  ctx.fillStyle = FRONT[kind] || '#b77a45';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  rr(ctx, X + 1, Y + TY - 6, T - 2, BH + 6, 4); ctx.fill(); ctx.stroke();
  if (kind === 'wall') {
    ctx.fillStyle = '#fbf6ea';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(X + 10 + i * 14, Y + TY + 5, 3.4, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#1f3c88';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(X + 10 + i * 14, Y + TY + 5, 1.6, 0, Math.PI * 2); ctx.fill(); }
  }
  if (top) blit(ctx, top, X, Y, T, TY);
  else {
    // Muro de adobe: ladrillo terracota con junta clara.
    ctx.fillStyle = '#e3a77e';
    rr(ctx, X + 1, Y + 1, T - 2, TY - 2, 4); ctx.fill();
    ctx.strokeStyle = '#f3d2b0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(X + 3, Y + TY / 2); ctx.lineTo(X + T - 3, Y + TY / 2);
    ctx.moveTo(X + T / 2, Y + 3); ctx.lineTo(X + T / 2, Y + TY / 2);
    ctx.moveTo(X + T / 4, Y + TY / 2); ctx.lineTo(X + T / 4, Y + TY - 3);
    ctx.moveTo(X + (3 * T) / 4, Y + TY / 2); ctx.lineTo(X + (3 * T) / 4, Y + TY - 3);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    rr(ctx, X + 1, Y + 1, T - 2, TY - 2, 4); ctx.stroke();
  }
}

// ───────── Cuadro completo ─────────
export function drawKitchen(k, ctx, S, backdrop) {
  const L = k.layout;
  ctx.save();
  if (backdrop) ctx.drawImage(backdrop, 0, 0, CW, CH);
  const focus = k.focusStation();
  const agents = [...k.agents];
  // Si dos cocineros pisan casi el mismo lugar, se dibujan un poco separados para que no se encimen.
  const off = new Map(agents.map((a) => [a, 0]));
  for (let i = 0; i < agents.length; i++) {
    for (let j = i + 1; j < agents.length; j++) {
      const a = agents[i], b = agents[j];
      const d = Math.hypot(a.x - b.x, (a.y - b.y) * 1.3);
      if (d < 0.75) {
        const push = (0.75 - d) * 26;
        const s = a.x < b.x || (a.x === b.x && i < j) ? -1 : 1;
        off.set(a, off.get(a) + s * push);
        off.set(b, off.get(b) - s * push);
      }
    }
  }
  k.drawOffset = off;
  const V = k.visual;
  if (V) V.setGeometry({ px, py, T, TY, BH });
  for (let y = 1; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const st = L.stationAt(x, y);
      if (st) drawStation(k, ctx, st, S, st === focus || st === k.ctrl.pathTarget);
      else if (!L.isFloor(x, y)) block(ctx, x, y, 'wall', null);
    }
    for (const a of agents.filter((g) => Math.floor(g.y) === y).sort((p, q) => p.y - q.y)) drawAgent(k, ctx, a, S);
  }
  drawCustomers(k, ctx);
  if (V) V.draw(ctx);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 15px Nunito, system-ui, sans-serif`;
  ctx.lineJoin = 'round';
  for (const f of k.fx) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    const X = px(f.x), Y = py(f.y) - BH - 10;
    ctx.strokeText(f.text, X, Y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, X, Y);
  }
  ctx.restore();
}

function drawStation(k, ctx, st, S, focused) {
  const V = k.visual;
  const sh = V ? V.shake(st) : 0;
  if (sh) { ctx.save(); ctx.translate(sh, 0); }
  block(ctx, st.x, st.y, st.kind, S && (S.st[st.kind] || S.st.counter));
  const X = px(st.x), Y = py(st.y) - BH;
  if (V) V.under(ctx, k, st, X, Y, T, TY);
  const cx = X + T / 2, cy = Y + TY / 2;
  if (focused) {
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 4;
    rr(ctx, X + 2, Y + 2, T - 4, TY - 4, 6);
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (st.kind === 'crate') {
    const n = k.portions(st.ing);
    if (S) blit(ctx, S.ing[st.ing], cx - 15, Y + 2, 30, 30);
    const txt = n === 0 ? 'AGOTADO' : `×${n}`;
    ctx.font = `900 ${n === 0 ? 9 : 11}px Nunito, system-ui, sans-serif`;
    const w = ctx.measureText(txt).width + 8;
    ctx.fillStyle = n === 0 ? '#d62839' : n < 5 ? '#f28c28' : INK;
    rr(ctx, cx - w / 2, Y + TY - 4, w, 14, 6); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(txt, cx, Y + TY + 3);
  } else if (st.kind === 'plate') {
    drawPlate(k, ctx, st, S, cx, cy);
  } else if (st.kind === 'register') {
    const n = k.callingOrders().length;
    if (n) {
      const pulse = 1 + Math.sin(k.time * 8) * 0.12;
      ctx.strokeStyle = '#f2c14e';
      ctx.lineWidth = 4;
      rr(ctx, X - 2 * pulse, Y - 2 * pulse, T + 4 * pulse, TY + 4 * pulse, 8); ctx.stroke();
      ctx.fillStyle = '#d62839';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(X + T - 4, Y + 2, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '900 12px Nunito, system-ui, sans-serif';
      ctx.fillText(String(n), X + T - 4, Y + 3);
    }
  }
  if (st.item) drawItem(k, ctx, st.item, cx, cy - 2, 30, S);
  if (V) V.over(ctx, k, st, X, Y, T, TY);
  if (st.item && !st.item.plate) {
    const proc = k.stationProc(st.kind);
    if (proc && (k.canProcess(st.item, proc) || st.item.hot === proc)) {
      const P = PROCESSES[proc];
      let frac, col;
      if (st.item.hot === proc) { frac = st.item.over / P.burn; col = frac > 0.6 ? '#d62839' : '#f28c28'; } else { frac = st.item.prog / P.t; col = '#2fa84f'; }
      bar(ctx, X + 4, Y - 12, T - 8, 9, frac, col);
      if (st.item.hot === proc && Math.sin(k.time * 14) > 0) {
        ctx.fillStyle = '#d62839'; ctx.font = '900 14px Nunito, sans-serif'; ctx.fillText('!', X + T - 2, Y - 8);
      }
    }
  }
  if (sh) ctx.restore();
}

function drawPlate(k, ctx, st, S, cx, cy) {
  const o = st.order;
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(cx, cy, 19, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#c9d6f2';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(cx, cy, 13, 10, 0, 0, Math.PI * 2); ctx.stroke();
  if (!o) return;
  const frac = Math.max(0, o.left / o.patience);
  bar(ctx, cx - 20, cy - 32, 40, 8, frac, frac > 0.5 ? '#2fa84f' : frac > 0.25 ? '#f28c28' : '#d62839');
  if (st.carried) return;
  const full = o.comps.every((c) => c.filled);
  const pic = S && S.dish && S.dish[o.dish.n];
  if (full && pic && pic.complete && pic.naturalWidth) {
    const sc = k.visual ? k.visual.pop(o) : 1;
    const w = 54 * sc, hh = w * 110 / 160;
    blit(ctx, pic, cx - w / 2, cy - hh / 2 - 3, w, hh);
  }
  const n = full && pic ? 0 : o.comps.length;
  o.comps.forEach((c, i) => {
    const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
    ctx.globalAlpha = c.filled ? 1 : 0.3;
    if (S) blit(ctx, S.ing[c.ing], cx + Math.cos(ang) * 8 - 8, cy + Math.sin(ang) * 6 - 8, 16, 16);
    ctx.globalAlpha = 1;
  });
  ctx.font = '900 10px Nunito, system-ui, sans-serif';
  const label = `#${o.id}`;
  const w = ctx.measureText(label).width + 8;
  ctx.fillStyle = '#e4007c';
  rr(ctx, cx + 8, cy + 6, w, 13, 5); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(label, cx + 8 + w / 2, cy + 13);
  if (o.comps.every((c) => c.filled)) {
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(cx, cy, 22, 18, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawItem(k, ctx, it, cx, cy, size, S) {
  const pic = it.plate && S && S.dish && S.dish[it.order.dish.n];
  if (it.plate && pic && pic.complete && pic.naturalWidth && it.order.comps.every((c) => c.filled)) {
    const w = size * 1.7, hh = w * 110 / 160;
    blit(ctx, pic, cx - w / 2, cy - hh / 2, w, hh);
    return;
  }
  if (it.plate) {
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, cy, size * 0.5, size * 0.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const comps = it.order.comps;
    comps.forEach((c, i) => {
      const ang = (i / comps.length) * Math.PI * 2 - Math.PI / 2;
      if (S) blit(ctx, S.ing[c.ing], cx + Math.cos(ang) * size * 0.2 - size * 0.17, cy + Math.sin(ang) * size * 0.15 - size * 0.17, size * 0.34, size * 0.34);
    });
    return;
  }
  ctx.fillStyle = it.done.length ? '#fff3c4' : '#fff';
  ctx.strokeStyle = it.done.length ? '#e0a92e' : INK;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, size * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (it.burned) { if (S) blit(ctx, S.st.smoke, cx - size * 0.38, cy - size * 0.38, size * 0.76, size * 0.76); }
  else if (S) blit(ctx, S.ing[it.ing], cx - size * 0.34, cy - size * 0.34, size * 0.68, size * 0.68);
  it.done.forEach((_, i) => {
    const dx = (i - (it.done.length - 1) / 2) * 7;
    ctx.fillStyle = '#2fa84f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx + dx, cy + size * 0.45, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });
}

const SKINS = { Lupita: '#c98a5c', Beto: '#a8704a' };
function drawAgent(k, ctx, a, S) {
  const sx = px(a.x) + (k.drawOffset?.get(a) || 0), sy = py(a.y);
  const moving = a.path && a.path.length;
  const bob = a.working ? Math.abs(Math.sin(k.time * 16)) * 2 : moving ? Math.abs(Math.sin(k.time * 12)) * 2.5 : Math.sin(k.time * 3 + sx) * 0.6;
  // Aro de color en el piso
  ctx.fillStyle = `${a.color}44`;
  ctx.strokeStyle = a.color;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(sx, sy, 20, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(sx, sy, 22.5, 14.5, 0, 0, Math.PI * 2); ctx.stroke();
  const by = sy - 16 - bob;
  // Altura de la cabeza: la usan el indicador de trabajo y el globito de los cocineros.
  let hy = by - 26;
  const img = k.chefImgs?.get(a);
  if (img && img.complete && img.naturalWidth) {
    // Chef con su atuendo (SVG): pies sobre el aro; se voltea hacia donde camina.
    const H = 68, W = H * 120 / 170;
    const top = sy + 3 - H * 162 / 170 - bob;
    ctx.save();
    if (a.fx < 0) { ctx.translate(sx, 0); ctx.scale(-1, 1); ctx.translate(-sx, 0); }
    blit(ctx, img, sx - W / 2, top, W, H);
    ctx.restore();
  } else {
    ctx.lineWidth = 2.5;
    // Cuerpo con mandil
    ctx.fillStyle = a.color;
    ctx.beginPath(); ctx.ellipse(sx, by, 14, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (a.fy >= 0) {
      ctx.fillStyle = '#fff';
      rr(ctx, sx - 7, by - 6, 14, 18, 4); ctx.fill(); ctx.stroke();
    }
    // Brazos hacia donde mira
    ctx.fillStyle = SKINS[a.name] || '#e0ac7e';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.arc(sx + s * 13 + a.fx * 4, by + 2 + a.fy * 3, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // Cabeza
    hy = by - 20;
    ctx.fillStyle = SKINS[a.name] || '#e0ac7e';
    ctx.beginPath(); ctx.arc(sx, hy, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (a.fy < 0) {
      ctx.fillStyle = '#3a2418';
      ctx.beginPath(); ctx.arc(sx, hy + 1, 9, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(sx + a.fx * 4 - 4, hy + 1 + a.fy * 2, 1.9, 0, Math.PI * 2);
      ctx.arc(sx + a.fx * 4 + 4, hy + 1 + a.fy * 2, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    // Gorro de chef
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(sx - 9, hy - 6);
    ctx.bezierCurveTo(sx - 17, hy - 24, sx - 2, hy - 28, sx, hy - 20);
    ctx.bezierCurveTo(sx + 2, hy - 28, sx + 17, hy - 24, sx + 9, hy - 6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // Lo que carga, frente a él
  if (a.held) drawItem(k, ctx, a.held, sx + a.fx * 16, by - 2 + Math.max(0, a.fy) * 6, 24, S);
  // Nombre
  ctx.font = '900 10px Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(a.name).width + 10;
  ctx.fillStyle = a.color;
  rr(ctx, sx - w / 2, sy + 12, w, 13, 6); ctx.fill();
  ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.fillText(a.name, sx, sy + 19);
  if (a.working) {
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 3;
    const s0 = k.time * 8;
    ctx.beginPath(); ctx.arc(sx + 18, hy - 18, 6, s0, s0 + Math.PI * 1.3); ctx.stroke();
  }
  if (a.isBot && a.bubble) drawBubble(ctx, a.bubble, sx - 20, hy - 26, S);
}

function drawBubble(ctx, kind, x, y, S) {
  const r = 10;
  ctx.fillStyle = kind === 'cel' ? '#fff0f0' : '#fff';
  ctx.strokeStyle = kind === 'cel' ? '#d62839' : INK;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + 7, y + 11, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (kind === 'cel' && S) { blit(ctx, S.st.phone, x - 8, y - 8, 16, 16); return; }
  ctx.fillStyle = INK;
  ctx.font = '900 11px Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText({ duda: '?', zz: 'Zz', espera: '…', cel: '!' }[kind] || '…', x, y + 1);
}

// Comensales en la calle: uno por comanda activa, esperando frente a la ventanilla.
const SHIRTS = ['#2fa84f', '#7fb2ff', '#f28c28', '#9b5de5', '#e4007c', '#f2c14e', '#d62839'];
const HAIR = ['#3a2418', '#1c1c1c', '#6b3e1f', '#3a2418', '#2b2b2b'];
function drawCustomers(k, ctx) {
  const wins = k.stations.filter((s) => s.kind === 'window');
  const win = wins[wins.length - 1];
  const reg = k.stations.find((s) => s.kind === 'register');
  const y = py(H) + 52;
  // Los que quieren ordenar hacen fila frente al comandero (hacia la izquierda);
  // los que ya pidieron esperan su plato frente a la ventanilla (hacia la derecha).
  const people = [
    ...k.callingOrders().slice(0, 6).map((o, i) => ({ o, x: px((reg ? reg.x : 7) + 0.5) - i * 52, calling: true })),
    ...k.activeOrders().slice(0, 6).map((o, i) => ({ o, x: px((win ? win.x : 8) + 0.5) + 30 + i * 54, calling: false })),
  ];
  k.custPos2d = new Map(people.map(({ o, x }) => [o, { x, y: y - 34 }]));
  people.forEach(({ o, x, calling }, i) => {
    const bob = Math.sin(k.time * 3 + i * 1.7) * 1.5;
    const frac = calling ? Math.max(0, o.callLeft / o.callPatience) : Math.max(0, o.left / o.patience);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.fillStyle = 'rgba(13,26,64,0.2)';
    ctx.beginPath(); ctx.ellipse(x, y + 22, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = SHIRTS[o.id % SHIRTS.length];
    ctx.beginPath(); ctx.ellipse(x, y + 8 + bob, 18, 15, 0, Math.PI, 0); ctx.lineTo(x + 18, y + 20 + bob); ctx.lineTo(x - 18, y + 20 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = HAIR[o.id % HAIR.length];
    ctx.beginPath(); ctx.arc(x, y - 10 + bob, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (o.id % 3 === 0) {
      ctx.fillStyle = '#e9c46a';
      ctx.beginPath(); ctx.ellipse(x, y - 14 + bob, 19, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, y - 18 + bob, 9, 7, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (calling) {
      // Globo con campana: quiere ordenar. La barra es su paciencia en la fila.
      ctx.fillStyle = '#fff';
      ctx.lineWidth = 2;
      rr(ctx, x - 16, y - 52 + bob, 32, 24, 8); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 4, y - 28 + bob); ctx.lineTo(x, y - 22 + bob); ctx.lineTo(x + 4, y - 28 + bob); ctx.fill();
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath(); ctx.arc(x, y - 38 + bob, 7, Math.PI, 0); ctx.lineTo(x + 8, y - 37 + bob); ctx.lineTo(x - 8, y - 37 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
      bar(ctx, x - 14, y - 32 + bob, 28, 5, frac, frac > 0.5 ? '#2fa84f' : frac > 0.25 ? '#f28c28' : '#d62839');
    } else {
      // Número de comanda y paciencia
      ctx.fillStyle = frac < 0.3 ? '#d62839' : '#e4007c';
      rr(ctx, x - 14, y - 42 + bob, 28, 15, 7); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '900 10px Nunito, system-ui, sans-serif';
      ctx.fillText(`#${o.id}`, x, y - 34 + bob);
    }
    if (frac < 0.3 && Math.sin(k.time * 10) > 0) {
      ctx.fillStyle = '#d62839'; ctx.font = '900 16px Nunito, sans-serif'; ctx.fillText('!', x + 20, y - 34 + bob);
    }
  });
}
