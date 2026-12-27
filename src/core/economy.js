// Economía de Mexcla: mercado volátil, inventario finito, calendario, P&L, préstamos y franquicias.
// Este módulo no toca el DOM: todo opera sobre el objeto de partida (state).
import { INGREDIENTS } from '../data/ingredients.js';
import { REGION_BY_ID, regionIngredients, MONTHS, FESTIVE } from '../data/regions.js';
import { SUPPLIERS } from '../data/regions.js';
import { createCrew, TRAINING, trainLevel, trainCost, ensureTraining, CREW_MAX, HIRE_COSTS, newCook, ensureCrew, moodOf, setMood, loves, PERSONALITIES } from './crew.js';
import { DECOR, DECOR_STYLES, ensureDecor, addDecor, applyStyle, styleOwned, decorBonus } from './decor.js';
export { decorBonus };
import { defaultLook } from '../data/outfits.js';
import { hash01, rand, clamp, round5, money } from './rng.js';

export const DAYS = 30; // días 1-29 administrativos, día 30 = servicio festivo
export const SERVICE_DAY = 30;
// Domingos con servicio jugable (más corto que el festivo). El domingo 28 se descansa: se prepara la fiesta.
export const SUNDAYS = [7, 14, 21];
export const SUNDAY_XP = 0.5; // los domingos dan media experiencia a la cuadrilla
export const SUNDAY_REP = 0.15; // y pesan poco en la reputación
export const SUNDAY_SHIFT = 0.5; // el turno del domingo dura la mitad: una racha corta y constante
export const START_CAPITAL = 60000;
export const SALARY = 9000; // por bot, mensual (pagado en dos quincenas)
export const DIRECT_SURCHARGE = 1.15;
export const CENTRAL_FACTOR = 0.9;
export const BASE_REVENUE = 530; // ingreso diario base por platillo en una plaza de costos fijos medios
export const RESERVE_FROM_DAY = 23; // la reserva del servicio se aparta en la última semana
export const TUTORIAL_LEVELS = 4;
export const LOAN_RATE = 0.1;
export const LOAN_MONTHS = 3;
export const LOAN_BUFFER = 15000;
export const MAX_STRIKES = 3;
export const BI_UNLOCK_STATES = 10;
export const GROUP = 4; // cada comanda del día de servicio es una mesa de 4 comensales
// Aguas frescas en los servicios: cada comensal pide una (domingo) o dos rondas (festivo).
export const DRINK_PRICE = 25;
export const DRINK_COST = 7;
export const DRINK_UP = 4; // pesos más por vaso por nivel de vitroleros
export const drinksFor = (kind, upgrades = {}, extra = 0) => ({ rounds: 1, price: DRINK_PRICE + DRINK_UP * (upgrades.vitroleros || 0) + extra, cost: DRINK_COST });

export const UPGRADES = {
  refri: { n: 'Refrigeración', desc: 'Velocidad de refrigeración 1.05x: menos merma en bodega.', base: 6000, max: 5 },
  cuchillos: { n: 'Cuchillería y molcajetes', desc: 'Rendimiento de corte y molienda 1.10x.', base: 5000, max: 5 },
  estufa: { n: 'Quemadores y comales', desc: 'Velocidad de cocción 1.05x.', base: 7000, max: 5 },
  servicio: { n: 'Comandero y ventanilla', desc: 'Paciencia de comensales 1.05x.', base: 4000, max: 5 },
  letrero: { n: 'Letrero y fachada', desc: 'Más gente voltea a ver la fonda: demanda diaria 1.03x.', base: 5000, max: 5 },
  proveedor: { n: 'Convenio con proveedores', desc: 'El recargo de la compra directa baja 2 puntos (de 15% hasta 5%).', base: 4500, max: 5 },
  extractor: { n: 'Campana extractora', desc: 'Se ve mejor el punto: lo que está al fuego tarda 1.25x más en quemarse.', base: 5500, max: 3 },
  banomaria: { n: 'Baño maría', desc: 'Lo ya emplatado de una mesa que se fue aguanta 20 s más caliente para la siguiente.', base: 4000, max: 3 },
  vitroleros: { n: 'Vitroleros de aguas frescas', desc: 'Aguas de sabor de la casa: cada vaso se cobra $4 más.', base: 3000, max: 3 },
  rockola: { n: 'Rockola y mesas pintadas', desc: 'La gente sale contenta: las propinas suben 1.15x.', base: 4500, max: 3 },
  capacitacion: { n: 'Capacitación de la cuadrilla', desc: 'La cuadrilla gana 1.10x de experiencia por servicio.', base: 3500, max: 3 },
};
export const upLevel = (a, key) => a.upgrades[key] || 0;

// Comandas en marcha a la vez (aceptadas y sin entregar): 4 los primeros tres meses de la fonda,
// 5 cuando la cuadrilla ya se conoce la cocina.
export const MAX_ORDERS_START = 4;
export const maxOrders = (state) => (state.active && state.active.month > 3 ? MAX_ORDERS_START + 1 : MAX_ORDERS_START);

const CAT_VOL = { marisco: 1.3, verdura: 1.3, citrico: 1.4, fruta: 1.2, carne: 1.0, lacteo: 0.8, masa: 0.6, grano: 0.5, especia: 0.5, dulce: 0.5 };

// ───────────────────────── Partida ─────────────────────────

export function newGame(seed = Math.floor(Math.random() * 1e9), settings = {}) {
  return {
    v: 1,
    seed,
    rng: { s: seed },
    settings: { shiftSeconds: 480, ...settings },
    capital: START_CAPITAL,
    globalMonth: 1,
    level: 1,
    crew: createCrew(),
    look: defaultLook(),
    branches: [],
    active: null,
    loan: null,
    strikes: 0,
    bankrupt: false,
    needsLoan: false,
    yearComplete: false,
    alerts: [],
    dividendPool: 0,
    dayCounter: 0,
    history: [],
    news: [],
  };
}

export const region = (state) => REGION_BY_ID[state.active.regionId];
export const isTutorial = (state) => state.level <= TUTORIAL_LEVELS;
export const biUnlocked = (state) => state.branches.length >= BI_UNLOCK_STATES;

function newLedger() {
  return { ventas: 0, servicio: 0, propinas: 0, subsidio: 0, dividendos: 0, prestamos: 0,
    compras: 0, renta: 0, nomina: 0, intereses: 0, mejoras: 0, inversion: 0,
    cogs: 0, merma: 0, vendidos: 0, perdidos: 0 };
}

export function news(state, text, tone = 'info') {
  const a = state.active;
  state.news.unshift({ t: a ? `${MONTHS[a.month - 1].slice(0, 3)} ${a.day}` : `Mes ${state.globalMonth}`, text, tone });
  if (state.news.length > 60) state.news.length = 60;
}

export function earn(state, key, amount) {
  state.capital += amount;
  if (state.active) state.active.ledger[key] += amount;
}

export function spend(state, key, amount) {
  state.capital -= amount;
  if (state.active) state.active.ledger[key] += amount;
  checkSolvency(state);
}

export function checkSolvency(state) {
  if (state.capital >= 0) return;
  if (state.active && isTutorial(state)) {
    const gap = -state.capital;
    earn(state, 'subsidio', gap);
    news(state, `Fase asistida: el subsidio cubrió ${money(gap)} de déficit.`, 'good');
    return;
  }
  state.needsLoan = true;
}

// ───────────────────────── Mercado ─────────────────────────

export function marketPrice(state, ing, monthOfYear = state.active.month, gMonth = state.globalMonth) {
  const reg = region(state);
  const info = INGREDIENTS[ing];
  let p = info.p;
  if (info.season && info.season.months.includes(monthOfYear)) p *= info.season.mult;
  p *= SUPPLIERS[reg.sup].factor;
  if (reg.sup === 'intermediario' && ['carne', 'citrico', 'marisco'].includes(info.cat)) p *= 1.08;
  const noise = hash01(state.seed, reg.id, ing, gMonth) * 2 - 1;
  p *= 1 + noise * reg.vol * (CAT_VOL[info.cat] || 1);
  p *= 1 + 0.004 * (gMonth - 1); // inflación sectorial
  return Math.max(0.5, Math.round(p * 2) / 2);
}

export const directSurcharge = (state) => DIRECT_SURCHARGE - 0.02 * (state.active ? upLevel(state.active, 'proveedor') : 0);
export const directPrice = (state, ing) => Math.round(marketPrice(state, ing) * directSurcharge(state) * 2) / 2;
export const centralPrice = (state, ing) => Math.round(marketPrice(state, ing) * CENTRAL_FACTOR * (1 - decorBonus(state, 'central')) * 2) / 2;

export function nextMonthTrend(state, ing) {
  const a = state.active;
  const nextM = a.month === 12 ? 1 : a.month + 1;
  const now = marketPrice(state, ing);
  const next = marketPrice(state, ing, nextM, state.globalMonth + 1);
  return next / now - 1;
}

// ───────────────────────── Cartas y demanda ─────────────────────────

export function baseDishCost(dish) {
  return dish.c.reduce((s, c) => s + INGREDIENTS[c.ing].p, 0);
}

// Costo esperado en la región (proveedores y sobrecosto logístico, sin temporada ni ruido).
export function regionalCost(dish) {
  const reg = REGION_BY_ID[dish.id.split('-')[0]];
  return dish.c.reduce((s, c) => {
    const info = INGREDIENTS[c.ing];
    let p = info.p * SUPPLIERS[reg.sup].factor;
    if (reg.sup === 'intermediario' && ['carne', 'citrico', 'marisco'].includes(info.cat)) p *= 1.08;
    return s + p;
  }, 0);
}

export function refPrice(dish) {
  return round5(regionalCost(dish) * 2.6 + 15);
}

export function dishCost(state, dish) {
  return dish.c.reduce((s, c) => s + marketPrice(state, c.ing), 0);
}

export function dishSteps(dish) {
  return dish.c.reduce((s, c) => s + c.steps.length, 0);
}

export function dailyDemand(state, di) {
  const a = state.active;
  const dish = region(state).dishes[di];
  const repF = 0.8 + 0.3 * (a.rep / 100);
  const priceF = clamp((refPrice(dish) / a.prices[di]) ** 1.5, 0.3, 1.6);
  const base = baseDaily(region(state), dish);
  const d = base * a.growth * repF * priceF * 1.03 ** upLevel(a, 'letrero') * (1 + decorBonus(state, 'demanda')) * eventDemand(state);
  return Math.min(d, base * 2 * eventDemand(state)); // techo operativo: nunca más del doble de la línea base
}

// Línea base: platillos baratos rotan más; plazas caras de operar tienen mercados proporcionalmente más grandes.
export function marketScale(reg) {
  return (reg.rent + SALARY * 2) / (9000 + SALARY * 2);
}

export function baseDaily(reg, dish) {
  return (BASE_REVENUE * marketScale(reg)) / refPrice(dish);
}

// Porciones que el día de servicio necesita (mesas esperadas × reparto de la demanda).
export function serviceNeeds(state, orders = expectedOrders(state)) {
  const reg = region(state);
  const demand = reg.dishes.map((_, i) => dailyDemand(state, i));
  const total = demand.reduce((s, v) => s + v, 0) || 1;
  const needs = {};
  for (const ing of regionIngredients(reg)) needs[ing] = 0;
  reg.dishes.forEach((dish, i) => {
    for (const c of dish.c) needs[c.ing] += (GROUP * orders * demand[i]) / total;
  });
  for (const k in needs) needs[k] = Math.ceil(needs[k] * 1.15);
  return needs;
}

// Reserva intocable para el día de servicio: se aparta durante la última semana (si está activada).
export function reserveFor(state) {
  return state.active.reserve && state.active.day >= RESERVE_FROM_DAY ? serviceNeeds(state) : {};
}

// Días que conviene cubrir con una compra: los perecederos se compran seguido.
export function forecastHorizon(state, ing) {
  const daysLeft = Math.max(0, SERVICE_DAY - state.active.day);
  return clamp(Math.round(0.35 / INGREDIENTS[ing].perish), 10, Math.max(10, daysLeft));
}

// Una sola cuenta de lo que hay y lo que falta, para que Abastecimiento e Inventario digan lo mismo.
// need: lo que se ocupa para estar cubierto hasta la siguiente compra (incluye la reserva del servicio cuando toca).
export function stockStatus(state) {
  const a = state.active;
  const needs = forecastNeeds(state);
  const out = {};
  for (const ing of Object.keys(needs)) {
    const stock = a.inventory[ing] || 0;
    const need = needs[ing] || 0;
    const cart = a.cart[ing] || 0;
    const cov = need ? stock / need : 1;
    const st = need > 0 && stock === 0 ? 'Agotado' : cov < LOW_COVER ? 'Bajo' : 'OK';
    out[ing] = { stock, need, cart, missing: Math.max(0, need - stock - cart), cov, st };
  }
  return out;
}
export const LOW_COVER = 0.6;

export function forecastNeeds(state) {
  const a = state.active;
  const reg = region(state);
  const daysLeft = Math.max(0, SERVICE_DAY - a.day);
  const demand = reg.dishes.map((_, i) => dailyDemand(state, i));
  const service = serviceNeeds(state);
  const needs = {};
  for (const ing of regionIngredients(reg)) {
    const horizon = Math.min(forecastHorizon(state, ing), daysLeft);
    needs[ing] = daysLeft <= forecastHorizon(state, ing) ? service[ing] : 0;
    needs[ing] += horizon * reg.dishes.reduce((t, d, i) => t + d.c.filter((c) => c.ing === ing).length * demand[i], 0) * 1.07;
    const spoil = 1 + INGREDIENTS[ing].perish * horizon * 0.5;
    needs[ing] = Math.ceil(needs[ing] * 1.08 * spoil);
  }
  return needs;
}

export function servableTables(state) {
  const a = state.active;
  return region(state).dishes.map((d) => Math.min(...d.c.map((c) => Math.floor((a.inventory[c.ing] || 0) / GROUP))));
}

export function expectedOrders(state) {
  const a = state.active;
  return Math.round(clamp((15 + 6 * (a.rep / 100)) * Math.min(a.growth, 1.3) / 1.1, 12, 22));
}

// ¿Qué servicio toca hoy? 'festivo' el día 30, 'domingo' los días 7, 14 y 21 (si aún no se juega), o null.
export function serviceToday(state) {
  const a = state.active;
  if (!a) return null;
  if (a.day >= SERVICE_DAY) return a.serviceDone ? null : 'festivo';
  if (SUNDAYS.includes(a.day) && !(a.sundays || {})[a.day]) return 'domingo';
  return null;
}
export const isServiceDay = (state) => state.active.day >= SERVICE_DAY || SUNDAYS.includes(state.active.day);
// Próximo día con servicio desde hoy (incluido): domingo o festivo.
export function nextServiceDay(state) {
  const a = state.active;
  const s = SUNDAYS.find((d) => d > a.day || (d === a.day && !(a.sundays || {})[d]));
  return s || SERVICE_DAY;
}
export function serviceName(state, kind = serviceToday(state)) {
  return kind === 'domingo' ? 'Domingo de servicio' : festiveName(state);
}
// Mesas del servicio: el domingo es más corto que el festivo.
export function serviceOrders(state, kind = serviceToday(state)) {
  const n = expectedOrders(state);
  const base = kind === 'domingo' ? clamp(Math.round(n * 0.5), 7, 11) : n;
  return Math.round(base * eventOrders(state));
}

// ───────────────────────── Eventos sorpresa ─────────────────────────
// Llegan de vez en cuando (a lo más uno al mes). Aceptarlos deja dinero o prestigio, pero presiona a la cocina.
export const EVENTS = {
  critico: { n: 'Crítico gastronómico', short: '¡Viene un crítico!', text: 'Un crítico de una revista de comida quiere probar tu fonda en el próximo servicio.',
    reward: 'Si sirves 8 de cada 10 mesas o más: +10 de reputación.', risk: 'Si le fallas (menos de la mitad), la reputación baja 8.', accept: 'Recibirlo' },
  boda: { n: 'Banquete de boda', short: '¡Quieren una boda!', text: 'Unos novios quieren celebrar su boda en tu fonda en el próximo servicio.',
    reward: 'Te dejan un anticipo hoy mismo.', risk: 'Ese servicio llegan 40% más mesas: ten insumos de sobra.', accept: 'Aceptar la boda' },
  turistas: { n: 'Camión de turistas', short: '¡Llegaron turistas!', text: 'Un camión de turistas se queda en el pueblo toda la semana.',
    reward: '30% más clientes durante 7 días.', risk: 'Le pagas una comisión al guía y el inventario se acaba más rápido.', accept: 'Recibirlos' },
};
export const eventDeposit = (state) => Math.round((7000 * marketScale(region(state))) / 100) * 100;
export const guideFee = (state) => Math.round((2500 * marketScale(region(state))) / 100) * 100;
const ev = (state) => state.active?.event;
export const eventActive = (state, kind) => ev(state)?.status === 'active' && (!kind || ev(state).kind === kind);
function eventDemand(state) {
  const e = ev(state);
  return e?.status === 'active' && e.kind === 'turistas' && state.active.day < e.until ? 1.3 : 1;
}
function eventOrders(state) {
  const e = ev(state), a = state.active;
  if (e?.status !== 'active') return 1;
  if (e.kind === 'boda' && a.day === e.forDay) return 1.4;
  if (e.kind === 'turistas' && a.day < e.until) return 1.15;
  return 1;
}
// Ofrece un evento (determinista por partida y día; no mueve el azar de la simulación).
function maybeOfferEvent(state) {
  const a = state.active;
  if (a.event || a.day < 3 || a.day > 25 || serviceToday(state)) return;
  if (hash01(state.seed, state.globalMonth, a.regionId, a.day, 'evento') > 0.09) return;
  const kinds = Object.keys(EVENTS);
  const kind = kinds[Math.floor(hash01(state.seed, state.globalMonth, a.day, 'tipo') * kinds.length)];
  a.event = { kind, status: 'offer', offeredDay: a.day };
  news(state, `${EVENTS[kind].short} Decide en el lobby antes de 3 días.`, 'good');
}
export function acceptEvent(state) {
  const a = state.active, e = a.event;
  if (!e || e.status !== 'offer') throw new Error('No hay ningún evento pendiente.');
  if (e.kind === 'turistas') {
    const fee = guideFee(state);
    if (state.capital < fee) throw new Error(`Capital insuficiente: la comisión es de ${money(fee)}.`);
    spend(state, 'inversion', fee);
    Object.assign(e, { status: 'active', until: a.day + 7 });
    news(state, `Recibiste a los turistas (comisión ${money(fee)}). Una semana con 30% más clientes.`, 'good');
  } else {
    Object.assign(e, { status: 'active', forDay: nextServiceDay(state) });
    if (e.kind === 'boda') { const dep = eventDeposit(state); earn(state, 'servicio', dep); e.deposit = dep; news(state, `¡Boda confirmada para el día ${e.forDay}! Anticipo: ${money(dep)}.`, 'good'); }
    else news(state, `El crítico vendrá al servicio del día ${e.forDay}. ¡A lucirse!`, 'good');
  }
}
export function declineEvent(state) {
  const e = state.active?.event;
  if (!e || e.status !== 'offer') throw new Error('No hay ningún evento pendiente.');
  e.status = 'declined';
  news(state, `Dejaste pasar: ${EVENTS[e.kind].n.toLowerCase()}.`);
}
// Resultado del evento al cerrar el servicio al que venía.
function resolveEvent(state, res) {
  const a = state.active, e = a.event;
  if (e?.status !== 'active' || e.forDay !== a.day || (e.kind !== 'critico' && e.kind !== 'boda')) return;
  const ratio = res.served / Math.max(1, res.served + res.cancelled);
  let d = 0, text;
  if (e.kind === 'critico') {
    d = ratio >= 0.8 ? 10 : ratio < 0.5 ? -8 : 2;
    text = d > 2 ? '¡El crítico quedó encantado! Reseña de cinco estrellas.' : d < 0 ? 'El crítico se fue decepcionado. Mala reseña.' : 'El crítico dio una reseña tibia.';
  } else {
    d = ratio >= 0.7 ? 5 : -5;
    text = d > 0 ? '¡La boda fue un éxito! Los invitados ya recomiendan la fonda.' : 'Los novios se quejaron del servicio.';
  }
  a.rep = clamp(a.rep + d, 0, 100);
  Object.assign(e, { status: 'done', result: d });
  news(state, `${text} Reputación ${d >= 0 ? '+' : ''}${d}.`, d >= 0 ? 'good' : 'bad');
}

// ───────────────────────── Decoración ─────────────────────────
export function buyDecor(state, id) {
  const it = DECOR[id];
  if (!it) throw new Error('Ese adorno no existe.');
  if (ensureDecor(state).owned.includes(id)) throw new Error('Ya tienes ese adorno.');
  if (state.capital < it.cost) throw new Error(`Capital insuficiente: requieres ${money(it.cost)}.`);
  spend(state, 'mejoras', it.cost);
  const slot = addDecor(state, id);
  news(state, `Compraste ${it.n} para la fonda.`, 'good');
  return slot;
}
export function setDecorStyle(state, group, opt) {
  const o = DECOR_STYLES[group]?.options[opt];
  if (!o) throw new Error('Estilo no válido.');
  if (!styleOwned(state, group, opt)) {
    if (state.capital < o.cost) throw new Error(`Capital insuficiente: requieres ${money(o.cost)}.`);
    if (o.cost) spend(state, 'mejoras', o.cost);
    news(state, `Nuevo estilo de ${DECOR_STYLES[group].n.toLowerCase()}: ${o.n.toLowerCase()}.`, 'good');
  }
  applyStyle(state, group, opt);
}

// ───────────────────────── Ánimo de la cuadrilla ─────────────────────────
// Descanso diario (más con adornos y compañeros alegres) y cansancio tras cada servicio.
function restCrew(state) {
  ensureCrew(state.crew);
  const cheer = state.crew.reduce((t, b) => t + (PERSONALITIES[b.pers]?.cheer || 0), 0);
  const plus = 2 + decorBonus(state, 'animo') + cheer * 0.5;
  for (const b of state.crew) setMood(b, Math.max(moodOf(b), Math.min(90, moodOf(b) + plus))); // descansar nunca baja el ánimo
}
function tireCrew(state, res) {
  ensureCrew(state.crew);
  const n = Math.max(1, state.crew.length);
  const load = (res.served + res.cancelled) / n; // mesas por cocinero
  const ok = res.served / Math.max(1, res.served + res.cancelled);
  for (const b of state.crew) {
    const tired = Math.min(18, load * 1.6) * (PERSONALITIES[b.pers]?.calm ? 0.45 : 1);
    setMood(b, moodOf(b) - tired + (ok >= 0.8 ? 6 : 0) + (loves(b) ? 2 : 0));
  }
}

// ───────── Motor oculto de regresión logística (GDD §7.3) ─────────

export function dishFeatures(state, di) {
  const a = state.active;
  const dish = region(state).dishes[di];
  const cost = dishCost(state, dish);
  const price = a.prices[di];
  const d = Math.max(0.5, dailyDemand(state, di));
  const coverage = Math.min(...dish.c.map((c) => (a.inventory[c.ing] || 0) / (d * 7)));
  const st = a.dishStats[di];
  const lostRate = st.sold + st.lost > 0 ? st.lost / (st.sold + st.lost) : 0;
  return [1, (price - cost) / price, dishSteps(dish) / 6, price / refPrice(dish) - 1, Math.min(coverage, 1.5), lostRate];
}

const sigmoid = (z) => 1 / (1 + Math.exp(-z));

export function predictSuccess(state, di) {
  const x = dishFeatures(state, di);
  return sigmoid(x.reduce((s, v, k) => s + v * state.active.model[k], 0));
}

export function updateModel(state, di, y, weight = 1) {
  const x = dishFeatures(state, di);
  const p = sigmoid(x.reduce((s, v, k) => s + v * state.active.model[k], 0));
  const lr = 0.01 * weight;
  state.active.model = state.active.model.map((w, k) => clamp(w + lr * (y - p) * x[k], -6, 6));
}

export function dishRisk(state, di) {
  const dish = region(state).dishes[di];
  const cost = dishCost(state, dish);
  const margin = (state.active.prices[di] - cost) / state.active.prices[di];
  const p = predictSuccess(state, di);
  const flags = [];
  if (margin < 0.45) flags.push('Margen estrecho');
  const rising = dish.c.filter((c) => nextMonthTrend(state, c.ing) > 0.1).map((c) => INGREDIENTS[c.ing].n);
  if (rising.length) flags.push(`Sobrecosto inminente: ${rising.join(', ')}`);
  const level = p >= 0.7 && margin >= 0.45 ? 'ok' : p >= 0.45 && margin >= 0.3 ? 'warn' : 'bad';
  return { p, margin, cost, flags, level };
}

// ───────────────────────── Sucursales ─────────────────────────

export function expansionCost(state) {
  const n = state.branches.length;
  return n === 0 ? 0 : 60000 + 45000 * (n - 1); // cuotas crecientes, alcanzables con el residual de la red
}

export function openBranch(state, regionId) {
  const cost = expansionCost(state);
  if (state.capital < cost) throw new Error('Capital insuficiente para abrir la plaza.');
  const reg = REGION_BY_ID[regionId];
  if (state.branches.some((b) => b.regionId === regionId)) throw new Error('Ya operas en esa región.');
  state.capital -= cost;
  state.branches.push({ regionId, status: 'active', openedAt: state.globalMonth, rep: 50, profits: [], residual: 0 });
  state.active = {
    regionId, month: 1, day: 1,
    inventory: Object.fromEntries(regionIngredients(reg).map((i) => [i, 0])),
    mermaFrac: {},
    prices: reg.dishes.map(refPrice),
    upgrades: { refri: 0, cuchillos: 0, estufa: 0, servicio: 0, letrero: 0, proveedor: 0, capacitacion: 0 },
    growth: 1, rep: 50,
    model: [0.4, 2.0, -0.8, -1.5, 1.2, -2.5],
    dishStats: reg.dishes.map(() => ({ sold: 0, lost: 0, served: 0, cancelled: 0 })),
    ledger: newLedger(),
    cart: {},
    reserve: true,
    centralQuality: {},
    replayed: {},
    serviceDone: false,
    sundays: {},
    lastService: null,
    monthLog: [],
  };
  state.yearComplete = false;
  if (cost) state.active.ledger.inversion += cost;
  news(state, `Abriste tu sucursal en ${reg.n}. Inversión: ${money(cost)}.`, 'good');
  startMonth(state);
}

export function upgradeCost(state, key) {
  return Math.round(UPGRADES[key].base * 1.6 ** upLevel(state.active, key) / 100) * 100;
}

// Entrena a un cocinero en un rasgo (Mejoras → Cuadrilla). Se queda con él en todas las sucursales.
export function trainBot(state, botId, key) {
  const bot = ensureTraining(state.crew).find((b) => b.id === botId);
  if (!bot || !TRAINING[key]) throw new Error('No existe ese entrenamiento.');
  if (trainLevel(bot, key) >= TRAINING[key].max) throw new Error('Entrenamiento al máximo.');
  const cost = trainCost(bot, key);
  if (state.capital < cost) throw new Error('Capital insuficiente.');
  spend(state, 'mejoras', cost);
  bot.train[key] += 1;
  news(state, `${bot.name} entrenó ${TRAINING[key].n.toLowerCase()}: nivel ${bot.train[key]}.`);
}

// Contratar: abre un puesto más en la cuadrilla (máximo 4). El nuevo llega de Novato y cobra su quincena.
export function hireCost(state) {
  return state.crew.length >= CREW_MAX ? null : HIRE_COSTS[state.crew.length];
}
export function hireCook(state) {
  const cost = hireCost(state);
  if (cost == null) throw new Error(`La cuadrilla ya está completa (${CREW_MAX} cocineros).`);
  if (state.capital < cost) throw new Error(`Capital insuficiente: requieres ${money(cost)}.`);
  spend(state, 'inversion', cost);
  const bot = newCook(state.crew);
  state.crew.push(bot);
  news(state, `¡Contrataste a ${bot.name}! La cuadrilla ya es de ${state.crew.length}. Inversión: ${money(cost)}.`, 'good');
  return bot;
}

export function buyUpgrade(state, key) {
  const a = state.active;
  if (upLevel(a, key) >= UPGRADES[key].max) throw new Error('Mejora al máximo.');
  const cost = upgradeCost(state, key);
  if (state.capital < cost) throw new Error('Capital insuficiente.');
  spend(state, 'mejoras', cost);
  a.upgrades[key] = upLevel(a, key) + 1;
  news(state, `Mejora instalada: ${UPGRADES[key].n} nivel ${a.upgrades[key]}.`);
}

export function setPrice(state, di, price) {
  state.active.prices[di] = clamp(Math.round(price), 5, 5000);
}

// ───────────────────────── Compras ─────────────────────────

export function buyDirect(state, ing, qty) {
  qty = Math.max(0, Math.floor(qty));
  if (!qty) return 0;
  const cost = directPrice(state, ing) * qty;
  if (state.capital < cost) throw new Error(`Capital insuficiente: requieres ${money(cost)}.`);
  spend(state, 'compras', cost);
  state.active.inventory[ing] = (state.active.inventory[ing] || 0) + qty;
  return cost;
}

export function buyMissingForService(state) {
  const need = serviceNeeds(state, serviceOrders(state));
  const a = state.active;
  let total = 0;
  for (const [ing, q] of Object.entries(need)) {
    const missing = Math.max(0, q - (a.inventory[ing] || 0));
    if (missing) total += buyDirect(state, ing, missing);
  }
  return total;
}

export function cartTotal(state) {
  return Object.entries(state.active.cart).reduce((s, [ing, q]) => s + centralPrice(state, ing) * q, 0);
}

// La compra manual en la central cuesta el día: el chef sale y las ventas bajan.
export function checkoutCentral(state) {
  const a = state.active;
  const total = cartTotal(state);
  if (!total) throw new Error('El carrito de la central está vacío.');
  if (a.day >= SERVICE_DAY) throw new Error('Hoy es el día de servicio: no hay tiempo de ir a la central.');
  if (state.capital < total) throw new Error(`Capital insuficiente: requieres ${money(total)}.`);
  spend(state, 'compras', total);
  for (const [ing, q] of Object.entries(a.cart)) {
    a.inventory[ing] = (a.inventory[ing] || 0) + q;
    a.centralQuality[ing] = true;
  }
  news(state, `Compra en central de abasto por ${money(total)}. Mejor selección: menos merma este mes.`);
  a.cart = {};
  return advanceDay(state, { away: true });
}

// ───────────────────────── Calendario ─────────────────────────

export function startMonth(state) {
  const a = state.active;
  const reg = region(state);
  a.day = 1;
  a.ledger = newLedger();
  a.centralQuality = {};
  a.serviceDone = false;
  a.sundays = {};
  a.monthLog = [];
  a.event = null;
  const tut = isTutorial(state);

  if (tut) {
    const needs = forecastNeeds(state);
    let value = 0;
    for (const [ing, q] of Object.entries(needs)) {
      const add = Math.max(0, q - (a.inventory[ing] || 0));
      a.inventory[ing] = (a.inventory[ing] || 0) + add;
      value += add * marketPrice(state, ing);
    }
    news(state, `Fase asistida (nivel ${state.level}/${TUTORIAL_LEVELS}): recibiste insumos bonificados por ${money(value)}.`, 'good');
  }

  // Pagaré del préstamo de emergencia (antes de la renta)
  if (state.loan) payInstallment(state);

  spend(state, 'renta', reg.rent);

  // Sucursales en monitoreo cercano: ingreso residual mensual
  for (const b of state.branches.filter((x) => x.status === 'monitor')) {
    if (b.skipNext) { b.skipNext = false; continue; }
    earn(state, 'dividendos', b.residual);
  }
  checkSolvency(state);
}

export function payInstallment(state) {
  const L = state.loan;
  const due = Math.min(L.installment, L.remaining);
  if (state.capital >= due) {
    state.capital -= due;
    const interest = due * (L.interestShare || 0);
    state.active.ledger.intereses += interest;
    state.active.ledger.prestamos -= due - interest;
    L.remaining = Math.round((L.remaining - due) * 100) / 100;
    L.monthsLeft -= 1;
    news(state, `Pagaste ${money(due)} del préstamo de emergencia.`);
    if (L.remaining <= 1) {
      state.loan = null;
      news(state, 'Préstamo liquidado: vuelves a números verdes.', 'good');
    }
  } else {
    state.strikes += 1;
    L.remaining = Math.round(L.remaining * 1.05);
    L.monthsLeft = Math.max(1, L.monthsLeft) + 1;
    L.installment = Math.ceil(L.remaining / L.monthsLeft);
    news(state, `Incumpliste el pagaré: Strike financiero ${state.strikes}/${MAX_STRIKES}. Deuda refinanciada.`, 'bad');
    if (state.strikes >= MAX_STRIKES) state.bankrupt = true;
  }
}

export function takeLoan(state) {
  const amount = Math.ceil((-Math.min(0, state.capital) + LOAN_BUFFER) / 1000) * 1000;
  const owed = amount * (1 + LOAN_RATE);
  if (state.loan) {
    state.loan.remaining += owed;
    state.loan.monthsLeft = LOAN_MONTHS;
  } else {
    state.loan = { remaining: owed, monthsLeft: LOAN_MONTHS, interestShare: LOAN_RATE / (1 + LOAN_RATE) };
  }
  state.loan.installment = Math.ceil(state.loan.remaining / state.loan.monthsLeft);
  state.capital += amount;
  state.everLoan = true;
  if (state.active) state.active.ledger.prestamos += amount;
  state.needsLoan = false;
  news(state, `Préstamo de emergencia por ${money(amount)} a ${LOAN_MONTHS} meses (${LOAN_RATE * 100}% de interés).`, 'bad');
  return amount;
}

function sellOrdinary(state, di, qty, reserve) {
  const a = state.active;
  const dish = region(state).dishes[di];
  let sold = 0, lost = 0;
  const missing = new Set();
  for (let u = 0; u < qty; u++) {
    const lacking = dish.c.filter((c) => (a.inventory[c.ing] || 0) - (reserve[c.ing] || 0) < 1);
    if (lacking.length) {
      lost++;
      lacking.forEach((c) => missing.add(c.ing));
      continue;
    }
    for (const c of dish.c) {
      a.inventory[c.ing] -= 1;
      a.ledger.cogs += marketPrice(state, c.ing);
    }
    sold++;
  }
  earn(state, 'ventas', sold * a.prices[di]);
  a.ledger.vendidos += sold;
  a.ledger.perdidos += lost;
  a.dishStats[di].sold += sold;
  a.dishStats[di].lost += lost;
  if (sold) updateModel(state, di, 1, Math.min(sold, 5) / 5);
  if (lost) updateModel(state, di, 0, Math.min(lost, 5) / 5);
  return { sold, lost, missing };
}

function applyMerma(state) {
  const a = state.active;
  let units = 0, value = 0;
  for (const ing of Object.keys(a.inventory)) {
    const stock = a.inventory[ing];
    if (stock <= 0) continue;
    let rate = INGREDIENTS[ing].perish / 1.05 ** a.upgrades.refri * (1 - decorBonus(state, 'merma'));
    if (a.centralQuality[ing]) rate *= 0.7;
    const frac = (a.mermaFrac[ing] || 0) + stock * rate;
    const lost = Math.min(stock, Math.floor(frac));
    a.mermaFrac[ing] = frac - lost;
    a.inventory[ing] -= lost;
    units += lost;
    value += lost * marketPrice(state, ing);
  }
  a.ledger.merma += value;
  return { units, value };
}

export function advanceDay(state, { away = false } = {}) {
  const a = state.active;
  if (!a) throw new Error('No hay sucursal activa.');
  if (a.day >= SERVICE_DAY) throw new Error('Hoy toca el servicio festivo.');
  if (serviceToday(state) === 'domingo') throw new Error('Hoy toca el servicio de domingo.');
  const reg = region(state);
  let revenue = 0, sold = 0, lost = 0;
  const missing = new Set();
  const byDish = [];
  const reserve = reserveFor(state);
  const sunday = (a.sundays || {})[a.day];
  // El domingo con servicio, la venta del día es lo que se sirvió en cocina.
  if (sunday) {
    revenue = sunday.revenue + sunday.tips;
    sold = sunday.served * GROUP;
    lost = sunday.cancelled * GROUP;
    reg.dishes.forEach(() => byDish.push({ sold: 0, lost: 0, revenue: 0 }));
    for (const o of sunday.outcomes || []) {
      byDish[o.di].sold += o.ok ? GROUP : 0;
      byDish[o.di].lost += o.ok ? 0 : GROUP;
      byDish[o.di].revenue += o.ok ? GROUP * a.prices[o.di] : 0;
    }
  }
  if (!sunday) reg.dishes.forEach((_, di) => {
    let d = dailyDemand(state, di) * (away ? 0.65 : 1);
    const weekday = (a.day - 1) % 7;
    if (weekday >= 5) d *= 1.25; // fin de semana
    const qty = Math.floor(d + rand(state.rng));
    const r = sellOrdinary(state, di, qty, reserve);
    revenue += r.sold * a.prices[di];
    sold += r.sold;
    lost += r.lost;
    byDish.push({ sold: r.sold, lost: r.lost, revenue: r.sold * a.prices[di] });
    r.missing.forEach((m) => missing.add(m));
  });
  const merma = applyMerma(state);
  if (!sunday) {
    if (lost) a.rep = clamp(a.rep - Math.min(lost * 0.3, 3), 0, 100);
    else a.rep = clamp(a.rep + 0.1, 0, 100);
  }

  const day = a.day;
  if (day === 15 || day === 29) {
    const half = (SALARY * state.crew.length) / 2;
    spend(state, 'nomina', half);
    news(state, `Pago de quincena a la cuadrilla: ${money(half)}.`);
  }

  // Sucursales automatizadas: dividendos consolidados cada 3 semanas de juego.
  for (const b of state.branches.filter((x) => x.status === 'auto')) state.dividendPool += b.residual / 30;
  state.dayCounter += 1;
  if (state.dayCounter % 21 === 0 && state.dividendPool > 0) {
    const pool = Math.round(state.dividendPool);
    earn(state, 'dividendos', pool);
    state.dividendPool = 0;
    news(state, `Reporte trimestral de sucursales automatizadas: +${money(pool)} en dividendos.`, 'good');
  }
  maybeAlert(state);

  const entry = { day, revenue, sold, lost, merma: merma.units, away, missing: [...missing], byDish, service: !!sunday };
  a.monthLog.push(entry);
  if (missing.size) {
    news(state, `Día ${day}: desabasto de ${[...missing].map((m) => INGREDIENTS[m].n).join(', ')}. ${lost} ventas perdidas.`, 'bad');
  }
  a.day += 1;
  if (!sunday) restCrew(state);
  // Eventos: la oferta caduca a los 3 días; los turistas se van al cumplir la semana.
  if (a.event?.status === 'offer' && a.day - a.event.offeredDay >= 3) { a.event.status = 'missed'; news(state, `Se fue la oportunidad: ${EVENTS[a.event.kind].n.toLowerCase()}.`); }
  if (a.event?.status === 'active' && a.event.kind === 'turistas' && a.day >= a.event.until) { a.event.status = 'done'; news(state, 'Los turistas se despidieron. ¡Volverán!', 'good'); }
  maybeOfferEvent(state);
  // Adornos que dan prestigio: un poquito de reputación cada día.
  a.rep = clamp(a.rep + decorBonus(state, 'reputacion'), 0, 100);
  const kind = serviceToday(state);
  if (kind && isTutorial(state)) {
    // Fase asistida: bonificación para que cada servicio siempre sea jugable.
    const need = serviceNeeds(state, serviceOrders(state, kind));
    let value = 0;
    for (const [ing, q] of Object.entries(need)) {
      const add = Math.max(0, q - (a.inventory[ing] || 0));
      a.inventory[ing] = (a.inventory[ing] || 0) + add;
      value += add * marketPrice(state, ing);
    }
    if (value) news(state, `Fase asistida: insumos bonificados para el ${kind === 'domingo' ? 'servicio de domingo' : 'día festivo'} por ${money(value)}.`, 'good');
  }
  checkSolvency(state);
  return entry;
}

// ───────────── Regla del 1 + 2: alertas de sucursales en monitoreo ─────────────

function maybeAlert(state) {
  for (const b of state.branches.filter((x) => x.status === 'monitor')) {
    if (state.alerts.some((al) => al.regionId === b.regionId)) continue;
    if (rand(state.rng) > 0.012) continue;
    const reg = REGION_BY_ID[b.regionId];
    const kind = rand(state.rng) < 0.5 ? 'desabasto' : 'huelga';
    const r = b.residual;
    const alert = kind === 'desabasto'
      ? { regionId: b.regionId, kind, title: `Desabasto en ${reg.n}`, text: 'El gerente reporta que el proveedor principal no surtió. ¿Qué hacemos?',
          options: [
            { label: `Envío de emergencia (${money(r * 0.5)})`, cost: Math.round(r * 0.5), effect: 'none' },
            { label: 'Esperar al siguiente surtido (se pierde el residual del mes)', cost: 0, effect: 'skip' },
          ] }
      : { regionId: b.regionId, kind, title: `Huelga en ${reg.n}`, text: 'La cuadrilla local exige mejores condiciones.',
          options: [
            { label: `Negociar aumento (${money(r * 0.3)} y residual −3%)`, cost: Math.round(r * 0.3), effect: 'raise' },
            { label: 'Cerrar temporalmente (se pierde el residual del mes y −5%)', cost: 0, effect: 'close' },
          ] };
    state.alerts.push(alert);
    news(state, alert.title, 'bad');
  }
}

export function resolveAlert(state, idx, optIdx) {
  const al = state.alerts[idx];
  const opt = al.options[optIdx];
  const b = state.branches.find((x) => x.regionId === al.regionId);
  if (opt.cost) {
    state.capital -= opt.cost;
    if (state.active) state.active.ledger.dividendos -= opt.cost;
  }
  if (opt.effect === 'skip') b.skipNext = true;
  if (opt.effect === 'raise') b.residual = Math.round(b.residual * 0.97);
  if (opt.effect === 'close') { b.skipNext = true; b.residual = Math.round(b.residual * 0.95); }
  state.alerts.splice(idx, 1);
  news(state, `Decisión ejecutiva en ${REGION_BY_ID[al.regionId].n}: ${opt.label}.`);
  checkSolvency(state);
}

// ───────────────────────── Día de servicio ─────────────────────────

export function festiveName(state) {
  return FESTIVE[state.active.month - 1];
}

function gauss(rng) {
  return Math.sqrt(-2 * Math.log(rand(rng) + 1e-9)) * Math.cos(2 * Math.PI * rand(rng));
}

// Agenda de comandas: minutos de juego (0 = 8:00, 480 = 16:00) y platillo.
export function planOrders(state, kind = serviceToday(state) || 'festivo') {
  const reg = region(state);
  const n = serviceOrders(state, kind);
  const demand = reg.dishes.map((_, i) => dailyDemand(state, i));
  const total = demand.reduce((s, v) => s + v, 0);
  const orders = [];
  for (let i = 0; i < n; i++) {
    let t;
    const u = rand(state.rng);
    // Domingo: llegadas parejas desde el arranque (sin huecos muertos), con un poco de azar.
    if (kind === 'domingo') t = 12 + (i + 0.15 + rand(state.rng) * 0.7) * (370 / n);
    else if (reg.rhythm === 'metro') t = u < 0.45 ? 90 + gauss(state.rng) * 28 : 320 + gauss(state.rng) * 40;
    else if (reg.rhythm === 'mixto') t = u < 0.6 ? 290 + gauss(state.rng) * 60 : 15 + rand(state.rng) * 420;
    else t = 15 + rand(state.rng) * 420;
    t = clamp(t, 8, 440);
    let x = rand(state.rng) * total, di = 0;
    while (di < demand.length - 1 && x > demand[di]) { x -= demand[di]; di++; }
    orders.push({ t, di });
  }
  return orders.sort((a, b) => a.t - b.t);
}

// res: { served, cancelled, revenue, tips, cogs, mermaValue, outcomes: [{di, ok}] }
export function applyServiceResults(state, res, { replay = false } = {}) {
  const a = state.active;
  earn(state, 'servicio', res.revenue);
  const tipBonus = Math.round(res.tips * decorBonus(state, 'propinas'));
  earn(state, 'propinas', res.tips + tipBonus);
  a.ledger.cogs += res.cogs;
  a.ledger.merma += res.mermaValue;
  const repW = res.kind === 'domingo' ? SUNDAY_REP : 1; // el domingo pesa menos en la reputación
  a.rep = clamp(a.rep + (res.served * 0.5 - res.cancelled * 1.5) * repW, 0, 100);
  for (const o of res.outcomes) {
    a.dishStats[o.di][o.ok ? 'served' : 'cancelled'] += 1;
    updateModel(state, o.di, o.ok ? 1 : 0, 1);
  }
  if (!replay) { tireCrew(state, res); resolveEvent(state, res); }
  if (replay) {
    a.replayed[res.replayMonth] = true;
    news(state, `Repetición correctiva de ${MONTHS[res.replayMonth - 1]}: ${money(res.revenue + res.tips)} de ingreso.`);
  } else if (res.kind === 'domingo') {
    (a.sundays ||= {})[a.day] = { served: res.served, cancelled: res.cancelled, revenue: res.revenue, tips: res.tips,
      outcomes: res.outcomes.map((o) => ({ di: o.di, ok: o.ok })) };
    news(state, `Domingo de servicio: ${res.served} mesas servidas, ${money(res.revenue + res.tips)} de ingreso.`, res.cancelled > res.served ? 'bad' : 'good');
  } else {
    a.serviceDone = true;
    a.lastService = { served: res.served, cancelled: res.cancelled, revenue: res.revenue, tips: res.tips };
    state.level += 1;
  }
  checkSolvency(state);
}

export function replayableMonths(state) {
  const a = state.active;
  if (!a || !state.loan) return [];
  const out = [];
  for (let m = 1; m < a.month; m++) if (!a.replayed[m]) out.push(m);
  return out;
}

// ───────────────────────── Cierre mensual ─────────────────────────

export function monthSummary(state) {
  const L = state.active.ledger;
  const ingresos = L.ventas + L.servicio + L.propinas;
  const egresos = L.compras + L.renta + L.nomina + L.intereses + L.mejoras;
  const operativa = ingresos - L.cogs - L.merma - (L.renta - L.subsidio) - L.nomina - L.intereses;
  return { ...L, ingresos, egresos, caja: ingresos + L.subsidio + L.dividendos - egresos, operativa,
    margenBruto: ingresos ? (ingresos - L.cogs) / ingresos : 0 };
}

export function closeMonth(state) {
  const a = state.active;
  const reg = region(state);
  const sum = monthSummary(state);
  const branch = state.branches.find((b) => b.regionId === a.regionId);
  branch.profits.push(sum.operativa);
  branch.rep = a.rep;

  const margins = reg.dishes.map((d, i) => (a.prices[i] - dishCost(state, d)) / a.prices[i]);
  const balanced = margins.every((m) => m >= 0.4) && sum.perdidos <= 3;
  if (balanced) a.growth = Math.min(1.3, a.growth + 0.05);
  else if (sum.perdidos > 10) a.growth = Math.max(1, a.growth - 0.05);

  state.history.push({ gm: state.globalMonth, regionId: a.regionId, month: a.month, ...sum, rep: a.rep, growth: a.growth,
    prices: [...a.prices], demand: reg.dishes.map((_, i) => dailyDemand(state, i)) });
  state.globalMonth += 1;
  a.month += 1;
  if (a.month > 12) {
    completeBranch(state);
  } else {
    startMonth(state);
  }
  return { sum, balanced };
}

export function completeBranch(state) {
  const a = state.active;
  const branch = state.branches.find((b) => b.regionId === a.regionId);
  const avg = branch.profits.reduce((s, v) => s + v, 0) / Math.max(1, branch.profits.length);
  branch.residual = Math.round(Math.max(1500, avg * 0.35) * (0.5 + a.rep / 100));
  branch.status = 'done';
  branch.completedAt = state.globalMonth;
  const done = state.branches.filter((b) => b.status !== 'active');
  done.sort((x, y) => x.completedAt - y.completedAt);
  done.forEach((b, i) => { b.status = i >= done.length - 2 ? 'monitor' : 'auto'; });
  state.active = null;
  state.yearComplete = true;
  news(state, `Año completado en ${REGION_BY_ID[branch.regionId].n}. Un gerente operativo toma la sucursal: residual de ${money(branch.residual)}/mes.`, 'good');
}

// Sin capital para expandirse: se deja pasar un mes cobrando residuales.
export function waitMonth(state) {
  for (const b of state.branches) {
    if (b.status === 'monitor') { if (b.skipNext) b.skipNext = false; else state.capital += b.residual; }
    if (b.status === 'auto') state.capital += b.residual;
  }
  state.globalMonth += 1;
  news(state, 'Mes de consolidación: cobraste los residuales de tu red.');
}

export function analyticsLevel(state) {
  return biUnlocked(state) ? 'bi' : 'basic';
}
