// Fase macro: oficina con menú lateral, escena de la fonda y módulos por sección (GDD §3.1 y §7.1).
import { h, modal, pct, sign } from './dom.js';
import { sidebar, hud, SECTIONS } from './shell.js';
import { shopScene } from './scene.js';
import { upgradeSvg } from './art.js';
import { abasto, inventario, cartas, cuadrilla, red, analitica, secHead, chip } from './sections.js';
import * as E from '../core/economy.js';
import { money } from '../core/rng.js';
import { INGREDIENTS, PROCESSES, CATEGORIES } from '../data/ingredients.js';
import { MONTHS, regionIngredients, REGION_BY_ID } from '../data/regions.js';
import { TIERS, TIER_XP, FEATURES, RANKS } from '../core/crew.js';


export function officeScreen(app, params) {
  const s = app.state;
  if (!s.active) { setTimeout(() => app.go('map')); return h('div'); }
  const tab = params.tab || 'operacion';
  const body = { operacion, abasto, inventario, cartas, mejoras, cuadrilla, red, analitica }[tab](app, params);
  return h('div.shell', {},
    sidebar(app, tab),
    h('div.shell-main', {},
      hud(app),
      h(`div.shell-body${tab === 'operacion' ? '' : '.is-sec'}`, {}, body)));
}

// ───────────────────────── Operación ─────────────────────────
function operacion(app, params) {
  const s = app.state;
  const a = s.active;
  const reg = E.region(s);
  const sum = E.monthSummary(s);
  const atService = a.day >= E.SERVICE_DAY;
  const prev = s.history.filter((x) => x.regionId === a.regionId).slice(-1)[0];
  const replay = E.replayableMonths(s);

  const advance = () => { E.advanceDay(s); app.refresh({ bar: null }); };

  const banners = [
    E.isTutorial(s) ? h('div.banner', {}, h('b', {}, `Fase asistida · nivel ${s.level} de ${E.TUTORIAL_LEVELS}. `),
      'Recibes insumos bonificados al inicio de cada mes y el subsidio cubre cualquier déficit. Desde el nivel 5 todo corre por tu cuenta.') : null,
    replay.length ? h('div.banner.bad', {}, h('b', {}, 'Repetición correctiva disponible. '), 'Mientras tengas deuda puedes rejugar servicios del año para amortizarla: ',
      replay.map((m) => h('button.small.rosa', { style: { marginLeft: '6px' }, onclick: () => app.go('service', { replay: m }) }, MONTHS[m - 1]))) : null,
  ].filter(Boolean);

  const kpis = h('div.kpis', {},
    kpi('1', '#e4007c', 'Ventas', money(sum.ventas + sum.servicio + sum.propinas), prev ? `Mes pasado: ${money(prev.ingresos)}` : 'Primer mes aquí'),
    kpi('2', '#f28c28', 'Platillos', String(sum.vendidos), `${sum.perdidos} perdidos`, sum.perdidos ? 'bad' : 'good'),
    kpi('3', '#7a8199', 'Merma', money(sum.merma), sum.ventas ? `${pct(sum.merma / sum.ventas)} de ventas` : '—', sum.merma > sum.ventas * 0.08 ? 'warn' : ''),
    kpi('4', '#2fa84f', 'Utilidad', money(sum.operativa), prev ? `Mes pasado: ${money(prev.operativa)}` : 'Utilidad operativa', sum.operativa < 0 ? 'bad' : 'good'));

  const center = atService && !a.serviceDone ? servicePanel(app) : incomeChart(app, params);

  return h('div.op', {},
    h('div.op-main', {}, banners, shopScene(s), kpis, center),
    h('aside.op-side', {},
      weekCalendar(s),
      goals(s, sum),
      crewCard(s),
      h('div.grow'),
      bigButton(app, atService, advance)));
}

function kpi(no, color, label, value, note, tone = '') {
  return h('div.kpi-tile', {},
    h('div.kpi-head', {}, h('span.kpi-no', { style: { background: color } }, no), h('span', {}, label)),
    h('b', {}, value),
    h(`small${tone ? '.' + tone : ''}`, {}, note));
}

function incomeChart(app, params) {
  const a = app.state.active;
  const log = a.monthLog;
  const max = Math.max(1, ...log.map((e) => e.revenue)) * 1.12;
  const sel = log.find((e) => e.day === params.bar) || log[log.length - 1];
  const tip = sel
    ? `Día ${sel.day} · ${money(sel.revenue)} · ${sel.sold} vendidos${sel.lost ? ` · ${sel.lost} perdidos` : ''}${sel.missing.length ? ` (sin ${sel.missing.map((m) => INGREDIENTS[m].n.toLowerCase()).join(', ')})` : ''}${sel.away ? ' · compra en central' : ''}`
    : 'Aún no avanzas ningún día este mes. Revisa el abasto y luego pulsa «Siguiente día».';
  const bars = [];
  for (let d = 1; d <= E.DAYS; d++) {
    const e = log.find((x) => x.day === d);
    if (d === E.SERVICE_DAY) bars.push(h('div.bar-col.fest', { title: E.festiveName(app.state) }, h('i', { style: { height: '92%' } })));
    else if (e) {
      bars.push(h(`button.bar-col${e.lost ? '.lost' : ''}${sel && sel.day === d ? '.sel' : ''}`, {
        title: `Día ${d}: ${money(e.revenue)}`, 'aria-label': `Día ${d}`, onclick: () => app.refresh({ bar: d }),
      }, h('i', { style: { height: `${Math.max(4, (e.revenue / max) * 100)}%` } })));
    } else bars.push(h('div.bar-col.future', {}, h('i', { style: { height: '5%' } })));
  }
  return h('section.panel.chart-panel', {},
    h('div.panel-head', {}, h('h2', {}, 'Ingresos del mes'), h('small', {}, 'Toca una barra para ver el día')),
    h('div.tip', {}, tip),
    h('div.bars', {}, bars),
    h('div.axis', {}, ['Día 1', '5', '10', '15', '20', '25', '30'].map((t) => h('span', {}, t))));
}

function servicePanel(app) {
  const s = app.state;
  const a = s.active;
  const reg = E.region(s);
  const tables = E.servableTables(s);
  const expected = E.expectedOrders(s);
  const need = E.serviceNeeds(s);
  const missingCost = Object.entries(need).reduce((t, [ing, q]) => t + Math.max(0, q - (a.inventory[ing] || 0)) * E.directPrice(s, ing), 0);
  const top = Math.max(expected, ...tables, 1);
  return h('section.panel.chart-panel', {},
    h('div.panel-head', {}, h('h2', {}, `★ ${E.festiveName(s)}: mesas posibles`), h('small', {}, `Se esperan ~${expected} mesas de ${E.GROUP}`)),
    h('div.dish-bars', {}, reg.dishes.map((d, i) => h('div', {},
      h('div.dish-row', {}, h('b', {}, d.n), h(`span.${tables[i] < 3 ? 'bad' : 'good'}`, {}, `${tables[i]} mesas`)),
      h('div.meter', {}, h(`i.${tables[i] < 3 ? 'bad' : 'ok'}`, { style: { width: `${Math.min(100, (tables[i] / top) * 100)}%` } }))))),
    missingCost > 0
      ? h('button.sec', { disabled: s.capital < missingCost, onclick: () => { E.buyMissingForService(s); app.refresh(); } }, `Comprar faltante en directa (${money(missingCost)})`)
      : h('p.good', {}, '✓ Inventario suficiente para las mesas esperadas'));
}

function weekCalendar(s) {
  const a = s.active;
  const cell = (d) => {
    if (d === E.SERVICE_DAY) return h('span.cal.fest', { title: E.festiveName(s) }, '★');
    if (d === a.day) return h('span.cal.today', {}, d);
    if (d < a.day) return h('span.cal.past', { title: `Día ${d}` }, '✓');
    if (d === 15 || d === 29) return h('span.cal.pay', { title: 'Quincena' }, '$');
    return h('span.cal', {}, d);
  };
  const weeks = [0, 1, 2, 3, 4].map((w) => h('div.week', {}, Array.from({ length: 7 }, (_, i) => w * 7 + i + 1).filter((d) => d <= E.DAYS).map(cell)));
  return h('section.panel', {},
    h('div.panel-head', {}, h('h2', {}, `${MONTHS[a.month - 1]} · día ${Math.min(a.day, E.DAYS)}`), h('small', {}, `mes ${a.month}/12`)),
    weeks,
    h('small.muted', {}, `$ quincena · ★ ${E.festiveName(s)}`));
}

function goals(s, sum) {
  const a = s.active;
  const reg = E.region(s);
  const okMargins = reg.dishes.filter((d, i) => (a.prices[i] - E.dishCost(s, d)) / a.prices[i] >= 0.4).length;
  const n = reg.dishes.length;
  const row = (label, text, w, ok) => h('div.goal', {},
    h('div.goal-row', {}, h('span', {}, label), h(`b.${ok ? 'good' : 'bad'}`, {}, text)),
    h('div.meter', {}, h(`i.${ok ? 'ok' : 'bad'}`, { style: { width: `${Math.min(100, w * 100)}%` } })));
  return h('section.panel', {},
    h('div.panel-head', {}, h('h2', {}, 'Mes balanceado'), h('small', {}, '+5% clientes')),
    row(`Margen ≥ 40% en los ${n} platillos`, `${okMargins} / ${n}`, okMargins / n, okMargins === n),
    row('Máximo 3 platillos perdidos', `${sum.perdidos} / 3`, Math.max(sum.perdidos, 0.0001) / 3, sum.perdidos <= 3));
}

function crewCard(s) {
  return h('section.panel.crew-mini', {}, s.crew.map((b) => {
    const lo = TIER_XP[b.tier];
    const hi = TIER_XP[b.tier + 1];
    const avg = b.ratings.length ? (b.ratings.reduce((x, y) => x + y, 0) / b.ratings.length).toFixed(1) : '—';
    return h('div.crew-row', {},
      h('span.avatar', { style: { background: b.color } }, b.name[0]),
      h('div.grow', {},
        h('div', {}, h('b', {}, b.name), ' ', h('span.lvl-txt', { style: { color: b.color } }, `Nv ${b.tier}`)),
        h('div.meter.thin', {}, h('i', { style: { width: `${hi ? Math.min(100, ((b.xp - lo) / (hi - lo)) * 100) : 100}%`, background: b.color } })),
        h('small.muted', {}, `${RANKS[b.tier]} · nota ${avg}`)));
  }));
}

function bigButton(app, atService, advance) {
  const s = app.state;
  const a = s.active;
  const left = E.SERVICE_DAY - a.day;
  if (!atService) {
    return h('button.big-go', { onclick: advance },
      h('span.play'), h('span', {}, h('b', {}, 'SIGUIENTE DÍA'), h('small', {}, left === 1 ? `Mañana: ${E.festiveName(s)}` : `Faltan ${left} días para el servicio`)));
  }
  if (!a.serviceDone) {
    return h('button.big-go.rosa', { onclick: () => app.go('service', {}) },
      h('span.play'), h('span', {}, h('b', {}, '¡A COCINAR!'), h('small', {}, `${E.festiveName(s)} · ~${E.expectedOrders(s)} mesas`)));
  }
  return h('button.big-go.azul', { onclick: () => app.go('monthEnd') },
    h('span.play'), h('span', {}, h('b', {}, 'CERRAR EL MES'), h('small', {}, 'Ver la liquidación mensual')));
}

// ───────────────────────── Mejoras ─────────────────────────
const UP_BG = { refri: '#dff3ff', cuchillos: '#fff0dc', estufa: '#ffe6e6', servicio: '#fff7d6', letrero: '#fde3ee', proveedor: '#f3e6cf', capacitacion: '#e6efff' };
// Efecto actual → siguiente nivel, en palabras de cocina.
function upEffect(s, key, lvl) {
  const x = (b, n) => `${(b ** n).toFixed(2)}x`;
  switch (key) {
    case 'refri': return [`Merma en bodega ${x(1 / 1.05, lvl)}`, 'Los insumos duran más días'];
    case 'cuchillos': return [`Corte y molienda ${x(1.1, lvl)}`, 'Las recetas con molienda salen antes'];
    case 'estufa': return [`Cocción ${x(1.05, lvl)}`, 'Menos mesas impacientes en el servicio'];
    case 'servicio': return [`Paciencia de las mesas ${x(1.05, lvl)}`, 'Los comensales esperan más'];
    case 'letrero': return [`Demanda diaria ${x(1.03, lvl)}`, 'Sin pasar del techo operativo (2.0x)'];
    case 'proveedor': return [`Recargo de compra directa +${Math.round((E.directSurcharge(s) - 1) * 100)}%`, 'Comprar el mismo día sale más barato'];
    case 'capacitacion': return [`Experiencia por servicio ${x(1.1, lvl)}`, 'Lupita y Beto suben de rango antes'];
    default: return ['', ''];
  }
}

function mejoras(app) {
  const s = app.state;
  const a = s.active;
  return h('div.sec', {},
    secHead('mejoras', 'Cocina', 'Mejoras', chip(`${Object.keys(E.UPGRADES).length} mejoras reales, sin multiplicadores mágicos`, 'line')),
    h('div.up-grid', {}, Object.entries(E.UPGRADES).map(([key, u]) => {
      const lvl = E.upLevel(a, key);
      const cost = E.upgradeCost(s, key);
      const maxed = lvl >= u.max;
      const [eff, note] = upEffect(s, key, lvl);
      return h('div.up-card', {},
        h('div.up-art', { style: { background: UP_BG[key] } }, h('span.flota-y', { html: upgradeSvg(key, 84) }), h('b', {}, `Nivel ${lvl}/${u.max}`)),
        h('div.up-body', {},
          h('h3', {}, u.n),
          h('p.muted', {}, u.desc),
          h('div.pips', {}, Array.from({ length: u.max }, (_, i) => h(`span${i < lvl ? '.on' : ''}`))),
          h('div.up-eff', {}, h('b', {}, eff), h('small', {}, note)),
          h('div.grow'),
          h(`button.up-buy${maxed ? '.max' : ''}`, { disabled: maxed || s.capital < cost, onclick: () => { E.buyUpgrade(s, key); app.refresh(); } },
            maxed ? 'AL MÁXIMO ★' : `INSTALAR · ${money(cost)}`)));
    })),
  );
}
