// Sección "Mi chef": vestuario, tono de piel y cabello del chef que manejas en la cocina.
import { h } from './dom.js';
import { secHead, chip } from './sections.js';
import { chefSvg } from './chefArt.js';
import { chefStage, chefShot } from './look3d.js';
import { money } from '../core/rng.js';
import { OUTFITS, OUTFIT_BY_ID, SKINS, SKIN_NAMES, HAIRS, HAIR_NAMES, ensureLook, outfitStatus, buyOutfit, wearOutfit } from '../data/outfits.js';

const GROUPS = [['temporada', '🎄 Edición navideña', 'Gratis · sólo del 25 de diciembre al 1 de enero'], ['tipico', 'Trajes típicos', 'Se ganan abriendo fonda en su estado'], ['formal', 'De cocina y de gala', 'Se compran o se ganan con reputación']];

export function miChef(app) {
  const s = app.state;
  const look = ensureLook(s);
  const owned = OUTFITS.filter((o) => outfitStatus(s, o.id).ok).length;
  const set = (k, v) => { look[k] = v; app.save(); app.refresh(); };

  const swatches = (label, table, names, key) => h('div.look-row', {},
    h('small.lbl', {}, label),
    h('div.look-sw', {}, Object.entries(table).map(([id, col]) => h(`button.sw${look[key] === id ? '.on' : ''}`, {
      title: names[id], style: { background: Array.isArray(col) ? col[0] : col }, onclick: () => set(key, id),
    }))),
    h('small.muted', {}, names[look[key]]));

  const card = (o) => {
    const st = outfitStatus(s, o.id);
    const on = look.outfit === o.id;
    const art = h('span.ward-art', {}, h('img', { src: chefShot({ ...look, outfit: o.id }), width: 100, height: 142, alt: '' }));
    let action;
    if (on) action = h('button.ward-btn.on', { disabled: true }, 'PUESTO ✓');
    else if (st.ok) action = h('button.ward-btn', { onclick: () => { wearOutfit(s, o.id); app.save(); app.refresh(); } }, 'PONÉRMELO');
    else if (st.price) action = h('button.ward-btn.buy', { disabled: !st.canBuy, onclick: () => { if (buyOutfit(s, o.id)) { wearOutfit(s, o.id); app.save(); app.refresh(); } } }, `COMPRAR · ${money(st.price)}`);
    else action = h('button.ward-btn', { disabled: true }, 'BLOQUEADO');
    return h(`div.ward-card${on ? '.on' : ''}${st.ok ? '' : '.locked'}`, { title: st.why || '' },
      h('div.ward-stage', {}, art, st.ok ? null : h('span.ward-lock', {}, '🔒 ', st.lock)),
      h('b', {}, o.n),
      h('small.muted', {}, st.ok ? (o.tag || (o.region ? 'Ganado' : 'Tuyo')) : st.why),
      action);
  };

  const preview = h('section.panel.look-panel', {},
    h('div.look-stage', {}, chefStage(look), h('small.look-hint', {}, '↔ Arrastra para girarlo')),
    h('div.look-name', {}, h('b', {}, OUTFIT_BY_ID[look.outfit].n), h('small.muted', {}, 'Así sales a la cocina')),
    swatches('Tono de piel', SKINS, SKIN_NAMES, 'skin'),
    swatches('Cabello', HAIRS, HAIR_NAMES, 'hair'));

  return h('div.sec', {},
    secHead('chef', 'Cocina', 'Mi chef', chip(`${owned} de ${OUTFITS.length} atuendos`, 'line')),
    h('div.look-grid', {},
      preview,
      h('div.ward', {}, GROUPS.map(([g, title, note]) => h('section.panel', {},
        h('div.row-between', {}, h('h2', {}, title), h('small.muted', {}, note)),
        h('div.ward-grid', {}, OUTFITS.filter((o) => o.group === g).map(card)))))));
}
