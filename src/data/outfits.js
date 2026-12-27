// Atuendos del chef: típicos de cada estado (se ganan al abrir fonda ahí) y de gala o de cocina.
// Lógica pura: sin DOM, para que se pueda probar en Node.
import { REGION_BY_ID } from './regions.js';

export const OUTFITS = [
  { id: 'chef', n: 'Chef clásico', group: 'oficio', tag: 'Base' },
  { id: 'charro', n: 'Charro', group: 'tipico', region: 'JAL' },
  { id: 'china', n: 'China poblana', group: 'tipico', region: 'PUE' },
  { id: 'tehuana', n: 'Tehuana', group: 'sur', region: 'OAX' },
  { id: 'jarocha', n: 'Jarocha', group: 'sur', region: 'VER' },
  { id: 'jarocho', n: 'Jarocho', group: 'sur', region: 'VER' },
  { id: 'huipil', n: 'Huipil yucateco', group: 'sur', region: 'YUC' },
  { id: 'raramuri', n: 'Rarámuri', group: 'tipico', region: 'CHIH' },
  { id: 'guayabera', n: 'Guayabera', group: 'sur', tag: 'Yucatán', price: 2500 },
  { id: 'gala', n: 'Traje de gala', group: 'formal', price: 8000 },
  { id: 'smoking', n: 'Smoking', group: 'formal', rep: 80 },
  { id: 'vestido', n: 'Vestido de noche', group: 'formal', rep: 80 },
  { id: 'ejecutivo', n: 'Chef ejecutivo', group: 'oficio', franchise: true },
  { id: 'norteno', n: 'Norteño', group: 'tipico', region: 'NL' },
  { id: 'huasteco', n: 'Huasteco', group: 'tipico', region: 'SLP' },
  { id: 'purepecha', n: 'Purépecha', group: 'tipico', region: 'MICH' },
  { id: 'chiapaneca', n: 'Chiapaneca', group: 'sur', region: 'CHIS' },
  { id: 'taquero', n: 'Taquero', group: 'oficio', price: 3000 },
  { id: 'panadero', n: 'Panadero', group: 'oficio', price: 4000 },
  { id: 'pastelera', n: 'Pastelera', group: 'oficio', price: 5000 },
  { id: 'mariachi', n: 'Mariachi de gala', group: 'formal', rep: 60 },
  { id: 'dorado', n: 'Chef de oro', group: 'oficio', rep: 95 },
  { id: 'navidad', n: 'Chef navideño', group: 'temporada', event: 'navidad', tag: 'Navidad' },
  { id: 'navidena', n: 'Chef navideña', group: 'temporada', event: 'navidad', tag: 'Navidad' },
];

// Edición navideña: gratis, pero sólo se desbloquea entrando al juego del 25 de diciembre al 1 de enero
// (fecha de la computadora del jugador). Una vez ganada, se queda para siempre.
export const XMAS = ['navidad', 'navidena'];
export const xmasOpen = (d = new Date()) => (d.getMonth() === 11 && d.getDate() >= 25) || (d.getMonth() === 0 && d.getDate() === 1);
// Agrega las dos skins navideñas a la partida; true si alguna era nueva.
export function grantXmas(state) {
  const look = ensureLook(state);
  const fresh = XMAS.filter((id) => !look.owned.includes(id));
  look.owned.push(...fresh);
  return fresh.length > 0;
}
export const OUTFIT_BY_ID = Object.fromEntries(OUTFITS.map((o) => [o.id, o]));

export const SKINS = { canela: ['#c98a5c', '#a86a40'], morena: ['#a8704a', '#8a5232'], clara: ['#f0c7a0', '#d9a57a'], oscura: ['#7a4a2e', '#5e3620'] };
export const SKIN_NAMES = { canela: 'Canela', morena: 'Morena', clara: 'Clara', oscura: 'Oscura' };
export const HAIRS = { negro: '#2a1a12', castano: '#6b3e1f', canoso: '#c9cdd6', pelirrojo: '#b5562a' };
export const HAIR_NAMES = { negro: 'Negro', castano: 'Castaño', canoso: 'Canoso', pelirrojo: 'Cobrizo' };

export const defaultLook = () => ({ outfit: 'chef', skin: 'canela', hair: 'negro', owned: [] });

// Partidas guardadas antes de la personalización: se les agrega el look por defecto.
export function ensureLook(state) {
  if (!state.look || !OUTFIT_BY_ID[state.look.outfit]) state.look = { ...defaultLook(), ...(state.look || {}), outfit: OUTFIT_BY_ID[state.look?.outfit] ? state.look.outfit : 'chef' };
  if (!SKINS[state.look.skin]) state.look.skin = 'canela';
  if (!HAIRS[state.look.hair]) state.look.hair = 'negro';
  if (!Array.isArray(state.look.owned)) state.look.owned = [];
  return state.look;
}

const bestRep = (state) => Math.max(state.active ? state.active.rep : 0, ...state.branches.map((b) => b.rep || 0));

// ¿Ya es tuyo? Si no, por qué no (texto corto para el candado) y si se puede comprar ahora.
export function outfitStatus(state, id) {
  const o = OUTFIT_BY_ID[id];
  const look = ensureLook(state);
  if (!o) return { ok: false, lock: '?' };
  if (look.owned.includes(id)) return { ok: true };
  if (o.event === 'navidad') return { ok: false, lock: '🎄 25 dic – 1 ene', why: 'Gratis: entra al juego del 25 de diciembre al 1 de enero para ganarla.' };
  if (o.region) {
    return state.branches.some((b) => b.regionId === o.region) ? { ok: true } : { ok: false, lock: REGION_BY_ID[o.region]?.n || o.region, why: 'Abre una fonda en su estado para ganarlo.' };
  }
  if (o.price) return { ok: false, lock: `$${o.price.toLocaleString('es-MX')}`, why: `Cuesta $${o.price.toLocaleString('es-MX')}.`, price: o.price, canBuy: state.capital >= o.price };
  if (o.rep) return bestRep(state) >= o.rep ? { ok: true } : { ok: false, lock: o.rep >= 95 ? '5★' : o.rep >= 80 ? '4★' : '3★', why: `Llega a ${o.rep} de reputación en una fonda.` };
  if (o.franchise) return state.branches.some((b) => b.status && b.status !== 'active') ? { ok: true } : { ok: false, lock: 'Franquicia', why: 'Completa un año en una fonda.' };
  return { ok: true };
}

export function buyOutfit(state, id) {
  const st = outfitStatus(state, id);
  if (st.ok) return true;
  if (!st.price || state.capital < st.price) return false;
  state.capital -= st.price;
  if (state.active) state.active.ledger.mejoras += st.price;
  state.look.owned.push(id);
  return true;
}

export function wearOutfit(state, id) {
  if (!outfitStatus(state, id).ok) return false;
  state.look.outfit = id;
  return true;
}

// Color de la manga de cada atuendo (para las manos en primera persona).
const SLEEVE = { chef: '#ffffff', ejecutivo: '#ffffff', charro: '#1c1c22', jarocho: '#ffffff', jarocha: '#ffffff', guayabera: '#fff6e6', gala: '#1c1c22', smoking: '#111116', vestido: '#7a1030', china: '#ffffff', tehuana: '#3a1b5a', huipil: '#ffffff', raramuri: '#e4007c', navidad: '#c8102e', navidena: '#1f8a4c', norteno: '#3a5a8a', huasteco: '#ffffff', purepecha: '#ffffff', chiapaneca: '#1c1c22', taquero: '#ffffff', panadero: '#fff3dc', pastelera: '#ffd1e8', mariachi: '#fffdf6', dorado: '#d9a520' };
export const sleeveOf = (outfit) => SLEEVE[outfit] || '#ffffff';
