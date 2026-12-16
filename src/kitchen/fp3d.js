// Vista en primera persona de la cocina: la misma fonda (mismas estaciones, mismo orden) vista
// desde los ojos de quien controlas. Es un 3D sencillo en canvas 2D: polígonos proyectados con
// recorte en el plano cercano, ordenados de atrás hacia adelante, y figuras de frente (billboards)
// para cocineros, insumos y clientes. La simulación sigue siendo la de kitchen.js.
import { W, H } from './layout.js';
import { INGREDIENTS, PROCESSES, STATIONS } from '../data/ingredients.js';
import { blit } from './sprites.js';
import { VIEW } from './render.js';

const INK = '#0d1a40';
const { CW, CH } = VIEW;
const F = 560; // distancia focal en px lógicos (≈ 85° de campo horizontal)
const CX = CW / 2, CY = CH * 0.47;
const EYE = 1.58, PITCH = 0.2, NEAR = 0.06;
const TOP = 0.95; // altura de las barras
const WALL = 3.1;
const YB = H - 1; // cara interior del muro sur (el del ventanal)

const TOPC = { register: '#ff5fa8', counter: '#e8c49a', plate: '#f3e0c2', crate: '#c98b4f', window: '#5fd38a', trash: '#8d97ab',
  tabla: '#e8c49a', molcajete: '#e8c49a', comal: '#3a3a44', olla: '#3a3a44', freidora: '#c9d2e3', horno: '#b5533a' };
const FRONT = { register: '#a3005a', counter: '#b77a45', plate: '#b77a45', crate: '#9c6233', window: '#1f7a3a', trash: '#5b6278',
  tabla: '#b77a45', molcajete: '#b77a45', comal: '#23262f', olla: '#23262f', freidora: '#8d97ab', horno: '#7a3a20' };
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
  return { x: a.x, y: a.y, z: EYE + bob, yaw, cos: Math.cos(yaw), sin: Math.sin(yaw), cp: Math.cos(PITCH), sp: Math.sin(PITCH) };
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

// Imagen pegada a una cara plana (transformación afín con tres esquinas ya proyectadas).
function decal(ctx, img, p0, p1, p3, clip) {
  if (!img || !img.complete || !img.naturalWidth) return;
  const S = 96;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(clip[0][0], clip[0][1]); for (const q of clip.slice(1)) ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.clip();
  ctx.transform((p1[0] - p0[0]) / S, (p1[1] - p0[1]) / S, (p3[0] - p0[0]) / S, (p3[1] - p0[1]) / S, p0[0], p0[1]);
  blit(ctx, img, 0, 0, S, S);
  ctx.restore();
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
function stationLabel(k, st) {
  if (st.kind === 'crate') return INGREDIENTS[st.ing].n;
  if (st.kind === 'plate') return st.order ? `Plato #${st.order.id} · ${st.order.dish.n}` : 'Plato sin comanda';
  if (st.kind === 'register') return 'Comandero';
  if (st.kind === 'window') return 'Ventanilla';
  if (st.kind === 'trash') return 'Basura';
  if (st.kind === 'counter') return 'Barra';
  return STATIONS[st.kind]?.n || st.kind;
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
  for (const sd of sides) {
    if ((c.x - sd.cx) * sd.n[0] + (c.y - sd.cy) * sd.n[1] <= 0) continue;
    if (!k.layout.isFloor(st.x + sd.n[0], st.y + sd.n[1])) continue; // cara pegada a otra barra o al muro
    const p = projPoly(c, sd.pts);
    if (p) { fillPoly(ctx, p, shade(front, sd.n[0] ? 0.82 : 1), INK, 1.5); faces.push(p); }
  }
  // Cubierta con el dibujo de la estación (orientado hacia quien mira)
  const tp = projPoly(c, [[x0, y0, top], [x1, y0, top], [x1, y1, top], [x0, y1, top]]);
  if (tp) {
    fillPoly(ctx, tp, TOPC[st.kind] || '#e8c49a', INK, 1.5);
    faces.push(tp);
    const img = S && (S.st[st.kind] || null);
    if (img && st.kind !== 'counter') {
      const q = Math.round(c.yaw / (Math.PI / 2));
      const fx = Math.round(Math.cos(q * Math.PI / 2)), fy = Math.round(Math.sin(q * Math.PI / 2));
      const rx = -fy, ry = fx;
      const mx = st.x + 0.5, my = st.y + 0.5;
      const corner = (u, v) => [mx + (u - 0.5) * rx * 0.96 + (0.5 - v) * fx * 0.96, my + (u - 0.5) * ry * 0.96 + (0.5 - v) * fy * 0.96, top + 0.002];
      const pc = [corner(0, 0), corner(1, 0), corner(0, 1)].map((w) => toCam(c, ...w));
      if (pc.every((p) => p[1] > NEAR * 2)) decal(ctx, img, toScreen(pc[0]), toScreen(pc[1]), toScreen(pc[2]), tp);
    }
    if (focused) fillPoly(ctx, tp, 'rgba(242,193,78,.25)', '#f2c14e', 4);
  }
  if (faces.length) picks.push({ st, faces });

  // Lo que hay encima, de frente a la cámara.
  const mx = st.x + 0.5, my = st.y + 0.5;
  if (st.kind === 'crate') {
    const b = billboard(c, mx, my, top + 0.3);
    if (b) {
      const s = b.s * 0.5;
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
      const s = b.s * 0.34 * pulse;
      ctx.fillStyle = n ? '#f2c14e' : '#d8c27a'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, b.y, s * 0.6, Math.PI, 0); ctx.lineTo(b.x + s * 0.7, b.y + s * 0.1); ctx.lineTo(b.x - s * 0.7, b.y + s * 0.1); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (n) tag(ctx, `${n} esperando`, b.x, b.y - s * 1.1, '#d62839', Math.max(10, Math.min(16, b.s * 0.12)));
    }
  } else if (st.kind === 'plate') {
    drawPlate(ctx, c, k, st, S, mx, my, top);
  }
  if (st.item) drawItemAt(ctx, c, k, st.item, mx, my, top + 0.22, 0.42, S);
  if (st.item && !st.item.plate) {
    const proc = k.stationProc(st.kind);
    if (proc && (k.canProcess(st.item, proc) || st.item.hot === proc)) {
      const P = PROCESSES[proc];
      const hot = st.item.hot === proc;
      const frac = hot ? st.item.over / P.burn : st.item.prog / P.t;
      const b = billboard(c, mx, my, top + 0.62);
      if (b) {
        const w = b.s * 0.6;
        bar(ctx, b.x - w / 2, b.y, w, Math.max(5, b.s * 0.07), frac, hot ? (frac > 0.6 ? '#d62839' : '#f28c28') : '#2fa84f');
        if (hot && Math.sin(k.time * 14) > 0) tag(ctx, '¡Sácalo!', b.x, b.y - b.s * 0.12, '#d62839', Math.max(10, Math.min(16, b.s * 0.12)));
      }
    }
  }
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
    const w = t.s * 0.6;
    bar(ctx, t.x - w / 2, t.y, w, Math.max(5, t.s * 0.07), frac, frac > 0.5 ? '#2fa84f' : frac > 0.25 ? '#f28c28' : '#d62839');
    tag(ctx, `#${o.id}`, t.x, t.y - t.s * 0.1, '#e4007c', Math.max(10, Math.min(18, t.s * 0.14)));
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
  drawItem2D(ctx, it, b.x, b.y, b.s * size, S);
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
  if (!feet || !head) return;
  const hgt = feet.y - head.y;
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
  if (a.held) drawItem2D(ctx, a.held, feet.x, feet.y - hgt * 0.5, hgt * 0.24, S);
  if (head.d < 9) tag(ctx, a.name, feet.x, head.y - hgt * 0.08, a.color, Math.max(9, Math.min(15, hgt * 0.07)));
  if (a.working) {
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3;
    const s0 = k.time * 8;
    ctx.beginPath(); ctx.arc(feet.x + hgt * 0.22, head.y, hgt * 0.05, s0, s0 + Math.PI * 1.3); ctx.stroke();
  }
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

  const focus = k.focusStation(a);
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

  drawHands(ctx, k, a, S, opts.look);

  // Mira y lo que tienes enfrente
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(CX, CY, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (focus) {
    ctx.font = '900 16px Nunito, system-ui, sans-serif';
    const txt = `E  ·  ${stationLabel(k, focus)}`;
    const w = ctx.measureText(txt).width + 30;
    ctx.fillStyle = 'rgba(13,26,64,.88)';
    rr(ctx, CX - w / 2, CY + 26, w, 32, 16); ctx.fill();
    ctx.fillStyle = '#f2c14e'; ctx.fillText(txt, CX, CY + 43);
  }
  if (opts.hint) {
    ctx.font = '800 12px Nunito, system-ui, sans-serif';
    const w = ctx.measureText(opts.hint).width + 24;
    ctx.fillStyle = 'rgba(13,26,64,.6)';
    rr(ctx, CX - w / 2, CH - 34, w, 24, 12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(opts.hint, CX, CH - 22);
  }
  drawMinimap(ctx, k, a);
  ctx.restore();
  k.fpProj = proj;
  return { picks };
}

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
