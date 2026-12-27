// Fase macro: oficina con menú lateral, escena de la fonda y módulos por sección (GDD §3.1 y §7.1).
import { h, modal, pct, sign } from './dom.js';
import { sidebar, hud, SECTIONS } from './shell.js';
import { shopScene } from './scene.js';
import { upgradeSvg, dishArt } from './art.js';
import { upgradeShot, markDawn, hubStage, setHubBack, takeEnterFx } from './office3d.js';
import { networkMapSvg } from './map.js';
import { crewLook } from './chefArt.js';
import { icon } from './icons.js';
import { miChef } from './mychef.js';
import { perfil } from './profile.js';
import { abasto, inventario, cartas, cuadrilla, red, analitica, secHead, chip } from './sections.js';
import { decoracion } from './decorShop.js';
import { takeMorph, flyImage } from './morph.js';
import { DECOR_SLOTS } from '../core/decor.js';
import { DECOR_STYLES, ensureDecor } from '../core/decor.js';
import * as E from '../core/economy.js';
import { money } from '../core/rng.js';
import { INGREDIENTS, PROCESSES, CATEGORIES } from '../data/ingredients.js';
import { MONTHS, regionIngredients, REGION_BY_ID } from '../data/regions.js';
import { TIERS, TIER_XP, FEATURES, RANKS, TRAINING, trainLevel, trainCost, ensureTraining } from '../core/crew.js';
import { crewShot } from './look3d.js';


export function officeScreen(app, params) {
  const s = app.state;
  if (!s.active) { setTimeout(() => app.go('map')); return h('div'); }
  const tab = params.tab || 'operacion';
  document.body.classList.remove('hub-photo');
  // Versión B: Operación es la fonda por dentro, a pantalla completa (sin menú lateral).
  if (tab === 'operacion') {
    // Si venimos de una sección, la foto de su encabezado crece hasta llenar la fonda y se disuelve en la escena.
    const hp = document.querySelector('.sec-hero .hero-photo');
    const back = hp && { rect: hp.getBoundingClientRect(), url: (getComputedStyle(hp).backgroundImage.match(/url\("?(.*?)"?\)$/) || [])[1] };
    const el = h('div.shell.hubshell', {}, h('div.shell-main', {}, hud(app), hubView(app)));
    if (back?.url) requestAnimationFrame(() => { const hub = el.querySelector('.hub3'); if (hub) flyImage(back.url, back.rect, hub.getBoundingClientRect(), { dur: 520, radius: ['18px', '22px'], fade: 320 }); });
    return el;
  }
  setHubBack(tab);
  const fx = takeEnterFx();
  const mo = fx ? takeMorph() : null;
  const body = { operacion, abasto, inventario, cartas, mejoras, cuadrilla, decoracion, chef: miChef, red, analitica, perfil }[tab](app, params);
  const el = h('div.shell', {},
    sidebar(app, tab),
    h('div.shell-main.fit', {},
      hud(app),
      h(`div.shell-body.is-sec${fx && !mo ? '.zoom-in' : ''}`, {}, body)));
  if (mo) el.classList.add('morph-in');
  requestAnimationFrame(() => {
    fitPanel(el);
    if (!mo) return;
    // La imagen del acercamiento se encoge hasta la foto del encabezado mientras el panel aparece.
    const tgt = el.querySelector('.sec-hero .hero-photo') || el.querySelector('.sec-hero');
    flyImage(mo.url, mo.rect, tgt?.getBoundingClientRect(), { onLand: () => el.classList.remove('morph-in') });
  });
  return el;
}

// El Panel nunca se desplaza: si la sección no cabe en la pantalla, se escala completa (zoom) hasta que quepa.
// Así se ve igual en una laptop de 768 px de alto que en un monitor grande.
export function fitPanel(root = document) {
  const main = root.querySelector?.('.shell-main.fit') || document.querySelector('.shell-main.fit');
  const body = main?.querySelector('.shell-body');
  if (!body || !main.isConnected) return;
  const fits = (z) => { body.style.zoom = String(z); return main.scrollHeight - main.clientHeight <= 1; };
  if (!body.dataset.fitHook) { body.dataset.fitHook = '1'; body.addEventListener('animationend', () => fitPanel()); }
  if (fits(1)) return;
  // Si ni el mínimo cabe, la sección aún se está armando: se deja normal y se reintenta en un momento.
  if (!fits(0.55)) { body.style.zoom = '1'; clearTimeout(fitT); fitT = setTimeout(() => fitPanel(), 200); return; }
  let lo = 0.55, hi = 1;
  for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
  fits(lo);
}
let fitT = 0;
window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => fitPanel(), 80); });
// Las secciones con imágenes 3D cambian de alto cuando terminan de cargar.
new MutationObserver(() => { clearTimeout(fitT); fitT = setTimeout(() => fitPanel(), 60); }).observe(document.documentElement, { childList: true, subtree: true });

// ───────────────────────── Versión B: la fonda por dentro ─────────────────────────
const iconHtml = (...a) => { const e = icon(...a); return typeof e === 'string' ? e : e.outerHTML; };
function hubView(app) {
  const s = app.state;
  const a = s.active;
  const reg = E.region(s);
  const sum = E.monthSummary(s);
  const kind = E.serviceToday(s);
  const ings = regionIngredients(reg);
  const cover = Math.min(...ings.map((i) => E.forecastHorizon(s, i)));
  const ups = Object.fromEntries(Object.keys(E.UPGRADES).map((k) => [k, { n: E.UPGRADES[k].n, lvl: E.upLevel(a, k), max: E.UPGRADES[k].max, cost: money(E.upgradeCost(s, k)) }]));
  const canBuy = Object.keys(E.UPGRADES).filter((k) => E.upLevel(a, k) < E.UPGRADES[k].max && s.capital >= E.upgradeCost(s, k)).length;
  const missing = Object.keys(E.UPGRADES).filter((k) => !E.upLevel(a, k)).length;
  const cart = Object.values(a.cart || {}).filter(Boolean).length;
  const mapSvg = networkMapSvg(s.branches).replace(/class="st net/g, 'stroke="#0d1a40" stroke-width="1.4" class="st net').replace(/class="star-pin"/g, 'fill="#fff" stroke="#0d1a40" stroke-width="3" class="star-pin"').replace(/class="star"/g, 'fill="#e4007c" class="star"');
  const go = (id) => (id === 'evento' ? eventModal(app) : id === 'mapa' ? app.go('map') : app.go('office', id === 'mejoras' ? { tab: 'mejoras', sub: 'fonda' } : { tab: id }));
  let going = false;
  const advance = () => {
    if (going) return; going = true;
    const run = () => { E.advanceDay(s); markDawn(); app.refresh({ bar: null }); };
    if (stage.dayChange) stage.dayChange(run); else run();
  };
  const stage = hubStage({
    month: a.month, day: a.day, monthName: MONTHS[a.month - 1], dayNote: kind ? '¡Hoy hay servicio!' : `Servicio en ${E.nextServiceDay(s) - a.day} días`,
    open: !a.serviceDone, upgrades: ups, ings, dishes: reg.dishes.map((d) => d.n), cash: money(sum.ventas + sum.servicio + sum.propinas),
    decor: { ...ensureDecor(s).placed }, event: a.event, style: { sillas: DECOR_STYLES.sillas.options[s.decor.style.sillas]?.colors, rockola: DECOR_STYLES.rockola.options[s.decor.style.rockola]?.color },
    crew: s.crew.slice(0, 4).map((b) => ({ outfit: 'chef', apron: b?.color || '#e4007c', ...crewLook(b) })), chef: s.look, mapSvg,
    pins: [
      { id: 'inventario', icon: iconHtml('inventario', 22, 'ico'), label: 'Bodega', sub: `Alcanza ${cover >= 99 ? '99+' : cover} días`, tone: cover < 4 ? 'bad' : '' },
      { id: 'abasto', icon: iconHtml('abasto', 22, 'ico'), label: 'Abastecimiento', sub: cart ? `${cart} en el carrito` : 'Camioneta lista' },
      { id: 'mejoras', icon: iconHtml('mejoras', 22, 'ico'), label: 'Mejoras', sub: `${missing} por instalar`, tone: canBuy ? 'good' : '' },
      { id: 'cuadrilla', icon: iconHtml('cuadrilla', 22, 'ico'), label: 'Cuadrilla', sub: s.crew.length > 2 ? `${s.crew.length} cocineros · Nv ${s.crew.map((b) => b.tier).join('/')}` : s.crew.map((b) => `${b.name} Nv ${b.tier}`).join(' · ') },
      { id: 'cartas', icon: iconHtml('cartas', 22, 'ico'), label: 'Cartas', sub: `${reg.dishes.length} platillos hoy` },
      { id: 'analitica', icon: iconHtml('analitica', 22, 'ico'), label: 'Caja', sub: `Ventas ${money(sum.ventas + sum.servicio + sum.propinas)}` },
      { id: 'red', icon: iconHtml('red', 22, 'ico'), label: 'Sucursales', sub: `${s.branches.length} fonda${s.branches.length === 1 ? '' : 's'}` },
      { id: 'decoracion', icon: iconHtml('decoracion', 22, 'ico'), label: 'Decoración', sub: `${Object.keys(s.decor.placed).length}/${Object.keys(DECOR_SLOTS).length} adornos puestos` },
      { id: 'chef', icon: iconHtml('chef', 22, 'ico'), label: 'Mi chef', sub: 'Tu traje y tu cara' },
      { id: 'perfil', icon: iconHtml('perfil', 22, 'ico'), label: 'Mi perfil', sub: 'Trofeos y récords' },
      { id: 'mapa', icon: iconHtml('mapa', 22, 'ico'), label: 'Mapa de México', sub: 'Rutas y nuevas plazas' },
    ],
    onPick: go,
  });
  const kpis = h('div.hub3-kpis', {},
    [['Ventas', money(sum.ventas + sum.servicio + sum.propinas)], ['Platillos', `${sum.vendidos} · ${sum.perdidos} perdidos`], ['Merma', money(sum.merma)], ['Utilidad', money(sum.operativa)]].map(([k, v]) => h('div', {}, h('small', {}, k), h('b', {}, v))));
  const title = h('div.hub3-title', {}, h('small', {}, `${reg.n} · ${MONTHS[a.month - 1]} día ${a.day}`), h('b', {}, 'Fonda Mexcla'));
  const btn = bigButton(app, kind, advance);
  return h('div.hub3-wrap', {}, stage, title, eventCard(app), kpis, h('div.hub3-go', {}, btn), h('button.hub3-menu', { onclick: () => app.go('title') }, '☰ Menú'));
}

// ───────── Eventos sorpresa: aviso en el lobby ─────────
function eventSub(s) {
  const e = s.active.event;
  if (e.kind === 'turistas') return `${Math.max(0, e.until - s.active.day)} días más de turistas`;
  return e.forDay === s.active.day ? '¡Es hoy!' : `Día ${e.forDay}`;
}
function eventCard(app) {
  const s = app.state, e = s.active.event;
  if (!e || !['offer', 'active'].includes(e.status)) return null;
  const ev = E.EVENTS[e.kind];
  if (e.status === 'active') return h('button.hub3-event.active', { onclick: () => eventModal(app) }, h('b', {}, `★ ${ev.n}`), h('small', {}, eventSub(s)));
  const left = 3 - (s.active.day - e.offeredDay);
  return h('div.hub3-event.offer', {},
    h('b', {}, ev.short), h('small', {}, `${ev.text} Te quedan ${left} día${left === 1 ? '' : 's'} para decidir.`),
    h('div.row', {}, h('button.small.verde', { onclick: () => eventModal(app) }, 'Ver propuesta')));
}
function eventModal(app) {
  const s = app.state, e = s.active.event;
  if (!e) return;
  const ev = E.EVENTS[e.kind];
  const extra = e.kind === 'boda' ? `Anticipo: ${money(E.eventDeposit(s))}.` : e.kind === 'turistas' ? `Comisión del guía: ${money(E.guideFee(s))}.` : '';
  modal((close) => h('div.ev-modal', {},
    h('span.ev-tag', {}, e.status === 'offer' ? 'Evento sorpresa' : 'Evento en curso'),
    h('h2', {}, ev.n), h('p', {}, ev.text),
    h('div.ev-two', {}, h('div.good', {}, h('small', {}, 'Lo que ganas'), h('b', {}, ev.reward), extra ? h('span', {}, extra) : null), h('div.bad', {}, h('small', {}, 'El reto'), h('b', {}, ev.risk))),
    e.status === 'offer'
      ? h('div.row', {},
        h('button.chunky.verde', { onclick: () => { try { E.acceptEvent(s); close(); app.refresh(); } catch (err) { close(); modal((c2) => h('div', {}, h('p', {}, err.message), h('button', { onclick: c2 }, 'Entendido'))); } } }, ev.accept),
        h('button.sec', { onclick: () => { E.declineEvent(s); close(); app.refresh(); } }, 'No, gracias'))
      : h('div.row', {}, h('p.muted', {}, eventSub(s)), h('button', { onclick: close }, 'Listo'))));
}

// ───────────────────────── Operación ─────────────────────────
const CLOCHE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0d1a40" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17a8 8 0 0 1 16 0z" fill="#f28c28"/><path d="M3 17h18M12 9V7"/></svg>';

function operacion(app, params) {
  const s = app.state;
  const a = s.active;
  const reg = E.region(s);
  const sum = E.monthSummary(s);
  const kind = E.serviceToday(s);
  const prev = s.history.filter((x) => x.regionId === a.regionId).slice(-1)[0];
  const replay = E.replayableMonths(s);

  // Al pasar de día la fachada anochece y baja cortinas; la de mañana amanece y las sube.
  let going = false;
  const advance = () => {
    if (going) return; going = true;
    const st = document.querySelector('.fonda3d canvas');
    const go = () => { E.advanceDay(s); markDawn(); app.refresh({ bar: null }); };
    if (st?.dayChange) st.dayChange(go); else go();
  };

  const banners = [
    E.isTutorial(s) ? h('div.assist', {},
      h('span.assist-ico', { html: KPI_ART.escudo }),
      h('b', {}, 'Fase asistida'),
      h('span.pips', {}, Array.from({ length: E.TUTORIAL_LEVELS }, (_, i) => h(`span${i < s.level ? '.on' : ''}`))),
      h('span.muted', {}, `Nivel ${s.level} de ${E.TUTORIAL_LEVELS}: insumos bonificados cada mes y subsidio si hay déficit. Desde el nivel ${E.TUTORIAL_LEVELS + 1}, todo corre por tu cuenta.`)) : null,
    replay.length ? h('div.banner.bad', {}, h('b', {}, 'Repetición correctiva disponible. '), 'Mientras tengas deuda puedes rejugar servicios del año para amortizarla: ',
      replay.map((m) => h('button.small.rosa', { style: { marginLeft: '6px' }, onclick: () => app.go('service', { replay: m }) }, MONTHS[m - 1]))) : null,
  ].filter(Boolean);

  const delta = (now, before) => (prev && before ? `${now >= before ? '▲' : '▼'} ${pct(Math.abs(now - before) / Math.abs(before))} vs mes pasado` : null);
  const kpis = h('div.kpis', {},
    kpi('moneda', '#fff3c4', 'Ventas', money(sum.ventas + sum.servicio + sum.propinas), delta(sum.ventas + sum.servicio + sum.propinas, prev?.ingresos) || 'Primer mes aquí'),
    kpi('plato', '#ffe3dc', 'Platillos', String(sum.vendidos), `${sum.perdidos} perdidos`, sum.perdidos ? 'bad' : 'good'),
    kpi('bote', '#e9edf6', 'Merma', money(sum.merma), sum.ventas ? `${pct(sum.merma / sum.ventas)} de ventas` : '—', sum.merma > sum.ventas * 0.08 ? 'warn' : ''),
    kpi('sube', '#dff3e4', 'Utilidad', money(sum.operativa), delta(sum.operativa, prev?.operativa) || 'Utilidad operativa', sum.operativa < 0 ? 'bad' : 'good'));

  const center = kind ? servicePanel(app, kind) : incomeChart(app, params);

  return h('div.op', {},
    h('div.op-main', {}, banners, shopScene(s), kpis, center),
    h('aside.op-side', {},
      weekCalendar(s),
      goals(s, sum),
      crewCard(s),
      pendientes(app),
      h('div.grow'),
      bigButton(app, kind, advance)));
}

// Íconos pequeños de las fichas de resultados (lienzo 24 × 24).
const KPI_ART = (() => {
  const s = (inner) => `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#0d1a40" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  return {
    moneda: s('<circle cx="12" cy="12" r="9" fill="#f2c14e"/><circle cx="12" cy="12" r="6" fill="#ffd96b" stroke-width="1.2"/><path d="M14 9.5c-1-1-4-1-4 .8s4 1.2 4 3c0 1.8-3 1.8-4 .8M12 7.5v1.2M12 15.3v1.2"/>'),
    plato: s('<ellipse cx="12" cy="14" rx="10" ry="6" fill="#fff"/><ellipse cx="12" cy="13" rx="6" ry="3.2" fill="#d6452f" stroke-width="1.2"/><path d="M9 12.5c1-.8 2-.8 3 0M13 13.5c1-.6 1.6-.6 2.4 0" stroke="#fff" stroke-width="1.2"/>'),
    bote: s('<path d="M5 7h14l-1.5 13h-11z" fill="#9aa3bd"/><path d="M3.5 7h17M9 7V4.5h6V7M9.5 10.5l.5 6.5M14.5 10.5l-.5 6.5"/>'),
    sube: s('<path d="M3 20h18" /><path d="M4 16l5-5 4 3 6-7" stroke="#2fa84f" stroke-width="2.6"/><path d="M15 7h4v4" stroke="#2fa84f" stroke-width="2.6"/>'),
    escudo: s('<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z" fill="#7fb2ff"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'),
    mesa: s('<ellipse cx="12" cy="9" rx="9" ry="3.5" fill="#f2c14e"/><path d="M5 10.5v9M19 10.5v9M12 12.5v7"/>'),
  };
})();

function kpi(art, bg, label, value, note, tone = '') {
  return h('div.kpi-tile', {},
    h('div.kpi-head', {}, h('span.kpi-ico', { html: KPI_ART[art], style: { background: bg } }), h('span', {}, label)),
    h('b', {}, value),
    h(`small${tone ? '.' + tone : ''}`, {}, note));
}

function incomeChart(app, params) {
  const a = app.state.active;
  const log = a.monthLog;
  const max = Math.max(1, ...log.map((e) => e.revenue)) * 1.12;
  const sel = log.find((e) => e.day === params.bar) || log[log.length - 1];
  const avg = log.length ? log.reduce((x, e) => x + e.revenue, 0) / log.length : 0;
  const best = log.reduce((m, e) => (!m || e.revenue > m.revenue ? e : m), null);
  const tip = sel
    ? [h('b', {}, `Día ${sel.day}`), ` · ${money(sel.revenue)} · ${sel.sold} vendidos`,
      sel.lost ? h('span.bad', {}, ` · ${sel.lost} perdidos${sel.missing.length ? ` (sin ${sel.missing.map((m) => INGREDIENTS[m].n.toLowerCase()).join(', ')})` : ''}`) : null,
      sel.away ? ' · compra en central' : null]
    : 'Aún no avanzas ningún día este mes. Revisa el abasto y luego pulsa «Siguiente día».';
  const bars = [];
  for (let d = 1; d <= E.DAYS; d++) {
    const e = log.find((x) => x.day === d);
    const pay = d === 15 || d === 29;
    if (d === E.SERVICE_DAY) bars.push(h('div.bar-col.fest', { title: E.festiveName(app.state) }, h('em', {}, '★'), h('i', { style: { height: '92%' } })));
    else if (e) {
      bars.push(h(`button.bar-col${e.service ? '.svc' : ''}${e.lost && !e.service ? '.lost' : ''}${sel && sel.day === d ? '.sel' : ''}${pay ? '.pay' : ''}`, {
        title: `Día ${d}: ${money(e.revenue)}`, 'aria-label': `Día ${d}`, onclick: () => app.refresh({ bar: d }),
      }, best && best.day === d && log.length > 2 ? h('em', {}, '★') : null, h('i', { style: { height: `${Math.max(4, (e.revenue / max) * 100)}%` } })));
    } else bars.push(h(`div.bar-col.future${pay ? '.pay' : ''}`, {}, E.SUNDAYS.includes(d) ? h('em.q.sun', { html: CLOCHE }) : pay ? h('em.q', {}, '$') : null, h('i', { style: { height: '5%' } })));
  }
  return h('section.panel.chart-panel', {},
    h('div.panel-head', {}, h('h2', {}, 'Ingresos del mes'),
      h('div.legend', {}, h('span', {}, h('i.l-ok'), 'Vendido'), h('span', {}, h('i.l-lost'), 'Con pérdidas'), h('span', {}, h('i.l-svc'), 'Domingo de servicio'), h('span', {}, h('i.l-avg'), avg ? `Promedio ${money(avg)}` : 'Promedio'))),
    h('div.day-tip', {}, tip),
    h('div.bars-wrap', {},
      avg ? h('div.avg-line', { style: { bottom: `${(avg / max) * 100}%` } }) : null,
      h('div.bars', {}, bars)),
    h('div.axis', {}, ['Día 1', '5', '10', '15', '20', '25', '30'].map((t) => h('span', {}, t))));
}

function servicePanel(app, kind) {
  const s = app.state;
  const a = s.active;
  const reg = E.region(s);
  const tables = E.servableTables(s);
  const expected = E.serviceOrders(s, kind);
  const need = E.serviceNeeds(s, expected);
  const missingCost = Object.entries(need).reduce((t, [ing, q]) => t + Math.max(0, q - (a.inventory[ing] || 0)) * E.directPrice(s, ing), 0);
  const top = Math.max(expected, ...tables, 1);
  return h('section.panel.chart-panel', {},
    h('div.panel-head', {}, h('h2', {}, `${kind === 'domingo' ? '' : '★ '}${E.serviceName(s, kind)}: mesas posibles`), h('small', {}, `Se esperan ~${expected} mesas de ${E.GROUP}`)),
    h('div.svc-rows', {}, reg.dishes.map((d, i) => {
      const ok = tables[i] >= 3;
      const show = Math.min(tables[i], 10);
      return h(`div.svc-row${ok ? '' : '.bad'}`, {},
        h('span.svc-art', { html: dishArt(d, 84) }),
        h('div.grow', {},
          h('div.dish-row', {}, h('b', {}, d.n), h(`span.${ok ? 'good' : 'bad'}`, {}, `${tables[i]} mesas`)),
          h('div.mesas', {}, Array.from({ length: show }, () => h('span.mesa', { html: KPI_ART.mesa })),
            tables[i] > show ? h('small', {}, `+${tables[i] - show}`) : null,
            !tables[i] ? h('small.bad', {}, 'Sin insumos para una sola mesa') : null)));
    })),
    missingCost > 0
      ? h('button.sec', { disabled: s.capital < missingCost, onclick: () => { E.buyMissingForService(s); app.refresh(); } }, `Comprar faltante en directa (${money(missingCost)})`)
      : h('p.good', {}, '✓ Inventario suficiente para las mesas esperadas'));
}

// Lo que conviene revisar hoy, con atajo a cada sección.
function pendientes(app) {
  const s = app.state;
  const a = s.active;
  const reg = E.region(s);
  const needs = E.forecastNeeds(s);
  const low = regionIngredients(reg).filter((i) => (a.inventory[i] || 0) < needs[i] * 0.3);
  const thin = reg.dishes.filter((d, i) => (a.prices[i] - E.dishCost(s, d)) / a.prices[i] < 0.4);
  const cheap = Object.keys(E.UPGRADES).filter((k) => E.upLevel(a, k) < E.UPGRADES[k].max && E.upgradeCost(s, k) <= s.capital * 0.25);
  const items = [
    low.length ? ['abasto', `${low.length} insumo${low.length > 1 ? 's' : ''} bajo${low.length > 1 ? 's' : ''}`, low.slice(0, 2).map((i) => INGREDIENTS[i].n).join(', '), 'bad'] : null,
    thin.length ? ['cartas', `Margen bajo en ${thin.length} platillo${thin.length > 1 ? 's' : ''}`, thin[0].n, 'warn'] : null,
    !a.reserve && a.day >= E.RESERVE_FROM_DAY - 3 && a.day < E.SERVICE_DAY ? ['inventario', 'Reserva apagada', `Aparta insumos para ${E.festiveName(s)}`, 'warn'] : null,
    cheap.length ? ['mejoras', 'Mejora a tu alcance', E.UPGRADES[cheap[0]].n, 'good'] : null,
  ].filter(Boolean);
  return h('section.panel.todo', {},
    h('div.panel-head', {}, h('h2', {}, 'Pendientes'), h('small', {}, items.length ? `${items.length} por revisar` : 'Todo listo')),
    items.length
      ? items.map(([tab, title, sub, tone]) => h(`button.todo-row.${tone}`, { onclick: () => app.go('office', { tab }) },
        icon(tab, 26, 'ico'), h('span.grow', {}, h('b', {}, title), h('small', {}, sub)), h('span.go', {}, '›')))
      : h('p.muted', {}, 'Nada urgente. Avanza el día cuando quieras.'));
}

function weekCalendar(s) {
  const a = s.active;
  const cell = (d) => {
    if (d === E.SERVICE_DAY) return h(`span.cal.fest${d === a.day ? '.today' : ''}`, { title: E.festiveName(s) }, '★');
    if (E.SUNDAYS.includes(d)) {
      const done = (a.sundays || {})[d];
      return h(`span.cal.sun${d === a.day ? '.today' : ''}${done ? '.done' : ''}`, { title: 'Domingo de servicio', html: done ? '✓' : CLOCHE });
    }
    if (d === a.day) return h('span.cal.today', {}, d);
    if (d < a.day) return h('span.cal.past', { title: `Día ${d}` }, '✓');
    if (d === 15 || d === 29) return h('span.cal.pay', { title: 'Quincena' }, '$');
    return h('span.cal', {}, d);
  };
  const weeks = [0, 1, 2, 3, 4].map((w) => h('div.week', {}, Array.from({ length: 7 }, (_, i) => w * 7 + i + 1).filter((d) => d <= E.DAYS).map(cell)));
  return h('section.panel', {},
    h('div.panel-head', {}, h('h2', {}, `${MONTHS[a.month - 1]} · día ${Math.min(a.day, E.DAYS)}`), h('small', {}, `mes ${a.month}/12`)),
    weeks,
    h('small.muted.cal-legend', {}, '$ quincena · ', h('span', { html: CLOCHE }), ` domingo de servicio · ★ ${E.festiveName(s)}`));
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
      h('img.crew-face', { src: crewShot(b, 92, 92, true), width: 40, height: 40, alt: '' }),
      h('div.grow', {},
        h('div', {}, h('b', {}, b.name), ' ', h('span.lvl-txt', { style: { color: b.color } }, `Nv ${b.tier}`)),
        h('div.meter.thin', {}, h('i', { style: { width: `${hi ? Math.min(100, ((b.xp - lo) / (hi - lo)) * 100) : 100}%`, background: b.color } })),
        h('small.muted', {}, `${RANKS[b.tier]} · nota ${avg}`)));
  }));
}

function bigButton(app, kind, advance) {
  const s = app.state;
  const a = s.active;
  if (!kind && !(a.day >= E.SERVICE_DAY && a.serviceDone)) {
    const next = E.nextServiceDay(s);
    const left = next - a.day;
    const what = next === E.SERVICE_DAY ? E.festiveName(s) : 'Domingo de servicio';
    return h('button.big-go', { onclick: advance },
      h('span.play'), h('span', {}, h('b', {}, 'SIGUIENTE DÍA'), h('small', {}, left === 1 ? `Mañana: ${what}` : `${what} en ${left} días`)));
  }
  if (kind) {
    return h(`button.big-go.${kind === 'domingo' ? 'naranja' : 'rosa'}`, { onclick: () => app.go('service', {}) },
      h('span.play'), h('span', {}, h('b', {}, '¡A COCINAR!'), h('small', {}, `${E.serviceName(s, kind)} · ~${E.serviceOrders(s, kind)} mesas`)));
  }
  return h('button.big-go.azul', { onclick: () => app.go('monthEnd') },
    h('span.play'), h('span', {}, h('b', {}, 'CERRAR EL MES'), h('small', {}, 'Ver la liquidación mensual')));
}

// ───────────────────────── Mejoras ─────────────────────────
const UP_BG = { extractor: '#e9edf5', banomaria: '#fff0e0', vitroleros: '#e3f8ee', rockola: '#f1e6ff', refri: '#dff3ff', cuchillos: '#fff0dc', estufa: '#ffe6e6', servicio: '#fff7d6', letrero: '#fde3ee', proveedor: '#f3e6cf', capacitacion: '#e6efff' };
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
    case 'extractor': return [`Margen antes de quemarse ${x(1.25, lvl)}`, 'Más tiempo para sacar lo del comal'];
    case 'banomaria': return [`Lo que sobra de una mesa aguanta ${45 + 20 * lvl} s`, 'Menos merma cuando una mesa se va'];
    case 'vitroleros': return [`Agua fresca a $${E.DRINK_PRICE + E.DRINK_UP * lvl} el vaso`, 'Cada mesa toma una ronda'];
    case 'rockola': return [`Propinas ${x(1.15, lvl)}`, 'Las mesas atendidas a tiempo dejan más'];
    case 'capacitacion': return [`Experiencia por servicio ${x(1.1, lvl)}`, 'Tu cuadrilla sube de rango antes'];
    default: return ['', ''];
  }
}

// Íconos de entrenamiento (SVG, se ven igual en cualquier equipo).
const TRAIN_ICON = {
  piernas: '<path d="M8 6c4 0 6 3 6 8v10h12c4 0 6 2 6 5v3H8z" fill="#f28c28" stroke="#0d1a40" stroke-width="2.5" stroke-linejoin="round"/><path d="M8 26h24M14 18h5M14 22h5" stroke="#0d1a40" stroke-width="2.5"/><path d="M2 12h4M0 18h6M2 24h4" stroke="#5fd38a" stroke-width="3" stroke-linecap="round"/>',
  manos: '<path d="M6 30L24 12l4 4-18 18z" fill="#c9d2e3" stroke="#0d1a40" stroke-width="2.5" stroke-linejoin="round"/><path d="M24 12l6-6 4 4-6 6z" fill="#8a5a2e" stroke="#0d1a40" stroke-width="2.5" stroke-linejoin="round"/><circle cx="12" cy="28" r="1.5" fill="#0d1a40"/>',
  cabeza: '<path d="M18 4c-8 0-13 5-13 12 0 4 2 7 5 9v7h14v-5h4l2-6-3-3c0-8-4-14-9-14z" fill="#ff9fc8" stroke="#0d1a40" stroke-width="2.5" stroke-linejoin="round"/><path d="M12 12c2-2 5-2 6 0M16 18c2-2 5-2 6 0" stroke="#0d1a40" stroke-width="2" stroke-linecap="round"/>',
  foco: '<circle cx="18" cy="18" r="14" fill="#fff" stroke="#0d1a40" stroke-width="2.5"/><circle cx="18" cy="18" r="9" fill="#e4007c" stroke="#0d1a40" stroke-width="2"/><circle cx="18" cy="18" r="4" fill="#fff" stroke="#0d1a40" stroke-width="2"/><path d="M18 18L32 4" stroke="#0d1a40" stroke-width="2.5"/><path d="M28 4h4v4" stroke="#0d1a40" stroke-width="2.5" fill="none"/>',
};
const TRAIN_EFFECT = {
  piernas: (l) => `Camina ${(1.07 ** l).toFixed(2)}x`,
  manos: (l) => `Trabaja ${(1.07 ** l).toFixed(2)}x`,
  cabeza: (l) => `Dudas ${Math.round((1 - 0.75 ** l) * 100)}% menos`,
  foco: (l) => `Errores ${Math.round((1 - 0.78 ** l) * 100)}% menos`,
};

function upCard(app, key) {
  const s = app.state;
  const a = s.active;
  const u = E.UPGRADES[key];
  const lvl = E.upLevel(a, key);
  const cost = E.upgradeCost(s, key);
  const maxed = lvl >= u.max;
  const [eff, note] = upEffect(s, key, lvl);
  return h('div.up-card', {},
    h('div.up-art', { style: { background: UP_BG[key] } }, h('img.up3d', { src: upgradeShot(key), alt: '' }), h('b', {}, `Nivel ${lvl}/${u.max}`)),
    h('div.up-body', {},
      h('h3', {}, u.n),
      h('p.muted', {}, u.desc),
      h('div.pips', {}, Array.from({ length: u.max }, (_, i) => h(`span${i < lvl ? '.on' : ''}`))),
      h('div.up-eff', {}, h('b', {}, eff), h('small', {}, note)),
      h('div.grow'),
      h(`button.up-buy${maxed ? '.max' : ''}`, { disabled: maxed || s.capital < cost, onclick: () => { E.buyUpgrade(s, key); app.refresh(); } },
        maxed ? 'AL MÁXIMO ★' : `INSTALAR · ${money(cost)}`)));
}

function trainCard(app, bot) {
  const s = app.state;
  ensureTraining(s.crew);
  const spent = Object.keys(TRAINING).reduce((t, k) => t + trainLevel(bot, k), 0);
  return h('div.tr-card', { style: { '--c': bot.color } },
    h('div.tr-who', {},
      h('img.tr-face', { src: crewShot(bot, 220, 300), width: 110, height: 150, alt: '' }),
      h('b', {}, bot.name), h('small', {}, `${RANKS[bot.tier]} · ${spent}/20 entrenamientos`)),
    h('div.tr-rows', {}, Object.entries(TRAINING).map(([key, t]) => {
      const lvl = trainLevel(bot, key);
      const maxed = lvl >= t.max;
      const cost = trainCost(bot, key);
      return h('div.tr-row', {},
        h('span.tr-ico', { html: `<svg viewBox="0 0 36 36" width="40" height="40">${TRAIN_ICON[key]}</svg>` }),
        h('div.tr-info', {},
          h('b', {}, t.n),
          h('small.muted', {}, t.desc),
          h('div.tr-line', {}, h('div.pips', {}, Array.from({ length: t.max }, (_, i) => h(`span${i < lvl ? '.on' : ''}`))),
            h('small.tr-eff', {}, maxed ? TRAIN_EFFECT[key](lvl) : `${TRAIN_EFFECT[key](lvl)} → ${TRAIN_EFFECT[key](lvl + 1).replace(/^\S+ /, '')}`))),
        h(`button.tr-buy${maxed ? '.max' : ''}`, {
          disabled: maxed || s.capital < cost,
          onclick: () => { try { E.trainBot(s, bot.id, key); } catch (e) { return; } app.refresh(); },
        }, maxed ? '★ MÁX' : [h('span', {}, 'ENTRENAR'), h('small', {}, money(cost))]));
    })));
}

function mejoras(app, params = {}) {
  const s = app.state;
  const sub = params.sub === 'fonda' ? 'fonda' : 'cuadrilla';
  const fondaKeys = Object.keys(E.UPGRADES).filter((k) => k !== 'capacitacion');
  const tabs = h('div.up-tabs', {},
    [['cuadrilla', 'Cuadrilla', 'Entrena a cada cocinero'], ['fonda', 'Fonda', 'Equipo y local']].map(([id, n, d]) =>
      h(`button.up-tab${sub === id ? '.on' : ''}`, { onclick: () => app.go('office', { tab: 'mejoras', sub: id }) }, h('b', {}, n), h('small', {}, d))));
  const body = sub === 'cuadrilla'
    ? (s.crew.length % 2 // con 3 cocineros, la capacitación ocupa el hueco de la cuadrícula de 2×2
      ? h('div.tr-wrap.many', {}, h('div.tr-grid', {}, s.crew.map((b) => trainCard(app, b)), h('div.tr-teamcell', {}, h('h2.tr-team', {}, 'Para toda la cuadrilla'), upCard(app, 'capacitacion'))))
      : h(`div.tr-wrap${s.crew.length > 2 ? '.many' : ''}`, {},
        h('div.tr-grid', {}, s.crew.map((b) => trainCard(app, b))),
        h('h2.tr-team', {}, 'Para toda la cuadrilla'),
        h('div.up-grid', {}, upCard(app, 'capacitacion'))))
    : h('div.up-grid.up-fonda', {}, fondaKeys.map((k) => upCard(app, k)));
  return h('div.sec', {},
    secHead('mejoras', 'Cocina', 'Mejoras', chip(sub === 'cuadrilla' ? 'Lo entrenado se queda con ellos en todas tus fondas' : `${fondaKeys.length} mejoras reales, sin multiplicadores mágicos`, 'line')),
    tabs, body);
}
