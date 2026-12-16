// Evaluación del servicio, calificación de bots, liquidación mensual, cierre de año y quiebra.
import { h } from './dom.js';
import { hud, cookTip } from './shell.js';
import { cookSvg } from './art.js';
import * as E from '../core/economy.js';
import { money } from '../core/rng.js';
import { INGREDIENTS } from '../data/ingredients.js';
import { MONTHS, REGION_BY_ID } from '../data/regions.js';
import { TIERS, RANKS, applyRating } from '../core/crew.js';

const page = (app, ...content) => h('div.page', {},
  h('div.page-top', {}, h('div.side-logo.inline', {}, 'MEXCLA'), hud(app),
    h('button.chunky.menu', { onclick: () => app.go('title') }, 'MENÚ')),
  h('div.screen', {}, h('div.page-body', {}, content)));

const SVG = (inner, s = 30) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#0d1a40" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const EV_ICONS = {
  ok: SVG('<circle cx="12" cy="12" r="9" fill="#2fa84f"/><path d="M7.5 12.5l3 3 6-6.5" stroke="#fff" stroke-width="2.6"/>'),
  no: SVG('<circle cx="12" cy="12" r="9" fill="#d62839"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke="#fff" stroke-width="2.6"/>'),
  coin: SVG('<circle cx="12" cy="12" r="9" fill="#f2c14e"/><path d="M14.5 9c-1-1.2-5-1.2-5 .9s5 1.3 5 3.3c0 2.1-4 2.1-5 .9M12 6.5v1.3M12 16.2v1.3"/>'),
  bote: SVG('<path d="M5 7h14l-1.5 13h-11z" fill="#9aa3bd"/><path d="M3.5 7h17M9 7V4.5h6V7M9.5 10.5l.5 6.5M14.5 10.5l-.5 6.5"/>'),
};
const STAR = (on) => `<svg width="64" height="64" viewBox="0 0 24 24" stroke="#0d1a40" stroke-width="1.6" stroke-linejoin="round"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill="${on ? '#f2c14e' : '#e3e7f3'}"/>${on ? '<path d="M9 7.5l1-2" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>' : ''}</svg>`;
const SKIN = { 0: '#c98a5c', 1: '#a8704a' };

export function evaluationScreen(app) {
  const s = app.state;
  const last = app.lastService;
  if (!last || !s.active) { setTimeout(() => app.go(s.active ? 'office' : 'map', { tab: 'operacion' })); return h('div'); }
  const { res, replay } = last;
  const sunday = res.kind === 'domingo';
  const ratings = Object.fromEntries(res.bots.map((b) => [b.id, suggestRating(b)]));
  const total = res.served + res.cancelled;
  const ratio = total ? res.served / total : 0;
  const stars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : res.served ? 1 : 0;
  const verdict = ['La cocina no sacó ni una mesa', 'Servicio apretado', '¡Buen servicio!', '¡Servicio de lujo!'][stars];

  const say = (r) => (r >= 8 ? '¡Gracias, jefe! Así da gusto cocinar.' : r <= 3 ? 'Ay… prometo hacerlo mejor la próxima.' : r >= 6 ? 'Va, le seguimos echando ganas.' : 'Entendido, jefe. A corregir.');
  const botCards = res.bots.map((b, idx) => {
    const def = s.crew.find((c) => c.id === b.id);
    const sug = ratings[b.id];
    const row = h('div.rate-row', {});
    const tip = h('div', {});
    const paint = () => {
      row.innerHTML = '';
      for (let v = 1; v <= 10; v++) {
        row.append(h(`button.rate${v <= ratings[b.id] ? '.on' : ''}${v === sug ? '.sug' : ''}`, {
          title: v === sug ? 'Sugerido' : '', onclick: () => { ratings[b.id] = v; paint(); },
        }, v));
      }
      tip.innerHTML = '';
      tip.append(cookTip(def, say(ratings[b.id]), ratings[b.id] <= 3));
    };
    paint();
    const stat = (label, v, tone = '') => h('div.ev-stat', {}, h(`b${tone ? '.' + tone : ''}`, {}, v), h('small', {}, label));
    return h('div.ev-crew', {},
      h('div.ev-stage', { style: { background: idx ? '#dceaff' : '#ffe0ef' } },
        h('span.lvl-pill', { style: { background: def.color } }, `Nv ${def.tier} ${'★'.repeat(def.tier)}`),
        h('span', { html: cookSvg(def.color, SKIN[idx] || '#c98a5c', 104) }),
        h('b', {}, b.name), h('small', { style: { color: def.color } }, RANKS[def.tier])),
      h('div.ev-body', {},
        h('div.ev-stats', {},
          stat('Tareas', b.tasksDone), stat('Entregas', b.deliveries), stat('Errores', b.mistakes, b.mistakes ? 'bad' : ''), stat('Ocioso', `${b.idle}s`, b.idle > 200 ? 'warn' : '')),
        h('small.muted', {}, `Derrames ${b.spills} · Quemados ${b.burns} · ${b.decisions.length} decisiones tomadas`),
        h('div.rate-head', {}, h('b', {}, 'Tu calificación'), h('small.muted', {}, `Sugerido: ${sug}`)),
        row, tip));
  });

  const apply = () => {
    const notes = [];
    for (const b of res.bots) {
      const def = s.crew.find((c) => c.id === b.id);
      const r = applyRating(def, ratings[b.id], b, 1.1 ** E.upLevel(s.active, 'capacitacion') * (sunday ? E.SUNDAY_XP : 1));
      notes.push(`${def.name}: +${r.gained} XP${r.promoted ? ` · ¡asciende a ${TIERS[def.tier].n}!` : ''}`);
    }
    E.news(s, `Calificaciones aplicadas. ${notes.join(' · ')}`, 'good');
    app.lastService = null;
    app.go(replay || sunday ? 'office' : 'monthEnd', { tab: 'operacion' });
  };

  const tile = (ic, label, value, tone = '') => h('div.ev-tile', {}, h('span.hico', { html: EV_ICONS[ic] }), h('div', {}, h(`b${tone ? '.' + tone : ''}`, {}, value), h('small', {}, label)));
  return page(app,
    h('div.ev-hero', {},
      h('div.ev-stars', {}, [0, 1, 2].map((i) => h(`span.ev-star${i < stars ? '.on' : ''}`, { html: STAR(i < stars), style: { animationDelay: `${i * 0.18}s` } }))),
      h('div', {},
        h('small', {}, replay ? `Repetición correctiva · ${MONTHS[replay - 1]}` : `Evaluación · ${sunday ? 'Domingo de servicio' : E.festiveName(s)}`),
        h('h1', {}, verdict),
        h('p.muted', {}, total ? `Sacaste ${res.served} de ${total} mesas (${Math.round(ratio * 100)}%).` : 'No llegaron comandas.'))),
    h('div.ev-tiles', {},
      tile('ok', 'Mesas servidas', res.served, res.served ? 'good' : ''), tile('no', 'Comandas canceladas', res.cancelled, res.cancelled ? 'bad' : ''),
      tile('coin', 'Ingreso + propinas', money(res.revenue + res.tips)), tile('bote', 'Merma en cocina', money(res.mermaValue), res.mermaValue ? 'warn' : ''),
      tile('coin', `Ganancia del día (insumos −${money(res.cogs)})`, money(res.revenue + res.tips - res.cogs - res.mermaValue), res.revenue + res.tips - res.cogs - res.mermaValue >= 0 ? 'good' : 'bad')),
    res.stockouts.length ? h('div.banner.bad', {}, `Desabasto durante el turno: ${res.stockouts.map((i) => INGREDIENTS[i].n).join(', ')}.`) : null,
    h('section.panel', {},
      h('div.panel-head', {}, h('h2', {}, 'Califica a tu cuadrilla'), h('small', {}, 'Lo que califiques es lo que aprenden')),
      h('p.muted', { style: { margin: '0 0 10px' } }, 'Una nota alta refuerza las decisiones que tomaron hoy; una baja las castiga y reajusta sus instintos. Te sugerimos un valor según su desempeño, pero la decisión es tuya.'),
      h('div.ev-crews', {}, botCards)),
    h('button.big-go.rosa.ev-go', { onclick: apply }, h('span.play'), h('span', {}, h('b', {}, 'APLICAR CALIFICACIONES'), h('small', {}, replay || sunday ? `Volver a la oficina${sunday ? ' · los domingos dan media experiencia' : ''}` : 'Ver la liquidación del mes'))),
  );
}

function suggestRating(b) {
  const v = 5 + Math.min(4, b.tasksDone / 6) - b.mistakes * 1.2 - Math.max(0, b.idle - 200) / 80;
  return Math.max(1, Math.min(10, Math.round(v)));
}

function mini(label, value, tone = '') {
  return h('div.kpi', {}, h('small', {}, label), h(`b${tone ? '.' + tone : ''}`, { style: { fontSize: '18px' } }, value));
}

export function monthEndScreen(app) {
  const s = app.state;
  if (!s.active) { setTimeout(() => app.go('map')); return h('div'); }
  const a = s.active;
  const sum = E.monthSummary(s);
  const line = (label, v, cls = '') => h(`tr${cls ? '.' + cls : ''}`, {}, h('td', {}, label), h(`td.num${v < 0 ? '.bad' : ''}`, {}, money(v)));
  return page(app,
    h('h1', {}, `Liquidación mensual · ${MONTHS[a.month - 1]}`),
    h('div.grid2', {},
      h('div.card', {},
        h('h3', {}, 'Estado de resultados (P&L)'),
        h('table.pl', {},
          line('Ventas de días ordinarios', sum.ventas),
          line('Ventas del día de servicio', sum.servicio),
          line('Propinas', sum.propinas),
          line('Costo de insumos vendidos', -sum.cogs),
          line('Merma (bodega y cocina)', -sum.merma),
          line('Renta del inmueble', -sum.renta),
          sum.subsidio ? line('Subsidio de fase asistida', sum.subsidio) : null,
          line('Nómina de la cuadrilla', -sum.nomina),
          sum.intereses ? line('Intereses', -sum.intereses) : null,
          line('Utilidad operativa', sum.operativa, 'total'))),
      h('div.card', {},
        h('h3', {}, 'Flujo de caja del mes'),
        h('table.pl', {},
          line('Ingresos', sum.ingresos),
          line('Compras de insumos', -sum.compras),
          line('Mejoras', -sum.mejoras),
          sum.dividendos ? line('Dividendos de la red', sum.dividendos) : null,
          sum.prestamos ? line('Préstamos (neto)', sum.prestamos) : null,
          line('Capital actual', s.capital, 'total')),
        h('p', {}, `Platillos vendidos: ${sum.vendidos} · Perdidos por desabasto: ${sum.perdidos}`),
        h('p', {}, `Margen bruto: ${Math.round(sum.margenBruto * 100)}% · Reputación: ${Math.round(a.rep)}/100`))),
    h('div.banner.info', {}, 'Un menú balanceado (margen ≥ 40% en todos los platillos) y sin desabasto crece +5% al mes hasta un +30% orgánico.'),
    h('div.row', {}, h('button.big.verde', {
      onclick: () => {
        const r = E.closeMonth(s);
        E.news(s, `Cierre de ${MONTHS[(a.month + 10) % 12]}: utilidad operativa ${money(r.sum.operativa)}${r.balanced ? ' · menú balanceado, la demanda crece' : ''}.`, r.sum.operativa >= 0 ? 'good' : 'bad');
        if (s.yearComplete) app.go('yearEnd'); else app.go('office', { tab: 'operacion' });
      },
    }, a.month === 12 ? 'Cerrar el año fiscal' : `Cerrar el mes e iniciar ${MONTHS[a.month % 12]}`)),
  );
}

export function yearEndScreen(app) {
  const s = app.state;
  const b = [...s.branches].sort((x, y) => (y.completedAt || 0) - (x.completedAt || 0))[0];
  const reg = REGION_BY_ID[b.regionId];
  const total = b.profits.reduce((x, y) => x + y, 0);
  return page(app,
    h('h1', {}, `🎉 ¡Completaste el año en ${reg.n}!`),
    h('div.grid3', {},
      mini('Utilidad operativa del año', money(total), total >= 0 ? 'good' : 'bad'),
      mini('Reputación final', `${Math.round(b.rep)}/100`),
      mini('Residual con gerente', `${money(b.residual)}/mes`, 'good')),
    h('div.card', {},
      h('h3', {}, 'Transición corporativa'),
      h('p', {}, 'La sucursal pasa a régimen pasivo con un gerente operativo. Genera ingresos residuales proporcionales a las optimizaciones que lograste: margen, reputación y disciplina de abasto.'),
      h('p.muted', {}, 'Las dos últimas sucursales concluidas quedan en monitoreo cercano y pueden mandarte alertas; las anteriores se automatizan y reportan dividendos cada 3 semanas.')),
    h('div.row', {}, h('button.big.rosa', { onclick: () => app.go('map') }, 'Elegir la siguiente plaza')),
  );
}

export function bankruptScreen(app) {
  const s = app.state;
  app.clearSave();
  return h('div.screen.title-screen', {},
    h('div.logo-big', { style: { color: '#d62839' } }, 'Quiebra'),
    h('p.tag', {}, `Acumulaste ${E.MAX_STRIKES} pagarés vencidos y se canceló tu licencia comercial. Operaste ${s.branches.length} sucursal(es) y llegaste al nivel ${s.level}.`),
    h('button.big.rosa', { onclick: () => { app.state = null; app.go('title'); } }, 'Volver a empezar'));
}
