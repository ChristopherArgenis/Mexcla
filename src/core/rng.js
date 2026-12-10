// Aleatoriedad determinista: el estado del generador vive en la partida guardada.

export function hash01(...parts) {
  let h = 2166136261;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// mulberry32 con estado externo { s }.
export function rand(holder) {
  holder.s = (holder.s + 0x6d2b79f5) | 0;
  let t = holder.s;
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randInt(holder, min, max) {
  return min + Math.floor(rand(holder) * (max - min + 1));
}

export function pick(holder, arr) {
  return arr[Math.floor(rand(holder) * arr.length)];
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const round5 = (v) => Math.max(5, Math.round(v / 5) * 5);
export const money = (v) => {
  const sign = v < 0 ? '-' : '';
  return `${sign}$${Math.abs(Math.round(v)).toLocaleString('es-MX')}`;
};
