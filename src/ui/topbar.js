import { h } from './dom.js';
import * as E from '../core/economy.js';
import { money } from '../core/rng.js';
import { MONTHS } from '../data/regions.js';

export function topbar(app, extra = []) {
  const s = app.state;
  const a = s.active;
  const reg = a ? E.region(s) : null;
  return h('div.topbar', {},
    h('div.logo', {}, 'Mex', h('span', {}, 'cla')),
    reg ? h('div.stat', {}, h('small', {}, 'Sucursal activa'), h('b', {}, reg.n)) : null,
    a ? h('div.stat', {}, h('small', {}, 'Calendario'), h('b', {}, `${MONTHS[a.month - 1]} · día ${a.day}/${E.DAYS}`)) : null,
    h('div.stat', {}, h('small', {}, 'Capital'), h('b', { style: { color: s.capital < 0 ? '#ff9aa5' : '#fff' } }, money(s.capital))),
    a ? h('div.stat', {}, h('small', {}, 'Reputación'), h('b', {}, `${Math.round(a.rep)}/100`)) : null,
    s.loan ? h('div.stat', {}, h('small', {}, 'Deuda'), h('b', { style: { color: '#ffb4b4' } }, `${money(s.loan.remaining)} · ${money(s.loan.installment)}/mes`)) : null,
    h('div.stat', {}, h('small', {}, 'Strikes'), h('b', {}, '●'.repeat(s.strikes) + '○'.repeat(E.MAX_STRIKES - s.strikes))),
    h('div.stat', {}, h('small', {}, 'Nivel'), h('b', {}, `${s.level}${E.isTutorial(s) ? ' · asistido' : ''}`)),
    h('div.grow'),
    ...extra,
    h('button.small.sec', { style: { background: 'transparent', color: '#fff', borderColor: '#fff8' }, onclick: () => app.go('title') }, 'Menú'),
  );
}
