// Escena de la fonda: el local con sus platillos en vitrina, la cuadrilla, los comensales y lo que dicen hoy.
import { h } from './dom.js';
import * as E from '../core/economy.js';
import { money } from '../core/rng.js';
import { RANKS } from '../core/crew.js';
import { INGREDIENTS } from '../data/ingredients.js';
import { regionIngredients } from '../data/regions.js';
import { customerSvg, dishArt } from './art.js';
import { crewSvg, crewLook } from './chefArt.js';
import { fondaStage } from './office3d.js';

const W = 680, H = 250;
const SKINS = ['#c98a5c', '#a8704a', '#e0ac7e', '#8d5a3b', '#d9a06f'];
const SHIRTS = ['#2fa84f', '#f28c28', '#7fb2ff', '#e4007c', '#f2c14e', '#9b5de5', '#d62839'];

function shopSvg(sign, doorSign) {
  const flags = ['#f2c14e', '#e4007c', '#2fa84f', '#f2c14e', '#e4007c', '#2fa84f', '#f2c14e', '#e4007c', '#2fa84f', '#f2c14e', '#e4007c'];
  const ys = [18, 26, 31, 33, 30, 24, 18, 16, 20, 27, 30];
  const picado = ys.map((y, i) => `<path d="M${20 + i * 60} ${y}l12 22 12-20z" fill="${flags[i]}" stroke-width="2"/>`).join('');
  const stripes = [190, 240, 290, 340, 390, 440, 490].map((x) => `M${x} 92l${(x - 340) / 25} 26`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" preserveAspectRatio="xMidYMax slice" fill="none" stroke="#0d1a40" stroke-width="3" stroke-linejoin="round">
  <ellipse cx="90" cy="60" rx="44" ry="16" fill="#ffffff" stroke="none"/><ellipse cx="600" cy="48" rx="56" ry="18" fill="#ffffff" stroke="none"/>
  <rect x="-5" y="206" width="${W + 10}" height="50" fill="#e8c9a0"/>
  <path d="M-5 228h${W + 10}" stroke="#d8b386" stroke-width="2" stroke-dasharray="18 14"/>
  <rect x="150" y="70" width="380" height="140" fill="#fbfaf6"/>
  <rect x="150" y="186" width="380" height="24" fill="#1f3c88"/>
  <path d="M162 198h12M186 198h12M210 198h12M234 198h12M258 198h12M282 198h12M394 198h12M418 198h12M442 198h12M466 198h12M490 198h12M514 198h8" stroke="#f2c14e" stroke-width="6"/>
  <rect x="230" y="54" width="220" height="34" rx="10" fill="#1f3c88"/>
  <text x="340" y="79" text-anchor="middle" fill="#f2c14e" stroke="none" font-family="'Lilita One', Nunito, sans-serif" font-size="20" letter-spacing="1">${sign}</text>
  <path d="M140 92h400l-14 26H154z" fill="#e4007c"/>
  <path d="${stripes}" stroke="#ffffff" stroke-width="8"/>
  <path d="M140 92h400l-14 26H154z"/>
  <rect x="300" y="128" width="80" height="82" rx="6" fill="#8a4b2a"/><circle cx="366" cy="172" r="4" fill="#f2c14e"/>
  <path d="M322 128l18 -8 18 8" stroke-width="2"/>
  <rect x="314" y="138" width="52" height="16" rx="4" fill="${doorSign === 'ABIERTO' ? '#2fa84f' : '#d62839'}" stroke-width="2"/>
  <text x="340" y="150" text-anchor="middle" fill="#fff" stroke="none" font-family="'Lilita One', Nunito, sans-serif" font-size="10" letter-spacing="0.5">${doorSign}</text>
  <rect x="180" y="132" width="88" height="50" rx="6" fill="#ffe7a8"/><rect x="412" y="132" width="88" height="50" rx="6" fill="#ffe7a8"/>
  <path d="M184 176h80M416 176h80" stroke="#e8c27a" stroke-width="3"/>
  <path d="M0 14 Q170 40 340 14 T680 14" stroke-width="2"/>${picado}
  </svg>`;
}

// Qué dice cada cocinero: el primero comenta el ánimo del día, el segundo avisa problemas.
function lines(s) {
  const a = s.active;
  const reg = E.region(s);
  const [c1, c2] = s.crew;
  const last = a.monthLog[a.monthLog.length - 1];
  const kind = E.serviceToday(s);
  const atService = !!kind;

  let happy;
  if (a.serviceDone) happy = '¡Qué servicio! Ya podemos cerrar el mes.';
  else if (kind === 'domingo') happy = '¡Domingo de servicio! Hoy cocinamos nosotros. ¡A darle!';
  else if (atService) happy = `¡Hoy es ${E.festiveName(s)}! Estoy lista para cocinar.`;
  else if (c1.tier > 1 && c1.ratings.length && c1.ratings[c1.ratings.length - 1] >= 8) happy = `¡Ya soy ${RANKS[c1.tier]}! Ahora trabajo más rápido.`;
  else if (a.day === 1) happy = '¡Mes nuevo! Revisa el abasto antes de abrir.';
  else if (last && !last.lost) happy = `Ayer vendimos ${last.sold} platillos sin perder ninguno. ¡Vamos bien!`;
  else happy = `Faltan ${E.SERVICE_DAY - a.day} días para ${E.festiveName(s)}.`;
  if (!atService && (a.sundays || {})[a.day]) happy = '¡Buen domingo! Mañana volvemos a la rutina.';

  let warn = null;
  const tables = E.servableTables(s);
  const worst = tables.reduce((m, t, i) => (t < tables[m] ? i : m), 0);
  const needs = E.forecastNeeds(s);
  const low = regionIngredients(reg).filter((i) => (a.inventory[i] || 0) < needs[i] * 0.3);
  if (a.serviceDone) warn = null;
  else if ((a.day >= 23 || atService) && tables[worst] < 3) warn = `¡Jefe, solo alcanza para ${tables[worst]} mesas de ${reg.dishes[worst].n}!`;
  else if (last && last.missing.length) warn = `Ayer se acabó ${INGREDIENTS[last.missing[0]].n.toLowerCase()}. Perdimos ${last.lost} ventas.`;
  else if (low.length) warn = `Jefe, hay ${low.length} insumo${low.length > 1 ? 's' : ''} bajo${low.length > 1 ? 's' : ''} en bodega.`;
  return {
    left: { who: c1.name, text: happy, alert: false },
    right: { who: c2.name, text: warn || 'Todo en orden, jefe.', alert: !!warn },
    coin: last && last.revenue > 0 ? `+${money(last.revenue)} ayer` : null,
  };
}

// Vitrina: los platillos de la región se turnan en cada ventana.
function vitrina(dishes, side, offset) {
  return h(`div.vitrina.${side}`, {}, dishes.map((d, i) => h('div.lay', {
    html: dishArt(d, 120), style: { animationDelay: `${-((i + offset) % dishes.length) * 3}s`, animationDuration: `${dishes.length * 3}s` },
  })));
}

export function shopScene(s) {
  const a = s.active;
  const t = lines(s);
  const reg = E.region(s);
  const last = a.monthLog[a.monthLog.length - 1];
  const atService = !!E.serviceToday(s);
  // Más comensales cuanto más se vendió ayer; el día del servicio, fila llena.
  const n = a.serviceDone ? 0 : atService ? 6 : Math.max(1, Math.min(5, Math.round((last?.sold || 4) / 4)));
  const dur = 9;
  const guests = Array.from({ length: n }, (_, i) => h('div.cliente', {
    html: customerSvg(SHIRTS[(i * 3 + a.day) % SHIRTS.length], SKINS[(i + a.month) % SKINS.length], (i + a.day) % 3 === 0),
    style: { animationDelay: `${-(i * dur) / n}s`, animationDuration: `${dur}s` },
  }));
  const badge = (b, side) => h(`div.lvl-badge.${side}`, { style: { background: b.color } }, `Nv ${b.tier} ${'★'.repeat(b.tier)}`);
  const bubble = (l, side) => h(`div.bubble.${side}${l.alert ? '.alert' : ''}`, {}, h('b', {}, `${l.who}: `), l.text, h('i'));
  const cook = (b, side) => h(`div.cook-at.${side}`, { html: crewSvg(b, 110) });
  return h(`section.scene${atService ? '.fiesta' : ''}`, {},
    h('div.fonda3d', {}, fondaStage({ dishes: reg.dishes, crew: s.crew.slice(0, 2).map((b) => ({ outfit: 'chef', apron: b?.color || '#e4007c', ...crewLook(b) })), open: !a.serviceDone, fiesta: atService, guests: n, month: a.month })),
    bubble(t.left, 'left'), bubble(t.right, 'right'),
    badge(s.crew[0], 'left'), badge(s.crew[1], 'right'),
    t.coin && !a.serviceDone ? h('div.coin', {}, t.coin) : null);
}
