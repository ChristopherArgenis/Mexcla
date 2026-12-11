// Evaluación del servicio, calificación de bots, liquidación mensual, cierre de año y quiebra.
import { h } from './dom.js';
import { topbar } from './topbar.js';
import * as E from '../core/economy.js';
import { money } from '../core/rng.js';
import { INGREDIENTS } from '../data/ingredients.js';
import { MONTHS, REGION_BY_ID } from '../data/regions.js';
import { TIERS, applyRating } from '../core/crew.js';

const page = (app, ...content) => h('div', { style: { display: 'flex', flexDirection: 'column', height: '100%' } },
  topbar(app), h('div.screen', {}, h('div', { style: { maxWidth: '980px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '14px' } }, content)));

export function evaluationScreen(app) {
  const s = app.state;
  const last = app.lastService;
  if (!last || !s.active) { setTimeout(() => app.go(s.active ? 'office' : 'map', { tab: 'operacion' })); return h('div'); }
  const { res, replay } = last;
  const ratings = Object.fromEntries(res.bots.map((b) => [b.id, suggestRating(b)]));

  const botCards = res.bots.map((b) => {
    const def = s.crew.find((c) => c.id === b.id);
    const out = h('b', {}, ratings[b.id]);
    return h('div.kpi', {},
      h('div.row', {}, h('span.dot', { style: { background: def.color } }), h('b', { style: { fontSize: '18px' } }, b.name),
        h('span.pill.rosa', {}, `Nivel ${def.tier}: ${TIERS[def.tier].n}`)),
      h('div.grid4', { style: { margin: '8px 0' } },
        mini('Tareas', b.tasksDone), mini('Entregas', b.deliveries), mini('Errores', b.mistakes, b.mistakes ? 'bad' : ''), mini('Tiempo ocioso', `${b.idle}s`)),
      h('div.muted', { style: { fontSize: '12px' } }, `Derrames: ${b.spills} · Quemados: ${b.burns} · Decisiones tomadas: ${b.decisions.length}`),
      h('div.slider-row', { style: { marginTop: '8px' } },
        h('span', {}, 'Calificación del chef'),
        h('input', { type: 'range', min: 1, max: 10, value: ratings[b.id], oninput: (e) => { ratings[b.id] = +e.target.value; out.textContent = e.target.value; } }),
        out));
  });

  const apply = () => {
    const notes = [];
    for (const b of res.bots) {
      const def = s.crew.find((c) => c.id === b.id);
      const r = applyRating(def, ratings[b.id], b, 1.1 ** E.upLevel(s.active, 'capacitacion'));
      notes.push(`${def.name}: +${r.gained} XP${r.promoted ? ` · ¡asciende a ${TIERS[def.tier].n}!` : ''}`);
    }
    E.news(s, `Calificaciones aplicadas. ${notes.join(' · ')}`, 'good');
    app.lastService = null;
    app.go(replay ? 'office' : 'monthEnd', { tab: 'operacion' });
  };

  return page(app,
    h('h1', {}, replay ? `Repetición correctiva · ${MONTHS[replay - 1]}` : `Evaluación del servicio · ${E.festiveName(s)}`),
    h('div.grid4', {},
      mini('Mesas servidas', res.served, 'good'), mini('Comandas canceladas', res.cancelled, res.cancelled ? 'bad' : ''),
      mini('Ingreso + propinas', money(res.revenue + res.tips)), mini('Merma en cocina', money(res.mermaValue), res.mermaValue ? 'warn' : '')),
    res.stockouts.length ? h('div.banner.bad', {}, `Desabasto durante el turno: ${res.stockouts.map((i) => INGREDIENTS[i].n).join(', ')}.`) : null,
    h('div.card', {},
      h('h2', {}, 'Función de recompensa: califica a tu cuadrilla'),
      h('p.muted', {}, 'Las calificaciones altas refuerzan las cadenas de acción que eligieron; las bajas castigan decisiones subóptimas y reponderan sus pesos. Te sugerimos un valor según su desempeño, pero la decisión es tuya.'),
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } }, botCards),
      h('div.row', { style: { marginTop: '12px' } }, h('button.big.rosa', { onclick: apply }, 'Aplicar calificaciones'))),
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
    h('div.banner.info', {}, 'Un menú balanceado (margen ≥ 40% en todos los platillos) y sin desabasto crece +10% al mes hasta un +30% orgánico.'),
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
