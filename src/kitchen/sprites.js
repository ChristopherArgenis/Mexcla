// Sprites de la cocina: el arte SVG del juego convertido en imágenes para dibujarlo en el canvas.
// Sólo se usa en el navegador (la simulación de kitchen.js no depende de esto).
import { ingSvg, reliefFilter } from '../ui/art.js';
import { INGREDIENTS } from '../data/ingredients.js';
import { realDishSvg } from '../ui/dishes.js';

const INK = '#0d1a40';
const P = (d, f = 'none', extra = '') => `<path d="${d}" fill="${f}"${extra}/>`;
const C = (cx, cy, r, f = 'none', extra = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}"${extra}/>`;
const E = (cx, cy, rx, ry, f = 'none', extra = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}"${extra}/>`;
const R = (x, y, w, h, rx, f, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"${extra}/>`;

let SID = 0;
const wrap = (inner, sw = 2) => {
  const f = `sf${(++SID).toString(36)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 48 48" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"><defs>${reliefFilter(f, 1.3)}</defs><g filter="url(#${f})">${inner}</g></svg>`;
};

// Base de barra de madera y base de estufa (sobre ellas va cada estación).
const wood = R(1.5, 1.5, 45, 45, 5, '#d9a066') + P('M2 16h44M2 32h44', 'none', ' stroke="#b98048" stroke-width="1.4"') + R(1.5, 1.5, 45, 45, 5, 'none');
const steel = R(1.5, 1.5, 45, 45, 5, '#c9d2e3') + P('M5 6h38', 'none', ' stroke="#fff" stroke-width="2" opacity=".7"') + R(1.5, 1.5, 45, 45, 5, 'none');
const flames = (y = 40) => P(`M14 ${y}c-2-4 2-6 2-9 2 3 4 5 2 9zM22 ${y}c-2-5 2-8 2-11 2 4 5 6 2 11zM30 ${y}c-2-4 2-6 2-9 2 3 4 5 2 9z`, '#f28c28', ' stroke-width="1.4"') +
  P(`M16 ${y}c-1-2 0-3 0-4 1 1 2 2 0 4zM24 ${y}c-1-3 0-4 0-6 1 2 2 3 0 6zM32 ${y}c-1-2 0-3 0-4 1 1 2 2 0 4z`, '#ffd96b', ' stroke="none"');

const ART = {
  counter: wood,
  plate: wood,
  crate: R(1.5, 1.5, 45, 45, 5, '#c98b4f') + P('M2 12h44M2 36h44M10 2v44M38 2v44', 'none', ' stroke="#9c6233" stroke-width="1.6"') + R(1.5, 1.5, 45, 45, 5, 'none') +
    C(24, 24, 15, '#fff6e6', ' stroke-width="1.6"'),
  tabla: wood + R(7, 11, 30, 24, 5, '#f0d3a2') + C(33, 15, 1.6, '#b98048', ' stroke="none"') +
    P('M14 30l14-14 3 3-14 14z', '#e9edf6') + P('M28 16l5-5 3 3-5 5z', '#3a2418'),
  molcajete: wood + E(24, 30, 15, 9, '#6b6f7a') + E(24, 25, 15, 7, '#8d929e') + E(24, 25, 11, 4.5, '#4a4e58') +
    P('M13 36l-3 6M35 36l3 6M24 39v5', 'none', ' stroke-width="2.4"') + P('M28 22l8-12', 'none', ' stroke="#6b6f7a" stroke-width="5"') + P('M28 22l8-12', 'none', ' stroke-width="1.4"'),
  comal: R(1.5, 1.5, 45, 45, 5, '#3a3f4f') + flames(44) + E(24, 24, 18, 12, '#22252e') + E(24, 23, 13, 8, '#2f333d', ' stroke-width="1.2"') +
    P('M15 20c4-2 8-2 12 0', 'none', ' stroke="#5c6170" stroke-width="1.4"'),
  olla: R(1.5, 1.5, 45, 45, 5, '#3a3f4f') + flames(45) + P('M10 20c0 14 4 20 14 20s14-6 14-20z', '#b5562a') + E(24, 20, 14, 4, '#d6703f') +
    P('M8 21h4M36 21h4', 'none', ' stroke-width="3"') + P('M18 12c0-3 3-3 3-6M27 12c0-3 3-3 3-6', 'none', ' stroke="#fff" stroke-width="1.8" opacity=".9"'),
  freidora: steel + R(8, 12, 32, 26, 4, '#8d97ab') + R(11, 15, 26, 20, 3, '#f2c14e') +
    P('M14 22c3-2 5 2 8 0s5 2 8 0 4 1 5 0', 'none', ' stroke="#fff3c4" stroke-width="1.6"') + P('M24 12V5h10', 'none', ' stroke-width="2.6"'),
  horno: R(1.5, 1.5, 45, 45, 5, '#9b4a2a') + P('M6 42V24a18 16 0 0 1 36 0v18z', '#c8633a') +
    P('M10 28h28M8 35h32M18 18v10M30 18v10M14 28v7M24 28v7M34 28v7', 'none', ' stroke="#9b4a2a" stroke-width="1.2"') +
    P('M15 42v-8a9 8 0 0 1 18 0v8z', '#22252e') + flames(42),
  window: R(1.5, 1.5, 45, 45, 5, '#2fa84f') + P('M2 40h44', 'none', ' stroke="#1f7a3a" stroke-width="2"') +
    P('M10 32a14 14 0 0 1 28 0z', '#f2c14e') + R(7, 32, 34, 4, 2, '#e0a92e') + C(24, 16, 2.6, '#f2c14e') + P('M17 24c1-3 3-5 6-5', 'none', ' stroke="#fff" stroke-width="1.8"'),
  // Comandero: atril con libreta de comandas y campana.
  register: R(1.5, 1.5, 45, 45, 5, '#e4007c') + R(7, 7, 22, 30, 3, '#fffdf7') + P('M11 14h14M11 19h14M11 24h10M11 29h12', 'none', ' stroke="#9fb4e0" stroke-width="1.6"') +
    R(14, 4, 8, 5, 2, '#f2c14e') + P('M31 34a7 7 0 0 1 14 0z', '#f2c14e') + R(30, 34, 16, 3, 1.5, '#e0a92e') + C(38, 25, 1.8, '#f2c14e'),
  trash: R(1.5, 1.5, 45, 45, 5, '#7a8199') + P('M13 14h22l-2 28H15z', '#aab2c8') + R(10, 10, 28, 5, 2, '#8d97ab') + P('M20 10V7h8v3M19 20l1 16M24 20v16M29 20l-1 16', 'none'),
  wall: R(0, 0, 48, 48, 0, '#fbf6ea', ' stroke="none"') + R(1, 1, 46, 46, 2, 'none', ' stroke="#9fb4e0" stroke-width="1.2"') +
    P('M24 8c4 6 4 10 0 16-4-6-4-10 0-16zM24 40c4-6 4-10 0-16-4 6-4 10 0 16zM8 24c6-4 10-4 16 0-6 4-10 4-16 0zM40 24c-6-4-10-4-16 0 6 4 10 4 16 0z', '#1f3c88', ' stroke="none"') +
    C(24, 24, 3.4, '#f2c14e', ' stroke="none"') + P('M2 2l6 6M46 2l-6 6M2 46l6-6M46 46l-6-6', 'none', ' stroke="#1f3c88" stroke-width="2"'),
  smoke: C(18, 26, 8, '#5c6170') + C(28, 22, 9, '#5c6170') + C(24, 30, 8, '#4a4e58'),
  phone: R(16, 8, 16, 30, 4, '#22252e') + R(19, 12, 10, 20, 1, '#7fb2ff', ' stroke="none"'),
};

export function toImg(svg) {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return img;
}

export function loadSprites(dishes = []) {
  const out = { st: {}, ing: {}, dish: {} };
  for (const n of dishes) out.dish[n] = toImg(realDishSvg(n, 160));
  for (const [k, v] of Object.entries(ART)) out.st[k] = toImg(wrap(v));
  for (const id of Object.keys(INGREDIENTS)) {
    out.ing[id] = toImg(ingSvg(id, 64).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'));
  }
  return out;
}

// Los SVG (con relieve, degradados y filtros) son caros: el navegador los vuelve a
// rasterizar cada vez que cambia su tamaño en pantalla. Cada imagen se pasa una sola vez
// a un mapa de bits por tamaño (redondeado) y en cada cuadro sólo se copia ese mapa.
const RASTER = new WeakMap();
const STEP = 4; // px de pantalla: los tamaños que rebotan comparten mapa
function raster(img, w, h, scale) {
  const pw = Math.max(STEP, Math.ceil((w * scale) / STEP) * STEP);
  const ph = Math.max(STEP, Math.ceil((h * scale) / STEP) * STEP);
  let bySize = RASTER.get(img);
  if (!bySize) RASTER.set(img, (bySize = new Map()));
  const key = `${pw}x${ph}`;
  let c = bySize.get(key);
  if (!c) {
    if (bySize.size > 24) bySize.clear();
    c = document.createElement('canvas');
    c.width = pw;
    c.height = ph;
    c.getContext('2d').drawImage(img, 0, 0, pw, ph);
    bySize.set(key, c);
  }
  return c;
}

// Copia rasterizada a un tamaño fijo, para dibujarla con transformaciones arbitrarias (texturas 3D).
export function rasterOf(img, size) {
  if (!img || !img.complete || !img.naturalWidth) return null;
  return raster(img, size, size, 1);
}

// Dibuja una imagen sólo si ya terminó de cargar (los data URI cargan casi al instante).
export function blit(ctx, img, x, y, w, h = w) {
  if (!img || !img.complete || !img.naturalWidth || w <= 0 || h <= 0) return;
  const t = ctx.getTransform();
  const scale = Math.hypot(t.a, t.b) || 1;
  ctx.drawImage(raster(img, w, h, scale), x, y, w, h);
}

// Estación en SVG para la interfaz HTML (comandas).
export const stationSvg = (kind, size = 18) => wrap(ART[kind] || ART.counter).replace('width="96" height="96"', `width="${size}" height="${size}"`);
