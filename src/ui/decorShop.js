// Tienda de decoración: compras adornos con dinero del juego y eliges dónde van en la fonda (se ven en el lobby).
import { h } from './dom.js';
import { secHead, chip } from './sections.js';
import { decorShot } from './office3d.js';
import * as E from '../core/economy.js';
import { money } from '../core/rng.js';
import { DECOR, DECOR_SLOTS, DECOR_STYLES, ensureDecor, placeDecor, removeDecor, slotOf, styleOwned, decorBonus, BONUS_LABEL } from '../core/decor.js';

const KIND = { pared: 'Pared', piso: 'Esquina', calle: 'Banqueta' };
const SHORT = { 'pared-a': 'Junto a mesas', 'pared-b': 'Junto a cocina', 'piso-a': 'Izquierda', 'piso-b': 'Derecha', 'calle-a': 'Izquierda', 'calle-b': 'Derecha' };
const bonusText = (b) => Object.entries(b).map(([k, v]) => BONUS_LABEL[k](v)).join(' · ');

function fail(e) {
  const box = document.querySelector('.dec-msg');
  if (box) { box.textContent = e.message; box.classList.add('on'); setTimeout(() => box.classList.remove('on'), 2600); }
}

export function decoracion(app) {
  const s = app.state;
  const d = ensureDecor(s);
  const act = (f) => () => { try { f(); app.refresh(); } catch (e) { fail(e); } };
  const cards = Object.entries(DECOR).map(([id, it]) => {
    const owned = d.owned.includes(id), at = owned ? slotOf(s, id) : null;
    const slots = Object.keys(DECOR_SLOTS).filter((k) => DECOR_SLOTS[k].kind === it.kind);
    return h(`div.dec-card${owned ? '.owned' : ''}${at ? '.placed' : ''}`, {},
      h('span.dec-kind', {}, KIND[it.kind]),
      h('img.dec-img', { src: decorShot(id, 200, 150), alt: '' }),
      h('b', {}, it.n),
      h('small.dec-bonus', { title: it.desc }, bonusText(it.bonus)),
      owned
        ? h('div.dec-slots', {},
          slots.map((k) => h(`button.dec-slot${at === k ? '.on' : ''}`, { title: DECOR_SLOTS[k].n, onclick: act(() => (at === k ? removeDecor(s, id) : placeDecor(s, id, k))) },
            at === k ? `✓ ${SHORT[k]}` : SHORT[k] + (d.placed[k] ? ' ⇄' : ''))))
        : h('button.chunky.verde.dec-buy', { disabled: s.capital < it.cost, title: it.desc, onclick: act(() => E.buyDecor(s, id)) }, `Comprar · ${money(it.cost)}`));
  });
  const styles = Object.entries(DECOR_STYLES).map(([g, grp]) => h('div.dec-style', {},
    h('small.lbl', {}, grp.n),
    h('div.dec-sw', {}, Object.entries(grp.options).map(([k, o]) => {
      const own = styleOwned(s, g, k), on = d.style[g] === k;
      const sw = o.colors ? h('span.sw-multi', {}, o.colors.map((c) => h('i', { style: { background: c } }))) : h('span.sw-one', { style: { background: o.color } });
      return h(`button.dec-opt${on ? '.on' : ''}`, { disabled: !own && s.capital < o.cost, onclick: act(() => E.setDecorStyle(s, g, k)) },
        sw, h('b', {}, o.n), h('small', {}, on ? 'Puesto' : own ? 'Tuyo' : money(o.cost)));
    }))));
  const bonus = ['demanda', 'propinas', 'reputacion', 'animo'].map((k) => [k, decorBonus(s, k)]).filter(([, v]) => v);
  const used = Object.keys(d.placed).length;
  const side = h('aside.panel.dec-side', {},
    h('h2', {}, 'Tu fonda'),
    h('div.dec-map', {}, Object.entries(DECOR_SLOTS).map(([k, sl]) => h(`div.dec-cell${d.placed[k] ? '.full' : ''}`, {},
      h('small', {}, sl.n), h('b', {}, d.placed[k] ? DECOR[d.placed[k]].n : 'Libre')))),
    h('small.lbl', {}, 'Bonos activos'),
    h('div.dec-bon', {}, bonus.length ? bonus.map(([k, v]) => h('span.chip.line', {}, BONUS_LABEL[k](v))) : h('small.muted', {}, 'Coloca un adorno para activar su bono.')),
    styles,
    h('div.dec-msg'));
  return h('div.dec', {},
    secHead('decoracion', 'Cocina', 'Decoración', chip(`${used}/6 lugares ocupados`, 'line')),
    h('div.dec-wrap', {}, h('div.dec-grid', {}, cards), side));
}
