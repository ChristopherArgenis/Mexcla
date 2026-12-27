// Decoración de la fonda: adornos que se compran con dinero del juego y se acomodan en lugares fijos del lobby.
// Cada adorno colocado da un bono pequeño (más clientes, propinas, reputación o ánimo de la cuadrilla).
// Lo comprado es tuyo para siempre y se va contigo a cada fonda.

// Lugares del lobby: en paredes, en el piso de las esquinas y en la banqueta (nunca a media escena).
export const DECOR_SLOTS = {
  'pared-a': { n: 'Pared, junto a las mesas', kind: 'pared' },
  'pared-b': { n: 'Pared, junto a la cocina', kind: 'pared' },
  'piso-a': { n: 'Esquina izquierda', kind: 'piso' },
  'piso-b': { n: 'Esquina derecha', kind: 'piso' },
  'calle-a': { n: 'Banqueta, a la izquierda', kind: 'calle' },
  'calle-b': { n: 'Banqueta, a la derecha', kind: 'calle' },
};

// bonus: demanda (clientes por día), propinas, reputacion (por día), animo (de la cuadrilla, por día)
export const DECOR = {
  loteria: { n: 'Cuadro de lotería', kind: 'pared', cost: 6000, bonus: { propinas: 0.03 }, desc: 'Cartas de lotería enmarcadas: los clientes se quedan platicando y dejan más propina.' },
  hojalata: { n: 'Sol de hojalata', kind: 'pared', cost: 8000, bonus: { reputacion: 0.06 }, desc: 'Artesanía de Oaxaca que brilla con la luz. Le da prestigio a la fonda.' },
  talavera: { n: 'Mural de talavera', kind: 'pared', cost: 14000, bonus: { demanda: 0.03 }, desc: 'Azulejos pintados a mano. Más gente entra a tomarse la foto.' },
  nopal: { n: 'Nopal en maceta', kind: 'piso', cost: 4000, bonus: { animo: 1 }, desc: 'Un toque verde: la cuadrilla trabaja más a gusto.' },
  guacamaya: { n: 'Guacamaya en su percha', kind: 'piso', cost: 12000, bonus: { demanda: 0.02, animo: 1 }, desc: 'Saluda a los clientes y alegra a todos.' },
  fuente: { n: 'Fuente de talavera', kind: 'piso', cost: 18000, bonus: { reputacion: 0.08, animo: 1 }, desc: 'El sonido del agua relaja a todos y luce elegante.' },
  sombrilla: { n: 'Sombrilla de mercado', kind: 'calle', cost: 7000, bonus: { demanda: 0.03 }, desc: 'Mesita con sombrilla en la banqueta: atrae a los que pasan.' },
  farolitos: { n: 'Farolitos de papel', kind: 'calle', cost: 5000, bonus: { propinas: 0.02, reputacion: 0.03 }, desc: 'Se encienden de noche y hacen la fonda muy acogedora.' },
  banca: { n: 'Banca de herrería', kind: 'calle', cost: 9000, bonus: { demanda: 0.02, propinas: 0.02 }, desc: 'Para esperar mesa a gusto, sin irse a otro lado.' },
};

// Estilos: cambian el color de las sillas o de la rockola (sólo apariencia).
export const DECOR_STYLES = {
  sillas: { n: 'Sillas', options: {
    colores: { n: 'De colores', cost: 0, colors: ['#e4007c', '#2fa84f', '#f2c14e', '#1f4fa8'] },
    talavera: { n: 'Azul talavera', cost: 6000, colors: ['#1f4fa8', '#f7f0e1', '#1f4fa8', '#6f93d6'] },
    rosa: { n: 'Rosa mexicano', cost: 6000, colors: ['#e4007c', '#ff7ab8', '#e4007c', '#ffd1e8'] },
    madera: { n: 'Madera rústica', cost: 5000, colors: ['#8a5a2b', '#a8703e', '#6b3e1f', '#8a5a2b'] },
  } },
  rockola: { n: 'Rockola', options: {
    roja: { n: 'Roja clásica', cost: 0, color: '#b0122a' },
    dorada: { n: 'Dorada', cost: 9000, color: '#d9a520' },
    turquesa: { n: 'Turquesa', cost: 6000, color: '#1fb5c9' },
  } },
};

export function ensureDecor(state) {
  state.decor = state.decor || {};
  const d = state.decor;
  d.owned = d.owned || [];
  d.placed = d.placed || {};
  d.style = { sillas: 'colores', rockola: 'roja', ...(d.style || {}) };
  d.styles = d.styles || ['sillas:colores', 'rockola:roja'];
  return d;
}

// Agrega un adorno ya pagado (el cobro lo hace economy.buyDecor).
export function addDecor(state, id) {
  const it = DECOR[id];
  if (!it) throw new Error('Ese adorno no existe.');
  const d = ensureDecor(state);
  if (d.owned.includes(id)) throw new Error('Ya tienes ese adorno.');
  d.owned.push(id);
  // Si hay un lugar libre de su tipo, se coloca solo.
  const free = Object.keys(DECOR_SLOTS).find((k) => DECOR_SLOTS[k].kind === it.kind && !d.placed[k]);
  if (free) d.placed[free] = id;
  return free || null;
}

export function placeDecor(state, id, slot) {
  const d = ensureDecor(state);
  const it = DECOR[id], sl = DECOR_SLOTS[slot];
  if (!it || !d.owned.includes(id)) throw new Error('Primero compra ese adorno.');
  if (!sl || sl.kind !== it.kind) throw new Error(`Ese adorno va en ${it.kind === 'pared' ? 'una pared' : it.kind === 'piso' ? 'una esquina' : 'la banqueta'}.`);
  for (const k of Object.keys(d.placed)) if (d.placed[k] === id) delete d.placed[k]; // se mueve de lugar
  d.placed[slot] = id;
}

export function removeDecor(state, id) {
  const d = ensureDecor(state);
  for (const k of Object.keys(d.placed)) if (d.placed[k] === id) delete d.placed[k];
}

export const slotOf = (state, id) => Object.keys(ensureDecor(state).placed).find((k) => state.decor.placed[k] === id) || null;

export const styleOwned = (state, group, opt) => ensureDecor(state).styles.includes(`${group}:${opt}`);
// Aplica un estilo (si no lo tenías, economy.setDecorStyle lo cobra antes).
export function applyStyle(state, group, opt) {
  const o = DECOR_STYLES[group]?.options[opt];
  if (!o) throw new Error('Estilo no válido.');
  const d = ensureDecor(state);
  const key = `${group}:${opt}`;
  if (!d.styles.includes(key)) d.styles.push(key);
  d.style[group] = opt;
}

// Suma de bonos de lo que está colocado.
export function decorBonus(state, kind) {
  const d = state.decor;
  if (!d?.placed) return 0;
  return Object.values(d.placed).reduce((t, id) => t + (DECOR[id]?.bonus[kind] || 0), 0);
}

export const BONUS_LABEL = {
  demanda: (v) => `+${Math.round(v * 100)}% clientes`,
  propinas: (v) => `+${Math.round(v * 100)}% propinas`,
  reputacion: (v) => `+${(v * 30).toFixed(1)} reputación al mes`,
  animo: (v) => `+${v} ánimo diario`,
};
