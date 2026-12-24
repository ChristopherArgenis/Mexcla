// Vista en primera persona de la cocina: la misma fonda (mismas estaciones, mismo orden) vista
// desde los ojos de quien controlas. Es un 3D sencillo en canvas 2D: polígonos proyectados con
// recorte en el plano cercano, ordenados de atrás hacia adelante, y figuras de frente (billboards)
// para cocineros, insumos y clientes. La simulación sigue siendo la de kitchen.js.
import { W, H } from './layout.js';
import { INGREDIENTS, PROCESSES, STATIONS } from '../data/ingredients.js';
import { blit, rasterOf } from './sprites.js';
import { VIEW } from './render.js';

const INK = '#0d1a40';
const { CW, CH } = VIEW;
const F = 560; // distancia focal en px lógicos (≈ 85° de campo horizontal)
const CX = CW / 2, CY = CH * 0.47;
const EYE = 1.6, PITCH = 0.27, NEAR = 0.15, BACK = 0.2;
const TOP = 0.95; // altura de las barras
const WALL = 3.1;
const YB = H - 1; // cara interior del muro sur (el del ventanal)

const TOPC = { register: '#ff5fa8', counter: '#e8c49a', plate: '#f3e0c2', crate: '#c98b4f', window: '#5fd38a', trash: '#8d97ab',
  tabla: '#e8c49a', molcajete: '#e8c49a', comal: '#3a3a44', olla: '#3a3a44', freidora: '#c9d2e3', horno: '#b5533a' };
const FRONT = { register: '#a3005a', counter: '#b77a45', plate: '#b77a45', crate: '#9c6233', window: '#1f7a3a', trash: '#5b6278',
  tabla: '#b77a45', molcajete: '#b77a45', comal: '#23262f', olla: '#23262f', freidora: '#8d97ab', horno: '#7a3a20' };
const SIGN = { tabla: 'Tabla', molcajete: 'Molcajete', comal: 'Comal', olla: 'Olla', freidora: 'Freidora', horno: 'Horno', window: 'Ventanilla', trash: 'Basura' };
const PICADO = ['#e4007c', '#f2c14e', '#2fa84f', '#f28c28', '#9b5de5', '#1fb5c9'];
const SHIRTS = ['#e4007c', '#1fb5c9', '#f28c28', '#9b5de5', '#2fa84f', '#d62839'];
const HAIR = ['#2b1a12', '#5a3a22', '#111', '#7a4a2e'];

// ───────── Color ─────────
const shadeCache = new Map();
function shade(hex, k) {
  const key = hex + k;
  let v = shadeCache.get(key);
  if (!v) {
    const n = parseInt(hex.slice(1), 16);
    const c = (x) => Math.max(0, Math.min(255, Math.round(x * k)));
    v = `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
    shadeCache.set(key, v);
  }
  return v;
}

// ───────── Cámara ─────────
function makeCam(a, t) {
  const bob = a.walking || (a.path && a.path.length) ? Math.sin(t * 11) * 0.035 : 0;
  const yaw = a.yaw ?? Math.atan2(a.fy, a.fx);
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const pitch = PITCH + (a.pitch || 0);
  return { x: a.x - cos * BACK, y: a.y - sin * BACK, z: EYE + bob, yaw, cos, sin, cp: Math.cos(pitch), sp: Math.sin(pitch) };
}
// Mundo (x, y en casillas; z hacia arriba) → espacio de cámara [derecha, fondo, arriba].
function toCam(c, wx, wy, wz) {
  const dx = wx - c.x, dy = wy - c.y;
  const f = dx * c.cos + dy * c.sin;
  const r = -dx * c.sin + dy * c.cos;
  const z = wz - c.z;
  return [r, f * c.cp - z * c.sp, f * c.sp + z * c.cp];
}
const toScreen = (p) => [CX + (p[0] / p[1]) * F, CY - (p[2] / p[1]) * F];

// Recorta un polígono (en espacio de cámara) contra el plano cercano.
function clipNear(pts) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const ia = a[1] >= NEAR, ib = b[1] >= NEAR;
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (NEAR - a[1]) / (b[1] - a[1]);
      out.push([a[0] + (b[0] - a[0]) * t, NEAR, a[2] + (b[2] - a[2]) * t]);
    }
  }
  return out;
}

function projPoly(c, world) {
  const cam = clipNear(world.map(([x, y, z]) => toCam(c, x, y, z)));
  if (cam.length < 3) return null;
  return cam.map(toScreen);
}

function fillPoly(ctx, pts, fill, stroke, lw = 1.5) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// Punto del mundo a pantalla con su escala (px por casilla a esa distancia), o null si queda detrás.
function billboard(c, x, y, z) {
  const p = toCam(c, x, y, z);
  if (p[1] < 0.25) return null;
  const [sx, sy] = toScreen(p);
  return { x: sx, y: sy, s: F / p[1], d: p[1] };
}

function bar(ctx, x, y, w, h, frac, col) {
  ctx.fillStyle = 'rgba(13,26,64,.8)'; rr(ctx, x - 2, y - 2, w + 4, h + 4, (h + 4) / 2); ctx.fill();
  ctx.fillStyle = col; rr(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2); ctx.fill();
}

function tag(ctx, text, x, y, bg, size = 13) {
  ctx.font = `900 ${size}px Nunito, system-ui, sans-serif`;
  const w = ctx.measureText(text).width + size;
  ctx.fillStyle = bg; rr(ctx, x - w / 2, y - size * 0.75, w, size * 1.5, size * 0.6); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

// Triángulo de textura: transformación afín exacta de 3 puntos (u,v en px de la imagen R×R).
function texTri(ctx, tex, R, s0, s1, s2, t0, t1, t2, clip = true) {
  const du1 = t1[0] - t0[0], dv1 = t1[1] - t0[1], du2 = t2[0] - t0[0], dv2 = t2[1] - t0[1];
  const det = du1 * dv2 - du2 * dv1;
  if (!det) return;
  const dx1 = s1[0] - s0[0], dy1 = s1[1] - s0[1], dx2 = s2[0] - s0[0], dy2 = s2[1] - s0[1];
  const a = (dx1 * dv2 - dx2 * dv1) / det, b = (dy1 * dv2 - dy2 * dv1) / det;
  const c = (dx2 * du1 - dx1 * du2) / det, d = (dy2 * du1 - dy1 * du2) / det;
  const e = s0[0] - a * t0[0] - c * t0[1], f = s0[1] - b * t0[0] - d * t0[1];
  // Se agranda medio píxel para que no se vean costuras entre triángulos.
  const gx = (s0[0] + s1[0] + s2[0]) / 3, gy = (s0[1] + s1[1] + s2[1]) / 3;
  const grow = (p) => { const dx = p[0] - gx, dy = p[1] - gy, l = Math.hypot(dx, dy) || 1; return [p[0] + (dx / l) * 0.7, p[1] + (dy / l) * 0.7]; };
  const [q0, q1, q2] = [grow(s0), grow(s1), grow(s2)];
  ctx.save();
  if (clip) { ctx.beginPath(); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); ctx.lineTo(q2[0], q2[1]); ctx.closePath(); ctx.clip(); }
  ctx.transform(a, b, c, d, e, f);
  // Sólo el pedazo de textura que cae en este triángulo (pintar la imagen entera y recortar es muy lento).
  const u0 = Math.max(0, Math.floor(Math.min(t0[0], t1[0], t2[0]) - 1)), v0 = Math.max(0, Math.floor(Math.min(t0[1], t1[1], t2[1]) - 1));
  const u1 = Math.min(R, Math.ceil(Math.max(t0[0], t1[0], t2[0]) + 1)), v1 = Math.min(R, Math.ceil(Math.max(t0[1], t1[1], t2[1]) + 1));
  ctx.drawImage(tex, u0, v0, u1 - u0, v1 - v0, u0, v0, u1 - u0, v1 - v0);
  ctx.restore();
}

// Imagen sobre una cara plana: corner(u, v) da el punto del mundo de la coordenada (u, v) ∈ [0,1]².
// Se subdivide más cuanto más cerca está, y se usa una copia más grande de la imagen para que se vea nítida.
function texQuad(ctx, c, img, corner) {
  if (!img || !img.complete || !img.naturalWidth) return;
  const cam = (u, v) => toCam(c, ...corner(u, v));
  const cs = [cam(0, 0), cam(1, 0), cam(1, 1), cam(0, 1)];
  if (cs.every((p) => p[1] < NEAR)) return;
  const minD = Math.max(NEAR, Math.min(...cs.map((p) => p[1])));
  const size = F / minD; // px aproximados de la cara en pantalla
  const n = size > 520 ? 3 : size > 230 ? 2 : 1;
  const R = size > 330 ? 384 : size > 160 ? 192 : 96;
  const tex = rasterOf(img, R);
  if (!tex) return;
  const grid = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const p = n === 1 ? cs[[0, 1, 3, 2][j * 2 + i]] : cam(i / n, j / n);
    grid.push(p[1] >= NEAR * 1.5 ? toScreen(p) : null);
  }
  const at = (i, j) => grid[j * (n + 1) + i];
  // De lejos basta una sola transformación (la cara ya viene recortada por quien llama).
  if (n === 1) { if (at(0, 0) && at(1, 0) && at(0, 1)) texTri(ctx, tex, R, at(0, 0), at(1, 0), at(0, 1), [0, 0], [R, 0], [0, R], false); return; }
  const uv = (i, j) => [(i / n) * R, (j / n) * R];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = at(i, j), b = at(i + 1, j), d = at(i, j + 1), e = at(i + 1, j + 1);
    if (a && b && d) texTri(ctx, tex, R, a, b, d, uv(i, j), uv(i + 1, j), uv(i, j + 1));
    if (b && e && d) texTri(ctx, tex, R, b, e, d, uv(i + 1, j), uv(i + 1, j + 1), uv(i, j + 1));
  }
}

// ───────── Escena fija: techo, muros, ventanal a la calle y piso ─────────
function drawRoom(ctx, c, k) {
  // Calle detrás del ventanal (se ve por el hueco del muro sur).
  const sky = ctx.createLinearGradient(0, 0, 0, CH);
  sky.addColorStop(0, '#7fd3f0'); sky.addColorStop(1, '#fbe3b0');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, CW, CH);
  const street = projPoly(c, [[-4, YB + 0.3, 0], [W + 4, YB + 0.3, 0], [W + 4, YB + 6, 0], [-4, YB + 6, 0]]);
  if (street) fillPoly(ctx, street, '#d9b98f');
  for (let i = -2; i < W + 2; i += 2) {
    const col = PICADO[(i + 20) % PICADO.length];
    const f = projPoly(c, [[i, YB + 6, 0], [i + 2, YB + 6, 0], [i + 2, YB + 6, 3.4], [i, YB + 6, 3.4]]);
    if (f) fillPoly(ctx, f, shade(col, 0.75), INK, 1);
    const door = projPoly(c, [[i + 0.6, YB + 5.98, 0], [i + 1.4, YB + 5.98, 0], [i + 1.4, YB + 5.98, 1.9], [i + 0.6, YB + 5.98, 1.9]]);
    if (door) fillPoly(ctx, door, '#5e3620');
  }
  drawCustomers(ctx, c, k);

  // Techo con vigas
  const ceil = projPoly(c, [[1, 1, WALL], [W - 1, 1, WALL], [W - 1, YB, WALL], [1, YB, WALL]]);
  if (ceil) fillPoly(ctx, ceil, '#a8703f');
  for (let y = 2; y < YB; y += 2) {
    const b = projPoly(c, [[1, y, WALL - 0.01], [W - 1, y, WALL - 0.01], [W - 1, y + 0.3, WALL - 0.01], [1, y + 0.3, WALL - 0.01]]);
    if (b) fillPoly(ctx, b, '#6b3f1f');
  }

  // Muros interiores: crema, con cenefa de talavera y papel picado colgando.
  const walls = [
    { a: [1, 1], b: [W - 1, 1], n: [0, 1] },
    { a: [W - 1, 1], b: [W - 1, YB], n: [-1, 0] },
    { a: [W - 1, YB], b: [1, YB], n: [0, -1], window: true },
    { a: [1, YB], b: [1, 1], n: [1, 0] },
  ];
  for (const w of walls) {
    const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const ux = (w.b[0] - w.a[0]) / len, uy = (w.b[1] - w.a[1]) / len;
    const lit = 0.82 + 0.18 * Math.abs(w.n[0]);
    for (let i = 0; i < len; i++) {
      const x0 = w.a[0] + ux * i, y0 = w.a[1] + uy * i, x1 = x0 + ux, y1 = y0 + uy;
      const seg = (z0, z1, col, line) => { const p = projPoly(c, [[x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1]]); if (p) fillPoly(ctx, p, col, line, 1); };
      if (w.window) { seg(0, TOP, shade('#f3d9b1', lit)); seg(1.95, WALL, shade('#f3d9b1', lit)); seg(1.85, 1.95, '#7a4a24'); }
      else { seg(0, WALL, shade('#f3d9b1', lit)); seg(1.25, 1.55, i % 2 ? '#fff6e6' : '#e9f0ff', '#1f3c88'); }
      // Rombo azul de la talavera
      if (!w.window) {
        const mx = (x0 + x1) / 2 + w.n[0] * 0.01, my = (y0 + y1) / 2 + w.n[1] * 0.01;
        const p = projPoly(c, [[mx - ux * 0.13, my - uy * 0.13, 1.4], [mx, my, 1.53], [mx + ux * 0.13, my + uy * 0.13, 1.4], [mx, my, 1.27]]);
        if (p) fillPoly(ctx, p, '#1f3c88');
      }
      // Banderita de papel picado
      const fx = x0 + w.n[0] * 0.08, fy = y0 + w.n[1] * 0.08;
      const fl = projPoly(c, [[fx + ux * 0.1, fy + uy * 0.1, 2.95], [fx + ux * 0.9, fy + uy * 0.9, 2.95], [fx + ux * 0.9, fy + uy * 0.9, 2.55], [fx + ux * 0.5, fy + uy * 0.5, 2.45], [fx + ux * 0.1, fy + uy * 0.1, 2.55]]);
      if (fl) fillPoly(ctx, fl, PICADO[(i + w.a[0] + w.a[1]) % PICADO.length]);
    }
  }

  // Repisa con frascos sobre la barra de insumos (muro norte)
  const shelf = projPoly(c, [[2, 1, 2.05], [W - 2, 1, 2.05], [W - 2, 1.28, 2.05], [2, 1.28, 2.05]]);
  if (shelf) fillPoly(ctx, shelf, '#8a5a2e', INK, 1);
  const edge = projPoly(c, [[2, 1.28, 1.97], [W - 2, 1.28, 1.97], [W - 2, 1.28, 2.05], [2, 1.28, 2.05]]);
  if (edge) fillPoly(ctx, edge, '#6b3f1f');
  const JARS = ['#c4221a', '#f2c14e', '#2fa84f', '#5a2e1a', '#e4007c', '#f28c28', '#a8611d'];
  for (let x = 2.4, i = 0; x < W - 2; x += 0.75, i++) {
    const bot = billboard(c, x, 1.14, 2.05), topb = billboard(c, x, 1.14, 2.38);
    if (!bot || !topb) continue;
    const hh = bot.y - topb.y, w = hh * 0.62;
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
    rr(ctx, bot.x - w / 2, topb.y, w, hh, w * 0.2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = JARS[i % JARS.length]; rr(ctx, bot.x - w * 0.4, topb.y + hh * 0.4, w * 0.8, hh * 0.55, w * 0.15); ctx.fill();
    ctx.fillStyle = '#e4007c'; ctx.fillRect(bot.x - w * 0.42, topb.y - hh * 0.08, w * 0.84, hh * 0.14);
  }
  for (const [wx, side] of [[1.25, 1], [W - 1.25, -1]]) {
    for (let y = 3; y < YB - 1; y += 2.5) {
      const top2 = billboard(c, wx, y, 2.9), pot = billboard(c, wx, y, 2.35);
      if (!top2 || !pot) continue;
      ctx.strokeStyle = '#5e3620'; ctx.lineWidth = Math.max(1, pot.s * 0.015);
      ctx.beginPath(); ctx.moveTo(top2.x, top2.y); ctx.lineTo(pot.x, pot.y - pot.s * 0.12); ctx.stroke();
      ctx.fillStyle = '#c65d3b'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(pot.x, pot.y, pot.s * 0.2, pot.s * 0.17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8a3f24'; ctx.fillRect(pot.x - pot.s * 0.14, pot.y - pot.s * 0.19, pot.s * 0.28, pot.s * 0.06);
    }
  }

  // Piso de barro en damero
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (!k.layout.isFloor(x, y)) continue;
      const p = projPoly(c, [[x, y, 0], [x + 1, y, 0], [x + 1, y + 1, 0], [x, y + 1, 0]]);
      if (p) fillPoly(ctx, p, (x + y) % 2 ? '#c8794e' : '#b86a40', 'rgba(90,45,20,.35)', 1);
    }
  }
}

// ───────── Estaciones ─────────
// Lado del pasillo desde el que se trabaja una estación (sur primero, como la isla de platos).
const SIDES = [[0, 1], [0, -1], [1, 0], [-1, 0]];
function facing(k, st) {
  if (st.face) return st.face;
  st.face = SIDES.find(([dx, dy]) => k.layout.isFloor(st.x + dx, st.y + dy)) || [0, 1];
  return st.face;
}

// Qué pasaría al presionar E frente a esta estación.
function actionLabel(k, a, st) {
  const held = a.held;
  const ingN = (it) => INGREDIENTS[it.ing].n.toLowerCase();
  const proc = k.stationProc(st.kind);
  if (st.kind === 'crate') {
    const n = INGREDIENTS[st.ing].n;
    if (held && !held.plate && held.ing === st.ing && !held.done.length && !held.burned) return `Regresar ${n.toLowerCase()} a su caja`;
    if (held) return n;
    return k.portions(st.ing) > 0 ? `Tomar ${n.toLowerCase()}` : `${n}: agotado`;
  }
  if (proc) {
    const P = PROCESSES[proc];
    if (held && !st.item) return held.plate ? STATIONS[st.kind].n : k.canProcess(held, proc) ? `Poner a ${P.n.toLowerCase()}` : `${INGREDIENTS[held.ing].n} no necesita ${P.n.toLowerCase()}`;
    if (!held && st.item) return P.manual && k.canProcess(st.item, proc) ? (a.working === st ? `${P.n}…` : P.n) : `Tomar ${ingN(st.item)}`;
    return STATIONS[st.kind].n;
  }
  if (st.kind === 'plate') {
    const o = st.order;
    if (!o) return 'Plato sin comanda';
    if (held && !held.plate) return `Poner en el plato #${o.id}`;
    if (!held && o.comps.every((cc) => cc.filled) && !st.carried) return a.isBot ? `Plato #${o.id} listo (lo lleva el chef)` : `Llevar plato #${o.id}`;
    return `Plato #${o.id} · ${o.dish.n}`;
  }
  if (st.kind === 'register') {
    if (a.isBot) return 'Comandero (sólo el chef)';
    return k.callingOrders().length ? (k.kitchenFull() ? 'Cocina llena: entrega una primero' : 'Tomar la orden') : 'Comandero';
  }
  if (st.kind === 'window') return held && held.plate ? `Entregar #${held.order.id}` : 'Ventanilla';
  if (st.kind === 'trash') return held && !held.plate ? `Tirar ${ingN(held)}` : 'Basura';
  if (held && !st.item) return 'Dejar en la barra';
  if (!held && st.item) return st.item.plate ? 'Tomar el plato' : `Tomar ${ingN(st.item)}`;
  return 'Barra';
}

function drawStation(ctx, c, k, st, S, focused, picks) {
  const x0 = st.x + 0.02, y0 = st.y + 0.02, x1 = st.x + 0.98, y1 = st.y + 0.98;
  const top = st.kind === 'window' || st.kind === 'register' ? TOP + 0.05 : TOP;
  const faces = [];
  const sides = [
    { pts: [[x0, y1, 0], [x1, y1, 0], [x1, y1, top], [x0, y1, top]], n: [0, 1], cx: (x0 + x1) / 2, cy: y1 },
    { pts: [[x1, y0, 0], [x0, y0, 0], [x0, y0, top], [x1, y0, top]], n: [0, -1], cx: (x0 + x1) / 2, cy: y0 },
    { pts: [[x1, y1, 0], [x1, y0, 0], [x1, y0, top], [x1, y1, top]], n: [1, 0], cx: x1, cy: (y0 + y1) / 2 },
    { pts: [[x0, y0, 0], [x0, y1, 0], [x0, y1, top], [x0, y0, top]], n: [-1, 0], cx: x0, cy: (y0 + y1) / 2 },
  ];
  const front = FRONT[st.kind] || '#b77a45';
  // Lo lejano se ve un poco más apagado: ayuda a leer la profundidad.
  const dist = Math.hypot(st.x + 0.5 - c.x, st.y + 0.5 - c.y);
  const fog = 1 - Math.min(0.24, Math.max(0, dist - 2.2) * 0.035);
  for (const sd of sides) {
    if ((c.x - sd.cx) * sd.n[0] + (c.y - sd.cy) * sd.n[1] <= 0) continue;
    if (!k.layout.isFloor(st.x + sd.n[0], st.y + sd.n[1])) continue; // cara pegada a otra barra o al muro
    const p = projPoly(c, sd.pts);
    if (p) { fillPoly(ctx, p, shade(front, (sd.n[0] ? 0.82 : 1) * fog), INK, 1.5); faces.push(p); }
  }
  // Cubierta con el dibujo de la estación (orientado hacia quien mira)
  const tp = projPoly(c, [[x0, y0, top], [x1, y0, top], [x1, y1, top], [x0, y1, top]]);
  if (tp) {
    fillPoly(ctx, tp, shade(TOPC[st.kind] || '#e8c49a', fog), INK, 1.5);
    faces.push(tp);
    const img = S && (S.st[st.kind] || null);
    if (img && st.kind !== 'counter') {
      // El dibujo mira siempre hacia el pasillo desde donde se trabaja: no gira cuando giras tú.
      const [nx, ny] = facing(k, st);
      const fx = -nx, fy = -ny, rx = -fy, ry = fx;
      const mx = st.x + 0.5, my = st.y + 0.5;
      ctx.save();
      ctx.beginPath(); ctx.moveTo(tp[0][0], tp[0][1]); for (const q of tp.slice(1)) ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.clip();
      texQuad(ctx, c, img, (u, v) => [mx + (u - 0.5) * rx * 0.96 + (0.5 - v) * fx * 0.96, my + (u - 0.5) * ry * 0.96 + (0.5 - v) * fy * 0.96, top + 0.002]);
      ctx.restore();
    }
    if (focused) fillPoly(ctx, tp, 'rgba(242,193,78,.25)', '#f2c14e', 4);
  }
  if (faces.length) picks.push({ st, faces });

  // Lo que hay encima, de frente a la cámara.
  const mx = st.x + 0.5, my = st.y + 0.5;
  if (st.kind === 'crate') {
    const b = billboard(c, mx, my, top + 0.3);
    if (b) {
      const s = Math.min(b.s * 0.5, 96);
      ctx.fillStyle = '#fff6e6'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, b.y, s * 0.55, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (S) blit(ctx, S.ing[st.ing], b.x - s * 0.45, b.y - s * 0.45, s * 0.9, s * 0.9);
      const n = k.portions(st.ing);
      if (b.d < 7) tag(ctx, n === 0 ? 'AGOTADO' : `×${n}`, b.x, b.y + s * 0.7, n === 0 ? '#d62839' : n < 5 ? '#f28c28' : INK, Math.max(9, Math.min(16, s * 0.28)));
    }
  } else if (st.kind === 'register') {
    const n = k.callingOrders().length;
    const b = billboard(c, mx, my, top + 0.35);
    if (b) {
      const pulse = n ? 1 + Math.sin(k.time * 8) * 0.12 : 1;
      const s = Math.min(b.s * 0.34, 70) * pulse;
      ctx.fillStyle = n ? '#f2c14e' : '#d8c27a'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, b.y, s * 0.6, Math.PI, 0); ctx.lineTo(b.x + s * 0.7, b.y + s * 0.1); ctx.lineTo(b.x - s * 0.7, b.y + s * 0.1); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (n) tag(ctx, `${n} esperando`, b.x, b.y - s * 1.1, '#d62839', Math.max(10, Math.min(16, b.s * 0.12)));
    }
  } else if (st.kind === 'plate') {
    drawPlate(ctx, c, k, st, S, mx, my, top);
  }
  if (SIGN[st.kind] && dist > 1.3 && dist < 6 && k._signed?.has(st)) {
    // Letrero flotante: qué estación es, para ubicarse sin el minimapa.
    const b = billboard(c, mx, my, top + (st.item ? 0.95 : 0.4));
    if (b) {
      ctx.globalAlpha = Math.min(1, (6 - dist) / 2.5) * (focused ? 1 : 0.85);
      tag(ctx, SIGN[st.kind], b.x, b.y, focused ? '#e4007c' : shade(FRONT[st.kind] || '#5b6278', 0.9), Math.max(10, Math.min(15, b.s * 0.1)));
      ctx.globalAlpha = 1;
    }
  }
  if (st.item) drawItemAt(ctx, c, k, st.item, mx, my, top + 0.22, 0.42, S);
  if (st.item && !st.item.plate) drawHeat(ctx, c, k, st, top);
  if (st.item && !st.item.plate) {
    const proc = k.stationProc(st.kind);
    if (proc && (k.canProcess(st.item, proc) || st.item.hot === proc)) {
      const P = PROCESSES[proc];
      const hot = st.item.hot === proc;
      const frac = hot ? st.item.over / (P.burn * (k.burnMult || 1)) : st.item.prog / P.t;
      const b = billboard(c, mx, my, top + 0.62);
      if (b) {
        const w = Math.min(b.s * 0.6, 130);
        bar(ctx, b.x - w / 2, b.y, w, Math.max(5, Math.min(10, b.s * 0.07)), frac, hot ? (frac > 0.6 ? '#d62839' : '#f28c28') : '#2fa84f');
        if (hot && Math.sin(k.time * 14) > 0) tag(ctx, '¡Sácalo!', b.x, b.y - Math.min(b.s * 0.12, 20), '#d62839', Math.max(10, Math.min(16, b.s * 0.12)));
      }
    }
  }
}

function drawHeat(ctx, c, k, st, top) {
  const proc = k.stationProc(st.kind);
  if (!proc || PROCESSES[proc].manual) return;
  const it = st.item;
  const cooking = it.burned || it.hot === proc || k.canProcess(it, proc);
  if (!cooking) return;
  const mx = st.x + 0.5, my = st.y + 0.5, t = k.time;
  // Flamitas en la orilla de la estación
  if (!it.burned && (st.kind === 'comal' || st.kind === 'olla' || st.kind === 'horno')) {
    const [nx, ny] = facing(k, st);
    for (let i = 0; i < 3; i++) {
      const off = (i - 1) * 0.25;
      const b = billboard(c, mx + nx * 0.47 + ny * off, my + ny * 0.47 - nx * off, top - 0.06);
      if (!b) continue;
      const hgt = b.s * (0.1 + 0.04 * Math.sin(t * 13 + i * 2));
      ctx.fillStyle = i % 2 ? '#f28c28' : '#f2c14e';
      ctx.beginPath(); ctx.moveTo(b.x - hgt * 0.45, b.y); ctx.quadraticCurveTo(b.x, b.y - hgt * 2, b.x + hgt * 0.45, b.y); ctx.fill();
    }
  }
  // Vapor (o humo negro si se quemó) que sube y se desvanece
  for (let i = 0; i < 4; i++) {
    const ph = (t * 0.7 + i / 4) % 1;
    const b = billboard(c, mx + Math.sin(t * 2 + i * 1.7) * 0.08, my, top + 0.35 + ph * 0.7);
    if (!b) continue;
    ctx.globalAlpha = (1 - ph) * (it.burned ? 0.55 : 0.4);
    ctx.fillStyle = it.burned ? '#3a3a44' : '#ffffff';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.s * (0.06 + ph * 0.1), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlate(ctx, c, k, st, S, mx, my, top) {
  const o = st.order;
  // El plato está acostado sobre la barra: un círculo en el mundo, no una figura de frente.
  const ring = (r, z) => Array.from({ length: 18 }, (_, i) => [mx + Math.cos((i / 18) * Math.PI * 2) * r, my + Math.sin((i / 18) * Math.PI * 2) * r, z]);
  const plate = projPoly(c, ring(0.3, top + 0.01));
  if (plate) fillPoly(ctx, plate, '#fff', INK, 2);
  const inner = projPoly(c, ring(0.2, top + 0.012));
  if (inner) fillPoly(ctx, inner, null, '#c9d6f2', 1.5);
  const b = billboard(c, mx, my, top + 0.05);
  if (!b || !o) return;
  const s = b.s;
  const t = billboard(c, mx, my, top + 0.75);
  if (t) {
    const frac = Math.max(0, o.left / o.patience);
    const w = Math.min(t.s * 0.6, 130);
    bar(ctx, t.x - w / 2, t.y, w, Math.max(5, Math.min(10, t.s * 0.07)), frac, frac > 0.5 ? '#2fa84f' : frac > 0.25 ? '#f28c28' : '#d62839');
    tag(ctx, `#${o.id}`, t.x, t.y - Math.min(t.s * 0.1, 18), '#e4007c', Math.max(10, Math.min(18, t.s * 0.14)));
  }
  if (st.carried) return;
  const full = o.comps.every((cc) => cc.filled);
  const pic = S && S.dish && S.dish[o.dish.n];
  if (full && pic && pic.complete && pic.naturalWidth) {
    const w = s * 0.8, hh = w * 110 / 160;
    blit(ctx, pic, b.x - w / 2, b.y - hh * 0.75, w, hh);
    if (plate) fillPoly(ctx, plate, null, '#f2c14e', 3);
    return;
  }
  const n = o.comps.length;
  o.comps.forEach((cc, i) => {
    const ox = (i - (n - 1) / 2) * s * 0.2;
    ctx.globalAlpha = cc.filled ? 1 : 0.3;
    if (S) blit(ctx, S.ing[cc.ing], b.x + ox - s * 0.09, b.y - s * 0.16, s * 0.18, s * 0.18);
    ctx.globalAlpha = 1;
  });
}

// Insumo o plato flotando sobre un punto del mundo.
function drawItemAt(ctx, c, k, it, x, y, z, size, S) {
  const b = billboard(c, x, y, z);
  if (!b) return;
  drawItem2D(ctx, it, b.x, b.y, Math.min(b.s * size, 92), S);
}

function drawItem2D(ctx, it, cx, cy, size, S) {
  const pic = it.plate && S && S.dish && S.dish[it.order.dish.n];
  if (it.plate && pic && pic.complete && pic.naturalWidth && it.order.comps.every((cc) => cc.filled)) {
    const w = size * 1.7, hh = w * 110 / 160;
    blit(ctx, pic, cx - w / 2, cy - hh / 2, w, hh);
    return;
  }
  if (it.plate) {
    ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, cy, size * 0.6, size * 0.3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    return;
  }
  ctx.fillStyle = it.done.length ? '#fff3c4' : '#fff';
  ctx.strokeStyle = it.done.length ? '#e0a92e' : INK;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, size * 0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (it.burned) { if (S) blit(ctx, S.st.smoke, cx - size * 0.4, cy - size * 0.4, size * 0.8, size * 0.8); }
  else if (S) blit(ctx, S.ing[it.ing], cx - size * 0.36, cy - size * 0.36, size * 0.72, size * 0.72);
  it.done.forEach((_, i) => {
    const dx = (i - (it.done.length - 1) / 2) * size * 0.22;
    ctx.fillStyle = '#2fa84f'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx + dx, cy + size * 0.48, Math.max(2.5, size * 0.09), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });
}

// ───────── Cocineros ─────────
function drawAgent(ctx, c, k, a, S, proj) {
  const moving = a.path && a.path.length;
  const bob = moving ? Math.abs(Math.sin(k.time * 12)) * 0.04 : a.working ? Math.abs(Math.sin(k.time * 16)) * 0.02 : 0;
  const feet = billboard(c, a.x, a.y, bob);
  const head = billboard(c, a.x, a.y, 1.78 + bob);
  if (!feet || !head || head.d < 0.5) return;
  const hgt = feet.y - head.y;
  // Muy de cerca se vuelve transparente para no tapar lo que haces.
  const near = Math.max(0.18, Math.min(1, (head.d - 0.5) / 0.9));
  ctx.save();
  ctx.globalAlpha = near;
  const img = k.chefImgs?.get(a);
  // Sombra
  ctx.fillStyle = 'rgba(13,26,64,.25)';
  ctx.beginPath(); ctx.ellipse(feet.x, feet.y, hgt * 0.22, hgt * 0.05, 0, 0, Math.PI * 2); ctx.fill();
  if (img && img.complete && img.naturalWidth) {
    const w = hgt * 120 / 162;
    // Se voltea según hacia dónde camina respecto a la cámara.
    const side = -a.fx * c.sin + a.fy * c.cos;
    ctx.save();
    if (side < -0.2) { ctx.translate(feet.x, 0); ctx.scale(-1, 1); ctx.translate(-feet.x, 0); }
    blit(ctx, img, feet.x - w / 2, head.y - hgt * 0.06, w, hgt * 170 / 162);
    ctx.restore();
  } else {
    ctx.fillStyle = a.color; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    rr(ctx, feet.x - hgt * 0.18, head.y + hgt * 0.25, hgt * 0.36, hgt * 0.75, hgt * 0.08); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c98a5c'; ctx.beginPath(); ctx.arc(feet.x, head.y + hgt * 0.14, hgt * 0.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  if (a.held) drawItem2D(ctx, a.held, feet.x, feet.y - hgt * 0.4, Math.min(hgt * 0.17, 70), S);
  if (head.d < 9) tag(ctx, a.name, feet.x, head.y - hgt * 0.08, a.color, Math.max(9, Math.min(15, hgt * 0.07)));
  if (a.working) {
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3;
    const s0 = k.time * 8;
    ctx.beginPath(); ctx.arc(feet.x + hgt * 0.22, head.y, hgt * 0.05, s0, s0 + Math.PI * 1.3); ctx.stroke();
  }
  ctx.restore();
  proj.set(a, { x: feet.x, y: head.y - hgt * 0.15 });
}

// ───────── Clientes en la calle ─────────
function drawCustomers(ctx, c, k) {
  const wins = k.stations.filter((s) => s.kind === 'window');
  const win = wins[wins.length - 1];
  const reg = k.stations.find((s) => s.kind === 'register');
  const people = [
    ...k.callingOrders().slice(0, 6).map((o, i) => ({ o, x: (reg ? reg.x : 6) + 0.5 - i * 0.85, calling: true })),
    ...k.activeOrders().slice(0, 6).map((o, i) => ({ o, x: (win ? win.x : 9) + 0.5 + i * 0.85, calling: false })),
  ].map((p) => ({ ...p, d: Math.hypot(p.x - c.x, YB + 0.8 - c.y) })).sort((p, q) => q.d - p.d);
  for (const { o, x, calling } of people) {
    const bob = Math.sin(k.time * 3 + o.id) * 0.02;
    const feet = billboard(c, x, YB + 0.8, 0);
    const head = billboard(c, x, YB + 0.8, 1.6 + bob);
    if (!feet || !head) continue;
    const hgt = feet.y - head.y;
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.fillStyle = SHIRTS[o.id % SHIRTS.length];
    rr(ctx, feet.x - hgt * 0.2, head.y + hgt * 0.24, hgt * 0.4, hgt * 0.76, hgt * 0.12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c98a5c';
    ctx.beginPath(); ctx.arc(feet.x, head.y + hgt * 0.12, hgt * 0.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = HAIR[o.id % HAIR.length];
    ctx.beginPath(); ctx.arc(feet.x, head.y + hgt * 0.08, hgt * 0.12, Math.PI, 0); ctx.fill();
    if (o.id % 3 === 0) {
      ctx.fillStyle = '#e9c46a';
      ctx.beginPath(); ctx.ellipse(feet.x, head.y + hgt * 0.02, hgt * 0.22, hgt * 0.05, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    const frac = calling ? Math.max(0, o.callLeft / o.callPatience) : Math.max(0, o.left / o.patience);
    const col = frac > 0.5 ? '#2fa84f' : frac > 0.25 ? '#f28c28' : '#d62839';
    const sz = Math.max(9, Math.min(15, hgt * 0.09));
    if (calling) tag(ctx, '¡Quiero ordenar!', feet.x, head.y - hgt * 0.12, '#f28c28', sz);
    else tag(ctx, `#${o.id}`, feet.x, head.y - hgt * 0.12, '#e4007c', sz);
    bar(ctx, feet.x - hgt * 0.15, head.y - hgt * 0.02, hgt * 0.3, Math.max(4, hgt * 0.03), frac, col);
  }
}

// ───────── Manos y lo que cargas ─────────
function drawHands(ctx, k, a, S, look) {
  const skin = look?.skin || '#c98a5c', skinDark = look?.skinDark || '#a86a40', sleeve = look?.sleeve || '#ffffff';
  const walk = a.walking || (a.path && a.path.length) ? Math.sin(k.time * 11) * 8 : 0;
  const work = a.working ? Math.abs(Math.sin(k.time * 16)) * 26 : 0;
  const arm = (x, y, ang) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = sleeve; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    rr(ctx, -34, 0, 68, 200, 24); ctx.fill(); ctx.stroke();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(0, -4, 30, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = skinDark; ctx.beginPath(); ctx.ellipse(-10, -14, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };
  if (a.held) {
    arm(CX - 118, CH - 110 + walk, 0.5);
    arm(CX + 118, CH - 110 - walk, -0.5);
    drawItem2D(ctx, a.held, CX, CH - 150 + walk * 0.5, 120, S);
  } else if (a.working && a.working.kind === 'tabla') {
    // Cuchillo picando
    const y = CH - 120 - work;
    ctx.save(); ctx.translate(CX + 170, y); ctx.rotate(-0.35);
    ctx.fillStyle = '#d7dde8'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-14, -16); ctx.lineTo(-150, 6); ctx.lineTo(-150, 24); ctx.lineTo(-14, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5e3620'; rr(ctx, -16, -20, 54, 34, 9); ctx.fill(); ctx.stroke();
    ctx.restore();
    arm(CX - 220, CH - 60, 0.4);
    arm(CX + 200, y + 20, -0.25);
  } else if (a.working && a.working.kind === 'molcajete') {
    // Tejolote moliendo en círculos
    const tx = CX + 60 + Math.cos(k.time * 9) * 34, ty = CH - 150 + Math.sin(k.time * 9) * 14;
    ctx.fillStyle = '#55555e'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(tx - 20, ty + 30, 26, 44, 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    arm(CX - 230, CH - 60, 0.35);
    arm(tx + 10, ty + 10, -0.2);
  } else {
    arm(CX - 250, CH - 70 + walk - work * 0.3, 0.3);
    arm(CX + 250, CH - 80 - walk - work, -0.35);
  }
}

// ───────── Minimapa (misma fonda vista desde arriba) ─────────
function drawMinimap(ctx, k, a) {
  const s = 9, x0 = CW - W * s - 14, y0 = CH - H * s - 128;
  ctx.fillStyle = 'rgba(13,26,64,.78)'; rr(ctx, x0 - 6, y0 - 6, W * s + 12, H * s + 12, 10); ctx.fill();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const st = k.layout.stationAt(x, y);
      if (st) ctx.fillStyle = st.kind === 'register' ? '#ff5fa8' : st.kind === 'window' ? '#5fd38a' : st.kind === 'crate' ? '#c98b4f' : st.kind === 'plate' ? '#fff' : STATIONS[st.kind] ? '#f2c14e' : '#8a6a4a';
      else if (k.layout.isFloor(x, y)) ctx.fillStyle = '#3a4a78';
      else ctx.fillStyle = '#1a2650';
      ctx.fillRect(x0 + x * s, y0 + y * s, s - 1, s - 1);
    }
  }
  for (const g of k.agents) {
    if (g === a) continue;
    ctx.fillStyle = g.color; ctx.beginPath(); ctx.arc(x0 + g.x * s, y0 + g.y * s, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  const px = x0 + a.x * s, py = y0 + a.y * s, yaw = a.yaw;
  ctx.fillStyle = 'rgba(255,255,255,.25)';
  ctx.beginPath(); ctx.moveTo(px, py); ctx.arc(px, py, 26, yaw - 0.7, yaw + 0.7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}

// ───────── Cuadro completo ─────────
// opts.look: { skin, skinDark, sleeve } de quien controlas. Devuelve lo necesario para elegir con clic.
export function drawFirstPerson(k, ctx, S, opts = {}) {
  const a = k.ctrl;
  const c = makeCam(a, k.time);
  ctx.save();
  ctx.lineJoin = 'round';
  drawRoom(ctx, c, k);

  for (const st of k.stations) {
    for (const [dx, dy] of SIDES) {
      if (!k.layout.isFloor(st.x + dx, st.y + dy)) continue;
      const x0 = dx > 0 ? st.x + 1 : dx < 0 ? st.x - 0.22 : st.x, x1 = dx > 0 ? st.x + 1.22 : dx < 0 ? st.x : st.x + 1;
      const y0 = dy > 0 ? st.y + 1 : dy < 0 ? st.y - 0.22 : st.y, y1 = dy > 0 ? st.y + 1.22 : dy < 0 ? st.y : st.y + 1;
      const p = projPoly(c, [[x0, y0, 0.001], [x1, y0, 0.001], [x1, y1, 0.001], [x0, y1, 0.001]]);
      if (p) fillPoly(ctx, p, 'rgba(70,30,10,.22)');
    }
  }
  const focus = k.focusStation(a);
  // Un letrero por tipo de estación: el de la más cercana que tengas enfrente.
  const signed = new Map();
  for (const st of k.stations) {
    if (!SIGN[st.kind]) continue;
    const ahead = (st.x + 0.5 - c.x) * c.cos + (st.y + 0.5 - c.y) * c.sin;
    if (ahead < 0.5) continue;
    const d = Math.hypot(st.x + 0.5 - c.x, st.y + 0.5 - c.y);
    if (!signed.has(st.kind) || d < signed.get(st.kind).d) signed.set(st.kind, { st, d });
  }
  k._signed = new Set([...signed.values()].map((v) => v.st));
  const picks = [];
  const proj = new Map();
  const things = [];
  for (const st of k.stations) {
    const d = Math.hypot(st.x + 0.5 - c.x, st.y + 0.5 - c.y);
    // Detrás de la cámara (con margen) no se dibuja.
    const ahead = (st.x + 0.5 - c.x) * c.cos + (st.y + 0.5 - c.y) * c.sin;
    if (ahead < -1) continue;
    things.push({ d, draw: () => drawStation(ctx, c, k, st, S, st === focus || st === a.pathTarget, picks) });
  }
  for (const g of k.agents) {
    if (g === a) continue;
    things.push({ d: Math.hypot(g.x - c.x, g.y - c.y) - 0.3, draw: () => drawAgent(ctx, c, k, g, S, proj) });
  }
  things.sort((p, q) => q.d - p.d);
  for (const t of things) t.draw();

  // Textos flotantes de la cocina (¡Listo!, ¡Va!, avisos).
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of k.fx) {
    const b = billboard(c, f.x, (f.y0 ?? f.y) + 0.5, 1.35 + (1.4 - f.life) * 0.45);
    if (!b) continue;
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.font = `900 ${Math.max(13, Math.min(26, b.s * 0.2))}px Nunito, system-ui, sans-serif`;
    ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.strokeText(f.text, b.x, b.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, b.x, b.y);
    ctx.globalAlpha = 1;
  }

  hud(ctx, k, a, S, opts, focus, CX, CY);
  ctx.restore();
  k.fpProj = proj;
  return { picks };
}

// Lo que va encima de la vista en primera persona (clásica o 3D): manos, mira, acción, ayuda y minimapa.
function hud(ctx, k, a, S, opts, focus, AX, AY) {
  const vig = ctx.createRadialGradient(CX, CH * 0.5, CH * 0.45, CX, CH * 0.5, CW * 0.72);
  vig.addColorStop(0, 'rgba(13,26,64,0)'); vig.addColorStop(1, 'rgba(13,26,64,.28)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, CW, CH);
  if (!opts.hands3d) drawHands(ctx, k, a, S, opts.look);

  // Mira y lo que tienes enfrente
  // Mira: un punto; se vuelve aro amarillo cuando tienes algo que hacer enfrente.
  ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  if (focus) {
    const pr = 9 + Math.sin(k.time * 6) * 1.2;
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(13,26,64,.7)'; ctx.beginPath(); ctx.arc(AX, AY, pr, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(AX, AY, pr, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = focus ? '#f2c14e' : 'rgba(255,255,255,.85)'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(AX, AY, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (focus) {
    ctx.font = '900 16px Nunito, system-ui, sans-serif';
    const txt = `${opts.locked ? 'Clic' : 'E'}  ·  ${actionLabel(k, a, focus)}`;
    const w = ctx.measureText(txt).width + 30;
    ctx.fillStyle = 'rgba(13,26,64,.88)';
    rr(ctx, CX - w / 2, CH - 78, w, 32, 16); ctx.fill();
    ctx.fillStyle = '#f2c14e'; ctx.fillText(txt, CX, CH - 61);
  }
  if (opts.hint) {
    ctx.font = '800 12px Nunito, system-ui, sans-serif';
    const w = ctx.measureText(opts.hint).width + 24;
    ctx.fillStyle = 'rgba(13,26,64,.6)';
    rr(ctx, CX - w / 2, 12, w, 24, 12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(opts.hint, CX, 24);
  }
  drawMinimap(ctx, k, a);
}

// Primera persona sobre la fonda en 3D (Three.js dibuja el mundo; aquí van letreros, barras y el HUD).
// view: lo que devuelve createKitchen3D (project, TOP). La mira queda al centro del lienzo.
export const FP3D_AIM = { x: CX, y: CH / 2 };
export function drawFirstPersonOver3D(k, ctx, S, view, opts = {}) {
  const a = k.ctrl;
  const P = view.project, T = view.TOP;
  ctx.clearRect(0, 0, CW, CH);
  ctx.save();
  ctx.lineJoin = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const ex = a.x, ey = a.y;
  // Tamaño del letrero según la distancia (cerca más grande).
  const sz = (d) => Math.max(9, Math.min(15, 22 / Math.max(1, d)));
  const focus = k.focusStation(a);
  for (const st of k.stations) {
    const cx = st.x + 0.5, cz = st.y + 0.5, d = Math.hypot(cx - ex, cz - ey);
    if (d > 7.5) continue;
    if (st.kind === 'crate' && (d < 4 || st === focus)) {
      const p = P(cx, T + 0.95, cz);
      if (!p.behind) { const n = k.portions(st.ing); tag(ctx, n === 0 ? 'AGOTADO' : `${INGREDIENTS[st.ing].n} ×${n}`, p.x, p.y, n === 0 ? '#d62839' : n < 5 ? '#f28c28' : INK, sz(d)); }
    } else if (st.kind === 'plate' && st.order) {
      const o = st.order, p = P(cx, T + 0.85, cz);
      if (!p.behind) {
        const frac = Math.max(0, o.left / o.patience), w = 60 / Math.max(1, d * 0.6);
        bar(ctx, p.x - w / 2, p.y + 10, w, Math.max(5, w / 7), frac, frac > 0.5 ? '#2fa84f' : frac > 0.25 ? '#f28c28' : '#d62839');
        tag(ctx, `#${o.id}`, p.x, p.y - 4, o.comps.every((c) => c.filled) ? '#2fa84f' : '#e4007c', sz(d));
      }
    } else if (st.kind === 'register' && !a.isBot && k.callingOrders().length) {
      const p = P(cx, T + 0.8, cz);
      if (!p.behind) tag(ctx, `¡${k.callingOrders().length} por ordenar!`, p.x, p.y, '#d62839', sz(d));
    }
    if (st.item && !st.item.plate) {
      const proc = k.stationProc(st.kind);
      if (proc && (k.canProcess(st.item, proc) || st.item.hot === proc)) {
        const Pr = PROCESSES[proc];
        let frac, col;
        if (st.item.hot === proc) { frac = st.item.over / Pr.burn; col = frac > 0.6 ? '#d62839' : '#f28c28'; } else { frac = st.item.prog / Pr.t; col = '#2fa84f'; }
        const p = P(cx, T + 0.8, cz);
        if (!p.behind) { const w = 64 / Math.max(1, d * 0.6); bar(ctx, p.x - w / 2, p.y, w, Math.max(5, w / 6), frac, col); }
      }
    }
  }
  // Compañeros: nombre y si están trabajando.
  const proj = new Map();
  for (const g of k.agents) {
    if (g === a) continue;
    const d = Math.hypot(g.x - ex, g.y - ey);
    const head = P(g.x, 1.75, g.y);
    if (head.behind) continue;
    if (d < 10) tag(ctx, g.name, head.x, head.y, g.color, sz(d));
    if (g.working) { ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; const s0 = k.time * 8; ctx.beginPath(); ctx.arc(head.x + 26, head.y, 6, s0, s0 + Math.PI * 1.3); ctx.stroke(); }
    proj.set(g, { x: head.x, y: head.y - 12 });
  }
  k.fpProj = proj;
  // Clientes: lo que quieren y su paciencia.
  const custProj = new Map();
  for (const { o, x, calling } of k.custPos3d || []) {
    const p = P(x, 1.4, H + 0.55);
    if (p.behind) continue;
    const d = Math.hypot(x - ex, H + 0.55 - ey);
    custProj.set(o, { x: p.x, y: p.y - 18 });
    const frac = calling ? Math.max(0, o.callLeft / o.callPatience) : Math.max(0, o.left / o.patience);
    tag(ctx, calling ? '¡Quiero ordenar!' : `#${o.id}`, p.x, p.y, calling ? '#f28c28' : '#e4007c', sz(d));
    const w = 50 / Math.max(1, d * 0.5);
    bar(ctx, p.x - w / 2, p.y + 12, w, Math.max(4, w / 8), frac, frac > 0.5 ? '#2fa84f' : frac > 0.25 ? '#f28c28' : '#d62839');
  }
  k.custProj3d = custProj;
  // Textos que flotan (¡Listo!, avisos).
  for (const f of k.fx) {
    const p = P(f.x, T + 0.5 + (1.4 - f.life) * 0.45, (f.y0 ?? f.y));
    if (p.behind) continue;
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.font = '900 18px Nunito, system-ui, sans-serif';
    ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.strokeText(f.text, p.x, p.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, p.x, p.y);
    ctx.globalAlpha = 1;
  }
  hud(ctx, k, a, S, { ...opts, hands3d: true }, focus, FP3D_AIM.x, FP3D_AIM.y);
  ctx.restore();
  return { pick3d: true };
}

// Centro de la mira en el lienzo lógico (con el mouse capturado se apunta con ella).
export const FP_AIM = { x: CX, y: CY };

// Estación bajo un punto del lienzo lógico (la más cercana dibujada encima).
export function pickStation(view, lx, ly) {
  if (!view) return null;
  const inside = (pts) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > ly) !== (yj > ly) && lx < ((xj - xi) * (ly - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  for (let i = view.picks.length - 1; i >= 0; i--) if (view.picks[i].faces.some(inside)) return view.picks[i].st;
  return null;
}
