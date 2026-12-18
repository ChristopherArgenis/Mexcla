// Platillos con aspecto real: vista 3/4 desde arriba, con volumen, brillos y guarniciones de verdad.
// Cada platillo del juego se arma con un "tipo" (tacos, caldo, enchiladas, pescado…) y sus colores.
// Se dibuja en un lienzo de 160 × 160 y se recorta a 160 × 110 para encajar donde ya iba el arte.
const INK = '#0d1a40';
let UID = 0;

// ───────── Piezas ─────────
const P = (d, f = 'none', x = '') => `<path d="${d}" fill="${f}"${x}/>`;
const C = (cx, cy, r, f = 'none', x = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}"${x}/>`;
const E = (cx, cy, rx, ry, f = 'none', x = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}"${x}/>`;
const R = (x, y, w, h, r, f, xx = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"${xx}/>`;
const S = (c, w) => ` stroke="${c}" stroke-width="${w}"`;
const NS = ' stroke="none"';
const rad = (id, a, b, c) => `<radialGradient id="${id}" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="${a}"/><stop offset=".65" stop-color="${b}"/><stop offset="1" stop-color="${c || b}"/></radialGradient>`;
// Pseudoazar estable por platillo: la misma receta siempre se ve igual.
const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const hash = (t) => [...t].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
const scatter = (r, n, cx, cy, rx, ry) => Array.from({ length: n }, () => { const a = r() * Math.PI * 2, d = Math.sqrt(r()); return [cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d]; });

const shadow = (rx = 66) => E(80, 134, rx, 7, INK, ' opacity=".14" stroke="none"');
// Plato de talavera blanco con filete azul.
const plate = (inner = '#f7f3ea') => shadow() + E(80, 84, 72, 54, '#fff', S(INK, 3)) +
  E(80, 84, 64, 47, 'none', ' stroke="#1f4fa8" stroke-width="4" stroke-dasharray="2 7" stroke-linecap="round"') + E(80, 84, 57, 41, inner, S('#d8d2c2', 1.5));
// Plato de barro (para lo más rústico).
const clayPlate = () => shadow() + E(80, 84, 72, 54, '#b5562a', S(INK, 3)) + E(80, 82, 62, 45, '#d6703f', S('#8a3d1c', 1.5)) + E(80, 84, 56, 40, '#c8623a', NS);
// Hoja de plátano.
const leaf = () => shadow(70) + P('M6 88C14 52 58 32 104 36c28 3 48 18 50 40-6 30-50 52-94 50C30 124 2 112 6 88z', '#3f8a3a', S(INK, 3)) +
  P('M14 92C50 76 104 66 150 72', 'none', S('#2a6a2a', 2)) + P('M30 64l16 18M60 50l12 24M96 44l4 26M124 52l-6 20M40 112l16-24M82 118l6-30M118 108l-2-28', 'none', S('#5fae4a', 1.4));

const lime = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${P('M-13 0a13 13 0 0 1 26 0z', '#7cb342', S(INK, 2))}${P('M-9 0a9 9 0 0 1 18 0z', '#dcedc8', NS)}${P('M0 0v-8M-6-5l6 5 6-5', 'none', S('#9ccc65', 1))}</g>`;
const cil = (pts) => pts.map(([x, y]) => P(`M${x} ${y}c2-4 6-4 7 0-2 3-5 3-7 0z`, '#3f9b3a', S('#1f6b1f', 0.7))).join('');
const onion = (pts, col = '#fff') => pts.map(([x, y]) => R(x - 2, y - 2, 4, 4, 1, col, S('#c9c2b0', 0.6))).join('');
const onionRings = (pts, col = '#e05aa8') => pts.map(([x, y]) => E(x, y, 6, 3.4, 'none', S(col, 2.2))).join('');
const crema = (d) => P(d, 'none', S('#fffdf3', 4) + ' stroke-linecap="round"');
const queso = (pts) => pts.map(([x, y]) => R(x - 2.5, y - 2, 5, 4, 1.4, '#fffbe9', S('#d9cfae', 0.6))).join('');
const sesame = (pts) => pts.map(([x, y], i) => E(x, y, 2.2, 1.1, '#f6e3b6', ` transform="rotate(${(i * 47) % 180} ${x} ${y})"` + S('#c9b07a', 0.5))).join('');
const seedsOf = (pts, col, r = 2.4) => pts.map(([x, y]) => C(x, y, r, col, S('#0d1a40', 0.4))).join('');
const radish = (pts) => pts.map(([x, y]) => C(x, y, 5.5, '#fff', S('#c2185b', 2.2))).join('');
const lettuce = (x, y, n = 6, col = '#8bc34a') => Array.from({ length: n }, (_, i) => P(`M${x + i * 5} ${y + (i % 2) * 4}q6 -5 12 ${(i % 3) * 2}`, 'none', S(col, 2.6) + ' stroke-linecap="round"')).join('');
const shine = (d, o = 0.45) => P(d, 'none', ` stroke="#fff" stroke-opacity="${o}" stroke-width="4" stroke-linecap="round"`);
const rice = (x, y, id) => `<defs>${rad(id, '#f6be7a', '#d7843f')}</defs>` +
  P(`M${x - 28} ${y + 4}c0-14 12-22 27-21 14 1 25 9 25 20-1 12-13 18-26 17-14-1-26-6-26-16z`, `url(#${id})`, S('#b5652a', 1.5)) +
  P(Array.from({ length: 9 }, (_, i) => `M${x - 20 + (i % 3) * 13 + (i % 2) * 3} ${y - 6 + Math.floor(i / 3) * 7}l3 ${i % 2 ? 1 : -1}`).join(''), 'none', S('#fbe0b4', 2) + ' stroke-linecap="round"') +
  C(x - 6, y, 2, '#6fae3a', NS) + C(x + 8, y + 4, 2, '#6fae3a', NS) + R(x + 2, y - 6, 3.5, 3.5, 1, '#ef6c1f', NS);
const beans = (x, y, id) => `<defs>${rad(id, '#7a4a3a', '#4a2a22', '#2e1914')}</defs>` +
  P(`M${x - 24} ${y + 2}c0-12 10-18 24-18s24 6 24 18-10 15-24 15-24-4-24-15z`, `url(#${id})`, S('#2a140e', 1.5)) + shine(`M${x - 12} ${y - 8}c6-3 14-3 20 0`, 0.3) + queso([[x - 6, y - 2], [x + 6, y + 2], [x, y + 6]]);
const tortillas = (x, y) => [0, 1, 2].map((i) => E(x, y - i * 3, 22, 11, i === 2 ? '#f6e1ae' : '#e9c98a', S(INK, 1.6))).join('') + C(x - 6, y - 7, 1.4, '#c99a52', NS) + C(x + 8, y - 5, 1.2, '#c99a52', NS);
const meatChunks = (pts, col, dark) => pts.map(([x, y], i) => R(x - 5, y - 4, 10, 8, 3, col, S(dark, 0.9) + ` transform="rotate(${(i * 37) % 60 - 30} ${x} ${y})"`)).join('');
const shreds = (r, cx, cy, rx, ry, col, dark, n = 26) => scatter(r, n, cx, cy, rx, ry).map(([x, y]) => {
  const a = r() * 3.1, l = 6 + r() * 7;
  return P(`M${(x - Math.cos(a) * l / 2).toFixed(1)} ${(y - Math.sin(a) * l / 2).toFixed(1)}l${(Math.cos(a) * l).toFixed(1)} ${(Math.sin(a) * l).toFixed(1)}`, 'none', S(r() < 0.35 ? dark : col, 3.2) + ' stroke-linecap="round"');
}).join('');

// ───────── Tipos de platillo ─────────
const T = {};

// Tacos: tortilla doblada vista de frente con su relleno y guarnición.
const taco = (x, y, o, s = 1) => {
  const shell = { maiz: '#f3dca3', harina: '#f8efdc', dorado: '#e8b24a', roja: '#c2452a' }[o.shell || 'maiz'];
  const ch = (o.chunk || o.fill);
  let top = '';
  if (o.pina) top += R(-11, -10, 5, 5, 1, '#ffd34d', S('#c99a12', 0.8)) + R(4, -9, 5, 5, 1, '#ffd34d', S('#c99a12', 0.8));
  if (o.col) top += P('M-16-6q8-6 16-2M-6-9q8-4 18 0', 'none', S(o.col, 2.4) + ' stroke-linecap="round"');
  if (o.crema) top += crema('M-14-6q7 4 14 0t14 0');
  if (o.queso) top += queso([[-8, -9], [6, -10], [-1, -7]]);
  if (o.cil !== false) top += onion([[-14, -8], [0, -11], [12, -8]]) + C(-8, -12, 2, '#3f9b3a', NS) + C(6, -13, 2, '#3f9b3a', NS) + C(-2, -8, 1.8, '#3f9b3a', NS);
  return `<g transform="translate(${x} ${y}) scale(${s})">` +
    P('M-26 10c0-22 52-22 52 0z', shell, S(INK, 2)) + P('M-22 6c4-10 40-10 44 0', o.fill) +
    meatChunks([[-14, -1], [-1, -4], [12, -1]], ch, o.dark || '#5a1d12') + top +
    P('M-26 10c8 6 44 6 52 0', 'none', S(o.shell === 'roja' ? '#8f2a14' : '#d9b56a', 2)) + '</g>';
};
T.tacos = (o) => plate() + taco(46, 78, o) + taco(100, 72, o) + taco(76, 106, o) + (o.salsa ? E(126, 104, 12, 7, '#c0392b', S(INK, 1.6)) + E(126, 102, 9, 4.5, o.salsa, NS) : lime(126, 108));

// Tostadas y tlayudas: discos dorados con frijol, guisado y frescos.
const tostada = (x, y, o, rx = 34, ry = 24) =>
  E(x, y + 2, rx, ry, '#c98f3a', S(INK, 2)) + E(x, y, rx, ry, '#ecb85a', S(INK, 2)) + E(x, y - 1, rx - 6, ry - 5, o.spread || '#4a2b1e', NS) +
  (o.lettuce !== false ? lettuce(x - rx + 10, y - 4, 6) : '') + meatChunks([[x - 10, y + 2], [x + 6, y - 4], [x + 12, y + 6]], o.fill || '#a33a24', o.dark || '#5a1d12') +
  (o.extra || '') + crema(`M${x - 16} ${y + 8}q8 -4 16 0t16 0`) + queso([[x - 4, y - 6], [x + 14, y], [x - 14, y + 2]]);
T.tostadas = (o) => plate() + tostada(56, 92, o) + tostada(104, 76, o) + (o.aguacate ? P('M96 100c8-6 20-4 24 2-6 8-18 8-24-2z', '#9ccc65', S('#3d6b1f', 1.5)) : lime(124, 110));
T.tlayuda = (o) => shadow() + `<defs>${rad(o.g('t'), '#f0cf8c', '#cf9a4e')}</defs>` + E(80, 84, 74, 54, `url(#${o.g('t')})`, S(INK, 3)) +
  seedsOf([[30, 70], [128, 96], [46, 118], [118, 52], [24, 98], [138, 76]], '#9a6230', 2.6) +
  P('M28 80c8-22 40-34 66-30 26 4 44 20 40 40-4 22-34 34-62 32-30-2-50-20-44-42z', '#4a2b1e') +
  P('M40 78c10-6 18 4 28-2s16 6 26 0M46 98c8-4 16 6 26 0s18 4 30-2M60 64c6 4 14-2 20 2M84 112c8-2 14 4 22 0', 'none', S('#fffaf0', 4) + ' stroke-linecap="round"') +
  P('M56 84l40-14 4 7-40 14z', o.fill || '#a33a24', S('#5a1d12', 1.5)) + P('M62 96l44-8 2 8-44 8z', o.dark2 || '#8f3020', S('#5a1d12', 1.5)) + P('M98 66l22 6-2 7-22-6z', o.fill || '#b2432a', S('#5a1d12', 1.5)) +
  P('M106 96c8-6 20-4 24 2-6 8-18 8-24-2z', '#9ccc65', S('#3d6b1f', 1.5)) + P('M36 64c4-8 16-10 22-4-4 8-16 10-22 4z', '#9ccc65', S('#3d6b1f', 1.5)) + seedsOf([[76, 60], [120, 84], [50, 108]], '#d62f1e', 2.6);

// Antojitos de masa: sopes, gorditas, tlacoyos, chalupas, panuchos…
T.antojitos = (o) => {
  const n = o.n || 3, pos = n === 4 ? [[50, 72], [106, 70], [52, 104], [108, 102]] : [[48, 78], [108, 74], [78, 108]];
  const oval = o.shape === 'oval';
  return plate() + pos.map(([x, y], i) => {
    const rx = oval ? 30 : 24, ry = oval ? 15 : 17;
    return E(x, y + 3, rx, ry, o.masa || '#d9a85a', S(INK, 2)) + E(x, y, rx, ry, o.top || '#e9c27a', S(INK, 2)) +
      E(x, y - 1, rx - 5, ry - 5, o.sauce || '#3a2230', NS) +
      (o.fill ? meatChunks([[x - 8, y], [x + 6, y - 3]], o.fill, o.dark || '#5a1d12') : '') +
      (o.lettuce ? lettuce(x - 14, y - 6, 4) : '') + (o.onion !== false ? onionRings([[x + 8, y + 4]], o.ring || '#fff') : '') +
      queso([[x - 6, y - 4], [x + 2, y + 5], [x + 10, y - 3]]) + (o.crema ? crema(`M${x - 12} ${y + 3}q6 -4 12 0t12 0`) : '') +
      (o.chile && i === 0 ? '' : '');
  }).join('') + (n === 3 ? E(128, 108, 11, 6, '#c0392b', S(INK, 1.4)) + E(128, 106, 8, 3.6, o.salsa || '#e0402e', NS) : '');
};
// Quesadillas: medias lunas doradas con su relleno asomando.
T.quesadillas = (o) => plate() + [[52, 78, -12], [104, 76, 10], [78, 106, 0]].map(([x, y, a]) =>
  `<g transform="translate(${x} ${y}) rotate(${a})">${P('M-28 6a28 22 0 0 1 56 0z', o.masa || '#e8b04a', S(INK, 2))}${P('M-26 6h52', 'none', S('#b07a1c', 2))}` +
  P('M-18 6c2-6 8-8 12-4M2 6c2-6 8-7 12-3', o.fill || '#f7a51e', S('#c06a0a', 1)) + `${seedsOf([[-12, -6], [4, -10], [14, -4]], '#c9862a', 1.4)}${shine('M-16-6c6-6 16-8 24-6', 0.35)}</g>`).join('') +
  E(128, 108, 11, 6, '#2e7d32', S(INK, 1.4)) + E(128, 106, 8, 3.6, '#7cb342', NS);

// Enchiladas: tres tortillas enrolladas bañadas en salsa.
T.enchiladas = (o) => {
  const sauce = o.sauce || '#b8321e', id = o.g('s');
  const rolls = [66, 86, 106].map((y) => R(38, y - 9, 86, 18, 9, o.tortilla || '#f0c27a', S(INK, 2)) + E(124, y, 5, 9, '#e8b46a', S(INK, 1.6))).join('');
  return plate() + `<defs>${rad(id, o.sauce2 || sauce, sauce, o.sauceDark || '#6a1a10')}</defs>` + rolls +
    [66, 86, 106].map((y) => P(`M46 ${y - 7}q8 -3 16 0t16 0t16 0t16 0l4 10q-8 6-16 2t-16 2t-16-2t-16 2t-8-2z`, `url(#${id})`, S(o.sauceDark || '#6a1a10', 1))).join('') +
    shine('M56 66c14-4 40-4 54 0', 0.35) + crema('M52 80q10 -6 20 0t20 0t20 0') + crema('M54 98q10 -6 20 0t20 0t18 0') +
    queso(scatter(rng(o.seed), 9, 82, 88, 30, 22)) + onionRings([[66, 74], [98, 104]], '#fff') +
    (o.side === 'papas' ? meatChunks([[128, 78], [134, 92], [124, 100]], '#f0c27a', '#c08a3a') + lettuce(116, 64, 4) :
      o.side === 'cecina' ? P('M118 70c8-4 20-2 22 6l-4 28c-8 4-18 2-20-4z', '#b23a28', S('#5a1d12', 1.5)) : lettuce(118, 70, 5) + C(132, 96, 6, '#e53935', S(INK, 1.4)));
};
T.burritos = (o) => plate() + [[56, 82, -16], [104, 84, 14]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})">` +
  R(-22, -18, 40, 36, 16, '#f6ead0', S(INK, 2)) + P('M-10-16c4 10 4 22 0 32', 'none', S('#d9c49a', 1.6)) + E(18, 0, 8, 17, '#f6ead0', S(INK, 2)) + E(18, 0, 5.5, 13, o.fill || '#a33a24', NS) +
  seedsOf([[-14, -8], [0, 10], [8, -10]], '#d9b479', 1.4) + '</g>').join('') + E(80, 116, 14, 6, '#c0392b', S(INK, 1.4)) + E(80, 114, 10, 3.6, '#e0402e', NS);

// Caldos, pozoles y guisos en cazuela de barro.
T.caldo = (o) => {
  const id = o.g('b'), r = rng(o.seed);
  const it = o.items || [];
  let floating = '';
  if (it.includes('maiz')) floating += scatter(r, 8, 80, 82, 40, 18).map(([x, y]) => E(x, y, 5, 4, '#f7efd8', S('#c9b78b', 1))).join('');
  if (it.includes('carne')) floating += meatChunks(scatter(r, 4, 80, 80, 36, 16), o.meat || '#c98f6a', '#8a5a3a');
  if (it.includes('pollo')) floating += scatter(r, 4, 80, 80, 34, 14).map(([x, y]) => P(`M${x - 7} ${y}c2-5 10-6 14-1-2 5-10 6-14 1z`, '#f3dfc0', S('#b8956a', 1))).join('');
  if (it.includes('pescado')) floating += scatter(r, 4, 80, 80, 34, 14).map(([x, y]) => R(x - 6, y - 4, 12, 8, 3, '#fbf3e6', S('#cdbfa6', 1))).join('');
  if (it.includes('camaron')) floating += scatter(r, 4, 80, 80, 34, 14).map(([x, y]) => P(`M${x + 7} ${y - 3}c-6-4-14 0-12 6 1 4 6 5 9 2`, 'none', S('#ff8a65', 4) + ' stroke-linecap="round"')).join('');
  if (it.includes('papa')) floating += scatter(r, 4, 80, 82, 34, 14).map(([x, y]) => R(x - 4, y - 4, 8, 8, 2, '#f1d9a2', S('#c9a96a', 1))).join('');
  if (it.includes('queso')) floating += queso(scatter(r, 5, 80, 80, 30, 12));
  if (it.includes('verdura')) floating += scatter(r, 4, 80, 82, 34, 14).map(([x, y], i) => R(x - 3, y - 3, 6, 6, 1.5, i % 2 ? '#f28c28' : '#7cb342', S(INK, 0.5))).join('');
  if (it.includes('tiras')) floating += P('M50 72l16-6M58 80l14-8M94 68l18-4M100 78l14-6', 'none', S('#e8b04a', 4) + ' stroke-linecap="round"');
  if (it.includes('arroz')) floating += scatter(r, 14, 80, 82, 40, 18).map(([x, y]) => E(x, y, 2, 1, '#fffaf0', NS)).join('');
  if (it.includes('pan')) floating += [[60, 74], [92, 84], [104, 70]].map(([x, y]) => R(x - 9, y - 6, 18, 12, 3, '#e0a65a', S('#a8702e', 1.2))).join('');
  if (it.includes('aguacate')) floating += P('M92 66c6-4 14-3 17 1-4 5-13 5-17-1z', '#9ccc65', S('#3d6b1f', 1));
  let top = '';
  if (it.includes('lechuga')) top += P('M70 72l14-8M74 78l16-6M78 70l10 4M82 66l12 6', 'none', S('#8bc34a', 2.4) + ' stroke-linecap="round"');
  if (it.includes('rabano')) top += radish([[102, 64], [64, 62]]);
  if (it.includes('cil')) top += cil([[70, 68], [96, 92], [58, 88]]);
  if (it.includes('chile')) top += P('M98 72c6-4 14-2 16 4-6 0-12 0-16-4z', '#c0392b', S('#6a1a10', 1));
  const vessel = o.vessel === 'blanco'
    ? shadow(60) + P('M18 80c0 32 28 50 62 50s62-18 62-50z', '#fff', S(INK, 3)) + P('M28 98c16 14 88 14 104 0', 'none', ' stroke="#1f4fa8" stroke-width="3" stroke-dasharray="2 6" stroke-linecap="round"') + E(80, 78, 64, 34, '#f4f1ea', S(INK, 3))
    : o.vessel === 'disco'
      ? shadow(62) + P('M16 80c4 30 30 46 64 46s60-16 64-46z', '#2b2f3a', S(INK, 3)) + E(80, 78, 66, 34, '#3f4452', S(INK, 3)) + P('M8 78h10M142 78h10', 'none', S(INK, 6) + ' stroke-linecap="round"')
      : shadow(60) + P('M18 80c0 34 28 52 62 52s62-18 62-52z', '#b5562a', S(INK, 3)) + P('M30 100c14 14 86 14 100 0', 'none', ' stroke="#e7a173" stroke-width="2" stroke-dasharray="4 5"') + E(80, 78, 64, 34, '#8a3d1c', S(INK, 3));
  return `<defs>${rad(id, o.broth[0], o.broth[1], o.broth[2])}</defs>` + vessel + E(80, 80, 56, 28, `url(#${id})`) +
    (o.thick ? shine('M44 72c16-10 56-12 74-2', 0.3) : P('M46 74c14-6 34-8 50-6', 'none', ' stroke="#fff" stroke-opacity=".3" stroke-width="3" stroke-linecap="round"')) +
    floating + top + (o.lime !== false ? lime(138, 122) : '') + (o.tortillas ? tortillas(26, 124) : '');
};

// Mole: pieza bañada en mole con ajonjolí y arroz rojo.
T.mole = (o) => {
  const id = o.g('m'), s = o.sauce || ['#5e2e1d', '#3a1a10', '#22100a'];
  return plate() + rice(46, 92, o.g('a')) + `<defs>${rad(id, s[0], s[1], s[2])}</defs>` +
    E(96, 94, 44, 32, s[2], ' opacity=".9"') + P('M66 82c6-20 44-24 58-8 12 13 6 34-14 40-18 5-38 0-44-12-3-6-2-13 0-20z', `url(#${id})`, S(s[2], 2)) +
    shine('M80 72c12-6 28-5 36 3', 0.38) + shine('M74 96c6 6 18 8 28 6', 0.16) +
    (o.seeds === 'pepita' ? seedsOf(scatter(rng(o.seed), 10, 96, 90, 24, 16), '#9ccc65', 2) : sesame(scatter(rng(o.seed), 14, 96, 90, 26, 18))) +
    (o.cebolla ? onionRings([[86, 84], [108, 96]], '#fff') : '');
};
T.nogada = () => plate('#f4efe3') + `<defs>${rad('NOGG', '#fffdf6', '#eadfc6')}</defs>` +
  P('M30 92c6-16 30-28 62-26 26 2 44 12 46 24-6 8-24 14-48 16-28 2-52-2-60-14z', '#2f6b28', S('#173f14', 2)) + P('M128 88c6-2 10-8 8-14', 'none', S('#4a7a2c', 4) + ' stroke-linecap="round"') +
  P('M38 88c8-18 34-24 60-22 20 2 34 10 34 20 0 10-16 16-36 18-8 6-12 12-20 10-4-6 0-8-6-10-14 0-30-4-32-16z', 'url(#NOGG)', S('#c9b98f', 1.6)) +
  shine('M50 80c14-8 40-10 60-4', 0.9) + seedsOf([[60, 84], [68, 78], [76, 88], [86, 80], [94, 90], [102, 82], [110, 90], [84, 96], [70, 94], [96, 74], [118, 84], [52, 90]], '#c8102e', 3) +
  cil([[80, 70], [104, 96], [62, 72]]);
// Chiles rellenos / de agua / pasados sobre caldillo.
T.chiles = (o) => {
  const ch = o.chile || '#2f6b28', sauce = o.sauce || '#d8452e';
  return plate() + E(80, 86, 54, 36, sauce, S('#8a2412', 1.5)) + shine('M44 76c16-8 46-10 66-4', 0.25) +
    [[60, 78, -8], [100, 92, 6]].slice(0, o.n || 2).map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})">` +
      P('M-30 2c4-14 22-18 40-16 14 1 22 6 22 12-2 8-18 12-34 12-14 0-28-2-28-8z', ch, S(INK, 2)) + P('M30-2c6-2 8-8 6-12', 'none', S('#3f7a2a', 3.4) + ' stroke-linecap="round"') +
      (o.batter ? P('M-24 0c6-8 24-12 44-6', 'none', S('#f3d08a', 6) + ' stroke-linecap="round" opacity=".8"') : shine('M-20-6c10-4 24-5 34-2', 0.4)) +
      (o.cheese ? P('M-16 6c6 4 20 4 30 0', 'none', S('#fffbe9', 4) + ' stroke-linecap="round"') : '') + '</g>').join('') +
    (o.cheese ? queso([[50, 100], [116, 72], [80, 108]]) : '') + cil([[70, 104], [114, 76]]);
};

// Carnes asadas: tiras con marcas de parrilla y guarniciones.
T.asada = (o) => {
  const m = o.meat || '#8a3a22';
  return plate() + [[52, 70, -10], [70, 86, -6], [56, 102, -12]].map(([x, y, a]) =>
    `<g transform="rotate(${a} ${x} ${y})">${R(x - 30, y - 9, 60, 18, 8, m, S(INK, 2))}${P(`M${x - 20} ${y - 8}l6 16M${x - 6} ${y - 8}l6 16M${x + 8} ${y - 8}l6 16`, 'none', S('#2a0f08', 2.6))}${shine(`M${x - 24} ${y - 4}h40`, 0.25)}</g>`).join('') +
    (o.sides || ['frijoles', 'guac', 'cebollita']).map((sd, i) => {
      const [x, y] = [[110, 72], [118, 102], [92, 116]][i];
      if (sd === 'frijoles') return beans(x, y, o.g('f' + i));
      if (sd === 'guac') return P(`M${x - 16} ${y}c2-10 28-12 32 0-4 10-28 10-32 0z`, '#8fbf4a', S('#3d6b1f', 1.5)) + onion([[x - 4, y - 2], [x + 6, y]]) + seedsOf([[x, y + 3]], '#d32f2f', 2);
      if (sd === 'cebollita') return E(x, y, 8, 6, '#fff', S(INK, 1.6)) + P(`M${x + 6} ${y - 2}l18-8`, 'none', S('#3f9b3a', 3) + ' stroke-linecap="round"') + E(x - 14, y + 4, 7, 5, '#fff', S(INK, 1.6)) + P(`M${x - 8} ${y + 2}l18-6`, 'none', S('#3f9b3a', 3) + ' stroke-linecap="round"');
      if (sd === 'tortillas') return tortillas(x, y);
      if (sd === 'harina') return [0, 1].map((k) => E(x, y - k * 3, 22, 11, '#f8efdc', S(INK, 1.6))).join('') + seedsOf([[x - 6, y - 4], [x + 8, y - 2]], '#d8a56a', 1.6);
      if (sd === 'rajas') return P(`M${x - 14} ${y}q8-6 16 0t14 0M${x - 12} ${y + 6}q8-6 16 0t12 0`, 'none', S('#2f6b28', 4) + ' stroke-linecap="round"');
      if (sd === 'huevo') return P(`M${x - 18} ${y}c0-10 10-14 18-12 10-2 18 4 16 12-2 8-14 10-20 8-8 2-14-2-14-8z`, '#ffe066', S('#d9a50a', 1.4)) + seedsOf([[x - 4, y - 2], [x + 6, y + 2]], '#a33a24', 2.4);
      if (sd === 'enchilada') return P(`M${x - 18} ${y - 8}h36v16h-36z`, '#b8321e', S(INK, 1.6)) + crema(`M${x - 14} ${y}q7-4 14 0t14 0`);
      return '';
    }).join('') + (o.chile ? P('M30 112c6-8 16-10 22-6-4 6-14 10-22 6z', '#2f6b28', S(INK, 1.4)) : '');
};
// Piezas asadas u horneadas enteras (cabrito, lechón, pollo).
T.horneado = (o) => {
  const m = o.meat || '#b8642e', id = o.g('h');
  const piece = o.shape === 'pollo'
    ? P('M40 92c-4-22 14-40 40-40 24 0 42 14 42 34 0 22-22 32-44 32-20 0-36-8-38-26z', `url(#${id})`, S(INK, 2.4)) + P('M116 76c10-6 20-4 22 4-4 4-12 4-20 2', `url(#${id})`, S(INK, 2)) + P('M44 96c-8 6-14 6-18 2 2-4 8-6 16-6', `url(#${id})`, S(INK, 2)) + shine('M58 64c12-6 28-6 40 0', 0.45)
    : o.shape === 'pierna'
      ? P('M32 98c-2-26 22-46 54-44 26 2 42 18 40 36-2 16-20 26-44 26-22 0-48-2-50-18z', `url(#${id})`, S(INK, 2.4)) + E(128, 92, 8, 6, '#fff7e8', S(INK, 2)) + P('M118 92h10', 'none', S('#fff7e8', 6)) + shine('M48 72c14-8 34-10 50-4', 0.4) + P('M54 86l40-6M50 100l48-6', 'none', S('#6a2a10', 2) + ' stroke-dasharray="4 5"')
      : P('M28 92c0-22 20-36 52-36s52 14 52 36-22 26-52 26-52-4-52-26z', `url(#${id})`, S(INK, 2.4)) + P('M48 66c-4 14-4 30 0 44M66 60c-3 18-3 38 0 56M86 60c3 18 3 38 0 56M104 64c4 14 4 32 0 46', 'none', S('#6a2a10', 2.4) + ' opacity=".7"') + shine('M44 70c14-8 44-10 64-2', 0.45);
  return (o.base === 'hoja' ? leaf() : plate()) + `<defs>${rad(id, o.meat2 || '#e8a060', m, o.meatDark || '#7a3416')}</defs>` + piece +
    (o.extra === 'cebolla' ? onionRings([[60, 116], [104, 116]], '#e05aa8') : o.extra === 'salsa' ? E(130, 118, 12, 7, '#c0392b', S(INK, 1.4)) + E(130, 116, 9, 4, '#e0402e', NS) : lettuce(40, 116, 5) + C(118, 118, 6, '#e53935', S(INK, 1.4)) + C(130, 114, 5, '#e53935', S(INK, 1.4)));
};
// Carne deshebrada: carnitas, chilorio, machaca, cochinita, barbacoa.
T.deshebrada = (o) => {
  const r = rng(o.seed);
  return (o.base === 'hoja' ? leaf() : plate()) + E(78, 84, 44, 30, o.dark || '#6a2a14', ' opacity=".25"') +
    shreds(r, 78, 84, 40, 26, o.meat || '#b8642e', o.dark || '#6a2a14', 34) +
    (o.huevo ? P('M60 80c4-8 16-10 24-4 10-4 20 2 18 10-4 8-16 10-24 6-10 2-20-4-18-12z', '#ffe066', S('#d9a50a', 1.4)) : '') +
    (o.cebolla ? onionRings([[66, 74], [86, 90], [98, 76]], '#e05aa8') + P('M62 82l10-2M90 70l10 4', 'none', S('#e05aa8', 2.4)) : '') +
    (o.cil !== false ? cil([[60, 92], [96, 96], [84, 70]]) : '') + (o.tortillas !== false ? tortillas(130, 112) : '') +
    (o.consome ? E(34, 110, 18, 12, '#c0392b', S(INK, 2)) + E(34, 108, 14, 8, '#e0602e', NS) : lime(36, 114));
};

// Pescado entero (zarandeado, a la veracruzana, a la talla, tikin xic…).
T.pescado = (o) => {
  const body = o.body || '#c9d3dc', id = o.g('p'), long = o.long;
  const fish = long
    ? P('M14 86c10-12 34-18 66-18s58 6 66 18c-8 12-34 18-66 18s-56-6-66-18z', `url(#${id})`, S(INK, 2.4)) + P('M146 86l10-10v20z', body, S(INK, 2)) + C(28, 82, 2.6, INK, NS) + P('M18 88h14', 'none', S(INK, 1.6))
    : P('M24 86c14-24 44-34 74-30 20 3 32 14 38 26l16-14-4 20 4 22-16-14c-6 12-18 22-38 24-30 4-60-8-74-34z', `url(#${id})`, S(INK, 2.6)) + C(42, 80, 3.4, '#fff', S(INK, 1.6)) + C(42, 80, 1.6, INK, NS) + P('M56 70c-4 10-4 24 0 32', 'none', S(INK, 1.8));
  const open = o.open ? P('M58 70c10-4 50-4 70 2M58 102c10 4 50 4 70-2', 'none', S('#3a1009', 2.4) + ' stroke-dasharray="6 5"') : P('M70 76c8 4 16 4 24 0M70 96c8-4 16-4 24 0M98 74c6 4 12 4 18 0M98 98c6-4 12-4 18 0', 'none', S(o.scale || '#8da0b4', 1.6));
  return (o.base === 'hoja' ? leaf() : plate()) + `<defs>${rad(id, o.body2 || '#eef2f6', body, o.bodyDark || '#7a8ea4')}</defs>` + fish + open +
    (o.sauce ? P('M60 80c12-8 46-10 64-2 4 10 0 18-10 22-16 4-42 4-54-4-4-6-4-12 0-16z', o.sauce, ' opacity=".92"') + (o.olivas ? seedsOf([[76, 84], [96, 90], [110, 82]], '#3d4a1f', 3.2) + seedsOf([[86, 92], [102, 78]], '#4f7a2a', 1.8) : '') + onion([[70, 92], [104, 94], [88, 80]]) : '') +
    shine('M40 70c14-8 36-10 54-6', 0.45) + lime(28, 118) + C(132, 116, 9, '#d6e86a', S(INK, 1.6)) + C(132, 116, 6, '#f4f8c8', NS) + (o.cebolla ? onionRings([[96, 118], [112, 120]], '#e05aa8') : cil([[100, 116], [110, 120]]));
};
// Mariscos en su concha.
T.concha = (o) => {
  const kind = o.kind || 'ostion';
  const ice = shadow() + E(80, 84, 72, 54, '#e3eef8', S(INK, 3)) + seedsOf([[30, 80], [130, 84], [80, 128], [44, 112], [118, 114], [76, 40], [110, 46]], '#fff', 4);
  if (kind === 'langosta') return plate() + [[60, 82, -8], [100, 84, 8]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})">` +
    P('M-14-34c10-4 18 0 18 6v60c0 6-8 10-18 6-4-20-4-52 0-72z', '#d84a2a', S(INK, 2)) + P('M-12-30c6-2 12 0 12 4v52c0 4-6 6-12 4-2-18-2-42 0-60z', '#fbe9d8', NS) + P('M-12-18h12M-12-6h12M-12 6h12M-12 18h12', 'none', S('#e8a080', 1.4)) + '</g>').join('') +
    beans(38, 116, o.g('f')) + [0, 1].map((k) => E(126, 116 - k * 3, 20, 10, '#f8efdc', S(INK, 1.6))).join('') + lime(130, 66);
  if (kind === 'jaiba') return plate() + [[56, 80], [104, 80], [80, 106]].map(([x, y]) => E(x, y, 24, 17, '#e8643a', S(INK, 2)) + E(x, y - 2, 18, 12, '#f0c08a', NS) + seedsOf(scatter(rng(x), 6, x, y - 2, 14, 8), '#d63a2a', 1.6) + cil([[x - 4, y - 6]]) +
    P(`M${x - 22} ${y + 6}l-8 6M${x + 22} ${y + 6}l8 6`, 'none', S('#e8643a', 3))).join('') + lime(128, 114);
  if (kind === 'almeja') return ice + [[50, 74], [92, 66], [112, 96], [66, 104]].map(([x, y]) => P(`M${x - 18} ${y + 4}c0-14 8-22 18-22s18 8 18 22z`, '#5a3a2a', S(INK, 2)) + E(x, y + 4, 16, 9, '#e8c09a', S(INK, 1.6)) + E(x, y + 2, 9, 5, '#d0603a', NS) + seedsOf([[x - 3, y]], '#c0392b', 1.4)).join('') + lime(132, 118);
  return ice + [[48, 72], [94, 64], [116, 96], [70, 104], [42, 104]].map(([x, y]) => P(`M${x - 20} ${y}c2-10 12-16 22-14 12 2 20 8 18 16-2 8-12 12-22 12-12 0-20-6-18-14z`, '#a9b0c0', S(INK, 2)) + E(x, y, 14, 8, '#eef1f8', S('#b9c0d0', 1)) + E(x + 1, y - 1, 7, 4, '#d9d2c0', NS) + C(x - 4, y + 2, 1.4, '#c0392b', NS)).join('') + lime(132, 118);
};
// Cocteles, ceviches y aguachiles.
T.coctel = (o) => shadow(48) + P('M44 48h72l-10 58c-2 10-12 14-26 14s-24-4-26-14z', '#e6f4fb', S(INK, 3) + ' opacity=".95"') +
  P('M50 62h60l-8 44c-2 8-10 10-22 10s-20-2-22-10z', o.liquid || '#e0602e', ' opacity=".9"') + P('M64 116v12M52 130h56', 'none', S(INK, 4) + ' stroke-linecap="round"') +
  [[62, 72], [86, 78], [74, 94], [98, 94]].map(([x, y]) => P(`M${x + 8} ${y - 4}c-8-6-18 0-15 8 2 5 8 6 12 3`, 'none', S('#ff8a65', 5) + ' stroke-linecap="round"')).join('') +
  P('M66 58c6-4 14-3 17 1-4 5-13 5-17-1z', '#9ccc65', S('#3d6b1f', 1)) + cil([[84, 56], [98, 60]]) + onion([[74, 64], [102, 66]]) +
  shine('M52 56l-4 30', 0.6) + lime(118, 50, 0.9) + R(120, 104, 30, 22, 3, '#f3dca3', S(INK, 1.6)) + seedsOf([[128, 112], [140, 116], [134, 120]], '#d9b479', 1.2);
T.ceviche = (o) => plate() + E(80, 86, 52, 34, o.liquid || '#8fcf5a', ' opacity=".85"') + shine('M44 76c16-8 46-10 66-4', 0.35) +
  (o.pieza === 'camaron'
    ? [[56, 78], [80, 72], [104, 80], [64, 98], [92, 100]].map(([x, y]) => P(`M${x - 10} ${y}c4-8 18-8 20 0-4 6-16 6-20 0z`, '#ffb199', S('#c0503a', 1.4))).join('')
    : meatChunks(scatter(rng(o.seed), 9, 80, 86, 34, 22), '#fbf3e6', '#cdbfa6')) +
  (o.pepino ? [[52, 92], [108, 92], [80, 108]].map(([x, y]) => C(x, y, 7, '#3f9a4a', S(INK, 1.2)) + C(x, y, 5, '#cfeeb0', NS)).join('') : '') +
  (o.zanahoria ? onion(scatter(rng(o.seed + 1), 8, 80, 86, 30, 20), '#f28c28') : '') +
  onionRings([[70, 86], [96, 90]], '#9b3a8a') + onion(scatter(rng(o.seed + 2), 6, 80, 86, 30, 20), '#e53935') + cil([[66, 70], [100, 104], [110, 72]]) +
  (o.tostadas ? E(130, 116, 18, 10, '#ecb85a', S(INK, 1.6)) : '') + lime(30, 114);

// Tamales y corundas.
T.tamal = (o) => {
  const husk = o.wrap === 'hoja' ? '#3f8a3a' : '#e8d39a', huskDark = o.wrap === 'hoja' ? '#2a6a2a' : '#c9ae6a';
  if (o.shape === 'corunda') return plate() + [[54, 80], [100, 78], [78, 104]].map(([x, y]) => P(`M${x - 18} ${y + 10}l18-30 18 30z`, o.masa || '#f2e2b0', S(INK, 2)) + shine(`M${x - 6} ${y - 6}l-6 10`, 0.5)).join('') +
    E(80, 90, 40, 14, '#c0392b', ' opacity=".55"') + crema('M50 92q10-6 20 0t20 0t20 0') + queso([[64, 98], [96, 96], [80, 86]]);
  return (o.big ? leaf() : plate()) + [[56, 86, -14], [104, 84, 14]].slice(0, o.big ? 1 : 2).map(([x, y, a]) => {
    const sc = o.big ? 1.6 : 1;
    const cx = o.big ? 80 : x, cy = o.big ? 84 : y;
    return `<g transform="translate(${cx} ${cy}) rotate(${o.big ? 0 : a}) scale(${sc})">` +
      P('M-24-30c8-4 40-4 48 0l6 56c-14 10-46 10-60 0z', husk, S(INK, 2)) + P('M-14-28l-4 54M14-28l4 54M0-30v58', 'none', S(huskDark, 1.2)) +
      R(-16, -18, 32, 36, 8, o.masa || '#f6e2a8', S('#c9ae6a', 1.4)) + (o.fill ? R(-8, -10, 16, 20, 5, o.fill, NS) : '') + shine('M-10-14v20', 0.45) + '</g>';
  }).join('') + (o.crema ? crema('M54 118q10-6 20 0t20 0') : '') + (o.salsa ? E(130, 116, 11, 6, '#2e7d32', S(INK, 1.4)) + E(130, 114, 8, 3.6, '#7cb342', NS) : '');
};

// Tortas, pambazos y guacamayas.
T.torta = (o) => {
  const bread = o.bread || '#e0a65a', id = o.g('t');
  const b = `<defs>${rad(id, o.bread2 || '#f4c98a', bread, o.breadDark || '#a8702e')}</defs>`;
  const sandwich = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">` +
    P('M-40 6c0-8 10-12 40-12s40 4 40 12-12 10-40 10-40-2-40-10z', `url(#${id})`, S(INK, 2)) +
    P('M-38 2c4-4 72-4 76 0', 'none', S(o.fill || '#a33a24', 6)) + P('M-36-2c6-2 66-2 72 0', 'none', S('#8bc34a', 3)) +
    P('M-40-4c0-18 14-26 40-26s40 8 40 26c-6 6-74 6-80 0z', `url(#${id})`, S(INK, 2)) + P('M-20-22c4 6 4 12 0 16M20-22c-4 6-4 12 0 16', 'none', S(o.breadDark || '#a8702e', 1.6)) + shine('M-24-20c10-6 30-6 42-2', 0.5) + '</g>';
  if (o.ahogada) return shadow(64) + P('M16 80c0 32 28 50 64 50s64-18 64-50z', '#fff', S(INK, 3)) + E(80, 78, 64, 36, '#f4f1ea', S(INK, 3)) + b +
    E(80, 82, 56, 28, '#b8321e', ' opacity=".95"') + sandwich(80, 84, 1.15) + P('M46 66c10 6 20 6 34 0s24-6 34 0', 'none', S('#b8321e', 7) + ' stroke-linecap="round" opacity=".9"') + onionRings([[62, 62], [100, 64]], '#e05aa8') + lime(138, 120);
  return plate() + b + sandwich(80, 88, 1.25) + (o.crema ? crema('M54 74q8-5 16 0t16 0t16 0') : '') + (o.queso ? queso([[64, 70], [96, 72], [80, 66]]) : '') + E(130, 116, 11, 6, '#c0392b', S(INK, 1.4)) + E(130, 114, 8, 3.6, '#e0402e', NS);
};

// Ensaladas.
T.ensalada = (o) => plate() + (o.nopal
  ? [[56, 80], [76, 72], [96, 84], [66, 96], [104, 100], [86, 100]].map(([x, y], i) => R(x - 12, y - 4, 24, 8, 4, '#4fae4a', S('#2e6b2a', 1.2) + ` transform="rotate(${(i * 31) % 50 - 25} ${x} ${y})"`)).join('') + onion(scatter(rng(o.seed), 10, 80, 86, 36, 22), '#e53935') + onion(scatter(rng(o.seed + 3), 8, 80, 86, 36, 22)) + queso(scatter(rng(o.seed + 4), 8, 80, 86, 34, 20)) + cil([[70, 70], [100, 92]])
  : [[50, 84, -30], [70, 74, -10], [96, 74, 12], [112, 88, 30], [80, 96, 0]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${P(`M${x - 8} ${y + 18}c-4-14-2-30 8-38 10 8 12 24 8 38z`, '#9ccc65', S('#3d6b1f', 1.6))}${P(`M${x} ${y - 16}v32`, 'none', S('#dcedb0', 2))}</g>`).join('') +
    [[62, 92], [92, 100], [104, 78], [74, 80]].map(([x, y]) => R(x - 5, y - 5, 10, 10, 2.5, '#e0a65a', S('#a8702e', 1.2))).join('') + P('M54 86q10-6 20 0t20 0t18 0', 'none', S('#fff6d6', 4) + ' stroke-linecap="round"') + queso(scatter(rng(o.seed), 10, 80, 86, 34, 22))) + lime(130, 114);

// Dulces: coyotas y ate con queso.
T.dulce = (o) => plate() + (o.kind === 'ate'
  ? R(40, 70, 40, 34, 6, '#c8102e', S('#6a0a14', 2)) + shine('M46 76h28', 0.5) + R(84, 74, 40, 30, 5, '#fffbe9', S('#d9cfae', 2)) + R(56, 94, 30, 22, 5, '#d64a1a', S('#6a1a0a', 2))
  : [[56, 78], [104, 76], [80, 104]].map(([x, y]) => E(x, y + 3, 26, 16, '#c9862a', S(INK, 2)) + E(x, y, 26, 16, '#e8b45a', S(INK, 2)) + P(`M${x - 18} ${y - 2}c8-6 28-6 36 0`, 'none', S('#f6d89a', 2.4)) + seedsOf([[x - 8, y + 2], [x + 6, y - 4], [x + 10, y + 4]], '#a8702e', 1.4)).join(''));
// Plátanos fritos con queso y crema.
T.platanos = (o) => plate() + [[50, 76, -20], [74, 70, -6], [100, 74, 10], [60, 98, -14], [90, 100, 6]].map(([x, y, a]) =>
  `<g transform="rotate(${a} ${x} ${y})">${E(x, y, 16, 8, '#c8742a', S(INK, 1.8))}${E(x, y - 1, 12, 5, '#e8a04a', NS)}${shine(`M${x - 8} ${y - 3}h12`, 0.4)}</g>`).join('') +
  crema('M46 86q10-6 20 0t20 0t20 0') + queso(scatter(rng(o.seed), 10, 80, 86, 32, 20));
// Pastes: empanadas horneadas.
T.pastes = () => plate() + [[54, 80, -10], [104, 78, 12], [78, 106, 0]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">` +
  P(`M${x - 28} ${y + 8}a28 24 0 0 1 56 0z`, '#e0a04a', S(INK, 2)) + P(`M${x - 28} ${y + 8}q7 4 14 0t14 0t14 0t14 0`, 'none', S('#a8682a', 2.4)) + shine(`M${x - 16} ${y - 6}c8-6 20-6 28 0`, 0.4) + '</g>').join('') + E(130, 116, 11, 6, '#2e7d32', S(INK, 1.4)) + E(130, 114, 8, 3.6, '#7cb342', NS);
// Mixiote / ximbó: bolsitas de penca o papel abiertas con su guiso.
T.mixiote = (o) => plate() + [[56, 86], [104, 84]].map(([x, y]) => P(`M${x - 28} ${y + 10}c-4-16 2-34 10-40l18 8 18-8c8 6 14 24 10 40-12 8-44 8-56 0z`, o.wrap || '#efe3c4', S(INK, 2)) +
  E(x, y + 2, 20, 12, o.sauce || '#a8321e', NS) + meatChunks([[x - 8, y + 2], [x + 6, y], [x, y + 8]], o.meat || '#b8642e', '#5a1d12') + P(`M${x - 4} ${y - 30}l8 0`, 'none', S('#8a6a3a', 3))).join('') + tortillas(80, 120);
// Pan de cazón: tortillas apiladas con frijol, cazón y salsa de jitomate.
T.pancazon = () => plate() + [0, 1, 2].map((i) => E(80, 98 - i * 9, 42, 24, i % 2 ? '#3a2230' : '#ecc27a', S(INK, 2))).join('') +
  E(80, 78, 42, 24, '#d8452e', S(INK, 2)) + shine('M50 72c12-6 40-8 56-2', 0.3) + onion([[70, 74], [92, 80], [80, 70]], '#fbe9d8') + seedsOf([[96, 74]], '#2f6b28', 3) + lime(130, 114);

// Plato genérico con insumos (respaldo).
T.generico = (o) => plate() + meatChunks(scatter(rng(o.seed), 8, 80, 86, 36, 24), o.fill || '#c98f6a', '#8a5a3a') + cil([[70, 80], [96, 90]]) + lime(130, 114);

// ───────── Recetario: cada platillo del juego con su tipo y colores ─────────
const RED = '#b8321e', VERDE = '#4f9a3a', MOLE_P = ['#8a3a22', '#5e2214', '#3a140a'];
const CALDO_ROJO = ['#d9452a', '#a8321e', '#7a2010'], CALDO_CLARO = ['#f6d27a', '#e0a845', '#b8802a'], CALDO_VERDE = ['#9ccc65', '#5f8f2a', '#3f6b1f'];
const RECIPES = {
  'Tacos de pescado estilo Ensenada': ['tacos', { fill: '#e8b04a', chunk: '#f0c060', dark: '#b07a1c', col: '#b39ddb', crema: true, cil: false }],
  'Ensalada César': ['ensalada', {}],
  'Langosta estilo Puerto Nuevo': ['concha', { kind: 'langosta' }],
  'Carne asada sonorense': ['asada', { sides: ['frijoles', 'harina', 'cebollita'] }],
  'Caldo de queso': ['caldo', { broth: CALDO_CLARO, items: ['papa', 'queso', 'chile'], vessel: 'blanco' }],
  Coyotas: ['dulce', { kind: 'coyotas' }],
  'Discada norteña': ['caldo', { broth: ['#b8642e', '#8a3a22', '#5a2010'], items: ['carne', 'verdura'], vessel: 'disco', thick: true, tortillas: true, meat: '#8a3a22' }],
  'Burritos de chile colorado': ['burritos', { fill: '#8f2a14' }],
  'Chile pasado con queso': ['chiles', { chile: '#5f7a2a', sauce: '#f6e7c0', cheese: true, n: 2 }],
  'Cabrito en fritada': ['caldo', { broth: ['#b8462a', '#8a2a14', '#5a1a0a'], items: ['carne'], thick: true, meat: '#c98f6a' }],
  'Asado de puerco': ['caldo', { broth: ['#c0391e', '#8f2414', '#5a140a'], items: ['carne', 'papa'], thick: true, meat: '#d9a07a' }],
  'Tamales norteños': ['tamal', { masa: '#e8b06a', fill: '#a8321e' }],
  'Cabrito asado': ['horneado', { shape: 'pierna', meat: '#a8582a', extra: 'salsa' }],
  'Machaca con huevo': ['deshebrada', { meat: '#8a4a2a', dark: '#5a2a14', huevo: true, cil: false }],
  'Cortadillo norteño': ['caldo', { broth: ['#d9552e', '#a8321e', '#7a2010'], items: ['carne', 'verdura'], thick: true, meat: '#8a3a22', tortillas: true }],
  'Almejas chocolatas tatemadas': ['concha', { kind: 'almeja' }],
  'Tacos de camarón': ['tacos', { fill: '#f0b04a', chunk: '#ff9a6a', dark: '#c0503a', shell: 'dorado', col: '#9ccc65', crema: true, cil: false }],
  'Machaca de mantarraya': ['deshebrada', { meat: '#c9a07a', dark: '#8a6a4a', tortillas: true }],
  'Aguachile verde': ['ceviche', { liquid: '#7cc04a', pieza: 'camaron', pepino: true }],
  Chilorio: ['deshebrada', { meat: '#b8321e', dark: '#6a1a0a', cil: false }],
  'Tacos gobernador': ['tacos', { fill: '#f6e7c0', chunk: '#ff9a6a', dark: '#c0503a', shell: 'harina', queso: true, cil: false }],
  'Caldillo duranguense': ['caldo', { broth: CALDO_ROJO, items: ['carne', 'papa'], meat: '#8a3a22' }],
  'Gorditas de frijol con queso': ['antojitos', { sauce: '#4a2b1e', top: '#e9c27a', onion: false, crema: true }],
  'Ate con queso': ['dulce', { kind: 'ate' }],
  'Asado de boda': ['caldo', { broth: ['#a8321e', '#7a1a10', '#4a0e08'], items: ['carne'], thick: true, meat: '#7a2a14', lime: false }],
  'Enchiladas zacatecanas': ['enchiladas', { sauce: '#b8321e', side: 'lechuga' }],
  'Tacos envenenados': ['tacos', { fill: '#8f2a14', chunk: '#b8642e', shell: 'roja' }],
  'Enchiladas potosinas': ['quesadillas', { masa: '#c84a2a', fill: '#fffbe9' }],
  Zacahuil: ['tamal', { wrap: 'hoja', big: true, masa: '#d8742e', fill: '#8f2a14' }],
  'Tacos rojos huastecos': ['tacos', { fill: '#b8321e', chunk: '#d9a07a', shell: 'roja', queso: true }],
  'Carne a la tampiqueña': ['asada', { sides: ['frijoles', 'enchilada', 'rajas'] }],
  'Jaibas rellenas': ['concha', { kind: 'jaiba' }],
  Bocoles: ['antojitos', { shape: 'oval', masa: '#c99a4a', sauce: '#4a2b1e', crema: true }],
  'Pescado zarandeado': ['pescado', { body: '#d9662a', body2: '#f0a060', bodyDark: '#8a2a10', open: true, cebolla: true }],
  'Tamal de camarón': ['tamal', { masa: '#f0a060', fill: '#ff8a65' }],
  'Ostiones en su concha': ['concha', { kind: 'ostion' }],
  'Birria de res': ['caldo', { broth: ['#c8452a', '#8f2414', '#5a140a'], items: ['carne', 'cil'], thick: true, meat: '#7a2a14', tortillas: true }],
  'Torta ahogada': ['torta', { ahogada: true, bread: '#d9a050', fill: '#c98f6a' }],
  'Pozole rojo': ['caldo', { broth: CALDO_ROJO, items: ['maiz', 'carne', 'lechuga', 'rabano'] }],
  'Pollo de feria': ['horneado', { shape: 'pollo', meat: '#d9762a', meat2: '#f6b04a', extra: 'cebolla' }],
  'Enchiladas aguascalentenses': ['enchiladas', { sauce: '#c0391e', side: 'papas' }],
  'Lechón al horno': ['horneado', { meat: '#c8742a', meat2: '#f0b060' }],
  'Enchiladas mineras': ['enchiladas', { sauce: '#a8321e', side: 'papas' }],
  Guacamayas: ['torta', { fill: '#e8b04a', crema: false }],
  'Tacos de mineral': ['tacos', { fill: '#8a3a22', chunk: '#b8642e' }],
  'Gorditas de migajas': ['antojitos', { sauce: '#c9862a', fill: '#b8642e', onion: true }],
  'Ensalada de nopales': ['ensalada', { nopal: true }],
  'Enchiladas queretanas': ['enchiladas', { sauce: '#c0391e', side: 'papas' }],
  'Barbacoa de borrego': ['deshebrada', { meat: '#8a4a2a', dark: '#5a2a14', consome: true }],
  Pastes: ['pastes', {}],
  Ximbó: ['mixiote', { wrap: '#9fb07a', sauce: '#8f2a14' }],
  'Sopitos colimenses': ['antojitos', { n: 4, sauce: '#8f2a14', fill: '#b8642e', lettuce: true }],
  'Tatemado de puerco': ['caldo', { broth: ['#8f2a14', '#5e1a0e', '#3a0e06'], items: ['carne'], thick: true, meat: '#c98f6a', tortillas: true }],
  'Ceviche colimense': ['ceviche', { liquid: '#f6d27a', zanahoria: true, tostadas: true }],
  Carnitas: ['deshebrada', { meat: '#c8742a', dark: '#7a3a14' }],
  Corundas: ['tamal', { shape: 'corunda' }],
  Uchepos: ['tamal', { masa: '#f6d86a', crema: true, salsa: true }],
  'Tacos de chorizo verde': ['tacos', { fill: '#5f8f2a', chunk: '#6fae3a', dark: '#2e5a14' }],
  'Quesadillas de flor de calabaza': ['quesadillas', { fill: '#f7a51e' }],
  Tlacoyos: ['antojitos', { shape: 'oval', masa: '#6a5a8a', top: '#8a7aa8', sauce: '#2e7d32', onion: true }],
  'Tacos al pastor': ['tacos', { fill: '#c9442a', chunk: '#d9572c', dark: '#8a2a14', pina: true }],
  Pambazos: ['torta', { bread: '#b8321e', bread2: '#d9552e', breadDark: '#6a1a0a', fill: '#c98f6a', crema: true, queso: true }],
  'Caldo tlalpeño': ['caldo', { broth: ['#e8a03a', '#c0702a', '#8a4a14'], items: ['pollo', 'verdura', 'aguacate'] }],
  'Mixiote tlaxcalteca': ['mixiote', {}],
  Tlatlapas: ['caldo', { broth: ['#8a5a3a', '#5a3a22', '#3a2214'], items: ['tiras', 'cil'], thick: true }],
  'Pollo tocatlán': ['horneado', { shape: 'pollo', meat: '#c84a2a', meat2: '#e8843a' }],
  'Huachinango a la veracruzana': ['pescado', { body: '#e8643a', body2: '#f6a080', bodyDark: '#a8321e', sauce: '#c8321e', olivas: true }],
  Picadas: ['antojitos', { n: 4, sauce: RED, crema: false, onion: true }],
  'Arroz a la tumbada': ['caldo', { broth: ['#e8743a', '#c0502a', '#8a2a14'], items: ['arroz', 'camaron', 'cil'] }],
  'Pozole verde': ['caldo', { broth: CALDO_VERDE, items: ['maiz', 'carne', 'rabano', 'lechuga'] }],
  'Pescado a la talla': ['pescado', { body: '#c83a1e', body2: '#e8743a', bodyDark: '#7a1a0a', open: true }],
  'Ceviche acapulqueño': ['ceviche', { liquid: '#e8603a', tostadas: true }],
  'Cecina de Yecapixtla': ['asada', { meat: '#a8321e', sides: ['frijoles', 'guac', 'tortillas'] }],
  'Tacos acorazados': ['tacos', { fill: '#e8843a', chunk: '#8a3a22' }],
  'Mole verde de pepita': ['mole', { sauce: ['#9ccc65', '#5f8f2a', '#3f6b1f'], seeds: 'pepita' }],
  'Chiles en nogada': ['nogada', {}],
  'Mole poblano': ['mole', { sauce: MOLE_P }],
  'Chalupas poblanas': ['antojitos', { n: 4, sauce: RED, fill: '#b8642e', onion: true }],
  'Pejelagarto asado': ['pescado', { body: '#8a9a5b', body2: '#b8c48a', bodyDark: '#4a5a2a', long: true }],
  'Puchero tabasqueño': ['caldo', { broth: CALDO_CLARO, items: ['carne', 'verdura', 'papa'], meat: '#c98f6a' }],
  'Plátanos fritos con queso': ['platanos', {}],
  'Pan de cazón': ['pancazon', {}],
  'Coctel de camarón': ['coctel', {}],
  'Pámpano en escabeche': ['pescado', { body: '#c9d3dc', sauce: '#f0c060', cebolla: true }],
  'Cochinita pibil': ['deshebrada', { base: 'hoja', meat: '#d9662a', dark: '#8a2a0a', cebolla: true, cil: false }],
  'Panuchos de pavo': ['antojitos', { sauce: '#3a2230', fill: '#e8b07a', lettuce: true, ring: '#e05aa8' }],
  'Sopa de lima': ['caldo', { broth: CALDO_CLARO, items: ['pollo', 'tiras'], lime: true }],
  'Caldo de pescado isleño': ['caldo', { broth: ['#f08a3a', '#c8602a', '#8a3a14'], items: ['pescado', 'verdura', 'cil'] }],
  'Tostadas de mariscos': ['tostadas', { spread: '#e8d0b0', fill: '#ff9a6a', dark: '#c0503a', aguacate: true, lettuce: false }],
  'Tacos de langosta': ['tacos', { fill: '#f6e7c0', chunk: '#e8643a', dark: '#a8321e', shell: 'harina' }],
  'Mole negro tradicional': ['mole', { sauce: ['#5e2e1d', '#3a1a10', '#22100a'] }],
  'Tlayuda con tasajo': ['tlayuda', {}],
  'Chiles de agua rellenos': ['chiles', { chile: '#9fd060', sauce: '#e0402e', batter: true }],
  'Tamales de chipilín': ['tamal', { masa: '#e0e8b0', fill: '#6cc04a' }],
  'Cochito al horno': ['horneado', { meat: '#b84a1e', meat2: '#e8843a', extra: 'cebolla' }],
  'Sopa de pan': ['caldo', { broth: CALDO_CLARO, items: ['pan', 'pollo', 'verdura'] }],
  'Tikin xic': ['pescado', { body: '#e8742a', body2: '#f6a050', bodyDark: '#a8420a', open: true, base: 'hoja', cebolla: true }],
  'Ceviche caribeño': ['ceviche', { liquid: '#a8d86a', pieza: 'camaron', pepino: true }],
  'Tacos de cochinita': ['tacos', { fill: '#d9662a', chunk: '#e8843a', dark: '#8a2a0a', cil: false }],
};

// Platillo sin receta propia: se adivina el tipo por el nombre.
function guess(name) {
  const n = name.toLowerCase();
  if (n.startsWith('tacos')) return ['tacos', { fill: '#b8642e' }];
  if (n.includes('enchilada')) return ['enchiladas', {}];
  if (n.includes('pozole') || n.includes('caldo') || n.includes('sopa')) return ['caldo', { broth: CALDO_ROJO, items: ['carne', 'verdura'] }];
  if (n.includes('mole')) return ['mole', {}];
  if (n.includes('tamal')) return ['tamal', {}];
  if (n.includes('ceviche') || n.includes('aguachile')) return ['ceviche', {}];
  if (n.includes('pescado')) return ['pescado', {}];
  if (n.includes('torta')) return ['torta', {}];
  if (n.includes('tostada')) return ['tostadas', {}];
  return ['generico', {}];
}

// SVG del platillo: mismo tamaño (160 × 110) que el arte anterior.
export function realDishSvg(name, w = 160) {
  const [type, opts] = RECIPES[name] || guess(name);
  const id = `dx${(++UID).toString(36)}`;
  const o = { ...opts, seed: hash(name), g: (k) => `${id}${k}` };
  const inner = (T[type] || T.generico)(o).replace(/NOGG/g, `${id}n`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${Math.round(w * 110 / 160)}" viewBox="-6 24 172 118" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${inner}</svg>`;
}
export const hasRecipe = (name) => !!RECIPES[name];
