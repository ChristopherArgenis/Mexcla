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
  const P = PERSONALITIES[def.pers] || {};
  const love = loves(def); // su especialidad es lo que más le gusta: rinde un poco más
  const m = moodOf(def) / 100; // ánimo: contento rinde más; cansado se equivoca más
  const moodK = 0.92 + 0.12 * m;
  return {
    ...base,
    walk: TRAINING.piernas.mult ** lv('piernas') * (def.spec === 'pies' ? (love ? 1.17 : 1.12) : 1) * (def.gusto === 'caminar' ? 1.05 : 1) * (P.walk || 1) * moodK,
    hands: TRAINING.manos.mult ** lv('manos') * (P.hands || 1) * moodK,
    temp: base.temp * TRAINING.cabeza.mult ** lv('cabeza'),
    hesitate: base.hesitate * 0.75 ** lv('cabeza') * (P.hesitate || 1),
    mistake: base.mistake * TRAINING.foco.mult ** lv('foco') * (def.spec === 'cuidado' ? (love ? 0.58 : 0.65) : 1) * (def.gusto === 'comal' ? 0.88 : 1) * (P.mistake || 1) * (1.3 - 0.45 * m),
    rush: P.rush || 1, // nervioso: duda más cuando la cocina se llena
  };
}

// Personalización de la cuadrilla: todo se elige de listas (nada de nombres raros).
export const CREW_NAMES = [
  'Lupita', 'Beto', 'Chuy', 'Toño', 'Mari', 'Rosy', 'Paco', 'Lalo', 'Juanita', 'Memo', 'Chela', 'Pepe',
  'Lety', 'Nacho', 'Rocío', 'Fer', 'Yola', 'Quique', 'Cata', 'Gaby', 'Tere', 'Neto', 'Male', 'Raúl',
];
export const CREW_COLORS = ['#e4007c', '#1d6fb8', '#2fa84f', '#f28c28', '#9b5de5', '#1fb5c9'];
export const CREW_SKINS = ['clara', 'canela', 'morena', 'oscura'];
export const CREW_HAIRS = ['negro', 'castano', 'pelirrojo', 'canoso'];
export const DEFAULT_LOOKS = [{ skin: 'canela', hair: 'negro' }, { skin: 'morena', hair: 'castano' }];

// Especialidad: lo que a cada quien se le da mejor. Se puede cambiar entre servicios.
export const SPECIALTIES = {
  cuchillo: { n: 'Cuchillo veloz', desc: 'Corta en la tabla 1.25x más rápido.', proc: 'cortar', mult: 1.25 },
  molcajete: { n: 'Mano de metate', desc: 'Muele en el molcajete 1.25x más rápido.', proc: 'moler', mult: 1.25 },
  pies: { n: 'Pies ligeros', desc: 'Camina entre estaciones 1.12x más rápido.' },
  cuidado: { n: 'Manos cuidadosas', desc: '35% menos derrames y descuidos.' },
};
// Multiplicador de trabajo manual de un cocinero en un proceso (por su especialidad y lo que le gusta).
export const specBonus = (def, proc) => {
  const sp = SPECIALTIES[def?.spec];
  const g = GUSTOS[def?.gusto];
  const spec = sp && sp.proc === proc ? sp.mult + (loves(def) ? 0.1 : 0) : 1;
  return spec * (g && g.proc === proc ? 1.1 : 1);
};

// ───────── Personalidad: cada quien tiene su modo de ser, algo que le encanta y su ánimo ─────────
export const PERSONALITIES = {
  alegre: { n: 'Alegre', desc: 'Duda menos y contagia: la cuadrilla recupera ánimo más rápido.', hesitate: 0.85, cheer: 2 },
  tranquilo: { n: 'Tranquilo', desc: 'No se estresa con las prisas: los servicios pesados casi no lo cansan.', calm: true },
  nervioso: { n: 'Nervioso', desc: 'Con calma trabaja con manos finas, pero con muchas comandas duda más.', hands: 1.06, rush: 1.7 },
  perfeccionista: { n: 'Perfeccionista', desc: 'Casi no se equivoca, aunque trabaja un poquito más lento.', mistake: 0.8, hands: 0.95 },
  acelerado: { n: 'Acelerado', desc: 'Camina rapidísimo, pero a veces se le cae algo.', walk: 1.07, mistake: 1.15 },
};
// Lo que más le gusta hacer. Si coincide con su especialidad, "le encanta": rinde extra y se anima.
export const GUSTOS = {
  cortar: { n: 'Picar en la tabla', proc: 'cortar', spec: 'cuchillo', desc: 'Corta 10% más rápido.' },
  moler: { n: 'Moler en el molcajete', proc: 'moler', spec: 'molcajete', desc: 'Muele 10% más rápido.' },
  caminar: { n: 'Ir y venir por la cocina', spec: 'pies', desc: 'Camina 5% más rápido.' },
  comal: { n: 'Cuidar el comal', spec: 'cuidado', desc: 'Se le quema menos la comida.' },
};
export const loves = (def) => !!def?.spec && GUSTOS[def?.gusto]?.spec === def.spec;
export const moodOf = (def) => (def?.mood == null ? 75 : def.mood);
export const MOOD_LABEL = (m) => (m >= 80 ? 'Contento' : m >= 55 ? 'A gusto' : m >= 35 ? 'Cansado' : 'Agotado');
export const setMood = (def, v) => { def.mood = Math.round(clamp(v, 10, 100)); };
const PERS_ORDER = ['alegre', 'tranquilo', 'acelerado', 'perfeccionista', 'nervioso'];
const GUSTO_ORDER = ['moler', 'cortar', 'caminar', 'comal'];

export function createCrew() {
  return [
    { id: 'b1', name: 'Lupita', color: '#e4007c', look: { ...DEFAULT_LOOKS[0] }, spec: null, pers: 'alegre', gusto: 'moler', mood: 75, w: [...DEFAULT_W], xp: 0, tier: 1, memory: [], ratings: [], train: { piernas: 0, manos: 0, cabeza: 0, foco: 0 } },
    { id: 'b2', name: 'Beto', color: '#1d6fb8', look: { ...DEFAULT_LOOKS[1] }, spec: null, pers: 'tranquilo', gusto: 'cortar', mood: 75, w: [...DEFAULT_W], xp: 0, tier: 1, memory: [], ratings: [], train: { piernas: 0, manos: 0, cabeza: 0, foco: 0 } },
  ];
}

// Puestos de la cuadrilla: arrancas con 2; el 3.º y el 4.º se desbloquean con dinero del juego.
export const CREW_MAX = 4;
export const HIRE_COSTS = [0, 0, 35000, 70000];
const HIRE_LOOKS = [{ skin: 'clara', hair: 'castano' }, { skin: 'oscura', hair: 'negro' }, { skin: 'canela', hair: 'pelirrojo' }];
// Nuevo cocinero, novato y sin entrenar, con el primer nombre y color libres de las listas.
export function newCook(crew) {
  const used = new Set(crew.map((c) => c.id));
  let n = crew.length + 1; while (used.has(`b${n}`)) n++;
  const name = CREW_NAMES.find((x) => !crew.some((c) => c.name === x));
  const color = CREW_COLORS.find((x) => !crew.some((c) => c.color === x));
  return { id: `b${n}`, name, color, look: { ...HIRE_LOOKS[crew.length % HIRE_LOOKS.length] }, spec: null,
    pers: PERS_ORDER[(n - 1) % PERS_ORDER.length], gusto: GUSTO_ORDER[(n - 1) % GUSTO_ORDER.length], mood: 75, w: [...DEFAULT_W], xp: 0, tier: 1, memory: [], ratings: [], train: { piernas: 0, manos: 0, cabeza: 0, foco: 0 } };
}

// Partidas viejas: entrenamiento, apariencia y especialidad con sus valores de inicio.
export function ensureCrew(crew) {
  ensureTraining(crew);
  (crew || []).forEach((b, i) => {
    b.look = b.look || { ...DEFAULT_LOOKS[i % 2] };
    if (b.spec === undefined) b.spec = null;
    const n = Number(String(b.id).replace(/\D/g, '')) || i + 1;
    if (!PERSONALITIES[b.pers]) b.pers = PERS_ORDER[(n - 1) % PERS_ORDER.length];
    if (!GUSTOS[b.gusto]) b.gusto = GUSTO_ORDER[(n - 1) % GUSTO_ORDER.length];
    if (b.mood == null) b.mood = 75;
  });
  return crew;
}

// Cambia nombre, color, apariencia o especialidad de un cocinero, validando contra las listas.
export function customizeCook(crew, id, patch) {
  const b = crew.find((c) => c.id === id);
  if (!b) throw new Error('Ese cocinero no existe.');
  const others = crew.filter((c) => c.id !== id);
  if (patch.name !== undefined) {
    if (!CREW_NAMES.includes(patch.name)) throw new Error('Elige un nombre de la lista.');
    if (others.some((c) => c.name === patch.name)) throw new Error('Ese nombre ya lo tiene otro cocinero.');
    b.name = patch.name;
  }
  if (patch.color !== undefined) {
    if (!CREW_COLORS.includes(patch.color)) throw new Error('Elige un color de la lista.');
    if (others.some((c) => c.color === patch.color)) throw new Error('Ese color ya lo usa otro cocinero.');
    b.color = patch.color;
  }
  if (patch.skin !== undefined) { if (!CREW_SKINS.includes(patch.skin)) throw new Error('Tono no válido.'); b.look = { ...b.look, skin: patch.skin }; }
  if (patch.hair !== undefined) { if (!CREW_HAIRS.includes(patch.hair)) throw new Error('Cabello no válido.'); b.look = { ...b.look, hair: patch.hair }; }
  if (patch.spec !== undefined) { if (patch.spec !== null && !SPECIALTIES[patch.spec]) throw new Error('Especialidad no válida.'); b.spec = patch.spec; }
  return b;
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
  setMood(bot, moodOf(bot) + (rating >= 8 ? 8 : rating >= 6 ? 3 : rating <= 3 ? -10 : -4)); // una buena calificación anima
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
