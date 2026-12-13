// Secciones de la oficina en estilo videojuego: Abastecimiento, Inventario, Cartas, Cuadrilla, Sucursales y Analítica.
import { h, modal, pct, sign } from './dom.js';
import { icon } from './icons.js';
import { cookTip } from './shell.js';
import { ingSvg, CAT_BG, dishArt, truckSvg, basketSvg, jarSvg, cookSvg } from './art.js';
import { networkMapSvg, NET_COLORS } from './map.js';
import * as E from '../core/economy.js';
import { money } from '../core/rng.js';
import { INGREDIENTS, PROCESSES, CATEGORIES } from '../data/ingredients.js';
import { MONTHS, regionIngredients, REGION_BY_ID } from '../data/regions.js';
import { TIERS, TIER_XP, FEATURES, RANKS } from '../core/crew.js';

const SKINS = ['#c98a5c', '#a8704a'];
const ICON_KEY = { abasto: 'abasto', inventario: 'inventario', cartas: 'cartas', mejoras: 'mejoras', cuadrilla: 'cuadrilla', chef: 'chef', red: 'red', analitica: 'analitica' };

// ───────── Piezas comunes ─────────
export function secHead(tab, group, title, ...right) {
  return h('div.sec-head', {},
    h('span.sec-badge', {}, icon(ICON_KEY[tab], 38, '')),
    h('div.sec-title', {}, h('small', {}, group), h('h1', {}, title)),
    h('div.sec-right', {}, right));
}
export const chip = (text, cls = '') => h(`span.chip${cls ? `.${cls}` : ''}`, {}, text);
const ingIco = (ing, size = 26, box = 34) => h('span.ing-ico.sq', { style: { background: CAT_BG[INGREDIENTS[ing].cat], width: `${box}px`, height: `${box}px` }, html: ingSvg(ing, size) });
const meter = (frac, color, cls = '') => h(`div.meter${cls ? `.${cls}` : ''}`, {}, h('i', { style: { width: `${Math.max(0, Math.min(1, frac)) * 100}%`, background: color } }));
const statTile = (label, value, note, tone = '') => h('div.stat-tile', {}, h('small', {}, label), h(`b${tone ? `.${tone}` : ''}`, {}, value), h('span', {}, note));
const cooks = (s) => [s.crew[0] || { name: 'Lupita', color: '#e4007c' }, s.crew[1] || { name: 'Beto', color: '#1d6fb8' }];
const errModal = (e) => modal((close) => h('div', {}, h('h2', {}, 'No se pudo completar'), h('p', {}, e.message), h('button', { onclick: close }, 'Entendido')));
const coverColor = (f) => (f < 0.35 ? 'var(--rojo)' : f < 0.8 ? 'var(--naranja)' : 'var(--verde)');

function stepper(value, onChange, step = 5, cls = '') {
  const input = h('input', { type: 'number', min: 0, value, oninput: (e) => onChange(Math.max(0, +e.target.value || 0)) });
  const bump = (d) => { const v = Math.max(0, (+input.value || 0) + d); input.value = v; onChange(v); };
  return h(`span.stepper${cls ? `.${cls}` : ''}`, {}, h('button', { onclick: () => bump(-step), 'aria-label': 'Menos' }, '−'), input, h('button', { onclick: () => bump(step), 'aria-label': 'Más' }, '+'));
}

// ───────── Abastecimiento ─────────
export function abasto(app) {
  const s = app.state;
  const a = s.active;
  const reg = E.region(s);
  const needs = E.forecastNeeds(s);
  const ings = regionIngredients(reg);
  const qty = {};
  const atService = !!E.serviceToday(s);
  const suggested = (ing) => Math.max(0, needs[ing] - (a.inventory[ing] || 0) - (a.cart[ing] || 0));
  const directAll = ings.reduce((t, i) => t + suggested(i) * E.directPrice(s, i), 0);
  const cartAll = ings.reduce((t, i) => t + suggested(i) * E.centralPrice(s, i), 0);
  const horizon = Math.max(...ings.map((i) => Math.min(E.forecastHorizon(s, i), E.SERVICE_DAY - a.day)), 1);
  const surcharge = Math.round((E.directSurcharge(s) - 1) * 100);

  const choices = h('div.choice-row', {},
    h('div.panel.choice', {},
      h('span', { html: truckSvg(92), class: 'flota-y' }),
      h('div.choice-text', {}, h('h2', {}, 'Compra directa'), h('p', {}, 'Llega hoy a tu bodega.'),
        h('div', {}, chip('Hoy', 'verde'), ' ', chip(`+${surcharge}% precio`, 'naranja'))),
      h('button.chunky.verde', { disabled: !directAll, onclick: () => { try { ings.forEach((i) => { const q = suggested(i); if (q) E.buyDirect(s, i, q); }); app.refresh(); } catch (e) { errModal(e); app.refresh(); } } },
        h('b', {}, 'COMPRAR'), h('small', {}, `${money(directAll)} sugerido`))),
    h('div.panel.choice', {},
      h('span', { html: basketSvg(92), class: 'flota-y' }),
      h('div.choice-text', {}, h('h2', {}, 'Central de Abasto'), h('p', {}, 'Más barato, pero el chef sale.'),
        h('div', {}, chip(`−${Math.round((1 - E.CENTRAL_FACTOR) * 100)}%`, 'verde'), ' ', chip('−30% merma', 'azul'), ' ', chip('1 día', 'rosa'))),
      h('button.chunky.azul', { disabled: !cartAll || atService, onclick: () => { ings.forEach((i) => { const q = suggested(i); if (q) a.cart[i] = (a.cart[i] || 0) + q; }); app.refresh(); } },
        h('b', {}, 'AL CARRITO'), h('small', {}, `${money(cartAll)} sugerido`))));

  const tiles = ings.map((ing) => {
    const info = INGREDIENTS[ing];
    const stock = a.inventory[ing] || 0;
    const need = needs[ing] || 0;
    const cov = need ? stock / need : 1;
    const low = need > 0 && cov < 0.6;
    const trend = E.nextMonthTrend(s, ing);
    qty[ing] = suggested(ing);
    return h(`div.ing-tile${low ? '.low' : ''}`, {},
      h('div.ing-top', {}, ingIco(ing, 28, 38),
        h('div.ing-name', {}, h('b', {}, info.n), h('small', {}, `${CATEGORIES[info.cat].n} · tienes ${stock}`)),
        h(`span.trend.${trend > 0.08 ? 'bad' : trend < -0.08 ? 'good' : 'muted'}`, { title: 'Tendencia del próximo mes' }, sign(trend))),
      h('div.ing-cov', {}, meter(cov, coverColor(cov), 'thin'), h('small', {}, `${stock}/${need}`)),
      h('div.ing-buy', {},
        h('small', {}, `${money(E.centralPrice(s, ing))} central · ${money(E.directPrice(s, ing))} dir.`),
        stepper(qty[ing], (v) => { qty[ing] = v; })),
      h('div.ing-actions', {},
        h('button.small', { onclick: () => { try { E.buyDirect(s, ing, Math.floor(qty[ing])); app.refresh(); } catch (e) { errModal(e); } } }, 'Directa'),
        h('button.small.sec', { disabled: atService, onclick: () => { if (qty[ing] > 0) { a.cart[ing] = (a.cart[ing] || 0) + Math.floor(qty[ing]); app.refresh(); } } }, '+ Central')));
  });

  const cartItems = Object.entries(a.cart).filter(([, q]) => q > 0);
  const savings = cartItems.reduce((t, [i, q]) => t + q * (E.directPrice(s, i) - E.centralPrice(s, i)), 0);
  const cart = h('div.panel.cart', {},
    h('div.cart-head', {}, h('span', { html: basketSvg(46) }), h('h2', {}, 'Carrito'), h('div.grow'), cartItems.length ? chip(String(cartItems.length), 'rosa') : null),
    cartItems.length
      ? [cartItems.map(([ing, q]) => h('div.cart-line', {}, ingIco(ing, 18, 26), h('span.grow', {}, INGREDIENTS[ing].n, h('small', {}, ` × ${q}`)),
          h('b', {}, money(q * E.centralPrice(s, ing))),
          h('button.x', { title: 'Quitar', onclick: () => { delete a.cart[ing]; app.refresh(); } }, '×'))),
        h('div.cart-total', {}, h('b', {}, 'Total'), h('b', {}, money(E.cartTotal(s)))),
        h('small.good', {}, `Ahorras ${money(savings)} contra la compra directa`)]
      : h('p.muted', {}, 'Vacío. Agrega insumos con “+ Central” o con “Al carrito”.'));

  // Consejo: el insumo con menos cobertura.
  const worst = ings.filter((i) => needs[i] > 0).map((i) => [i, (a.inventory[i] || 0) / needs[i]]).sort((x, y) => x[1] - y[1])[0];
  const [lupe, beto] = cooks(s);
  const tip = atService ? cookTip(lupe, 'Hoy hay servicio: sólo queda la compra directa.', true)
    : worst && worst[1] < 0.3 ? cookTip(beto, `Jefe, el ${INGREDIENTS[worst[0]].n.toLowerCase()} casi se acaba. Si urge, pídelo directo.`, true)
      : cookTip(lupe, `Estamos cubiertos para los próximos ${horizon} días. ¡Así da gusto!`);

  return h('div.sec', {},
    secHead('abasto', 'Negocio', 'Abastecimiento', chip(`Cobertura: próximos ${horizon} días`, 'line')),
    h('div.sec-grid.side-300', {},
      h('div.col', {}, choices, h('div.ing-grid', {}, tiles)),
      h('aside.col', {}, cart, tip, h('div.grow'),
        h('button.big-go.naranja', { disabled: !cartItems.length || atService, onclick: () => { try { E.checkoutCentral(s); app.refresh(); } catch (e) { errModal(e); } } },
          h('span.big-label', {}, h('b', {}, 'IR A LA CENTRAL'), h('small', {}, 'Consume el día · el chef se ausenta'))))));
}

// ───────── Inventario ─────────
export function inventario(app) {
  const s = app.state;
  const a = s.active;
  const reg = E.region(s);
  const usage = {};
  reg.dishes.forEach((d, i) => { for (const c of d.c) usage[c.ing] = (usage[c.ing] || 0) + E.dailyDemand(s, i); });
  const reserve = E.serviceNeeds(s);
  const ings = regionIngredients(reg);
  const rows = ings.map((ing) => {
    const info = INGREDIENTS[ing];
    const stock = a.inventory[ing] || 0;
    const use = usage[ing] || 0.01;
    const safety = Math.ceil(use * 3 + E.GROUP * 4);
    const rate = (info.perish / 1.05 ** E.upLevel(a, 'refri')) * (a.centralQuality[ing] ? 0.7 : 1);
    const days = stock / use;
    const st = stock === 0 ? 'Agotado' : stock < safety ? 'Bajo' : 'OK';
    return { ing, info, stock, use, safety, rate, days, st };
  });
  const lows = rows.filter((r) => r.st !== 'OK');
  const avgDays = rows.reduce((t, r) => t + Math.min(r.days, 30), 0) / rows.length;
  const ST = { OK: ['verde', 'var(--verde)'], Bajo: ['naranja', 'var(--naranja)'], Agotado: ['rojo', 'var(--rojo)'] };

  // Bodega visual: cada insumo es un hueco del estante con tantas piezas como existencias (lleno = el doble del mínimo).
  const PIECES = 6;
  const COLD = ['carne', 'marisco', 'lacteo'];
  const item = (r) => {
    const full = r.stock ? Math.max(1, Math.round(Math.min(1, r.stock / (r.safety * 2)) * PIECES)) : 0;
    return h(`div.bod-item.${ST[r.st][0]}`, { title: `${r.info.n}: ${r.stock} porciones` },
      h('div.bod-stack', {}, Array.from({ length: PIECES }, (_, i) => (i < full
        ? h('span.bod-u', { html: ingSvg(r.ing, 24), style: { background: CAT_BG[r.info.cat] } })
        : h('span.bod-u.empty')))),
      h('div.bod-name', {}, h('b', {}, r.info.n), chip(r.st, ST[r.st][0])),
      h('small', {}, `${r.stock} porciones · ${Math.floor(r.stock / E.GROUP)} mesas`),
      h('small', {}, 'Dura ', h('b', { style: { color: ST[r.st][1] } }, `${r.days.toFixed(1)} días`), ` · merma ${pct(r.rate)}/día`),
      h('small.muted', {}, `Reserva ${a.reserve && reserve[r.ing] ? reserve[r.ing] : '—'}`, a.centralQuality[r.ing] ? [' ', chip('Central', 'azul')] : null));
  };
  const dry = rows.filter((r) => !COLD.includes(r.info.cat));
  const cold = rows.filter((r) => COLD.includes(r.info.cat));
  const bodega = h('div.bodega', {},
    h('div.alacena', {},
      h('div.bod-head', {}, h('b', {}, 'Alacena'), h('small', {}, `${dry.length} insumos`)),
      h('div.bod-shelf', {}, dry.length ? dry.map(item) : h('p.muted', {}, 'Nada en la alacena.'))),
    h('div.refri', {},
      h('div.bod-head', {}, h('b', {}, 'Refri'), h('small', {}, `Refrigeración nivel ${E.upLevel(a, 'refri')}`)),
      h('div.bod-shelf', {}, cold.length ? cold.map(item) : h('p.muted', {}, 'Este menú no usa insumos fríos.')),
      h('i.refri-handle')));

  const resRows = Object.entries(reserve).filter(([, q]) => q > 0).sort((x, y) => (a.inventory[x[0]] || 0) / x[1] - (a.inventory[y[0]] || 0) / y[1]).slice(0, 6);
  const [lupe, beto] = cooks(s);
  const tip = lows.length ? cookTip(beto, `${lows.length === 1 ? 'Se nos acaba' : 'Andamos cortos de'} ${lows.slice(0, 2).map((r) => r.info.n.toLowerCase()).join(' y ')}. ¡Hay que comprar!`, true)
    : cookTip(lupe, 'La bodega está llena. ¡Ni un hueco en los estantes!');

  return h('div.sec', {},
    secHead('inventario', 'Negocio', 'Inventario'),
    h('div.sec-grid.side-300', {},
      h('div.col', {},
        h('div.stats3', {},
          statTile('Insumos bajos', String(lows.length), lows.length ? lows.slice(0, 3).map((r) => r.info.n.toLowerCase()).join(', ') : 'todo en orden', lows.length ? 'bad' : ''),
          statTile('Cobertura media', `${avgDays.toFixed(1)} días`, 'al ritmo de hoy'),
          statTile('Merma del mes', money(a.ledger.merma), 'insumos que se echaron a perder', 'warn')),
        h('section.panel.grow-panel', {},
          h('div.panel-head', {}, h('h2', {}, 'Bodega'), h('small', {}, 'Más piezas en el estante, más existencias · lleno = el doble de tu mínimo')),
          bodega)),
      h('aside.col', {},
        h('label.panel.switch-card', {},
          h('input', { type: 'checkbox', checked: a.reserve, onchange: (e) => { a.reserve = e.target.checked; app.refresh(); } }),
          h('span.switch'),
          h('span', {}, h('b', {}, `Apartar para ${E.festiveName(s)}`), h('small', {}, `Desde el día ${E.RESERVE_FROM_DAY} las ventas diarias no tocan la reserva.`))),
        h('section.panel', {},
          h('div.panel-head', {}, h('h2', {}, '★ Reserva para el servicio')),
          resRows.length ? resRows.map(([ing, q]) => {
            const have = a.inventory[ing] || 0;
            return h('div.res-row', {}, h('div.row-between', {}, h('span', {}, INGREDIENTS[ing].n), h('b', { style: { color: coverColor(have / q) } }, `${have}/${q}`)), meter(have / q, coverColor(have / q)));
          }) : h('p.muted', {}, 'Sin reserva calculada todavía.')),
        tip, h('div.grow'),
        h('button.big-go.azul', { onclick: () => app.go('office', { tab: 'abasto' }) }, h('span.big-label', {}, h('b', {}, 'IR A ABASTECIMIENTO'), h('small', {}, 'Comprar lo que falta'))))));
}

// ───────── Cartas ─────────
export function cartas(app) {
  const s = app.state;
  const a = s.active;
  const reg = E.region(s);
  const last = [...a.monthLog].reverse().find((e) => e.byDish);
  const LV = { ok: 'var(--verde)', warn: 'var(--oro)', bad: 'var(--rojo)' };
  let worst = null;
  const cards = reg.dishes.map((d, i) => {
    const risk = E.dishRisk(s, i);
    if (!worst || risk.margin < worst.margin) worst = { margin: risk.margin, d, i };
    const mc = risk.margin < 0.3 ? 'var(--rojo)' : risk.margin < 0.45 ? 'var(--naranja)' : 'var(--verde)';
    const dem = E.dailyDemand(s, i);
    const top = E.baseDaily(reg, d) * 2;
    const y = last?.byDish?.[i];
    const art = dishArt(d, 220);
    const setP = (p) => { E.setPrice(s, i, p); app.refresh(); };
    return h('div.dish-board', {},
      h('div.dish-top', {},
        h('span.sem', {}, h('i', { style: { background: LV[risk.level] } }), `Éxito ${pct(risk.p)}`),
        h('span.flota-y', { html: art }),
        h('h2', {}, d.n)),
      h('div.dish-body', {},
        h('div.dish-ings', {}, d.c.map((c) => h('span.ing-chip', { title: c.steps.map((p) => PROCESSES[p].n).join(' → ') },
          h('span.ing-ico', { style: { background: CAT_BG[INGREDIENTS[c.ing].cat] }, html: ingSvg(c.ing, 20) }),
          h('b', {}, INGREDIENTS[c.ing].n), h('small', {}, c.steps.map((p) => PROCESSES[p].n.toLowerCase()).join(' → '))))),
        h('div.price-row', {},
          h('div', {}, h('small.lbl', {}, 'Precio'), h('small', {}, `costo ${money(risk.cost)} · sugerido ${money(E.refPrice(d))}`)),
          h('span.stepper.big', {},
            h('button', { onclick: () => setP(a.prices[i] - 5) }, '−'),
            h('input', { type: 'number', min: 5, value: a.prices[i], onchange: (e) => setP(+e.target.value || a.prices[i]) }),
            h('button', { onclick: () => setP(a.prices[i] + 5) }, '+'))),
        h('div', {}, h('div.row-between', {}, h('span', {}, 'Margen'), h('b', { style: { color: mc } }, pct(risk.margin))),
          h('div.goal-meter', {}, meter(risk.margin, mc), h('i.goal-line')), h('small.muted', {}, 'La línea marca la meta del 40%')),
        h('div', {}, h('div.row-between', {}, h('span', {}, 'Demanda por día'), h('b', {}, `${dem.toFixed(1)} / ${top.toFixed(1)}`)), meter(dem / top, '#4f7bd9')),
        h('div.yest', {},
          h('div', {}, h('b', {}, y ? y.sold : '—'), h('small', {}, 'vendidos ayer')),
          h('div', {}, h('b', { class: y && y.lost ? 'bad' : 'good' }, y ? y.lost : '—'), h('small', {}, 'perdidos')),
          h('div', {}, h('b', {}, y ? money(y.revenue) : '—'), h('small', {}, 'ingreso'))),
        h('div.grow'),
        h('div.alerts', {}, risk.flags.length ? risk.flags.map((f) => chip(f, 'rojo')) : h('small.good', {}, 'Sin alertas'))));
  });
  const [lupe] = cooks(s);
  const tip = worst.margin < 0.3
    ? cookTip(lupe, `El ${worst.d.n.toLowerCase()} casi no deja. A ${money(Math.round(E.refPrice(worst.d) / 5) * 5)} seguiría vendiéndose bien.`, true)
    : cookTip(lupe, 'Los tres platillos dejan buen margen. ¡Así se cocina!');
  return h('div.sec', {},
    secHead('cartas', 'Cocina', 'Cartas', chip(`Crecimiento orgánico ${sign(a.growth - 1)} (máx. +30%)`, 'verde-line')),
    h('div.dish-grid', {}, cards),
    tip);
}

// ───────── Cuadrilla ─────────
export function cuadrilla(app) {
  const s = app.state;
  const cards = s.crew.map((b, idx) => {
    const t = TIERS[b.tier];
    const lo = TIER_XP[b.tier] || 0;
    const hi = TIER_XP[b.tier + 1];
    const last6 = b.ratings.slice(-6);
    return h('div.crew-card', {},
      h('div.crew-stage', {},
        h('span.crew-badge', { style: { background: b.color } }, `Nv ${b.tier} `, h('span', {}, '★'.repeat(b.tier)), h('span.dim', {}, '★'.repeat(4 - b.tier))),
        h('span', { html: cookSvg(b.color, SKINS[idx % 2], 150) }),
        h('b', {}, b.name), h('small', { style: { color: b.color } }, RANKS[b.tier])),
      h('div.crew-body', {},
        h('div', {}, h('div.row-between', {}, h('span', {}, 'Experiencia'), h('b', {}, hi ? `${b.xp} / ${hi} XP` : `${b.xp} XP · máximo`)),
          meter(hi ? (b.xp - lo) / (hi - lo) : 1, b.color, 'fat'),
          h('small.muted', {}, hi ? `Siguiente rango: ${RANKS[b.tier + 1]}` : 'Ya es Chef: el rango más alto')),
        h('div', {}, h('small.lbl', {}, `Tus calificaciones (últimos ${last6.length || 0} servicios)`),
          last6.length ? h('div.rate-bars', {}, last6.map((r) => h('div', {}, h('small', {}, r), h('i', { style: { height: `${r * 6}px`, background: b.color } }))))
            : h('p.muted', {}, 'Todavía no la calificas. Hazlo al cerrar el servicio del día 30.')),
        h('p.brain', {}, h('b', {}, 'Cerebro: '), t.engine, '. ', h('span.muted', {}, t.behavior)),
        h('div', {}, h('small.lbl', {}, `Instintos aprendidos · ${b.memory.length} tácticas`),
          h('div.instincts', {}, FEATURES.map((f, i) => {
            const w = b.w[i];
            const width = Math.min(50, Math.abs(w) * 12.5);
            return [h('span', {}, f), h('div.wbar', {}, h(`i${w < 0 ? '.neg' : ''}`, { style: w >= 0 ? { left: '50%', width: `${width}%` } : { left: `${50 - width}%`, width: `${width}%` } }))];
          })))));
  });
  const top = Math.max(...s.crew.map((b) => b.tier));
  const ladder = h('section.panel.ladder', {}, h('h2', {}, 'Rangos'),
    RANKS.slice(1).map((r, i) => h(`div.rung${i + 1 <= top ? '.on' : ''}`, {}, h('span', {}, i + 1), h('div', {}, h('b', {}, r), h('small', {}, `${TIER_XP[i + 1]} XP`)))));
  const [lupe, beto] = cooks(s);
  const nextUp = [...s.crew].filter((b) => TIER_XP[b.tier + 1]).sort((x, y) => (TIER_XP[y.tier + 1] - y.xp) - (TIER_XP[x.tier + 1] - x.xp)).pop();
  const tip = nextUp ? cookTip(nextUp, `¡Califícame bien en el próximo servicio y llego a ${RANKS[nextUp.tier + 1]}!`) : cookTip(lupe, '¡Ya somos chefs, jefe!');
  return h('div.sec', {},
    secHead('cuadrilla', 'Cocina', 'Cuadrilla', chip('Cuadrilla fija: crece con tus calificaciones', 'line')),
    h('div.crew-grid', {}, cards),
    ladder, tip);
}

// ───────── Sucursales ─────────
export function red(app) {
  const s = app.state;
  const LABEL = { active: ['Activa', 'rosa'], monitor: ['Monitoreo', 'naranja'], auto: ['Automatizada', 'azul'] };
  const nextReport = 21 - (s.dayCounter % 21);
  const cost = E.expansionCost(s);
  const rows = s.branches.map((b) => {
    const r = REGION_BY_ID[b.regionId];
    const isActive = b.status === 'active';
    const note = isActive ? 'Tú estás aquí' : b.status === 'monitor' ? 'Te avisa si algo falla' : `Reporte en ${nextReport} días`;
    return h('div.branch-row', {},
      h('span.branch-star', { style: { background: NET_COLORS[b.status] } }, '★'),
      h('div.grow', {}, h('div', {}, h('b', {}, r.n), ' ', chip(LABEL[b.status][0], LABEL[b.status][1])), h('small.muted', {}, note)),
      h('div.branch-num', {}, h('b', {}, isActive ? '—' : money(b.residual)), h('small', {}, `al mes · ★ ${Math.round(isActive ? s.active.rep : b.rep)}`)));
  });
  const canExpand = !s.active || s.yearComplete;
  const [lupe] = cooks(s);
  const monitor = s.branches.find((b) => b.status === 'monitor');
  const tip = monitor ? cookTip(lupe, `En ${REGION_BY_ID[monitor.regionId].n} siguen tus recetas. Si mandan alerta, te aviso.`)
    : cookTip(lupe, 'Cuando cierres los 12 meses, podremos abrir otra fonda.');
  return h('div.sec', {},
    secHead('red', 'Expansión', 'Sucursales', chip('Regla 1 + 2: una activa, dos vigiladas, el resto en automático', 'line')),
    h('div.sec-grid.side-380', {},
      h('section.panel.net-panel', {},
        h('div.panel-head', {}, h('h2', {}, 'Tu red en México'), h('small', {}, `${s.branches.length} de 33 estados`)),
        h('div.net-map', { html: networkMapSvg(s.branches) }),
        h('div.legend', {}, Object.entries(LABEL).map(([k, [n]]) => h('span', {}, h('i', { style: { background: NET_COLORS[k] } }), n)))),
      h('aside.col', {},
        h('section.panel', {}, h('h2', {}, 'Sucursales'), h('div.branch-list', {}, rows)),
        h('section.panel.dividend', {},
          h('span.coin-big.flota-y', {}, '$'),
          h('div', {}, h('small.lbl', {}, 'Dividendos acumulados'), h('b', {}, money(s.dividendPool)), h('small.muted', {}, `Se cobran en el próximo reporte (${nextReport} días)`))),
        tip, h('div.grow'),
        h('button.big-go.rosa', { disabled: !canExpand, onclick: () => app.go('map') },
          h('span.big-label', {}, h('b', {}, 'ABRIR NUEVA SUCURSAL'), h('small', {}, canExpand ? `Elige el estado en el mapa · ${money(cost)}` : 'Termina los 12 meses de tu sucursal activa'))))));
}

// ───────── Analítica ─────────
function lineSvg(ys) {
  const W = 560, H = 210, P = 34;
  if (!ys.length) return '';
  const mx = Math.max(...ys, 1000), mn = Math.min(...ys, 0);
  const X = (i) => P + (i / Math.max(1, ys.length - 1)) * (W - 2 * P);
  const Y = (v) => H - P - ((v - mn) / (mx - mn || 1)) * (H - 2 * P);
  const pts = ys.map((v, i) => [X(i), Y(v)]);
  const line = 'M' + pts.map(([x, y]) => `${x.toFixed(0)},${y.toFixed(0)}`).join('L');
  const area = `${line}L${pts[pts.length - 1][0].toFixed(0)},${Y(0).toFixed(0)}L${pts[0][0].toFixed(0)},${Y(0).toFixed(0)}Z`;
  const grid = [mn, 0, mx].filter((v, i, arr) => arr.indexOf(v) === i).map((g) => `<path d="M${P},${Y(g).toFixed(0)}H${W - P}" stroke="#e3dccb" stroke-width="1.5"/><text x="${P - 4}" y="${(Y(g) + 4).toFixed(0)}" text-anchor="end" class="ax">${Math.round(g / 1000)}k</text>`).join('');
  const dots = pts.map(([x, y], i) => `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="5" fill="${ys[i] < 0 ? '#d62839' : '#fff'}" stroke="#0d1a40" stroke-width="2.5"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" preserveAspectRatio="none">${grid}<path d="${area}" fill="#c9f0d4"/><path d="M${P},${Y(0).toFixed(0)}H${W - P}" stroke="#0d1a40" stroke-width="2"/><path d="${line}" fill="none" stroke="#2fa84f" stroke-width="4" stroke-linejoin="round"/>${dots}</svg>`;
}

function scatterSvg(hist) {
  const W = 340, H = 210, P = 30;
  const pts = hist.flatMap((m) => m.prices.map((p, i) => [p, m.demand[i], i]));
  if (!pts.length) return '';
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs) * 0.9, x1 = Math.max(...xs) * 1.1, y0 = Math.min(...ys) * 0.9, y1 = Math.max(...ys) * 1.1;
  const X = (v) => P + ((v - x0) / (x1 - x0 || 1)) * (W - 2 * P);
  const Y = (v) => H - P - ((v - y0) / (y1 - y0 || 1)) * (H - 2 * P);
  const colors = ['#e4007c', '#f28c28', '#2fa84f'];
  const dots = pts.map(([x, y, i]) => `<circle cx="${X(x).toFixed(0)}" cy="${Y(y).toFixed(0)}" r="7" fill="${colors[i % 3]}" stroke="#0d1a40" stroke-width="2.5"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg"><path d="M${P},${P - 10}V${H - P}H${W - P + 10}" fill="none" stroke="#0d1a40" stroke-width="2.5"/>${dots}<text x="${W / 2}" y="${H - 6}" text-anchor="middle" class="ax">Precio</text><text x="12" y="${H / 2}" text-anchor="middle" class="ax" transform="rotate(-90 12 ${H / 2})">Demanda/día</text></svg>`;
}

export function analitica(app) {
  const s = app.state;
  const reg = E.region(s);
  const hist = s.history.filter((x) => x.regionId === s.active.regionId);
  const table = h('section.panel', {},
    h('h2', {}, `Números brutos por mes · ${reg.n}`),
    hist.length ? h('table.game-table', {},
      h('tr', {}, ['Mes', 'Ingresos', 'Costo var.', 'Merma', 'Margen', 'Vendidos', 'Perdidos', 'Utilidad'].map((t, i) => h(i ? 'th.num' : 'th', {}, t))),
      hist.slice(-6).map((m) => h('tr', {}, h('td', {}, h('b', {}, MONTHS[m.month - 1])), h('td.num', {}, money(m.ingresos)), h('td.num', {}, money(m.cogs)), h('td.num', {}, money(m.merma)),
        h('td.num', {}, pct(m.margenBruto)), h('td.num', {}, m.vendidos), h('td.num', {}, m.perdidos), h(`td.num.${m.operativa < 0 ? 'bad' : 'good'}`, {}, h('b', {}, money(m.operativa))))))
      : h('p.muted', {}, 'Cierra tu primer mes para ver datos.'));
  const [lupe] = cooks(s);
  if (!E.biUnlocked(s)) {
    return h('div.sec', {},
      secHead('analitica', 'Expansión', 'Analítica', chip('Bloqueada', 'gris')),
      h('section.panel.lock-card', {},
        h('span.lock', { html: '<svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#0d1a40" stroke-width="1.8" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2" fill="#f2c14e"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15" r="1.6" fill="#0d1a40"/></svg>' }),
        h('div.grow', {}, h('h2', {}, 'Inteligencia de negocio'),
          h('p', {}, `Se desbloquea en la etapa corporativa, con ${E.BI_UNLOCK_STATES} estados en tu red. Llevas ${s.branches.length}.`),
          meter(s.branches.length / E.BI_UNLOCK_STATES, 'var(--oro)', 'fat'),
          h('small.muted', {}, 'Incluye la utilidad de toda la red mes a mes y la sensibilidad precio–demanda de tus platillos.'))),
      table,
      cookTip(lupe, 'Mientras llegamos a 10 estados, revisa los números de cada mes. ¡Échales un ojo!'));
  }
  const lastAll = s.history[s.history.length - 1];
  const prevAll = s.history[s.history.length - 2];
  const delta = lastAll && prevAll && prevAll.operativa ? (lastAll.operativa - prevAll.operativa) / Math.abs(prevAll.operativa) : 0;
  return h('div.sec', {},
    secHead('analitica', 'Expansión', 'Analítica', chip('Desbloqueada en la etapa corporativa', 'verde')),
    h('div.stats4', {},
      statTile('Utilidad del último mes', money(lastAll?.operativa || 0), `${sign(delta)} vs. el anterior`, (lastAll?.operativa || 0) < 0 ? 'bad' : 'good'),
      statTile('Margen bruto', pct(lastAll?.margenBruto || 0), 'Meta 40%'),
      statTile('Platillos perdidos', String(lastAll?.perdidos ?? 0), 'en el último mes', 'bad'),
      statTile('Sucursales', String(s.branches.length), `${s.branches.filter((b) => b.status === 'monitor').length} en monitoreo`)),
    h('div.chart-row', {},
      h('section.panel', {}, h('div.panel-head', {}, h('h2', {}, 'Utilidad operativa de toda la red'), h('small', {}, 'por mes')), h('div.chart-box', { html: lineSvg(s.history.map((x) => x.operativa)) })),
      h('section.panel', {}, h('div.panel-head', {}, h('h2', {}, 'Precio contra demanda')),
        h('div.legend', {}, reg.dishes.map((d, i) => h('span', {}, h('i', { style: { background: ['#e4007c', '#f28c28', '#2fa84f'][i], borderRadius: '50%' } }), d.n))),
        h('div.chart-box', { html: scatterSvg(hist) }))),
    table);
}
