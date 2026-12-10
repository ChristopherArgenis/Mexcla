// Catálogo de insumos. Precio base en MXN por porción.
// perish: fracción de merma diaria en bodega (antes de mejoras de refrigeración).
// season: meses (1-12) con sobreprecio estacional y su multiplicador.

const CAT = {
  masa: { n: 'Masa y pan', perish: 0.03 },
  verdura: { n: 'Verduras', perish: 0.02 },
  fruta: { n: 'Frutas', perish: 0.015 },
  citrico: { n: 'Cítricos', perish: 0.012 },
  carne: { n: 'Cárnicos', perish: 0.02 },
  marisco: { n: 'Pescados y mariscos', perish: 0.035 },
  lacteo: { n: 'Lácteos y huevo', perish: 0.012 },
  grano: { n: 'Granos y semillas', perish: 0.002 },
  especia: { n: 'Chiles secos y especias', perish: 0.002 },
  dulce: { n: 'Dulces y conservas', perish: 0.002 },
};
export const CATEGORIES = CAT;

function I(n, e, cat, p, color, season) {
  return { n, e, cat, p, color, perish: CAT[cat].perish, season: season || null };
}

export const INGREDIENTS = {
  tortilla: I('Tortilla de maíz', '🫓', 'masa', 2, '#e8c872'),
  tortilla_harina: I('Tortilla de harina', '🫓', 'masa', 3, '#f3e3b5'),
  masa: I('Masa de maíz', '🟡', 'masa', 3, '#e5c158'),
  pan: I('Pan / bolillo', '🥖', 'masa', 5, '#d39a4f'),
  harina: I('Harina de trigo', '🌾', 'grano', 2, '#f5efe0'),
  pescado: I('Pescado', '🐟', 'marisco', 28, '#8fb8d8', { months: [3, 4], mult: 1.2 }),
  langosta: I('Langosta', '🦞', 'marisco', 110, '#d9472b', { months: [3, 4, 5, 6, 7, 8, 9], mult: 1.35 }),
  almeja: I('Almeja chocolata', '🐚', 'marisco', 22, '#8a5a44'),
  camaron: I('Camarón', '🦐', 'marisco', 30, '#f08a6c', { months: [4, 5, 6, 7, 8], mult: 1.25 }),
  jaiba: I('Jaiba', '🦀', 'marisco', 25, '#e0663f'),
  ostion: I('Ostión', '🦪', 'marisco', 20, '#b9b0a0'),
  pejelagarto: I('Pejelagarto', '🐊', 'marisco', 45, '#5e7f4c'),
  res: I('Carne de res', '🥩', 'carne', 30, '#b33a3a'),
  cerdo: I('Carne de cerdo', '🥓', 'carne', 22, '#e7a0a0'),
  pollo: I('Pollo', '🍗', 'carne', 16, '#e9b97a'),
  pavo: I('Pavo', '🦃', 'carne', 24, '#a0663c', { months: [11, 12], mult: 1.3 }),
  cabrito: I('Cabrito', '🐐', 'carne', 55, '#c98b5b'),
  borrego: I('Borrego', '🐑', 'carne', 40, '#d6c7b0'),
  carne_seca: I('Carne seca', '🥓', 'carne', 32, '#7a2f22'),
  cecina: I('Cecina', '🥩', 'carne', 35, '#9a2d2d'),
  tasajo: I('Tasajo', '🥩', 'carne', 34, '#8c2a2a'),
  chorizo: I('Chorizo', '🌭', 'carne', 12, '#c0392b'),
  chicharron: I('Chicharrón', '🥨', 'carne', 10, '#d8a45a'),
  queso: I('Queso fresco', '🧀', 'lacteo', 12, '#f6e7a6'),
  quesillo: I('Quesillo', '🧀', 'lacteo', 14, '#fbf3d0'),
  huevo: I('Huevo', '🥚', 'lacteo', 4, '#fff8e8', { months: [1, 2], mult: 1.15 }),
  jitomate: I('Jitomate', '🍅', 'verdura', 4, '#e2412f', { months: [12, 1, 2], mult: 1.3 }),
  tomate_verde: I('Tomate verde', '🟢', 'verdura', 3, '#88b04b'),
  cebolla: I('Cebolla', '🧅', 'verdura', 2, '#f1e4d0', { months: [8, 9], mult: 1.2 }),
  cebolla_morada: I('Cebolla morada', '🧅', 'verdura', 3, '#a64d79'),
  col: I('Col', '🥬', 'verdura', 3, '#b7d88a'),
  lechuga: I('Lechuga', '🥬', 'verdura', 4, '#7fbf5a'),
  papa: I('Papa', '🥔', 'verdura', 3, '#c9a26b'),
  pepino: I('Pepino', '🥒', 'verdura', 3, '#5aa05a'),
  rabano: I('Rábano', '🔴', 'verdura', 2, '#d6336c'),
  nopal: I('Nopal', '🌵', 'verdura', 3, '#4c9a4c'),
  zanahoria: I('Zanahoria', '🥕', 'verdura', 2, '#f08c2e'),
  flor_calabaza: I('Flor de calabaza', '🌼', 'verdura', 8, '#f7b733', { months: [1, 2, 3, 4], mult: 1.4 }),
  elote: I('Elote', '🌽', 'verdura', 4, '#f4d03f', { months: [1, 2, 3, 4, 5], mult: 1.25 }),
  chipilin: I('Chipilín', '🌿', 'verdura', 5, '#3e8e41'),
  chile_verde: I('Chile verde', '🌶️', 'verdura', 3, '#3f9b3f'),
  chile_poblano: I('Chile poblano', '🫑', 'verdura', 6, '#2e7d32', { months: [1, 2, 3, 10, 11, 12], mult: 1.2 }),
  chile_agua: I('Chile de agua', '🫑', 'verdura', 7, '#6fae3c', { months: [1, 2, 3, 4, 5, 12], mult: 1.35 }),
  aguacate: I('Aguacate', '🥑', 'fruta', 9, '#5b8c32', { months: [6, 7, 8, 9], mult: 1.45 }),
  pina: I('Piña', '🍍', 'fruta', 5, '#f9c74f'),
  platano: I('Plátano macho', '🍌', 'fruta', 3, '#f4e04d'),
  granada: I('Granada', '🔴', 'fruta', 10, '#b5172b', { months: [1, 2, 3, 4, 5, 6, 11, 12], mult: 1.6 }),
  membrillo: I('Ate de membrillo', '🟧', 'dulce', 8, '#d9822b'),
  limon: I('Limón', '🍋', 'citrico', 2, '#a7c957', { months: [1, 2, 3, 4], mult: 1.5 }),
  lima: I('Lima yucateca', '🍈', 'citrico', 3, '#cddc39'),
  frijol: I('Frijol', '🫘', 'grano', 3, '#5d3a1a'),
  arroz: I('Arroz', '🍚', 'grano', 3, '#f7f3ea'),
  maiz_pozolero: I('Maíz pozolero', '🌽', 'grano', 5, '#fffbe6'),
  pepita: I('Pepita de calabaza', '🟩', 'grano', 8, '#7cb342'),
  nuez: I('Nuez de Castilla', '🌰', 'grano', 18, '#a1887f', { months: [1, 2, 3, 4, 5, 6, 11, 12], mult: 1.5 }),
  ajonjoli: I('Ajonjolí', '⚪', 'grano', 4, '#efe6d2'),
  chile_seco: I('Chiles secos', '🌶️', 'especia', 6, '#7b1e1e'),
  achiote: I('Achiote', '🟥', 'especia', 4, '#c1440e'),
  aceituna: I('Aceituna', '🫒', 'especia', 6, '#556b2f'),
  chocolate: I('Chocolate de metate', '🍫', 'dulce', 10, '#4e2a1e'),
  piloncillo: I('Piloncillo', '🟫', 'dulce', 4, '#8b5a2b'),
};

// Procesos culinarios y la estación que los ejecuta.
// manual: requiere que alguien trabaje en la estación. t: segundos reales base.
// burn: segundos extra antes de que el insumo se queme (sólo automáticas).
export const PROCESSES = {
  cortar: { n: 'Cortar', station: 'tabla', manual: true, t: 2.5 },
  moler: { n: 'Moler', station: 'molcajete', manual: true, t: 3.5 },
  asar: { n: 'Asar', station: 'comal', manual: false, t: 6, burn: 8 },
  cocer: { n: 'Cocer', station: 'olla', manual: false, t: 9, burn: 14 },
  freir: { n: 'Freír', station: 'freidora', manual: false, t: 5, burn: 7 },
  hornear: { n: 'Hornear', station: 'horno', manual: false, t: 13, burn: 18 },
};

export const STATIONS = {
  tabla: { n: 'Tabla de corte', e: '🔪', color: '#c8a27a' },
  molcajete: { n: 'Molcajete', e: '🪨', color: '#6d6d6d' },
  comal: { n: 'Comal / parrilla', e: '🍳', color: '#3a3a3a' },
  olla: { n: 'Olla de barro', e: '🍲', color: '#a0522d' },
  freidora: { n: 'Freidora', e: '🛢️', color: '#9e9e9e' },
  horno: { n: 'Horno / pib', e: '🔥', color: '#7b3f00' },
};
