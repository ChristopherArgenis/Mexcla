// Cuadrilla fija de bots: pesos de decisión, niveles técnicos y aprendizaje por calificación.
import { clamp } from './rng.js';

// Rasgos que describen cada tarea candidata en cocina (ver kitchen/bots.js).
export const FEATURES = ['Urgencia del pedido', 'Distancia', 'Entregar plato', 'Pasos pendientes', 'Estación libre', 'Reusar insumo'];
export const DEFAULT_W = [1.0, -0.6, 1.2, -0.3, 0.5, 0.6];

// Escalabilidad técnica de IA (GDD §6, tabla de dificultad).
export const TIERS = [
  null,
  { n: 'Fácil', engine: 'Aprendizaje por refuerzo con pesos lineales preentrenados', behavior: 'Operación novata: tiran salsas y demoran entregas.',
    temp: 0.55, mistake: 0.07, hesitate: 0.35, speed: 0.85, avoid: false, parallel: false, memory: false },
  { n: 'Medio', engine: 'RL + aprendizaje no supervisado de rutas', behavior: 'Optimizan trayectorias y esquivan cuellos de botella.',
    temp: 0.35, mistake: 0.035, hesitate: 0.15, speed: 0.95, avoid: true, parallel: false, memory: false },
  { n: 'Difícil', engine: 'ML orientado a grafos de tareas compuestas', behavior: 'Preparaciones concurrentes: no esperan junto a la olla.',
    temp: 0.22, mistake: 0.015, hesitate: 0.05, speed: 1.05, avoid: true, parallel: true, memory: false },
  { n: 'Super Hard', engine: 'Memoria contextual tipo RAG (tácticas indexadas, sin LLM)', behavior: 'Recuperan tácticas de servicios bien calificados.',
    temp: 0.15, mistake: 0.006, hesitate: 0.02, speed: 1.15, avoid: true, parallel: true, memory: true },
];
export const TIER_XP = [0, 0, 160, 420, 850];
// Rangos que ve el jugador para cada nivel técnico.
export const RANKS = ['', 'Novato', 'Ayudante', 'Cocinero', 'Chef'];

// Entrenamiento de cada cocinero (se compra en Mejoras → Cuadrilla). Nivel 0 a 5 por rasgo.
export const TRAINING = {
  piernas: { n: 'Rapidez', desc: 'Camina más rápido entre estaciones.', base: 2500, max: 5, mult: 1.07 },
  manos: { n: 'Destreza', desc: 'Corta, muele y emplata más rápido.', base: 3000, max: 5, mult: 1.07 },
  cabeza: { n: 'Inteligencia', desc: 'Elige mejor qué hacer y duda menos.', base: 3500, max: 5, mult: 0.85 },
  foco: { n: 'Concentración', desc: 'Menos derrames y menos distracciones con el celular.', base: 3000, max: 5, mult: 0.78 },
};
export const trainLevel = (bot, key) => (bot.train && bot.train[key]) || 0;
export const trainCost = (bot, key) => Math.round(TRAINING[key].base * 1.6 ** trainLevel(bot, key) / 100) * 100;
// Partidas viejas: la cuadrilla sin entrenamiento arranca en cero.
export function ensureTraining(crew) {
  for (const b of crew || []) {
    b.train = b.train || {};
    for (const k of Object.keys(TRAINING)) b.train[k] = b.train[k] || 0;
  }
  return crew;
}
// Rasgos efectivos de un cocinero: su nivel técnico ajustado por lo entrenado.
export function trainedTier(def) {
  const base = TIERS[def.tier] || TIERS[1];
  const lv = (k) => trainLevel(def, k);
  return {
    ...base,
    walk: TRAINING.piernas.mult ** lv('piernas'),
    hands: TRAINING.manos.mult ** lv('manos'),
    temp: base.temp * TRAINING.cabeza.mult ** lv('cabeza'),
    hesitate: base.hesitate * 0.75 ** lv('cabeza'),
    mistake: base.mistake * TRAINING.foco.mult ** lv('foco'),
  };
}

export function createCrew() {
  return [
    { id: 'b1', name: 'Lupita', color: '#e4007c', w: [...DEFAULT_W], xp: 0, tier: 1, memory: [], ratings: [], train: { piernas: 0, manos: 0, cabeza: 0, foco: 0 } },
    { id: 'b2', name: 'Beto', color: '#1d6fb8', w: [...DEFAULT_W], xp: 0, tier: 1, memory: [], ratings: [], train: { piernas: 0, manos: 0, cabeza: 0, foco: 0 } },
  ];
}

export function tierFor(xp) {
  let t = 1;
  for (let i = 1; i < TIER_XP.length; i++) if (xp >= TIER_XP[i]) t = i;
  return t;
}

// log: { decisions: [{ chosen: number[], expected: number[] }], tasksDone, mistakes }
// Calificación 1-10 → recompensa en [-1, 1]. Gradiente tipo REINFORCE sobre política softmax lineal.
export function applyRating(bot, rating, log, xpMult = 1) {
  const r = (rating - 5.5) / 4.5;
  const n = log.decisions.length;
  const before = [...bot.w];
  if (n > 0) {
    const grad = bot.w.map((_, k) => log.decisions.reduce((s, d) => s + (d.chosen[k] - d.expected[k]), 0) / n);
    bot.w = bot.w.map((w, k) => clamp(w + 0.6 * r * grad[k], -4, 4));
  }
  const gained = Math.round((rating >= 5 ? rating * 8 + Math.min(log.tasksDone, 20) : rating * 2) * xpMult);
  bot.xp += gained;
  const oldTier = bot.tier;
  bot.tier = tierFor(bot.xp);
  bot.ratings.push(rating);
  if (rating >= 8) {
    // Indexa las tácticas del servicio para recuperación posterior (nivel Super Hard).
    for (const d of log.decisions.slice(-30)) bot.memory.push(d.chosen.map((v) => Math.round(v * 100) / 100));
    if (bot.memory.length > 240) bot.memory.splice(0, bot.memory.length - 240);
  }
  return { gained, promoted: bot.tier > oldTier, delta: bot.w.map((w, k) => w - before[k]) };
}

// Bonificación por similitud con tácticas recordadas (k vecinos más cercanos).
export function memoryBonus(bot, phi) {
  if (!bot.memory.length) return 0;
  const d = bot.memory.map((m) => m.reduce((s, v, k) => s + (v - phi[k]) ** 2, 0)).sort((a, b) => a - b);
  const k = Math.min(5, d.length);
  let s = 0;
  for (let i = 0; i < k; i++) s += Math.exp(-d[i] / 0.15);
  return (s / k) * 0.8;
}
