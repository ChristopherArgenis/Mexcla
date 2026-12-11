// Escena de la fonda: el local, la cuadrilla con su nivel y lo que dicen hoy.
import { h } from './dom.js';
import * as E from '../core/economy.js';
import { money } from '../core/rng.js';
import { RANKS } from '../core/crew.js';
import { INGREDIENTS } from '../data/ingredients.js';
import { regionIngredients } from '../data/regions.js';

const W = 680, H = 250;

function cook(x, color, skin) {
  return `<ellipse cx="${x}" cy="224" rx="26" ry="6" fill="#0d1a40" opacity="0.2" stroke="none"/>
  <path d="M${x - 18} 224v-34a18 18 0 0 1 36 0v34z" fill="${color}"/>
  <path d="M${x - 9} 196h18v28h-18z" fill="#ffffff" stroke-width="2"/>
  <circle cx="${x}" cy="166" r="16" fill="${skin}"/>
  <path d="M${x - 16} 156c-6-14 8-20 16-12 8-8 22-2 16 12z" fill="#ffffff"/>
  <path d="M${x - 6} 168v2M${x + 6} 168v2" stroke-width="3" stroke-linecap="round"/>
  <path d="M${x - 5} 176q5 4 10 0" stroke-width="2" stroke-linecap="round"/>`;
}

function shopSvg(crew, sign) {
  const flags = ['#f2c14e', '#e4007c', '#2fa84f', '#f2c14e', '#e4007c', '#2fa84f', '#f2c14e', '#e4007c', '#2fa84f', '#f2c14e', '#e4007c'];
  const ys = [18, 26, 31, 33, 30, 24, 18, 16, 20, 27, 30];
  const picado = ys.map((y, i) => `<path d="M${20 + i * 60} ${y}l12 22 12-20z" fill="${flags[i]}" stroke-width="2"/>`).join('');
  const stripes = [190, 240, 290, 340, 390, 440, 490].map((x) => `M${x} 92l${(x - 340) / 25} 26`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" preserveAspectRatio="xMidYMax slice" fill="none" stroke="#0d1a40" stroke-width="3" stroke-linejoin="round">
  <ellipse cx="90" cy="60" rx="44" ry="16" fill="#ffffff" stroke="none"/><ellipse cx="600" cy="48" rx="56" ry="18" fill="#ffffff" stroke="none"/>
  <rect x="-5" y="206" width="${W + 10}" height="50" fill="#e8c9a0"/>
  <rect x="150" y="70" width="380" height="140" fill="#fbfaf6"/>
  <rect x="150" y="186" width="380" height="24" fill="#1f3c88"/>
  <path d="M162 198h12M186 198h12M210 198h12M234 198h12M258 198h12M282 198h12M394 198h12M418 198h12M442 198h12M466 198h12M490 198h12M514 198h8" stroke="#f2c14e" stroke-width="6"/>
  <rect x="230" y="54" width="220" height="34" rx="10" fill="#1f3c88"/>
  <text x="340" y="79" text-anchor="middle" fill="#f2c14e" stroke="none" font-family="'Lilita One', Nunito, sans-serif" font-size="20" letter-spacing="1">${sign}</text>
  <path d="M140 92h400l-14 26H154z" fill="#e4007c"/>
  <path d="${stripes}" stroke="#ffffff" stroke-width="8"/>
  <path d="M140 92h400l-14 26H154z"/>
  <rect x="300" y="128" width="80" height="82" rx="6" fill="#8a4b2a"/><circle cx="366" cy="172" r="4" fill="#f2c14e"/>
  <rect x="180" y="132" width="88" height="50" rx="6" fill="#ffe7a8"/><rect x="412" y="132" width="88" height="50" rx="6" fill="#ffe7a8"/>
  <path d="M190 166h68M422 166h68" stroke-width="4"/>
  <path d="M0 14 Q170 40 340 14 T680 14" stroke-width="2"/>${picado}
  ${cook(110, crew[0]?.color || '#e4007c', '#c98a5c')}
  ${cook(580, crew[1]?.color || '#1d6fb8', '#a8704a')}
  </svg>`;
}

// Qué dice cada cocinero: el primero comenta el ánimo del día, el segundo avisa problemas.
function lines(s) {
  const a = s.active;
  const reg = E.region(s);
  const [c1, c2] = s.crew;
  const last = a.monthLog[a.monthLog.length - 1];
  const atService = a.day >= E.SERVICE_DAY;

  let happy;
  if (atService) happy = `¡Hoy es ${E.festiveName(s)}! Estoy lista para cocinar.`;
  else if (c1.tier > 1 && c1.ratings.length && c1.ratings[c1.ratings.length - 1] >= 8) happy = `¡Ya soy ${RANKS[c1.tier]}! Ahora trabajo más rápido.`;
  else if (a.day === 1) happy = '¡Mes nuevo! Revisa el abasto antes de abrir.';
  else if (last && !last.lost) happy = `Ayer vendimos ${last.sold} platillos sin perder ninguno. ¡Vamos bien!`;
  else happy = `Faltan ${E.SERVICE_DAY - a.day} días para ${E.festiveName(s)}.`;

  let warn = null;
  const tables = E.servableTables(s);
  const worst = tables.reduce((m, t, i) => (t < tables[m] ? i : m), 0);
  const needs = E.forecastNeeds(s);
  const low = regionIngredients(reg).filter((i) => (a.inventory[i] || 0) < needs[i] * 0.3);
  if ((a.day >= 23 || atService) && tables[worst] < 3) warn = `¡Jefe, solo alcanza para ${tables[worst]} mesas de ${reg.dishes[worst].n}!`;
  else if (last && last.missing.length) warn = `Ayer se acabó ${INGREDIENTS[last.missing[0]].n.toLowerCase()}. Perdimos ${last.lost} ventas.`;
  else if (low.length) warn = `Jefe, hay ${low.length} insumo${low.length > 1 ? 's' : ''} bajo${low.length > 1 ? 's' : ''} en bodega.`;
  return {
    left: { who: c1.name, text: happy, alert: false },
    right: { who: c2.name, text: warn || 'Todo en orden, jefe.', alert: !!warn },
    coin: last ? `+${money(last.revenue)} ayer` : null,
  };
}

export function shopScene(s) {
  const t = lines(s);
  const badge = (b, side) => h(`div.lvl-badge.${side}`, { style: { background: b.color } }, `Nv ${b.tier} ${'★'.repeat(b.tier)}`);
  const bubble = (l, side) => h(`div.bubble.${side}${l.alert ? '.alert' : ''}`, {}, h('b', {}, `${l.who}: `), l.text, h('i'));
  return h('section.scene', {},
    h('div', { html: shopSvg(s.crew, 'FONDA MEXCLA'), style: { position: 'absolute', inset: '0' } }),
    bubble(t.left, 'left'), bubble(t.right, 'right'),
    badge(s.crew[0], 'left'), badge(s.crew[1], 'right'),
    t.coin ? h('div.coin', {}, t.coin) : null);
}
