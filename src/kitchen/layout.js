// Distribución de la cocina generada a partir de las recetas de la región.
import { PROCESSES } from '../data/ingredients.js';
import { regionIngredients } from '../data/regions.js';

export const W = 17;
export const H = 11;

export function buildLayout(region) {
  const solid = Array.from({ length: H }, () => Array(W).fill(false));
  const stations = [];
  const at = new Map();
  const key = (x, y) => `${x},${y}`;
  const add = (kind, x, y, extra = {}) => {
    const s = { id: stations.length, kind, x, y, item: null, ...extra };
    stations.push(s);
    at.set(key(x, y), s);
    solid[y][x] = true;
    return s;
  };

  for (let x = 0; x < W; x++) { solid[0][x] = true; solid[H - 1][x] = true; }
  for (let y = 0; y < H; y++) { solid[y][0] = true; solid[y][W - 1] = true; }

  // Cajas de insumos finitos en la barra superior.
  const ings = regionIngredients(region);
  const start = 1 + Math.max(0, Math.floor((15 - ings.length) / 2));
  ings.forEach((ing, i) => add('crate', start + i, 1, { ing }));

  // Estaciones según el uso de cada proceso en el menú.
  const usage = {};
  for (const d of region.dishes) for (const c of d.c) for (const p of c.steps) usage[p] = (usage[p] || 0) + 1;
  const want = { left: [], right: [], bottom: [] };
  const zone = { cortar: 'left', moler: 'left', asar: 'right', freir: 'right', cocer: 'bottom', hornear: 'bottom' };
  for (const p of Object.keys(PROCESSES)) {
    if (!usage[p]) continue;
    const n = usage[p] >= 3 || p === 'hornear' || p === 'cocer' ? 2 : 1;
    for (let i = 0; i < n; i++) want[zone[p]].push(PROCESSES[p].station);
  }
  const slots = {
    left: [[1, 3], [1, 4], [1, 5], [1, 6], [1, 7]],
    right: [[15, 3], [15, 4], [15, 5], [15, 6], [15, 7]],
    bottom: [[3, 9], [4, 9], [5, 9], [11, 9], [12, 9], [13, 9]],
  };
  const overflow = [];
  for (const z of ['left', 'right', 'bottom']) {
    for (const kind of want[z]) {
      const s = slots[z].shift();
      if (s) add(kind, s[0], s[1]); else overflow.push(kind);
    }
  }
  const rest = [...slots.left, ...slots.right, ...slots.bottom];
  for (const kind of overflow) { const s = rest.shift(); if (s) add(kind, s[0], s[1]); }

  // Comandero (recibir) y ventanilla (entregar) separados por dos barras libres,
  // y la ventanilla con dos espacios para que no quede angosta.
  add('register', 6, 9); // comandero: aquí el chef recibe a cada cliente
  add('window', 9, 9, { pass: 0 });
  add('window', 10, 9, { pass: 1 });
  add('trash', 14, 9);

  // Isla central de emplatado: 4 platos con comanda.
  [[6, 5], [7, 5], [9, 5], [10, 5]].forEach(([x, y], i) => add('plate', x, y, { slot: i, order: null, carried: false }));
  add('counter', 8, 5);

  // Todo lo demás del perímetro interior es barra libre (sirve para dejar insumos).
  for (let x = 1; x < W - 1; x++) for (const y of [1, H - 2]) if (!at.has(key(x, y))) add('counter', x, y);
  for (let y = 2; y < H - 2; y++) for (const x of [1, W - 2]) if (!at.has(key(x, y))) add('counter', x, y);

  const stationAt = (x, y) => at.get(key(x, y)) || null;
  const isFloor = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !solid[y][x];
  return { solid, stations, stationAt, isFloor, spawns: { player: [8.5, 7.5], bots: [[4.5, 7.5], [12.5, 3.5], [4.5, 3.5], [12.5, 7.5]] } };
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function adjacentFloor(layout, st) {
  return DIRS.map(([dx, dy]) => [st.x + dx, st.y + dy]).filter(([x, y]) => layout.isFloor(x, y));
}

// BFS sobre la rejilla. blocked: Set de 'x,y' a evitar (otros agentes).
export function findPath(layout, from, goals, blocked) {
  const goalSet = new Set(goals.map(([x, y]) => `${x},${y}`));
  const sk = `${from[0]},${from[1]}`;
  if (goalSet.has(sk)) return [];
  const prev = new Map([[sk, null]]);
  const q = [from];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (prev.has(k) || !layout.isFloor(nx, ny)) continue;
      if (blocked && blocked.has(k) && !goalSet.has(k)) continue;
      prev.set(k, `${x},${y}`);
      if (goalSet.has(k)) {
        const path = [];
        let c = k;
        while (c && c !== sk) { path.unshift(c.split(',').map(Number)); c = prev.get(c); }
        return path;
      }
      q.push([nx, ny]);
    }
  }
  return null;
}
