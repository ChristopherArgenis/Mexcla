// Chef de cuerpo entero (viewBox 120 × 170) con su atuendo, tono de piel y cabello.
// Lo usan la sección "Mi chef" y la cocina (convertido en imagen).
import { SKINS, HAIRS } from '../data/outfits.js';

const INK = '#0d1a40';
const P = (d, f = 'none', x = '') => `<path d="${d}" fill="${f}"${x}/>`;
const C = (cx, cy, r, f = 'none', x = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}"${x}/>`;
const E = (cx, cy, rx, ry, f = 'none', x = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}"${x}/>`;
const R = (x, y, w, h, r, f, xx = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"${xx}/>`;
const S = (c, w) => ` stroke="${c}" stroke-width="${w}"`;
const OL = S(INK, 2.4);
const NS = ' stroke="none"';
const dots = (pts, col, r = 1.6) => pts.map(([x, y]) => C(x, y, r, col, NS)).join('');
const flower = (x, y, s, col, mid = '#f2c14e') => `<g transform="translate(${x} ${y}) scale(${s})">` +
  [0, 72, 144, 216, 288].map((a) => E(0, -5, 3.4, 5, col, ` transform="rotate(${a})"` + S(INK, 1))).join('') + C(0, 0, 2.6, mid, S(INK, 1)) + '</g>';

function parts(sk, skd, hr) {
  const shadow = E(60, 164, 34, 5, INK, ' opacity=".18"');
  const legs = (col = '#2b3a6b', shoe = '#3a2418') => R(44, 132, 13, 28, 5, col, OL) + R(63, 132, 13, 28, 5, col, OL) + E(50, 160, 10, 5, shoe, OL) + E(70, 160, 10, 5, shoe, OL);
  const skirt = (col, hem = null, w = 40, extra = '') => {
    let s = P(`M42 104L${60 - w} 158q${w} 10 ${w * 2} 0L78 104z`, col, OL) + extra;
    if (hem) s += P(`M${60 - w} 158q${w} 10 ${w * 2} 0`, 'none', S(hem, 5)) + P(`M${60 - w} 158q${w} 10 ${w * 2} 0`, 'none', S(INK, 1.4));
    return s + E(50, 162, 8, 4, '#3a2418', OL) + E(70, 162, 8, 4, '#3a2418', OL);
  };
  const torso = (col, extra = '') => P('M38 134V100c0-14 10-22 22-22s22 8 22 22v34z', col, OL) + extra;
  const arm = (d, sleeve) => P(d, 'none', S(INK, 12.5) + ' stroke-linecap="round"') + P(d, 'none', S(sleeve, 8) + ' stroke-linecap="round"');
  const arms = (sleeve) => arm('M38 92c-8 4-12 16-12 30', sleeve) + arm('M82 92c8 4 12 16 12 30', sleeve) + C(26, 124, 5.6, sk, S(INK, 2)) + C(94, 124, 5.6, sk, S(INK, 2));
  const crown = P('M38 50c-2-18 10-28 22-28s24 8 22 28c-4-8-10-12-22-12s-18 4-22 12z', hr, OL);
  const HAIR = {
    short: crown,
    long: P('M36 52c-4-22 10-32 24-32s28 10 24 32l2 30c-6 4-12 4-14 0l-2-28c-4-8-6-10-10-10s-8 2-10 10l-2 28c-4 4-10 4-14 0z', hr, OL),
    braids: crown + [37, 83].map((x) => P(`M${x} 56c-2 10 0 22 0 32`, 'none', S(INK, 8) + ' stroke-linecap="round"') + P(`M${x} 56c-2 10 0 22 0 32`, 'none', S(hr, 5) + ' stroke-linecap="round" stroke-dasharray="4 1.5"')).join(''),
    bun: C(60, 22, 10, hr, OL) + crown,
  };
  const head = (hair = 'short') => {
    const face = C(60, 52, 22, sk, OL) + E(38, 54, 3.5, 5, sk, OL) + E(82, 54, 3.5, 5, sk, OL) +
      E(52, 54, 2.6, 3.4, INK) + E(68, 54, 2.6, 3.4, INK) + C(53, 52.6, 0.9, '#fff') + C(69, 52.6, 0.9, '#fff') +
      P('M54 62q6 5 12 0', 'none', S(INK, 2) + ' stroke-linecap="round"') + E(46, 61, 4, 2.4, '#ff7aa8', ' opacity=".45"') + E(74, 61, 4, 2.4, '#ff7aa8', ' opacity=".45"');
    return hair === 'long' ? HAIR.long + face : face + HAIR[hair];
  };
  const neck = R(54, 70, 12, 10, 3, skd, OL);
  const toque = P('M40 36c-10-22 10-30 20-18 10-12 30-4 20 18z', '#fff', OL) + R(40, 32, 40, 8, 3, '#fff', OL);
  // Gorrito navideño: rojo, con borde y pompón blancos y una ramita de acebo.
  const santa = P('M38 36C38 16 52 9 64 11c14 2 26 12 32 29l-6 3c-4-9-9-14-13-15 2 3 4 6 4 8z', '#c8102e', OL) +
    R(34, 31, 52, 11, 5.5, '#fffdf6', OL) + C(94, 44, 6.5, '#fffdf6', OL) +
    E(44, 34, 5, 2.6, '#1f8a4c', S(INK, 1) + ' transform="rotate(-30 44 34)"') + E(52, 34, 5, 2.6, '#1f8a4c', S(INK, 1) + ' transform="rotate(30 52 34)"') + C(48, 35, 2.2, '#d62839', S(INK, 1));
  return { shadow, legs, skirt, torso, arms, head, neck, toque, santa };
}

const OUT = {
  chef: (p, ap) => p.shadow + p.legs('#2b3a6b') + p.torso('#ffffff', P('M60 80v54', 'none', S('#d8dbe6', 1.6)) + dots([[54, 92], [54, 104], [54, 116], [66, 92], [66, 104], [66, 116]], INK) +
    P('M44 108h32v26H44z', ap, OL)) + p.arms('#ffffff') + p.neck + R(50, 76, 20, 6, 3, ap, OL) + p.head('short') + p.toque,
  charro: (p) => p.shadow + p.legs('#1c1f2b', '#2a1a10') + dots([[46, 138], [46, 146], [46, 154], [74, 138], [74, 146], [74, 154]], '#d9dde6', 1.5) +
    p.torso('#1c1f2b', P('M50 80l10 18 10-18v54H50z', '#fff', OL) + P('M53 82l7 6 7-6-7 5z', '#c8102e', S(INK, 1.4)) + dots([[44, 92], [44, 102], [44, 112], [76, 92], [76, 102], [76, 112]], '#d9dde6', 2) + P('M44 120h32', 'none', S('#c8102e', 4))) +
    p.arms('#1c1f2b') + p.neck + p.head('short') + E(60, 34, 46, 9, '#c9a46a', OL) + P('M40 34c0-18 8-26 20-26s20 8 20 26z', '#c9a46a', OL) + P('M42 30c10 3 26 3 36 0', 'none', S('#1c1f2b', 3)) + P('M16 34q44 14 88 0', 'none', S('#e8d9b0', 2)),
  china: (p) => p.shadow + p.skirt('#c8102e', '#2fa84f', 40, dots([[48, 118], [56, 128], [66, 120], [72, 134], [52, 142], [64, 146], [44, 150], [76, 150], [60, 112]], '#f2c14e', 1.8) + P('M50 126q10 8 20 0', 'none', S('#2fa84f', 3))) +
    p.torso('#fffdf6', P('M44 84q16 12 32 0', 'none', S('#e4007c', 4)) + dots([[46, 88], [52, 91], [60, 92], [68, 91], [74, 88]], '#2fa84f')) + p.arms('#fffdf6') +
    P('M36 90q24 20 48 0l4 8q-28 22-56 0z', '#1f6fd1', OL + ' opacity=".95"') + P('M40 96l-6 22M80 96l6 22', 'none', S('#1f6fd1', 4)) + p.neck + p.head('braids') + flower(44, 32, 0.7, '#e4007c') + flower(76, 32, 0.7, '#f2c14e', '#e4007c'),
  tehuana: (p) => p.shadow + p.skirt('#3a1f4f', '#fffdf6', 44, flower(48, 126, 1.0, '#e4007c') + flower(70, 140, 1.1, '#f28c28') + flower(56, 148, 0.8, '#f2c14e', '#e4007c')) +
    p.torso('#3a1f4f', flower(50, 94, 1.1, '#e4007c') + flower(70, 96, 1.0, '#f2c14e', '#d62839') + flower(60, 112, 0.9, '#f28c28') + P('M44 82h32', 'none', S('#f2c14e', 3))) +
    p.arms('#3a1f4f') + p.neck + p.head('long') + [[42, '#e4007c'], [60, '#d62839'], [78, '#f28c28']].map(([x, c]) => flower(x, 30, 0.9, c)).join('') + P('M36 38q24-10 48 0', 'none', S('#2fa84f', 3)),
  jarocha: (p) => p.shadow + p.skirt('#fffdf6', '#e8e2d0', 46, P('M46 108h28l2 34H44z', INK, S(INK, 1)) + flower(60, 120, 0.8, '#e4007c') + P('M40 130q20 8 40 0M36 146q24 8 48 0', 'none', S('#e0dccd', 2))) +
    p.torso('#fffdf6', P('M44 84q16 10 32 0', 'none', S('#e0dccd', 3))) + p.arms('#fffdf6') + P('M34 90q26 18 52 0l2 10q-28 22-56 0z', '#d62839', OL) + p.neck + p.head('bun') +
    flower(76, 34, 1.0, '#d62839') + flower(82, 42, 0.7, '#e4007c') + C(38, 62, 2.6, '#f2c14e', S(INK, 1)) + C(82, 62, 2.6, '#f2c14e', S(INK, 1)),
  jarocho: (p) => p.shadow + p.legs('#fffdf6', '#fffdf6') + p.torso('#fffdf6', P('M52 82v52M68 82v52', 'none', S('#e0dccd', 2)) + dots([[60, 92], [60, 104], [60, 116]], '#c9c2b0')) +
    p.arms('#fffdf6') + p.neck + P('M50 76l10 12 10-12z', '#d62839', OL) + P('M58 86l-4 10M62 86l4 10', 'none', S('#d62839', 3)) + p.head('short') +
    E(60, 34, 40, 8, '#e8d39a', OL) + P('M42 34c0-14 8-20 18-20s18 6 18 20z', '#e8d39a', OL) + P('M42 30h36', 'none', S('#1c1f2b', 3)) + P('M26 36q34 8 68 0', 'none', S('#c9ae6a', 1.4) + ' stroke-dasharray="2 3"'),
  huipil: (p) => p.shadow + p.skirt('#fffdf6', '#fffdf6', 36, P('M28 150q32 12 64 0', 'none', S('#e4007c', 5)) + [[36, '#f28c28'], [52, '#d62839'], [68, '#f28c28'], [84, '#d62839']].map(([x, c]) => flower(x, 148, 0.55, c)).join('')) +
    p.torso('#fffdf6', P('M42 84q18 14 36 0', 'none', S('#2fa84f', 6)) + [[46, 86, '#e4007c'], [54, 90, '#f28c28'], [66, 90, '#e4007c'], [74, 86, '#f28c28']].map(([x, y, c]) => flower(x, y, 0.5, c)).join('') + P('M38 128q22 10 44 0', 'none', S('#e4007c', 4))) +
    p.arms('#fffdf6') + p.neck + p.head('bun') + flower(60, 20, 0.9, '#e4007c') + P('M50 24q10-6 20 0', 'none', S('#d62839', 3)) + C(38, 62, 2.4, '#f2c14e', S(INK, 1)) + C(82, 62, 2.4, '#f2c14e', S(INK, 1)) + P('M48 76q12 8 24 0', 'none', S('#f2c14e', 2) + ' stroke-dasharray="1 3"'),
  raramuri: (p) => p.shadow + p.skirt('#f28c28', '#e4007c', 42, P('M30 132q30 10 60 0', 'none', S('#2fa84f', 5)) + P('M26 146q34 10 68 0', 'none', S('#f2c14e', 5)) + dots([[48, 120], [66, 124], [56, 138], [74, 140], [40, 140]], '#fffdf6', 2)) +
    p.torso('#1f6fd1', dots([[48, 92], [58, 98], [70, 92], [52, 110], [66, 112], [60, 122]], '#f2c14e', 2.2) + dots([[46, 102], [72, 104], [60, 88]], '#e4007c', 2)) + p.arms('#1f6fd1') + p.neck + p.head('long') +
    P('M38 40q22-8 44 0', 'none', S('#d62839', 5)) + P('M82 40l8 14', 'none', S('#d62839', 3)),
  guayabera: (p) => p.shadow + p.legs('#c9b58a', '#6b3e1f') + p.torso('#fbf6ea', P('M48 82v52M54 82v52M66 82v52M72 82v52', 'none', S('#d9cfae', 1.6)) + dots([[60, 92], [60, 104], [60, 116], [60, 128]], '#c9b58a') +
    R(44, 112, 12, 9, 2, 'none', S('#d9cfae', 1.6)) + R(64, 112, 12, 9, 2, 'none', S('#d9cfae', 1.6))) + p.arms('#fbf6ea') + p.neck + p.head('short') +
    E(60, 34, 32, 7, '#f3e4b8', OL) + P('M44 34c0-12 8-18 16-18s16 6 16 18z', '#f3e4b8', OL) + P('M44 30h32', 'none', S('#1c1f2b', 3.4)),
  gala: (p) => p.shadow + p.legs('#1f2d5c', '#1c1f2b') + p.torso('#1f2d5c', P('M50 80l10 16 10-16v20H50z', '#fff', OL) + P('M58 84l2 26 2-26z', '#f2c14e', S(INK, 1.4)) +
    P('M50 80l-4 26 14-10M70 80l4 26-14-10', '#2b3a6b', OL) + P('M70 104l6-2 0 6z', '#e4007c', S(INK, 1)) + dots([[60, 116], [60, 126]], INK, 1.8)) + p.arms('#1f2d5c') + p.neck + p.head('short'),
  smoking: (p) => p.shadow + p.legs('#111522', '#0b0d14') + P('M47 134v26M73 134v26', 'none', S('#3a3f4f', 1.4)) + p.torso('#111522', P('M50 80l10 20 10-20v54H50z', '#fff', OL) +
    P('M50 80l-4 30 14-10M70 80l4 30-14-10', '#2b2f3a', OL) + E(60, 86, 3, 2.4, INK) + P('M51 82l-6 6 6 4zM69 82l6 6-6 4z', INK, S(INK, 1)) + dots([[60, 104], [60, 116]], INK)) + p.arms('#111522') + p.neck + p.head('short'),
  vestido: (p, ap, sk) => p.shadow + P('M42 100l-8 60q26 8 52 0l-8-60z', '#e4007c', OL) + P('M50 112l-6 44M64 112l2 46', 'none', S('#a3005a', 2)) +
    dots([[46, 120], [58, 132], [70, 118], [52, 146], [72, 144], [62, 154]], '#ffd6ec', 1.4) + P('M42 100c0-12 8-20 18-20s18 8 18 20z', '#e4007c', OL) +
    P('M42 90c8-6 28-6 36 0', 'none', S('#ffd6ec', 2) + ' stroke-dasharray="1 3"') + p.arms(sk) + p.neck + p.head('bun') + C(38, 62, 3, '#c9d2e3', S(INK, 1)) + C(82, 62, 3, '#c9d2e3', S(INK, 1)) +
    P('M52 78q8 6 16 0', 'none', S('#c9d2e3', 2.4) + ' stroke-dasharray="0.1 3.4" stroke-linecap="round"'),
  ejecutivo: (p) => p.shadow + p.legs('#111522', '#0b0d14') + p.torso('#1c1f2b', P('M44 82l32 52M76 82L56 112', 'none', S('#3a3f4f', 1.6)) + dots([[50, 94], [50, 106], [50, 118], [70, 94], [70, 106], [70, 118]], '#f2c14e', 2.2) +
    P('M66 88l10-2', 'none', S('#d62839', 3)) + P('M66 92l10-2', 'none', S('#fff', 3)) + P('M66 96l10-2', 'none', S('#2fa84f', 3))) + p.arms('#1c1f2b') + p.neck + R(50, 76, 20, 6, 3, '#fff', OL) + p.head('short') +
    P('M40 36c-8-30 10-38 20-24 10-14 30-6 20 24z', '#fff', OL) + R(40, 32, 40, 8, 3, '#fff', OL) + P('M50 24v8M60 20v12M70 24v8', 'none', S('#d8dbe6', 1.6)),
  navidad: (p) => p.shadow + p.legs('#1f6b3a', '#2a1a10') + p.torso('#c8102e', P('M60 80v54', 'none', S('#fffdf6', 6)) + P('M60 80v54', 'none', S(INK, 1)) +
    dots([[66, 92], [66, 104]], '#f2c14e', 2) + R(38, 118, 44, 7, 2, '#1c1f2b', OL) + R(55, 116.5, 10, 10, 2, '#f2c14e', S(INK, 1.4)) + P('M38 132h44', 'none', S('#fffdf6', 4))) +
    p.arms('#c8102e') + C(26, 117, 6, '#fffdf6', S(INK, 1.6)) + C(94, 117, 6, '#fffdf6', S(INK, 1.6)) +
    p.neck + R(50, 76, 20, 6, 3, '#1f8a4c', OL) + p.head('short') + p.santa,
  navidena: (p) => p.shadow + p.skirt('#c8102e', '#fffdf6', 40, dots([[48, 124], [64, 132], [54, 146], [72, 146], [44, 140]], '#f2c14e', 1.8)) +
    p.torso('#1f8a4c', P('M44 84q16 10 32 0', 'none', S('#fffdf6', 5)) + dots([[60, 96], [60, 106], [60, 116]], '#f2c14e', 2) + P('M44 108h32v18H44z', '#fffdf6', OL) + P('M52 112l8 5 8-5', 'none', S('#c8102e', 2))) +
    p.arms('#1f8a4c') + C(26, 117, 6, '#fffdf6', S(INK, 1.6)) + C(94, 117, 6, '#fffdf6', S(INK, 1.6)) +
    p.neck + P('M54 78l6 5 6-5-6 3z', '#c8102e', S(INK, 1.4)) + p.head('long') + C(38, 62, 2.6, '#f2c14e', S(INK, 1)) + C(82, 62, 2.6, '#f2c14e', S(INK, 1)) + p.santa,
};

// Cada cocinero se ve igual en todas las pantallas que en la cocina: filipina de chef, mandil de su color
// y la apariencia que le elegiste en Cuadrilla.
export const BOT_LOOK = [{ skin: 'canela', hair: 'negro' }, { skin: 'morena', hair: 'castano' }];
export const crewLook = (bot) => bot?.look || BOT_LOOK[bot?.id === 'b2' ? 1 : 0];
export const crewSvg = (bot, size = 170) => chefSvg({ outfit: 'chef', apron: bot?.color || '#e4007c', ...crewLook(bot) }, size);

// SVG del chef. apron: color del mandil y la pañoleta del chef clásico (los cocineros lo usan con su color).
export function chefSvg({ outfit = 'chef', skin = 'canela', hair = 'negro', apron = '#2fa84f' } = {}, size = 170) {
  const [sk, skd] = SKINS[skin] || SKINS.canela;
  const hr = HAIRS[hair] || HAIRS.negro;
  const body = (OUT[outfit] || OUT.chef)(parts(sk, skd, hr), apron, sk);
  const w = Math.round(size * 120 / 170);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${size}" viewBox="0 0 120 170" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
}
