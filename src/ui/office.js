// Fase macro: escritorio ejecutivo con módulos aislados por pestaña (GDD §3.1 y §7.1).
import { h, modal, pct, sign } from './dom.js';
import { topbar } from './topbar.js';
import * as E from '../core/economy.js';
import { money } from '../core/rng.js';
import { INGREDIENTS, PROCESSES, CATEGORIES } from '../data/ingredients.js';
import { MONTHS, regionIngredients, REGION_BY_ID } from '../data/regions.js';
import { TIERS, TIER_XP, FEATURES } from '../core/crew.js';

const TABS = [
  ['operacion', 'Operación'], ['abasto', 'Abastecimiento'], ['inventario', 'Inventario'], ['cartas', 'Cartas'],
  ['mejoras', 'Mejoras'], ['cuadrilla', 'Cuadrilla'], ['red', 'Red de sucursales'], ['analitica', 'Analítica'],
];

export function officeScreen(app, params) {
  const s = app.state;
  if (!s.active) { setTimeout(() => app.go('map')); return h('div'); }
  const tab = params.tab || 'operacion';
  const body = { operacion, abasto, inventario, cartas, mejoras, cuadrilla, red, analitica }[tab](app, params);
  return h('div', { style: { display: 'flex', flexDirection: 'column', height: '100%' } },
    topbar(app, [h('button.small.sec', { style: { background: 'transparent', color: '#fff', borderColor: '#fff8' }, onclick: () => app.go('map') }, 'Mapa')]),
    h('div.screen', {},
      h('div.office', {},
        h('div.office-main', {},
          calendar(s),
          h('div.tabs', {}, TABS.map(([id, n]) => h(`button${tab === id ? '.on' : ''}`, { onclick: () => app.refresh({ tab: id }) },
            n, id === 'analitica' && !E.biUnlocked(s) ? h('span.lock', {}, ' 🔒BI') : null))),
          h('div.card', {}, body)),
        h('div', {},
          h('h3', {}, 'Bitácora'),
          h('div.news', {}, s.news.slice(0, 40).map((n) => h(`div.${n.tone}`, {}, h('small', {}, n.t), n.text))))),
    ),
  );
}

function calendar(s) {
  const a = s.active;
  const cells = [];
  for (let d = 1; d <= E.DAYS; d++) {
    const cls = d === E.SERVICE_DAY ? 'fest' : d === a.day ? 'today' : d < a.day ? 'past' : '';
    const mark = d === 1 || d === 15 || d === 29;
    cells.push(h(`div${cls ? '.' + cls : ''}${mark ? '.mark' : ''}`, {
      title: d === E.SERVICE_DAY ? `Servicio: ${E.festiveName(s)}` : d === 1 ? 'Renta' : mark ? 'Quincena' : '',
    }, d === E.SERVICE_DAY ? '★' : d));
  }
  return h('div', {},
    h('div.row', { style: { marginBottom: '6px' } },
      h('b', {}, `${MONTHS[a.month - 1]} · mes ${a.month}/12`),
      h('span.muted', {}, `Día de servicio: ${E.festiveName(s)} (día 30)`),
      h('span.muted', {}, '● renta día 1 · quincenas 15 y 29')),
    h('div.calendar', {}, cells));
}

// ───────────────────────── Operación ─────────────────────────
function operacion(app) {
  const s = app.state;
  const a = s.active;
  const sum = E.monthSummary(s);
  const atService = a.day >= E.SERVICE_DAY;
  const reg = E.region(s);

  const advance = (n) => {
    let stopped = null;
    for (let i = 0; i < n && a.day < E.SERVICE_DAY; i++) {
      const seen = new Set(a.monthLog.flatMap((x) => x.missing));
      const e = E.advanceDay(s);
      if (s.needsLoan || s.alerts.length || s.bankrupt) { stopped = 'evento'; break; }
      if (n > 1 && e.missing.some((m) => !seen.has(m))) { stopped = 'desabasto'; break; }
    }
    app.refresh({ stopped });
  };

  const tables = E.servableTables(s);
  const need = E.serviceNeeds(s);
  const missingCost = Object.entries(need).reduce((t, [ing, q]) => t + Math.max(0, q - (a.inventory[ing] || 0)) * E.directPrice(s, ing), 0);
  const replay = E.replayableMonths(s);

  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
    E.isTutorial(s) ? h('div.banner', {}, h('b', {}, `Fase asistida · nivel ${s.level} de ${E.TUTORIAL_LEVELS}. `),
      'Recibes insumos bonificados al inicio de cada mes y el subsidio cubre cualquier déficit. Desde el nivel 5 todo corre por tu cuenta.') : null,
    app.params.stopped === 'desabasto' ? h('div.banner.bad', {}, 'Avance detenido: apareció un desabasto nuevo y se perdieron ventas. Revisa Abastecimiento o sigue avanzando.') : null,
    h('div.grid4', {},
      kpi('Ventas del mes', money(sum.ventas + sum.servicio + sum.propinas)),
      kpi('Platillos vendidos / perdidos', `${sum.vendidos} / ${sum.perdidos}`, sum.perdidos ? 'bad' : ''),
      kpi('Merma del mes', money(sum.merma), sum.merma > sum.ventas * 0.08 ? 'warn' : ''),
      kpi('Utilidad operativa', money(sum.operativa), sum.operativa < 0 ? 'bad' : 'good')),
    atService
      ? h('div.card', { style: { background: '#fff0f7', borderColor: '#f5b5d6' } },
        h('h2', {}, `★ Día de servicio: ${E.festiveName(s)}`),
        a.serviceDone
          ? h('div', {}, h('p', {}, 'El servicio de este mes ya terminó.'), h('button.big.verde', { onclick: () => app.go('monthEnd') }, 'Liquidación mensual'))
          : h('div', {},
            h('p', {}, `Turno de 8:00 AM a 4:00 PM (~${Math.round(s.settings.shiftSeconds / 60)} min reales). Se esperan ~${E.expectedOrders(s)} comandas; cada una es una mesa de ${E.GROUP} comensales.`),
            h('table', { style: { margin: '8px 0' } },
              h('tr', {}, h('th', {}, 'Platillo'), h('th.num', {}, 'Mesas posibles con tu inventario')),
              reg.dishes.map((d, i) => h(`tr${tables[i] < 3 ? '.low' : ''}`, {}, h('td', {}, d.n), h(`td.num${tables[i] < 3 ? '.bad' : ''}`, {}, tables[i])))),
            h('div.row', {},
              h('button.big.rosa', { onclick: () => app.go('service', {}) }, 'Iniciar servicio'),
              missingCost > 0 ? h('button.sec', { disabled: s.capital < missingCost, onclick: () => { E.buyMissingForService(s); app.refresh(); } },
                `Comprar faltante en directa (${money(missingCost)})`) : h('span.good', {}, '✓ Inventario suficiente para las mesas esperadas'))))
      : h('div.row', {},
        h('button', { onclick: () => advance(1) }, 'Avanzar 1 día'),
        h('button.sec', { onclick: () => advance(7) }, 'Avanzar 7 días'),
        h('button.sec', { onclick: () => advance(30) }, 'Avanzar al día de servicio'),
        h('span.muted', {}, `Faltan ${E.SERVICE_DAY - a.day} días para ${E.festiveName(s)}.`)),
    replay.length ? h('div.banner.bad', {},
      h('b', {}, 'Repetición correctiva disponible. '), 'Mientras tengas deuda puedes rejugar servicios del año para amortizarla (usa tu inventario actual):',
      h('div.row', { style: { marginTop: '6px' } }, replay.map((m) => h('button.small.rosa', { onclick: () => app.go('service', { replay: m }) }, MONTHS[m - 1])))) : null,
    h('h3', {}, 'Bitácora diaria del mes'),
    a.monthLog.length ? h('table', {},
      h('tr', {}, h('th', {}, 'Día'), h('th.num', {}, 'Ingresos'), h('th.num', {}, 'Vendidos'), h('th.num', {}, 'Perdidos'), h('th.num', {}, 'Merma (porc.)'), h('th', {}, 'Notas')),
      a.monthLog.slice(-10).reverse().map((e) => h(`tr${e.lost ? '.low' : ''}`, {},
        h('td', {}, e.day), h('td.num', {}, money(e.revenue)), h('td.num', {}, e.sold), h('td.num', {}, e.lost), h('td.num', {}, e.merma),
        h('td', {}, [e.away ? 'Compra en central' : '', e.missing.length ? `Desabasto: ${e.missing.map((m) => INGREDIENTS[m].n).join(', ')}` : ''].filter(Boolean).join(' · ')))))
      : h('p.muted', {}, 'Aún no avanzas ningún día este mes. Revisa tu inventario y compra insumos antes de operar.'),
  );
}

function kpi(label, value, tone = '') {
  return h('div.kpi', {}, h('small', {}, label), h(`b${tone ? '.' + tone : ''}`, {}, value));
}

// ───────────────────────── Abastecimiento ─────────────────────────
function abasto(app) {
  const s = app.state;
  const a = s.active;
  const reg = E.region(s);
  const needs = E.forecastNeeds(s);
  const ings = regionIngredients(reg);
  const qty = {};
  const err = (e) => modal((close) => h('div', {}, h('h2', {}, 'No se pudo comprar'), h('p', {}, e.message), h('button', { onclick: close }, 'Entendido')));

  const suggested = (ing) => Math.max(0, needs[ing] - (a.inventory[ing] || 0) - (a.cart[ing] || 0));
  const directAll = ings.reduce((t, i) => t + suggested(i) * E.directPrice(s, i), 0);
  const cartAll = ings.reduce((t, i) => t + suggested(i) * E.centralPrice(s, i), 0);

  const rows = ings.map((ing) => {
    const info = INGREDIENTS[ing];
    qty[ing] = suggested(ing);
    const input = h('input', { type: 'number', min: 0, value: qty[ing], oninput: (e) => { qty[ing] = Math.max(0, +e.target.value || 0); } });
    const trend = E.nextMonthTrend(s, ing);
    return h(`tr${(a.inventory[ing] || 0) < needs[ing] * 0.3 ? '.low' : ''}`, {},
      h('td', {}, `${info.e} ${info.n}`, h('div.muted', { style: { fontSize: '11px' } }, CATEGORIES[info.cat].n)),
      h('td.num', {}, a.inventory[ing] || 0),
      h('td.num', {}, needs[ing], h('span.muted', { style: { fontSize: '11px' } }, ` (${Math.min(E.forecastHorizon(s, ing), E.SERVICE_DAY - a.day)} d)`)),
      h('td.num', {}, money(E.centralPrice(s, ing))),
      h('td.num', {}, money(E.directPrice(s, ing))),
      h(`td.num.${trend > 0.08 ? 'bad' : trend < -0.08 ? 'good' : 'muted'}`, {}, sign(trend)),
      h('td', {}, input),
      h('td', {}, h('div.row', { style: { gap: '4px', flexWrap: 'nowrap' } },
        h('button.small', { onclick: () => { try { E.buyDirect(s, ing, qty[ing]); app.refresh(); } catch (e) { err(e); } } }, 'Directa'),
        h('button.small.sec', { onclick: () => { if (qty[ing] > 0) { a.cart[ing] = (a.cart[ing] || 0) + Math.floor(qty[ing]); app.refresh(); } } }, '+ Central'))),
    );
  });

  const cartItems = Object.entries(a.cart).filter(([, q]) => q > 0);
  const atService = a.day >= E.SERVICE_DAY;

  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
    h('div.grid2', {},
      h('div.banner.info', {}, h('b', {}, 'Compra directa: '), `entrega garantizada hoy mismo en almacén con recargo logístico de intermediario (+${Math.round((E.DIRECT_SURCHARGE - 1) * 100)}%). Ahorra tiempo operativo.`),
      h('div.banner.info', {}, h('b', {}, 'Compra manual en central: '), `${Math.round((1 - E.CENTRAL_FACTOR) * 100)}% más barata y mejor selección (−30% de merma este mes), pero el chef se ausenta: consume el día y bajan las ventas.`)),
    h('div.row', {},
      h('button', { disabled: !directAll, onclick: () => { try { ings.forEach((i) => E.buyDirect(s, i, suggested(i))); app.refresh(); } catch (e) { err(e); app.refresh(); } } },
        `Comprar lo sugerido en directa (${money(directAll)})`),
      h('button.sec', { disabled: !cartAll || atService, onclick: () => { ings.forEach((i) => { const q = suggested(i); if (q) a.cart[i] = (a.cart[i] || 0) + q; }); app.refresh(); } },
        `Agregar lo sugerido al carrito (${money(cartAll)})`),
      h('span.muted', {}, 'La necesidad cubre los próximos días según qué tan perecedero es cada insumo (los mariscos, ~10 días; los granos, el mes) y la reserva del servicio cuando ya está cerca. Vuelve a comprar cuando se acabe la cobertura.')),
    h('table', {},
      h('tr', {}, h('th', {}, 'Insumo'), h('th.num', {}, 'Existencia'), h('th.num', {}, 'Necesidad (días)'), h('th.num', {}, 'Central'), h('th.num', {}, 'Directa'),
        h('th.num', {}, 'Próx. mes'), h('th', {}, 'Cantidad'), h('th', {}, '')),
      rows),
    h('div.card', {},
      h('h3', {}, '🧺 Carrito para la Central de Abasto'),
      cartItems.length
        ? h('div', {},
          h('div', {}, cartItems.map(([ing, q]) => h('span.step', {}, `${INGREDIENTS[ing].n} ×${q}`))),
          h('div.row', { style: { marginTop: '8px' } },
            h('b', {}, `Total: ${money(E.cartTotal(s))}`),
            h('button.verde', { disabled: atService, onclick: () => { try { E.checkoutCentral(s); app.refresh(); } catch (e) { err(e); } } },
              'Ir a la Central (consume el día)'),
            h('button.small.sec', { onclick: () => { a.cart = {}; app.refresh(); } }, 'Vaciar')),
          atService ? h('p.bad', {}, 'Hoy es el día de servicio: sólo queda la compra directa.') : null)
        : h('p.muted', {}, 'Vacío. Agrega insumos con “+ Central”.')),
  );
}

// ───────────────────────── Inventario ─────────────────────────
function inventario(app) {
  const s = app.state;
  const a = s.active;
  const reg = E.region(s);
  const usage = {};
  reg.dishes.forEach((d, i) => { for (const c of d.c) usage[c.ing] = (usage[c.ing] || 0) + E.dailyDemand(s, i); });
  const reserve = E.serviceNeeds(s);
  return h('div', {},
    h('p.muted', {}, `Niveles de bodega. En el día de servicio cada comanda consume ${E.GROUP} porciones por componente (mesa de ${E.GROUP}).`),
    h('label.row', { style: { margin: '0 0 10px', cursor: 'pointer' } },
      h('input', { type: 'checkbox', checked: a.reserve, onchange: (e) => { a.reserve = e.target.checked; app.refresh(); } }),
      h('span', {}, h('b', {}, 'Apartar insumos para el día de servicio. '), `Desde el día ${E.RESERVE_FROM_DAY}, las ventas ordinarias no tocan lo que necesitará el día festivo (pueden perderse ventas si no compras de más).`)),
    h('table', {},
      h('tr', {}, h('th', {}, 'Insumo'), h('th.num', {}, 'Existencia'), h('th.num', {}, 'Mesas'), h('th.num', {}, 'Uso diario'), h('th.num', {}, 'Cobertura'),
        h('th.num', {}, 'Reserva servicio'), h('th.num', {}, 'Stock de seguridad'), h('th.num', {}, 'Merma diaria'), h('th', {}, 'Estado')),
      regionIngredients(reg).map((ing) => {
        const info = INGREDIENTS[ing];
        const stock = a.inventory[ing] || 0;
        const use = usage[ing] || 0.01;
        const safety = Math.ceil(use * 3 + E.GROUP * 4);
        const rate = (info.perish / 1.05 ** a.upgrades.refri) * (a.centralQuality[ing] ? 0.7 : 1);
        const st = stock === 0 ? ['bad', 'Agotado'] : stock < safety ? ['warn', 'Bajo'] : ['ok', 'OK'];
        return h(`tr${stock < safety ? '.low' : ''}`, {},
          h('td', {}, `${info.e} ${info.n}`),
          h('td.num', {}, stock), h('td.num', {}, Math.floor(stock / E.GROUP)), h('td.num', {}, use.toFixed(1)),
          h('td.num', {}, `${(stock / use).toFixed(1)} días`), h('td.num', {}, a.reserve ? reserve[ing] : '—'), h('td.num', {}, safety), h('td.num', {}, pct(rate)),
          h('td', {}, h(`span.pill.${st[0]}`, {}, st[1]), a.centralQuality[ing] ? h('span.pill.azul', { style: { marginLeft: '4px' } }, 'Central') : null));
      })),
    h('p', {}, `Merma registrada este mes: ${money(a.ledger.merma)}.`),
  );
}

// ───────────────────────── Cartas ─────────────────────────
function cartas(app) {
  const s = app.state;
  const a = s.active;
  const reg = E.region(s);
  return h('div', {},
    h('p.muted', {}, 'Costeo de platillos, margen bruto y precio de venta. El marcador de color resume la probabilidad de éxito estimada por el motor analítico.'),
    h('table', {},
      h('tr', {}, h('th', {}, ''), h('th', {}, 'Platillo'), h('th.num', {}, 'Costo'), h('th', {}, 'Precio'), h('th.num', {}, 'Sugerido'), h('th.num', {}, 'Margen'),
        h('th.num', {}, 'Demanda/día'), h('th', {}, 'Alertas')),
      reg.dishes.map((d, i) => {
        const risk = E.dishRisk(s, i);
        const input = h('input', { type: 'number', min: 5, value: a.prices[i], onchange: (e) => { E.setPrice(s, i, +e.target.value || a.prices[i]); app.refresh(); } });
        return h('tr', {},
          h('td', {}, h(`span.dot.${risk.level}`, { title: `Éxito estimado ${pct(risk.p)}` })),
          h('td', {}, h('b', {}, d.n), h('div', {}, d.c.map((c) => h('span.step', {}, `${INGREDIENTS[c.ing].e} ${c.steps.map((p) => PROCESSES[p].n.toLowerCase()).join('→')}`)))),
          h('td.num', {}, money(risk.cost)),
          h('td', {}, input),
          h('td.num.muted', {}, money(E.refPrice(d))),
          h(`td.num.${risk.margin < 0.3 ? 'bad' : risk.margin < 0.45 ? 'warn' : 'good'}`, {}, pct(risk.margin)),
          h('td.num', {}, `${E.dailyDemand(s, i).toFixed(1)} / ${(E.baseDaily(reg, d) * 2).toFixed(1)}`),
          h('td', { style: { fontSize: '12px' } }, risk.flags.length ? risk.flags.join(' · ') : h('span.muted', {}, '—')));
      })),
    h('p.muted', { style: { fontSize: '12px' } }, `Demanda/día muestra la actual y el techo operativo (2.0x la línea base). Crecimiento orgánico acumulado: ${sign(a.growth - 1)} (máx. +30%).`),
  );
}

// ───────────────────────── Mejoras ─────────────────────────
function mejoras(app) {
  const s = app.state;
  const a = s.active;
  return h('div', {},
    h('p.muted', {}, 'Mejoras progresivas con rangos marginales reales: nada de multiplicadores fantásticos.'),
    h('div.grid2', {}, Object.entries(E.UPGRADES).map(([key, u]) => {
      const lvl = a.upgrades[key];
      const cost = E.upgradeCost(s, key);
      const maxed = lvl >= u.max;
      return h('div.kpi', {},
        h('div.row', {}, h('b', {}, u.n), h('span.pill.azul', {}, `Nivel ${lvl}/${u.max}`)),
        h('p.muted', { style: { margin: '6px 0' } }, u.desc),
        h('button', { disabled: maxed || s.capital < cost, onclick: () => { E.buyUpgrade(s, key); app.refresh(); } }, maxed ? 'Al máximo' : `Instalar (${money(cost)})`));
    })),
  );
}

// ───────────────────────── Cuadrilla ─────────────────────────
function cuadrilla(app) {
  const s = app.state;
  return h('div', {},
    h('p.muted', {}, 'Tu cuadrilla es fija: no hay despidos ni reemplazos. Su competencia depende de cómo la califiques al final de cada servicio (1 a 10).'),
    h('div.grid2', {}, s.crew.map((b) => {
      const t = TIERS[b.tier];
      const next = TIER_XP[b.tier + 1];
      const avg = b.ratings.length ? (b.ratings.reduce((x, y) => x + y, 0) / b.ratings.length).toFixed(1) : '—';
      return h('div.kpi', {},
        h('div.row', {}, h('span.dot', { style: { background: b.color } }), h('b', { style: { fontSize: '18px' } }, b.name), h('span.pill.rosa', {}, `Nivel ${b.tier}: ${t.n}`)),
        h('p', { style: { margin: '6px 0' } }, h('b', {}, 'Motor: '), t.engine),
        h('p.muted', { style: { margin: '0 0 6px' } }, t.behavior),
        h('div', { style: { fontSize: '12px' } }, next ? `Experiencia ${b.xp}/${next}` : `Experiencia ${b.xp} (nivel máximo)`),
        h('div.bar', {}, h('i', { style: { width: `${next ? Math.min(100, (b.xp / next) * 100) : 100}%` } })),
        h('p', { style: { fontSize: '12px' } }, `Calificación promedio: ${avg} · Tácticas indexadas: ${b.memory.length}`),
        h('div.weights', {}, FEATURES.map((f, i) => {
          const w = b.w[i];
          const width = Math.min(50, Math.abs(w) * 12.5);
          return [h('span', {}, f), h('div.wbar', {}, h(`i${w < 0 ? '.neg' : ''}`, { style: w >= 0 ? { left: '50%', width: `${width}%` } : { left: `${50 - width}%`, width: `${width}%` } })),
            h('span.muted', {}, w.toFixed(2))];
        })));
    })),
  );
}

// ───────────────────────── Red de sucursales ─────────────────────────
function red(app) {
  const s = app.state;
  const label = { active: ['Activa (1)', 'rosa'], monitor: ['Monitoreo cercano (2)', 'warn'], auto: ['Automatizada (3+)', 'azul'] };
  return h('div', {},
    h('p.muted', {}, 'Regla del 1 + 2: un estado activo, las dos últimas sucursales concluidas en monitoreo cercano (envían alertas) y el resto automatizado con reportes cada 3 semanas.'),
    h('table', {},
      h('tr', {}, h('th', {}, 'Región'), h('th', {}, 'Régimen'), h('th.num', {}, 'Residual/mes'), h('th.num', {}, 'Reputación')),
      s.branches.map((b) => h('tr', {},
        h('td', {}, REGION_BY_ID[b.regionId].n),
        h('td', {}, h(`span.pill.${label[b.status][1]}`, {}, label[b.status][0])),
        h('td.num', {}, b.status === 'active' ? '—' : money(b.residual)),
        h('td.num', {}, Math.round(b.status === 'active' ? s.active.rep : b.rep))))),
    h('p', {}, `Dividendos acumulados para el próximo reporte: ${money(s.dividendPool)}. Próxima apertura: ${money(E.expansionCost(s))}.`),
  );
}

// ───────────────────────── Analítica ─────────────────────────
function analitica(app) {
  const s = app.state;
  const hist = s.history.filter((x) => x.regionId === s.active.regionId);
  const basic = h('div', {},
    h('h3', {}, 'Números brutos por mes'),
    hist.length ? h('table', {},
      h('tr', {}, h('th', {}, 'Mes'), h('th.num', {}, 'Ingresos'), h('th.num', {}, 'Costo variable'), h('th.num', {}, 'Merma'), h('th.num', {}, 'Margen bruto'),
        h('th.num', {}, 'Vendidos'), h('th.num', {}, 'Perdidos'), h('th.num', {}, 'Utilidad op.')),
      hist.map((m) => h('tr', {}, h('td', {}, MONTHS[m.month - 1]), h('td.num', {}, money(m.ingresos)), h('td.num', {}, money(m.cogs)), h('td.num', {}, money(m.merma)),
        h('td.num', {}, pct(m.margenBruto)), h('td.num', {}, m.vendidos), h('td.num', {}, m.perdidos), h(`td.num.${m.operativa < 0 ? 'bad' : 'good'}`, {}, money(m.operativa)))))
      : h('p.muted', {}, 'Cierra tu primer mes para ver datos.'));
  if (!E.biUnlocked(s)) {
    return h('div', {}, h('div.banner.info', {}, `🔒 Business Intelligence se desbloquea en la etapa corporativa (estado ${E.BI_UNLOCK_STATES}). Llevas ${s.branches.length}.`), basic);
  }
  const c1 = h('canvas.chart', { width: 800, height: 220 });
  const c2 = h('canvas.chart', { width: 800, height: 220 });
  setTimeout(() => { lineChart(c1, s.history.map((x) => x.operativa)); scatter(c2, hist); });
  return h('div', {}, h('h3', {}, 'Utilidad operativa de toda la red'), c1, h('h3', {}, 'Sensibilidad precio–demanda'), c2, basic);
}

function lineChart(cv, ys) {
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height, P = 30;
  if (!ys.length) return;
  const max = Math.max(...ys, 1), min = Math.min(...ys, 0);
  const X = (i) => P + (i / Math.max(1, ys.length - 1)) * (W - 2 * P);
  const Y = (v) => H - P - ((v - min) / (max - min || 1)) * (H - 2 * P);
  g.strokeStyle = '#ccc'; g.beginPath(); g.moveTo(P, Y(0)); g.lineTo(W - P, Y(0)); g.stroke();
  g.strokeStyle = '#1d4e89'; g.lineWidth = 2.5; g.beginPath();
  ys.forEach((v, i) => (i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))));
  g.stroke();
}

function scatter(cv, hist) {
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height, P = 30;
  const pts = hist.flatMap((m) => m.prices.map((p, i) => [p, m.demand[i], i]));
  if (!pts.length) return;
  const mx = Math.max(...pts.map((p) => p[0])), my = Math.max(...pts.map((p) => p[1]));
  const colors = ['#e4007c', '#0b7a3e', '#f28c28'];
  for (const [x, y, i] of pts) {
    g.fillStyle = colors[i % 3];
    g.beginPath();
    g.arc(P + (x / mx) * (W - 2 * P), H - P - (y / my) * (H - 2 * P), 5, 0, Math.PI * 2);
    g.fill();
  }
}
