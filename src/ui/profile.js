// Mi perfil: quién eres, tu carrera y tus trofeos. Se abre desde la oficina y desde la pausa del nivel.
// Los trofeos son sólo un recuerdo: no dan ninguna ventaja en el juego.
import { h, modal } from './dom.js';
import { secHead, chip } from './sections.js';
import { chefSvg } from './chefArt.js';
import { TROPHIES } from '../core/trophies.js';
import { money } from '../core/rng.js';
import { MONTHS } from '../data/regions.js';

const TROPHY_ART = {
  sol: '<circle cx="24" cy="24" r="9" fill="#f2c14e"/><path d="M24 6v6M24 36v6M6 24h6M36 24h6M11 11l4 4M33 33l4 4M37 11l-4 4M15 33l-4 4" stroke="#f28c28" stroke-width="3.5" stroke-linecap="round"/>',
  moneda: '<circle cx="24" cy="24" r="15" fill="#f2c14e" stroke="#b07d00" stroke-width="3"/><path d="M28 18c-1-2-3-2.5-4.5-2.5-3 0-4.5 1.6-4.5 3.5 0 4.8 9.5 2.7 9.5 8 0 2-1.8 3.5-5 3.5-2 0-4-1-5-2.6M24 13v3M24 31v4" stroke="#7a5200" stroke-width="2.6" fill="none" stroke-linecap="round"/>',
  cohete: '<path d="M24 6c6 5 8 12 7 20l-7 6-7-6c-1-8 1-15 7-20z" fill="#e4007c"/><circle cx="24" cy="19" r="3.5" fill="#fff"/><path d="M17 26l-5 6 6-1M31 26l5 6-6-1" fill="#1fb5c9"/><path d="M21 34l3 8 3-8" fill="#f28c28"/>',
  corona: '<path d="M8 34l3-18 8 8 5-12 5 12 8-8 3 18z" fill="#f2c14e" stroke="#b07d00" stroke-width="2.5" stroke-linejoin="round"/><rect x="8" y="34" width="32" height="5" rx="2" fill="#e4007c"/>',
  gorro: '<path d="M14 30c-6 0-8-9-1-10 0-7 9-9 11-4 2-5 11-3 11 4 7 1 5 10-1 10z" fill="#fff" stroke="#0d1a40" stroke-width="2.5"/><rect x="15" y="30" width="18" height="8" fill="#fff" stroke="#0d1a40" stroke-width="2.5"/><path d="M24 20l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill="#f2c14e"/>',
  candado: '<rect x="12" y="21" width="24" height="18" rx="4" fill="#2fa84f"/><path d="M17 21v-5a7 7 0 0 1 14 0v5" stroke="#1f7a3a" stroke-width="4" fill="none"/><path d="M19 30l4 4 7-8" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  tortilla: '<ellipse cx="24" cy="26" rx="17" ry="12" fill="#f3d9a4" stroke="#c9a05a" stroke-width="2.5"/><circle cx="17" cy="24" r="1.8" fill="#c9a05a"/><circle cx="28" cy="29" r="1.6" fill="#c9a05a"/><circle cx="31" cy="22" r="1.4" fill="#c9a05a"/>',
  grafica: '<path d="M8 38h32" stroke="#0d1a40" stroke-width="3"/><path d="M10 32l8-7 6 4 12-14" stroke="#2fa84f" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M30 15h6v6" stroke="#2fa84f" stroke-width="4" fill="none" stroke-linecap="round"/>',
  mapa: '<path d="M7 12l11-4 12 4 11-4v28l-11 4-12-4-11 4z" fill="#7fb2ff" stroke="#0d1a40" stroke-width="2.5" stroke-linejoin="round"/><circle cx="25" cy="22" r="4" fill="#e4007c"/>',
  diamante: '<path d="M10 18l6-8h16l6 8-14 20z" fill="#9fe6ff" stroke="#1d6fb8" stroke-width="2.5" stroke-linejoin="round"/><path d="M10 18h28M16 10l8 28 8-28" stroke="#1d6fb8" stroke-width="2" fill="none"/>',
};
const stars = (n, on) => h('span.tr-stars', {}, Array.from({ length: 5 }, (_, i) => h(`i${i < n ? (on ? '.on' : '.dim') : '.off'}`, {}, '★')));
const when = (at) => { const d = new Date(at); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3).toLowerCase()} ${d.getFullYear()}`; };

export function profileView(app, { inGame = true } = {}) {
  const u = app.session.user();
  const s = app.state;
  if (!u) return h('p.muted', {}, 'Sin jugador.');
  const got = u.trophies || {};
  const st = u.stats || {};
  const isG = u.provider === 'google';
  const earned = TROPHIES.filter((t) => got[t.id]);
  const starTotal = earned.reduce((t, x) => t + x.stars, 0);
  const tile = (label, value) => h('div.pf-stat', {}, h('b', {}, value), h('small', {}, label));
  return h('div.pf', {},
    h('section.panel.pf-card', {},
      h('span.pf-face', { html: chefSvg({ ...(s?.look || {}) }, 150) }),
      h('div.pf-who', {},
        h('small.lbl', {}, 'Jugador'),
        h('h2', {}, u.name),
        isG ? chip(`Cuenta de Google · ${u.email || 'conectada'}`, 'verde') : chip('Sin cuenta · se guarda en este navegador', 'line'),
        h('div.pf-stats', {},
          tile('Servicios jugados', String(st.services || 0)),
          tile('Mesas servidas', String(st.tables || 0)),
          tile('Mejor día', money(st.bestDay || 0)),
          tile('Trofeos', `${earned.length}/${TROPHIES.length}`),
          tile('Estrellas', `${starTotal}★`)),
        inGame ? h('button.sec.small', { onclick: () => app.switchPlayer() }, 'Cambiar de jugador') : null)),
    h('section.panel', {},
      h('div.panel-head', {}, h('h2', {}, 'Trofeos'), h('small', {}, 'Metas muy difíciles. Son un recuerdo: no dan ventajas en el juego.')),
      h('div.trophy-grid', {}, [...TROPHIES].sort((a, b) => (got[b.id] ? 1 : 0) - (got[a.id] ? 1 : 0) || a.stars - b.stars).map((t) => {
        const g = got[t.id];
        return h(`div.trophy${g ? '.got' : ''}`, {},
          h('span.trophy-art', { html: `<svg viewBox="0 0 48 48" width="56" height="56">${TROPHY_ART[t.icon] || ''}</svg>` }),
          h('div.trophy-body', {},
            stars(t.stars, !!g),
            h('b', {}, t.n),
            h('small', {}, t.desc),
            g ? h('small.trophy-when', {}, `Logrado el ${when(g.at)}${g.where ? ` en ${g.where}` : ''}`) : h('small.trophy-lock', {}, 'Por lograr')));
      }))));
}

export function perfil(app) {
  return h('div.sec', {}, secHead('perfil', 'Tú', 'Mi perfil'), profileView(app));
}

// Desde la pausa del nivel: el perfil en una ventana (sin cambiar de jugador a medio servicio).
export function profileModal(app) {
  modal((close) => h('div.pf-modal', {}, profileView(app, { inGame: false }), h('div.row', {}, h('button', { onclick: close }, 'Volver a la pausa'))));
}
