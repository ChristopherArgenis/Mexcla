// Arte vectorial del juego: íconos de ingredientes, ilustraciones de mejoras y platillos.
// Todo se dibuja con trazo de tinta y rellenos planos; las funciones devuelven texto SVG.
const INK = '#0d1a40';

const P = (d, f = 'none', extra = '') => `<path d="${d}" fill="${f}"${extra}/>`;
const C = (cx, cy, r, f = 'none', extra = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}"${extra}/>`;
const E = (cx, cy, rx, ry, f = 'none', extra = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}"${extra}/>`;
const NS = ' stroke="none"';
const shine = (d) => P(d, 'none', ' stroke="#ffffff" stroke-width="1.6" opacity=".75"');

// Piezas reutilizables
const chile = (body, dark, stem = '#4f9a3a', shape = 'M7 9c3-2 7-1 10 2 4 4 7 10 9 16-6-3-12-6-16-10-3-3-4-6-3-8z') =>
  P(shape, body) + P('M7 9c-1-2 0-4 2-5M9 4c1 0 2 1 2 2', 'none', ` stroke="${INK}"`) + P('M6 8c-1-3 1-5 3-4 1 1 0 3-1 4z', stem) +
  (dark ? P('M12 14c3 3 7 7 10 10', 'none', ` stroke="${dark}" stroke-width="1.6" opacity=".6"`) : '');
const leg = (meat, bone = '#fffaf0') =>
  P('M6 24c-2-1-3-3-2-4 1-1 2-1 3 0l3-3c-4-5-2-12 4-13 6-1 11 4 10 10-1 6-8 8-13 4l-3 3c1 1 1 2 0 3-1 1-2 0-2-1-1 1-3 1-3 0z', meat) +
  P('M5 21l4-3', 'none') + P('M4 20c-1 1 0 3 1 3M7 25c1 1 3 0 3-1', 'none') + E(5.5, 23, 1.6, 2.4, bone, ' transform="rotate(45 5.5 23)"') + shine('M14 8c3-1 6 1 7 3');
const seedsPile = (f, n = 7) => {
  const pts = [[9, 22], [15, 23], [21, 22], [12, 18], [18, 18], [15, 14], [24, 19], [7, 18]].slice(0, n);
  return pts.map(([x, y], i) => E(x, y, 3.4, 2.4, f, ` transform="rotate(${(i * 37) % 70 - 35} ${x} ${y})"`)).join('');
};

export const ING_ICONS = {
  tortilla: E(16, 17, 13, 9, '#f3d9a0') + E(16, 15, 13, 9, '#fbe7b9') + C(11, 13, 1, '#c99a52', NS) + C(19, 17, 1.2, '#c99a52', NS) + C(21, 12, .8, '#c99a52', NS) + C(13, 18, .8, '#c99a52', NS),
  tortilla_harina: E(16, 17, 13, 9, '#efe6d3') + E(16, 15, 13, 9, '#fffaf0') + E(11, 13, 2, 1.2, '#d8a56a', NS) + E(20, 17, 2.4, 1.3, '#d8a56a', NS) + E(21, 11, 1.2, .8, '#d8a56a', NS),
  masa: P('M5 22c0-7 5-12 11-12s11 5 11 12c0 3-5 5-11 5S5 25 5 22z', '#f2cf63') + P('M10 15c2-2 5-3 8-2', 'none', ' stroke="#ffffff" stroke-width="1.6" opacity=".7"') + C(13, 20, .8, '#c89a2a', NS) + C(19, 21, .8, '#c89a2a', NS),
  pan: P('M3 18c0-6 6-10 13-10s13 4 13 10-6 8-13 8S3 24 3 18z', '#dc9a4c') + P('M9 14c3 1 5 3 6 6M15 12c3 1 5 3 6 6', 'none', ' stroke="#8a4f1c" stroke-width="1.8"') + shine('M7 13c2-2 4-3 6-3'),
  harina: P('M8 8l2-3h12l2 3 1 18c0 2-1 3-3 3H10c-2 0-3-1-3-3z', '#fffaf0') + P('M8 8h16', 'none') + P('M16 13v11M16 15c-2-1-3-2-3-3M16 15c2-1 3-2 3-3M16 19c-2-1-3-2-3-3M16 19c2-1 3-2 3-3', 'none', ' stroke="#d79a3a"'),
  pescado: P('M3 16c4-6 10-8 16-6 3 1 5 3 6 5l4-4v12l-4-4c-1 2-3 4-6 5-6 2-12 0-16-6z', '#7fb2ff') + C(9, 14.5, 1.3, INK, NS) + P('M15 11c1 3 1 6 0 9', 'none') + shine('M7 18c3 2 7 2 10 1'),
  langosta: P('M12 10c0-3 2-5 4-5s4 2 4 5v12c0 3-2 5-4 5s-4-2-4-5z', '#e8453c') + P('M12 14h8M12 18h8M12 22h8', 'none') + P('M12 9C8 8 5 5 5 2M20 9c4-1 7-4 7-7', 'none') +
    P('M12 12c-4 0-7 3-7 7 2 0 4-1 5-3', '#e8453c') + P('M20 12c4 0 7 3 7 7-2 0-4-1-5-3', '#e8453c') + P('M14 27l2 3 2-3', '#e8453c'),
  almeja: P('M4 20C4 11 9 6 16 6s12 5 12 14l-4 3H8z', '#c98a5c') + P('M16 7v15M11 8l2 14M21 8l-2 14M7 12l4 10M25 12l-4 10', 'none', ' stroke="#7a4a28"') + P('M7 23h18l-2 3H9z', '#a86a40'),
  camaron: P('M24 8c-9-1-17 4-18 12-1 5 3 8 7 7l1-3c-3 0-5-1-4-4 1-5 7-8 13-8z', '#ff9a7a') + P('M11 14l3 2M9 18l3 1M16 11l2 3', 'none') + P('M24 8c2 0 4 1 4 3-2 0-3 0-4-1', '#ff9a7a') + P('M13 27c1 2 3 3 4 2-1-1-2-2-2-3', '#ff9a7a') + C(22, 10, .8, INK, NS) + P('M25 9c2-3 4-4 6-4M24 10c3-1 5 0 6 1', 'none'),
  jaiba: E(16, 19, 10, 7, '#f07a4a') + P('M6 17c-3-1-4-5-2-8 1 2 2 3 4 3M26 17c3-1 4-5 2-8-1 2-2 3-4 3', '#f07a4a') + P('M8 23l-4 3M10 25l-3 4M24 23l4 3M22 25l3 4', 'none') + C(13, 14, 1.4, '#fff', '') + C(19, 14, 1.4, '#fff', '') + shine('M10 18c2-2 5-3 8-3'),
  ostion: P('M4 18c0-7 6-12 13-12 7 0 11 4 11 9 0 7-7 11-14 11-6 0-10-3-10-8z', '#b9c0d0') + P('M8 17c0-4 4-7 9-7s8 3 8 6-4 7-9 7-8-2-8-6z', '#eef1f8') + C(17, 16, 2.4, '#fffaf0') + shine('M16 15c1-1 2-1 2 0'),
  pejelagarto: P('M2 17c3-3 8-4 14-4 5 0 9 1 11 3l3-3v8l-3-2c-2 2-6 3-11 3-6 0-11-1-14-5z', '#8a9a5b') + P('M2 17h7', 'none') + C(11, 15, 1, INK, NS) + P('M14 14l1 6M18 14l1 6M22 15l0 5', 'none', ' stroke="#5d6b38"'),
  res: P('M5 12c3-5 12-6 18-3 5 3 6 9 3 13-3 5-11 6-17 3-5-3-7-8-4-13z', '#c0392b') + P('M7 13c3-4 10-5 15-2', 'none', ' stroke="#fff3df" stroke-width="2.6"') + E(17, 18, 3, 2, '#fff3df') + P('M10 20c2 1 4 1 5 0', 'none', ' stroke="#8f1d14"'),
  cerdo: P('M6 10c4-4 14-4 19 1 4 5 2 13-5 15-6 2-13-1-15-6-1-4-1-7 1-10z', '#f5a3a3') + P('M7 11c4-4 13-4 17 1', 'none', ' stroke="#fffaf0" stroke-width="2.6"') + C(14, 17, 3, '#fffaf0') + C(14, 17, 1.2, '#e8d9c0', NS),
  pollo: C(4.5, 25, 2.4, '#fffaf0') + C(7, 27.5, 2.4, '#fffaf0') + P('M5 25.5l6.5-6.5 2.5 2.5-6.5 6.5z', '#fffaf0') +
    P('M11 21c-3-6 0-15 8-17 6-1 10 4 9 10-1 7-8 11-14 9z', '#e7a25a') + shine('M15 8c2-2 5-2 7 0') + C(18, 15, .9, '#b86a2e', NS) + C(22, 11, .9, '#b86a2e', NS),
  pavo: P('M4 21c0-7 6-12 13-12 7 0 11 5 11 10 0 4-4 7-12 7S4 25 4 21z', '#b86a2e') + P('M7 22c3 2 15 2 19-1', 'none') + P('M24 12l4-4M22 11l3-5', 'none') + C(28, 7.5, 1.6, '#fffaf0') + C(25.5, 5.5, 1.6, '#fffaf0') + shine('M9 14c3-2 6-3 9-2') + P('M3 26h26', 'none', ' stroke-width="2"'),
  cabrito: P('M8 25c-3-4-2-12 4-16 5-3 11-3 14 1 2 3 0 7-4 9l-6 2c-3 1-5 3-8 4z', '#d08a54') + P('M24 14l4-6M26 9c1-1 3-1 3 1s-2 2-3 1', '#fffaf0') + shine('M11 13c2-2 5-3 8-3'),
  borrego: P('M7 26c-3-4-2-11 3-15 5-4 12-4 15 0 3 4 1 8-4 10-4 1-8 2-10 4z', '#b56a43') + P('M22 13c2-3 4-5 6-5', 'none', ' stroke-width="3"') + C(28.5, 7.5, 1.8, '#fffaf0') + P('M10 18c3-1 6-1 9 0M11 22c2-1 4-1 6 0', 'none', ' stroke="#7a3f22"'),
  carne_seca: P('M5 8l12-3 2 3-12 4z', '#8a3a1f') + P('M7 15l15-4 2 3-15 4z', '#a5472a') + P('M9 22l16-4 2 3-16 5z', '#8a3a1f') + P('M9 7l5-1M11 14l6-2M13 22l6-2', 'none', ' stroke="#5a2412"'),
  cecina: P('M4 11c5-3 10 2 15-1 4-2 7-1 9 1-1 5-1 9 0 13-3 2-7 1-10 2-5 2-10-1-14 1 1-5 1-11 0-16z', '#c0392b') + P('M8 15c4-1 8 1 12-1M7 20c5-1 9 1 14-1', 'none', ' stroke="#fff3df" stroke-width="1.4"'),
  tasajo: P('M3 12c6-4 20-4 26 0v4c-6-3-20-3-26 0z', '#b33a24') + P('M3 16c6 3 20 3 26 0v4c-6 4-20 4-26 0z', '#cf5a3a') + P('M8 13c4-1 12-1 16 0', 'none', ' stroke="#fff3df"'),
  chorizo: P('M4 10c0-3 3-4 5-3l3 2c2 2 1 5-1 6-3 2-7 0-7-5z', '#b8322a') + P('M12 11c2-2 5-2 7 0 2 3 1 6-2 7-3 1-6-2-5-7z', '#c43a2e') + P('M19 14c2-1 5-1 7 1 2 3 0 7-3 7s-5-3-4-8z', '#b8322a') + P('M9 7l2-2M18 10l2-2M25 13l2-2', 'none') + C(8, 11, .8, '#fff', NS) + C(15, 14, .8, '#fff', NS) + C(22, 18, .8, '#fff', NS),
  chicharron: P('M3 18c2-5 5-1 7-5 2-4 5 0 7-3 2-3 5 1 7-2 2-2 4 1 5 3-1 4-4 2-6 6-2 3-5 0-7 3-2 3-5-1-7 2-3 2-6 0-6-4z', '#e9b04a') + P('M7 18c2-1 3-3 5-3M15 15c2-1 3-2 5-2', 'none', ' stroke="#b87a1e"'),
  queso: P('M4 14l16-7 8 5-16 7z', '#fffbe8') + P('M4 14v10l8 5V19z', '#fff3c4') + P('M12 19l16-7v10l-16 7z', '#f7e7a8') + C(18, 22, 1.4, '#e8d38a') + C(23, 17, 1.1, '#e8d38a') + C(8, 22, 1.1, '#e8d38a'),
  quesillo: C(16, 17, 11, '#fff7dc') + P('M16 17m-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0M16 17m-3.5 0a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0', 'none', ' stroke="#e3cf8f"') + P('M27 17c2 2 2 5 0 7', 'none'),
  huevo: P('M16 4c5 0 10 8 10 15 0 6-4 10-10 10S6 25 6 19C6 12 11 4 16 4z', '#fff3df') + shine('M11 12c1-3 3-5 5-5'),
  jitomate: C(16, 18, 11, '#e8453c') + P('M16 7l-2-3M16 8c-3-2-6-1-7 1 3 0 5 1 7 0 2 1 4 0 7 0-1-2-4-3-7-1z', '#4f9a3a') + shine('M9 15c1-3 3-4 5-5'),
  tomate_verde: C(16, 19, 9, '#a9d86e') + P('M6 15c1-7 6-11 10-11s9 4 10 11c-2-3-5-4-10-4s-8 1-10 4z', '#e8dca8') + P('M16 4v7M11 6l2 6M21 6l-2 6', 'none', ' stroke="#b8a868"') + shine('M11 20c0 2 1 3 2 4'),
  cebolla: P('M16 3c1 4 2 5 5 7 5 3 7 7 6 11-1 5-5 8-11 8S6 26 5 21c-1-4 1-8 6-11 3-2 4-3 5-7z', '#fff7e8') + P('M16 10c-3 4-4 10-2 17M16 10c3 4 4 10 2 17', 'none', ' stroke="#d9c7a0"') + P('M13 29l-1 2M16 29v2M19 29l1 2', 'none'),
  cebolla_morada: P('M16 3c1 4 2 5 5 7 5 3 7 7 6 11-1 5-5 8-11 8S6 26 5 21c-1-4 1-8 6-11 3-2 4-3 5-7z', '#9b3a8a') + P('M16 10c-3 4-4 10-2 17M16 10c3 4 4 10 2 17', 'none', ' stroke="#d7a0cf"') + shine('M9 17c0-2 1-4 3-5'),
  col: C(16, 17, 12, '#9fd86a') + P('M16 5c-4 4-5 14 0 24M16 5c4 4 5 14 0 24M5 13c5 1 9 3 11 6M27 13c-5 1-9 3-11 6', 'none', ' stroke="#4f9a3a"') + P('M16 17c-2 0-3-2-3-4M16 17c2 0 3-2 3-4', 'none', ' stroke="#4f9a3a"'),
  lechuga: P('M16 29C8 27 3 20 4 12c1-4 4-6 6-6 1-2 4-3 6-2 2-1 5 0 6 2 3 0 6 2 6 6 1 8-4 15-12 17z', '#7ccf5a') + P('M16 28V9M16 15l-5-4M16 15l5-4M16 21l-6-4M16 21l6-4', 'none', ' stroke="#3f8a2a"'),
  papa: P('M5 16c0-6 6-10 12-10 6 0 11 4 11 9 0 7-6 11-13 11-6 0-10-4-10-10z', '#c9a06a') + C(11, 13, .9, '#7a5a30', NS) + C(19, 11, .9, '#7a5a30', NS) + C(21, 19, .9, '#7a5a30', NS) + C(13, 21, .9, '#7a5a30', NS) + shine('M9 12c2-2 4-3 6-3'),
  pepino: P('M5 22C3 19 6 14 12 10s13-5 15-2c2 3-1 8-7 12S7 25 5 22z', '#3f9a4a') + P('M9 19c4-3 9-6 14-8', 'none', ' stroke="#a9e08a" stroke-width="1.4"') + C(12, 14, .7, '#a9e08a', NS) + C(20, 11, .7, '#a9e08a', NS) + C(16, 19, .7, '#a9e08a', NS),
  rabano: C(16, 19, 9, '#e0306a') + P('M16 28v3', 'none') + P('M16 10c-2-4-6-6-9-5 1 3 4 5 9 5zM16 10c1-4 4-7 8-7 0 4-3 7-8 7z', '#4f9a3a') + shine('M10 17c1-3 3-4 5-4'),
  nopal: P('M16 29c-5 0-9-5-9-12S11 3 16 3s9 7 9 14-4 12-9 12z', '#4fae4a') + [[13, 9], [19, 10], [11, 16], [17, 16], [21, 19], [13, 23], [18, 24]].map(([x, y]) => C(x, y, .9, '#fff3c4', ' stroke-width="1"')).join('') + P('M16 29v2', 'none'),
  zanahoria: P('M22 6c3 2 4 5 3 7L9 29c-2 1-3 0-3-2L18 8c1-2 3-3 4-2z', '#f28c28') + P('M14 14l3 2M11 19l3 2M17 11l2 1', 'none') + P('M22 6c0-3 2-4 4-4-1 2-1 3-2 5M23 7c2-2 5-2 7 0-2 1-4 1-6 1', '#4f9a3a'),
  flor_calabaza: P('M16 20c-4-1-8-5-8-11 3 1 5 3 6 5 0-4 1-8 2-10 1 2 2 6 2 10 1-2 3-4 6-5 0 6-4 10-8 11z', '#f7a51e') + P('M16 20v9', 'none', ' stroke="#4f9a3a" stroke-width="2"') + P('M16 26c-3 0-6-2-7-4 3 0 5 1 7 3', '#4f9a3a') + P('M16 8v10', 'none', ' stroke="#d9780a"'),
  elote: P('M16 3c5 0 7 6 7 13s-2 13-7 13-7-6-7-13 2-13 7-13z', '#f6c844') + P('M12 9h8M11 14h10M11 19h10M12 24h8M16 4v24M13 5c-1 7-1 16 0 22M19 5c1 7 1 16 0 22', 'none', ' stroke="#c99a1e" stroke-width="1"') +
    P('M9 16c-3 4-3 10 1 14 2-4 4-6 6-6', '#6cc04a') + P('M23 16c3 4 3 10-1 14-2-4-4-6-6-6', '#4f9a3a'),
  chipilin: P('M16 30V4', 'none', ' stroke="#3f7a2a" stroke-width="1.6"') + [6, 11, 16, 21].map((y) => E(11, y + 2, 4, 2, '#6cc04a', ` transform="rotate(-25 11 ${y + 2})"`) + E(21, y + 2, 4, 2, '#6cc04a', ` transform="rotate(25 21 ${y + 2})"`)).join('') + E(16, 4, 2, 3, '#6cc04a'),
  chile_verde: chile('#3fa04a', '#bfe8a0', '#3f7a2a', 'M8 8c3-1 6 1 9 5 4 5 8 10 11 15-6-2-12-6-16-11-3-3-5-7-4-9z'),
  chile_poblano: chile('#1f6b3a', '#5fb06a', '#3f7a2a', 'M7 9c4-3 9-1 12 3 4 5 6 10 8 15-5-1-11-4-15-8-4-4-6-8-5-10z'),
  chile_agua: chile('#9fd86a', '#e8f7cc', '#4f9a3a', 'M7 9c3-2 6-1 9 2 5 4 9 9 12 16-7-2-13-6-17-10-3-3-5-6-4-8z'),
  aguacate: P('M16 3c4 0 6 5 8 9 3 5 3 10 0 14-2 3-5 4-8 4s-6-1-8-4c-3-4-3-9 0-14 2-4 4-9 8-9z', '#3d6b2a') + P('M16 7c3 0 5 4 6 7 2 4 2 8 0 11-2 2-4 3-6 3s-4-1-6-3c-2-3-2-7 0-11 1-3 3-7 6-7z', '#d7ec8a', ' stroke-width="1"') + C(16, 20, 4.4, '#9a5a2a') + shine('M14 18c1-1 2-1 3-1'),
  pina: E(16, 21, 8, 9, '#f2b632') + P('M10 15l12 12M8 20l10 9M13 13l11 11M22 15L10 27M24 20l-9 9M19 13L8 24', 'none', ' stroke="#b87a1e" stroke-width="1"') + P('M16 12c-3-3-6-4-8-3 2 0 4 2 5 4M16 12c0-4 1-7 0-10-2 3-2 6 0 10zM16 12c3-3 6-4 8-3-2 0-4 2-5 4', '#4f9a3a'),
  platano: P('M5 9c1 8 6 15 14 18 4 1 7 0 9-1-1-1-3-1-5-1-7-1-12-7-14-16z', '#3d3a26') + P('M7 9c2 7 6 13 13 15', 'none', ' stroke="#f2c14e" stroke-width="1.4"') + P('M5 9l-1-4 3 0 2 4z', '#3d3a26'),
  granada: C(16, 18, 11, '#c0263a') + P('M13 7l1-4 2 2 2-2 1 4z', '#c0263a') + shine('M9 14c1-3 3-5 6-5') + C(20, 21, 1.2, '#ff8a9a', NS) + C(17, 24, 1.2, '#ff8a9a', NS) + C(22, 17, 1.2, '#ff8a9a', NS),
  membrillo: P('M4 13l8-6h16l-8 6z', '#e88a4a') + P('M4 13h16v12H4z', '#c8522a') + P('M20 13l8-6v12l-8 6z', '#a8401e') + shine('M7 16h6'),
  limon: P('M6 16c0-6 5-10 10-10s10 4 10 10-5 10-10 10S6 22 6 16z', '#6cc04a') + P('M26 16l3 0', 'none') + P('M16 6c0-2 1-3 3-3', 'none', ' stroke="#3f7a2a" stroke-width="1.6"') + shine('M10 12c2-2 4-3 6-3'),
  lima: P('M5 16c0-6 5-10 11-10s11 4 11 10-5 10-11 10S5 22 5 16z', '#eadf5a') + P('M27 16c1 0 3 0 3 0-1 1-2 1-3 1', '#eadf5a') + P('M8 16h0', 'none') + shine('M9 12c2-2 4-3 6-3') + C(12, 19, .7, '#b8a82a', NS) + C(19, 13, .7, '#b8a82a', NS),
  frijol: seedsPile('#3a1f2e'),
  arroz: P('M4 16h24c0 7-5 12-12 12S4 23 4 16z', '#7fb2ff') + P('M5 16c0-5 5-8 11-8s11 3 11 8z', '#fffaf0') + [[10, 12], [14, 10], [18, 11], [22, 13], [13, 14], [19, 14], [16, 12]].map(([x, y], i) => E(x, y, 1.4, .7, '#e8dfcc', ` transform="rotate(${i * 30} ${x} ${y})" stroke-width=".8"`)).join(''),
  maiz_pozolero: seedsPile('#fff7e0', 8),
  pepita: [[10, 10], [20, 9], [9, 20], [19, 20], [15, 15], [24, 15]].map(([x, y], i) => P(`M${x} ${y - 5}c3 0 4 3 4 5s-2 5-4 5-4-2-4-5 1-5 4-5z`, '#8fc06a', ` transform="rotate(${i * 25 - 40} ${x} ${y})"`)).join(''),
  nuez: P('M16 4c6 0 10 5 10 12s-4 12-10 12S6 23 6 16 10 4 16 4z', '#c98a4a') + P('M16 4v24M10 9c2 2 2 5 0 7s-2 5 0 7M22 9c-2 2-2 5 0 7s2 5 0 7', 'none', ' stroke="#7a4a22"'),
  ajonjoli: [[9, 10], [15, 8], [21, 11], [11, 16], [18, 15], [24, 17], [8, 22], [14, 22], [20, 21], [16, 27]].map(([x, y], i) => E(x, y, 2.6, 1.5, '#fff3d6', ` transform="rotate(${i * 41 % 90 - 45} ${x} ${y})" stroke-width="1.1"`)).join(''),
  chile_seco: P('M7 7c3-1 6 1 8 4 3 4 5 9 9 13 1 1 1 3-1 3-5 0-10-4-13-9-3-4-4-9-3-11z', '#7a1a1a') + P('M10 11c2 1 3 3 4 5M13 17c2 2 4 4 7 6', 'none', ' stroke="#b8402a"') + P('M7 7c-1-2 0-4 2-4', 'none', ` stroke="${INK}"`) + P('M5 6c0-2 2-3 3-2l1 3z', '#6a6a2a'),
  achiote: P('M5 18c0-7 5-12 11-12s11 5 11 12c0 6-5 9-11 9S5 24 5 18z', '#c8401e') + [[11, 15], [16, 13], [21, 15], [13, 20], [19, 20]].map(([x, y]) => C(x, y, 1.6, '#ff6a3a', ' stroke-width="1"')).join(''),
  aceituna: E(11, 18, 6, 7.5, '#6a7a2a') + E(21, 16, 6, 7.5, '#4a5a1a') + C(11, 18, 2, '#e8453c', ' stroke-width="1"') + C(21, 16, 2, '#e8453c', ' stroke-width="1"'),
  chocolate: E(16, 20, 12, 6, '#4a2a1d') + P('M4 16c0 2 0 4 0 4M28 16v4', 'none') + E(16, 16, 12, 6, '#6b3a24') + P('M16 10v12M5 15l22 2M7 12l18 8M7 20l18-8', 'none', ' stroke="#4a2a1d" stroke-width="1.2"'),
  piloncillo: P('M16 3l10 23c-6 3-14 3-20 0z', '#8a4f1c') + P('M6 26c6 3 14 3 20 0', 'none') + shine('M14 9l-4 12'),
};

// Color de fondo de la ficha según la categoría.
export const CAT_BG = { masa: '#fff3c4', grano: '#f3e6cf', marisco: '#dff1ff', carne: '#ffe3dc', lacteo: '#fffbe8', verdura: '#e3f6d8', fruta: '#f1f6d0', citrico: '#f4f8c8', especia: '#ffe1d6', dulce: '#f3e1d6' };

export function ingSvg(id, size = 28) {
  const inner = ING_ICONS[id] || C(16, 16, 10, '#ddd');
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${inner}</svg>`;
}

// ───────────── Mejoras (lienzo 80 × 80) ─────────────
export const UPGRADE_ART = {
  refri: P('M20 6h40a4 4 0 0 1 4 4v62a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z', '#cfeaf7') + P('M16 32h48') + P('M24 16v8M24 40v14', 'none', ' stroke-width="4"') +
    P('M48 46v18M40 50l16 10M40 60l16-10', 'none', ' stroke="#4f9ad8" stroke-width="3"') + P('M22 76v3M58 76v3', 'none', ' stroke-width="4"'),
  cuchillos: // Cuchillo de chef y molcajete con tejolote
    P('M8 40L44 8c3-2 6 0 5 3L22 48z', '#e8edf5') + P('M12 38l28-24', 'none', ' stroke="#ffffff" stroke-width="2"') + P('M22 48l-8 8c-2 2-5 2-6 0s-1-4 1-6l8-8z', '#8a4f1c') + C(13, 52, 1.2, '#f2c14e', NS) +
    P('M30 56c0-8 8-12 20-12s20 4 20 12c0 8-8 13-20 13s-20-5-20-13z', '#7a8199') + E(50, 52, 17, 6, '#5a6078') + P('M38 68l-3 8M62 68l3 8M50 70v8', 'none', ' stroke-width="4"') +
    P('M56 30l8-8c2-2 5-1 5 1l-7 22c-1 2-4 2-5 1z', '#9aa1b8') + C(36, 60, 1.4, '#9aa1b8', NS) + C(60, 62, 1.4, '#9aa1b8', NS),
  estufa: // Comal sobre quemador con flamas visibles
    E(40, 30, 32, 8, '#2a2e40') + E(40, 27, 32, 8, '#4a4f66') + E(32, 25, 9, 3, '#fbe7b9', ' stroke-width="2"') + E(52, 27, 7, 2.4, '#fbe7b9', ' stroke-width="2"') +
    P('M24 60c-5-7-1-13 3-16 0 5 2 7 4 7-1-7 4-12 9-16 0 7 3 11 6 13 0-4 2-7 5-9 3 7 5 13 1 21z', '#f28c28') + P('M32 60c-2-5 1-8 3-10 1 3 3 5 5 5 0-4 2-6 4-8 2 5 3 9 1 13z', '#f2c14e') +
    P('M12 60h56v8H12z', '#3a3f55') + P('M16 68v8M64 68v8', 'none', ' stroke-width="4"'),
  servicio: // Riel de comandas y campana
    P('M6 12h68', 'none', ' stroke-width="4"') + P('M12 14h14v22l-3-2-2 2-2-2-2 2-2-2-3 2z', '#ffffff') + P('M32 14h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z', '#fff3c4') + P('M52 14h14v24l-3-2-2 2-2-2-2 2-2-2-3 2z', '#ffffff') +
    P('M15 20h8M15 25h6M35 20h8M35 24h5M55 20h8M55 25h6M55 30h4', 'none', ' stroke-width="2"') +
    P('M22 70a18 18 0 0 1 36 0z', '#f2c14e') + P('M18 70h44', 'none', ' stroke-width="4"') + C(40, 50, 3, '#f2c14e') + P('M30 64c1-4 4-7 8-8', 'none', ' stroke="#ffffff" stroke-width="3"'),
  letrero: // Letrero con focos y papel picado
    P('M14 22h52v30H14z', '#1f3c88') + P('M18 26h44v22H18z', '#e4007c') + P('M26 37h28', 'none', ' stroke="#ffffff" stroke-width="5"') +
    [18, 30, 42, 54, 62].map((x) => C(x, 22, 3, '#f2c14e')).join('') + P('M24 52v22M56 52v22', 'none', ' stroke-width="4"') +
    P('M6 8q34 10 68 0', 'none', ' stroke-width="2"') + P('M12 10l4 8 4-7zM30 13l4 8 4-8zM48 13l4 8 4-8zM64 10l4 7 4-8z', '#5fd38a', ' stroke-width="2"'),
  proveedor: // Caja de insumos con sello de convenio
    P('M10 34l30-12 30 12-30 12z', '#e8b36a') + P('M10 34v28l30 12V46z', '#d79a5a') + P('M70 34v28L40 74V46z', '#c08040') + P('M18 40l6 2v10l-6-2z', '#5fd38a', ' stroke-width="2"') +
    C(58, 20, 12, '#e4007c') + P('M52 20l4 4 8-8', 'none', ' stroke="#ffffff" stroke-width="4"') + P('M50 30l-3 10 7-4 4 6 2-10', '#e4007c', ' stroke-width="2"'),
  capacitacion: // Gorro de chef con estrella y libreta
    P('M20 40c-10 0-12-14-2-16 0-10 14-14 22-6 8-8 22-4 22 6 10 2 8 16-2 16z', '#ffffff') + P('M24 40h32v14H24z', '#ffffff') + P('M24 48h32', 'none') +
    P('M40 26l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z', '#f2c14e', ' stroke-width="2"') +
    P('M14 60h52v14H14z', '#7fb2ff') + P('M40 60v14M20 66h14M46 66h14', 'none', ' stroke-width="2"'),
};

export function upgradeSvg(key, size = 80) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 80 80" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${UPGRADE_ART[key] || ''}</svg>`;
}

// ───────────── Platillos (lienzo 160 × 110, vista desde arriba) ─────────────
const plato = (fill = '#ffffff', rim = '#e9f0ff') => E(80, 58, 72, 46, fill) + E(80, 56, 56, 34, rim, ' stroke-width="2"') + P('M22 40c4-8 12-14 20-17', 'none', ' stroke="#4f7bd9" stroke-width="3" opacity=".5"');
const sesame = (pts) => pts.map(([x, y], i) => E(x, y, 1.8, 1, '#fff7e0', ` transform="rotate(${i * 40} ${x} ${y})" stroke-width=".8"`)).join('');
const strands = (x, y, n, len, col, ang = 0) => Array.from({ length: n }, (_, i) => P(`M${x + i * 4} ${y + (i % 2) * 3}q${len / 2} ${-4 + (i % 3) * 3} ${len} ${(i % 2) * 4}`, 'none', ` stroke="${col}" stroke-width="2.6" transform="rotate(${ang} ${x} ${y})"`)).join('');

export const DISH_ART = {
  'Mole negro tradicional':
    plato() + P('M36 60c0-16 20-26 44-26s44 10 44 26-20 22-44 22-44-6-44-22z', '#3a1f17') +
    P('M54 54c2-10 14-14 24-12 6-4 16-2 18 4 6 2 8 10 2 14-4 6-14 8-22 6-10 2-20-2-22-8z', '#5a2e1f') + P('M62 50c6-3 12-3 16 0M80 46c4-1 8 0 10 3', 'none', ' stroke="#7a4a30" stroke-width="2"') +
    sesame([[64, 52], [72, 48], [80, 55], [70, 60], [88, 52], [76, 63], [60, 62], [92, 62], [50, 54]]) +
    E(112, 44, 18, 10, '#e8743a') + [[106, 42], [112, 46], [118, 42], [110, 40], [116, 48]].map(([x, y]) => E(x, y, 2, 1, '#ffd9a0', ' stroke-width=".8"')).join('') + C(118, 44, 1.6, '#4fae4a', ' stroke-width=".8"'),
  'Tlayuda con tasajo':
    P('M8 92h144v10H8z', '#b98a5a') + E(80, 56, 66, 42, '#e9c27a') + E(80, 54, 66, 42, '#f3d79c') + [[40, 40], [120, 70], [60, 80], [110, 34], [30, 62], [130, 52]].map(([x, y]) => C(x, y, 2.6, '#c08a3a', NS)).join('') +
    E(80, 54, 52, 32, '#3a2230', ' stroke-width="1.5"') +
    P('M44 46c10-6 20 4 30-2s20 4 32-2', 'none', ' stroke="#fff7dc" stroke-width="5"') + P('M48 62c10-4 18 4 28 0s18 2 28-2', 'none', ' stroke="#fff7dc" stroke-width="5"') +
    P('M56 36l22 6M84 64l22-4M52 54l20 4', 'none', ' stroke="#b33a24" stroke-width="6"') +
    strands(46, 70, 6, 10, '#a9e08a', -10) + strands(94, 40, 5, 10, '#a9e08a', 10) +
    P('M96 56c6-4 14-2 16 2-6 2-12 2-16-2z', '#c7e27a') + P('M100 62c6-3 13-1 14 3-6 1-11 1-14-3z', '#c7e27a'),
  'Chiles de agua rellenos':
    plato() + P('M30 58c0-14 22-24 50-24s50 10 50 24-22 20-50 20-50-6-50-20z', '#e0402e') +
    P('M38 46c18-8 50-6 70 4 4 3 2 8-4 8-24 2-48 0-62-4-6-2-8-6-4-8z', '#a9d86e') + P('M108 50c6-2 10 0 12 4', 'none', ' stroke="#4f9a3a" stroke-width="4"') +
    P('M40 64c18-6 46-4 66 4 4 2 2 7-4 7-22 1-46-1-60-5-6-2-6-5-2-6z', '#9fd060') + P('M106 68c6-1 10 1 11 5', 'none', ' stroke="#4f9a3a" stroke-width="4"') +
    [[50, 48], [70, 47], [90, 50], [56, 66], [78, 66], [96, 70]].map(([x, y]) => E(x, y, 4, 2, '#3f5a2a', ' stroke="none" opacity=".35"')).join('') +
    P('M48 54c10 2 24 2 40 0M52 71c10 2 24 2 38 0', 'none', ' stroke="#fff7dc" stroke-width="3"'),
  'Cochinita pibil':
    P('M10 60c10-30 50-46 90-40 30 4 50 20 50 40-10 26-60 40-100 32-26-6-44-18-40-32z', '#3f8a3a') + P('M20 60c20-10 60-16 120-6', 'none', ' stroke="#2a6a2a" stroke-width="2"') +
    P('M36 58c4-16 26-24 46-22s34 10 32 22c-2 12-20 18-40 16-22-2-40-6-38-16z', '#d9662a') +
    strands(44, 46, 9, 14, '#b8461a', 8) + strands(52, 62, 8, 14, '#b8461a', -6) +
    [[70, 50], [86, 56], [64, 62], [94, 48]].map(([x, y]) => E(x, y, 6, 4, 'none', ` stroke="#e05aa8" stroke-width="2.4"`)).join('') +
    E(124, 70, 16, 8, '#f3d79c') + E(124, 66, 16, 8, '#fbe7b9'),
  'Panuchos de pavo':
    plato() + [[52, 50], [92, 44], [80, 72]].map(([x, y]) =>
      E(x, y + 2, 22, 13, '#d9a85a') + E(x, y, 22, 13, '#e9c27a') + E(x, y, 18, 10, '#3a2230', ' stroke-width="1"') +
      strands(x - 14, y - 4, 6, 8, '#c98a4a', 0) + strands(x - 12, y + 2, 5, 6, '#a9e08a', 0) + C(x + 6, y - 2, 4, '#e8453c', ' stroke-width="1.5"') +
      E(x - 6, y + 4, 4, 2.4, 'none', ' stroke="#e05aa8" stroke-width="2"') + E(x + 10, y + 5, 5, 2.4, '#b8d86a', ' stroke-width="1.2"')).join(''),
  'Sopa de lima':
    E(80, 60, 66, 42, '#ffffff') + E(80, 56, 56, 34, '#f2c14e') + E(80, 56, 48, 28, '#f7d877', NS) +
    strands(52, 46, 6, 14, '#fff3df', 0) + strands(70, 62, 5, 12, '#fff3df', 0) +
    P('M58 64l14-6M86 40l16 4M96 62l14-8M48 52l10 6', 'none', ' stroke="#d9a04a" stroke-width="5"') +
    C(104, 46, 11, '#d6e86a') + C(104, 46, 8, '#f4f8c8', ' stroke-width="1"') + P('M104 38v16M96 46h16M98 40l12 12M110 40l-12 12', 'none', ' stroke="#d6e86a" stroke-width="1.2"') +
    C(62, 50, 2, '#4fae4a', ' stroke-width="1"') + C(90, 66, 2, '#4fae4a', ' stroke-width="1"') + C(74, 44, 1.6, '#4fae4a', ' stroke-width="1"'),
};

export function dishSvg(name, w = 160) {
  const inner = DISH_ART[name];
  if (!inner) return '';
  return `<svg width="${w}" height="${Math.round(w * 110 / 160)}" viewBox="0 0 160 110" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${inner}</svg>`;
}

// ───────────── Escenas pequeñas para las secciones ─────────────
const svg = (w, h, vb, inner, sw = 3, cls = '') =>
  `<svg${cls ? ` class="${cls}"` : ''} width="${w}" height="${h}" viewBox="${vb}" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round">${inner}</svg>`;

export const truckSvg = (w = 92) => svg(w, Math.round(w * 64 / 92), '0 0 92 64',
  P('M4 12h52v34H4z', '#f28c28') + P('M56 22h16l14 14v10H56z', '#ffd48a') + P('M62 26h9l8 9H62z', '#9fd8ef') +
  C(20, 50, 8, INK) + C(20, 50, 3, '#fff') + C(70, 50, 8, INK) + C(70, 50, 3, '#fff') + P('M14 24h28M14 32h20', 'none', ' stroke="#fff" stroke-width="4"'));

export const basketSvg = (w = 92) => svg(w, Math.round(w * 64 / 92), '0 0 92 64',
  C(34, 22, 10, '#d62839') + C(52, 18, 9, '#2fa84f') + P('M60 10c8 2 12 8 12 16H58z', '#f2c14e') + P('M30 30c0-14 32-14 32 0') +
  P('M12 28h68l-8 30H20z', '#d79a5a') + P('M22 36h48M26 46h40M36 28l-2 30M56 28l2 30', 'none', ' stroke-width="2"'));

// Frasco de bodega: fill de 0 a 1.
export function jarSvg(fill, color, lidColor, w = 54) {
  const y = 66 - 46 * Math.max(0, Math.min(1, fill));
  const id = `jc${Math.random().toString(36).slice(2, 8)}`;
  return svg(w, Math.round(w * 70 / 60), '0 0 60 70',
    `<defs><clipPath id="${id}"><path d="M10 18h40v42a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z"/></clipPath></defs>` +
    `<rect x="10" y="${y}" width="40" height="70" fill="${color}" clip-path="url(#${id})" stroke="none"/>` +
    P('M10 18h40v42a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z') + `<rect x="7" y="8" width="46" height="10" rx="3" fill="${lidColor}"/>` +
    P('M18 30v14', 'none', ' stroke="#fff" stroke-width="4" opacity=".7"'));
}

// Cocinero de cuerpo entero (lienzo 100 × 110).
export const cookSvg = (color, skin, w = 150) => svg(w, Math.round(w * 1.1), '0 0 100 110',
  E(50, 104, 30, 5, INK, ' opacity=".2" stroke="none"') + P('M24 104V74a26 26 0 0 1 52 0v30z', color) + `<rect x="40" y="72" width="20" height="32" fill="#fff"/>` +
  C(50, 44, 20, skin) + P('M30 32c-8-18 10-26 20-14 10-12 28-4 20 14z', '#fff') +
  P('M43 46v3M57 46v3', 'none', ' stroke-width="4"') + P('M44 54c4 4 8 4 12 0'), 3, 'flota-y');

// Plato genérico con los ingredientes del platillo, para los que no tienen ilustración propia.
export function platePlaceholder(ings, w = 200) {
  const spots = [[58, 44], [102, 40], [80, 66], [118, 64]];
  const inner = E(80, 58, 72, 46, '#fff') + E(80, 56, 56, 34, '#e9f0ff', ' stroke-width="2"') +
    ings.slice(0, 4).map((ing, i) => `<g transform="translate(${spots[i][0] - 17} ${spots[i][1] - 17}) scale(1.06)">${ING_ICONS[ing] || ''}</g>`).join('');
  return `<svg width="${w}" height="${Math.round(w * 110 / 160)}" viewBox="0 0 160 110" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${inner}</svg>`;
}

// Platillo con su ilustración, o el plato genérico con sus insumos.
export const dishArt = (d, w = 160) => (DISH_ART[d.n] ? dishSvg(d.n, w) : platePlaceholder(d.c.map((c) => c.ing), w));

// Comensal que camina hacia la fonda (lienzo 40 × 70).
export function customerSvg(shirt, skin, hat, w = 40) {
  const head = hat
    ? E(20, 15, 17, 4, '#e9c46a') + P('M12 15c0-9 16-9 16 0z', '#e9c46a') + P('M13 13h14', 'none', ' stroke="#d62839" stroke-width="2.5"')
    : P('M12 18c0-9 16-9 16 0c-3-3-12-3-16 0z', '#3a2418');
  return svg(w, Math.round(w * 70 / 40), '0 0 40 70',
    E(20, 67, 12, 2.5, INK, ' opacity=".2" stroke="none"') +
    `<g class="pie-a">${P('M15 50l-2 16', 'none', ' stroke-width="4"')}</g><g class="pie-b">${P('M25 50l2 16', 'none', ' stroke-width="4"')}</g>` +
    P('M9 52V36a11 11 0 0 1 22 0v16z', shirt) + C(20, 20, 9, skin) + head, 2.5);
}
