// Marco de la oficina: menú lateral con secciones y barra de recursos tipo videojuego.
import { h } from './dom.js';
import { crewSvg } from './chefArt.js';
import { icon } from './icons.js';
import * as E from '../core/economy.js';
import { money } from '../core/rng.js';
import { soundToggles } from './audio.js';
import { regionIngredients } from '../data/regions.js';
import { hubShot } from './office3d.js';

export const SECTIONS = [
  { group: 'Negocio', items: [['abasto', 'Abastecimiento'], ['inventario', 'Inventario']] },
  { group: 'Cocina', items: [['cartas', 'Cartas'], ['mejoras', 'Mejoras'], ['cuadrilla', 'Cuadrilla'], ['decoracion', 'Decoración'], ['chef', 'Mi chef']] },
  { group: 'Expansión', items: [['red', 'Sucursales'], ['analitica', 'Analítica']] },
  { group: 'Tú', items: [['perfil', 'Mi perfil']] },
];

// Avisos pequeños junto a cada sección (insumos bajos, analítica bloqueada…).
function badges(s) {
  const a = s.active;
  const out = {};
  if (a) {
    const needs = E.forecastNeeds(s);
    const low = regionIngredients(E.region(s)).filter((i) => (a.inventory[i] || 0) < needs[i] * 0.3).length;
    if (low) out.inventario = [String(low), 'bad'];
  }
  if (!E.biUnlocked(s)) out.analitica = ['BLOQ', 'lock'];
  return out;
}

export function sidebar(app, current) {
  const s = app.state;
  const tags = badges(s);
  return h('nav.sidenav', {},
    h('div.side-logo', {}, 'MEXCLA'),
    h('button.side-home', { onclick: () => app.go('office', { tab: 'operacion' }) },
      hubShot('__all') ? h('img', { src: hubShot('__all'), alt: '' }) : h('span.side-home-ph'),
      h('span', {}, h('b', {}, 'La fonda'), h('small', {}, 'Volver al lobby'))),
    SECTIONS.map((g) => [
      h('div.side-group', {}, g.group),
      g.items.map(([id, n]) => {
        const locked = tags[id]?.[1] === 'lock';
        return h(`button.item${id === current ? '.activo' : ''}${locked ? '.locked' : ''}`, { onclick: () => app.go('office', { tab: id }) },
          icon(id), h('span.grow', {}, n), tags[id] ? h(`span.ntag.${tags[id][1]}`, {}, tags[id][0]) : null);
      }),
    ]),
    h('div.grow'),
    h('button.item', { onclick: () => app.go('map') }, icon('mapa'), h('span.grow', {}, 'Mapa de México')),
    h('button.item.small-item', { onclick: () => app.go('title') }, h('span.grow', {}, 'Menú principal')),
  );
}

export function hud(app) {
  const s = app.state;
  const a = s.active;
  const reg = a ? E.region(s) : null;
  const pill = (sym, cls, value, title) => h('div.pill-res', { title }, h(`span.sym.${cls}`, {}, sym), h('b', {}, value));
  return h('header.hud-bar', {},
    h('div.pill-res.level', { title: 'Nivel: cada fiesta de fin de mes completada sube un nivel' },
      h('span.lvl', {}, s.level),
      h('div', {},
        h('b', {}, reg ? reg.n : 'Sin sucursal', E.isTutorial(s) ? h('span.muted', {}, ' · asistido') : null),
        a ? h('div.xp', { title: `Avance del mes: día ${a.day} de ${E.DAYS}` }, h('i', { style: { width: `${(a.day / E.DAYS) * 100}%` } })) : null)),
    h('div.grow'),
    pill('$', 'oro', money(s.capital), 'Capital'),
    a ? pill('★', 'rosa', Math.round(a.rep), 'Reputación (0–100)') : null,
    s.loan
      ? pill('!', 'rojo', `${money(s.loan.remaining)} · ${'●'.repeat(s.strikes)}${'○'.repeat(E.MAX_STRIKES - s.strikes)}`, 'Deuda y strikes')
      : pill('✓', 'verde', 'Sin deuda', 'Deuda'),
    soundToggles(true),
  );
}

// Globo de diálogo de un cocinero (avatar + texto). alert=true lo pinta de rojo.
export function cookTip(cook, text, alert = false) {
  return h(`div.cook-tip${alert ? '.alert' : ''}`, {},
    h('span.avatar.face', { style: { background: cook.color }, html: crewSvg(cook, 96) }),
    h('div.tip-bubble', {}, h('b', { style: { color: cook.color } }, `${cook.name}: `), text));
}
