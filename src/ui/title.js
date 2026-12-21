// Menú de inicio en papel recortado: papel picado, logo de letras recortadas y la fonda con su gente.
import { h, modal } from './dom.js';
import { picado, star, sun } from './intro.js';
import { chefSvg, crewSvg } from './chefArt.js';
import { MAX_PROFILES } from '../core/session.js';
import { cloudAvailable } from '../core/cloud.js';
import { realDishSvg } from './dishes.js';
import { money } from '../core/rng.js';
import { REGION_BY_ID, MONTHS } from '../data/regions.js';

const DURATIONS = [
  { s: 300, n: 'Corto', t: '5 min' },
  { s: 480, n: 'Normal', t: '8 min' },
  { s: 600, n: 'Largo', t: '10 min' },
];
const LETTERS = [['M', '#e4007c'], ['E', '#f2c14e'], ['X', '#2fa84f'], ['C', '#f28c28'], ['L', '#9b5de5'], ['A', '#1fb5c9']];

// La fachada de la fonda, recortada en capas (sin contorno, con sombra de papel).
const facade = () => `<svg viewBox="0 0 560 420" width="560" height="420" class="tt-facade">
  <rect x="30" y="120" width="500" height="300" fill="#fff6e6"/>
  <rect x="30" y="380" width="500" height="40" fill="#c65d3b"/>
  ${Array.from({ length: 10 }, (_, i) => `<path d="M${30 + i * 50} 120h50v34a25 25 0 0 1-50 0z" fill="${i % 2 ? '#fff6e6' : '#e4007c'}"/>`).join('')}
  <rect x="10" y="96" width="540" height="30" fill="#e4007c"/>
  <rect x="120" y="20" width="320" height="70" rx="8" fill="#2fa84f"/>
  <text x="280" y="68" text-anchor="middle" font-family="Lilita One" font-size="34" fill="#fff6e6">FONDA MEXCLA</text>
  <rect x="64" y="200" width="120" height="110" fill="#1fb5c9"/><path d="M64 255h120M124 200v110" stroke="#fff6e6" stroke-width="8"/>
  <rect x="376" y="200" width="120" height="110" fill="#1fb5c9"/><path d="M376 255h120M436 200v110" stroke="#fff6e6" stroke-width="8"/>
  <path d="M220 420V230a60 60 0 0 1 120 0v190z" fill="#1f3c88"/>
  ${[90, 150, 410, 470].map((x) => `<circle cx="${x}" cy="326" r="13" fill="#f28c28"/><path d="M${x - 16} 340h32l-5 22h-22z" fill="#c65d3b"/>`).join('')}
</svg>`;

const describe = (st) => {
  if (!st) return null;
  const a = st.active;
  const where = a ? `${REGION_BY_ID[a.regionId]?.n || a.regionId} · ${MONTHS[(a.month || 1) - 1]}, día ${a.day}` : 'En el mapa';
  return { where, cash: money(st.capital || 0), look: st.look, crew: st.crew };
};
function saveInfo(app) { return app.session.user() && app.hasSave() ? describe(app.load()) : null; }

// Logo de Google (los cuatro colores oficiales, como en cualquier botón "Continuar con Google").
const GOOGLE_G = '<svg width="22" height="22" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';

// ¿Quién va a cocinar? Jugadores de este navegador, entrar con Google o jugar sin cuenta.
function whoPanel(app) {
  const ses = app.session;
  const list = ses.profiles();
  const cloudOn = cloudAvailable();
  let mode = app.cloudPending ? 'cloud-name' : list.length ? 'list' : 'start';
  let chosen = null;
  let busy = false;
  const box = h('div.tt-who');
  const put = (...xs) => box.append(...xs.filter(Boolean));
  const google = () => {
    busy = true; paint();
    app.signInGoogle().catch((e) => { busy = false; app.cloudError = e.message; paint(); });
  };
  const names = (free) => h('div.tt-names', {}, free.map((n) => h(`button.tt-name${chosen === n ? '.on' : ''}`, { onclick: () => { chosen = n; paint(); } }, n)));
  const paint = () => {
    box.innerHTML = '';
    if (app.cloudError) put(h('small.tt-who-err', {}, `No se pudo conectar con la nube: ${app.cloudError}`));
    if (mode === 'list') {
      put(h('b.tt-who-t', {}, '¿Quién va a cocinar?'),
        h('div.tt-who-list', {}, list.map((p) => {
          const info = describe(ses.saveInfoOf(p.id));
          const isG = p.provider === 'google';
          const pick = () => (isG && cloudOn && app.cloudUser?.id !== p.cloudId ? google() : app.switchPlayer(p.id));
          return h('button.tt-who-p', { onclick: pick },
            h('span.tt-who-face', { html: chefSvg({ ...(info?.look || {}) }, 64) }),
            h('span', {}, h('b', {}, p.name, isG ? h('i.tt-g', { html: GOOGLE_G, title: 'Cuenta de Google' }) : null),
              h('small', {}, info ? `${info.where} · ${info.cash}` : 'Sin partida todavía')));
        })),
        h('button.tt-who-new', { onclick: () => { mode = 'start'; paint(); } }, '+ Nuevo jugador'));
      return;
    }
    if (mode === 'start') {
      put(h('b.tt-who-t', {}, 'Crea tu jugador'),
        h('button.tt-google', { disabled: !cloudOn || busy, onclick: google }, h('span', { html: GOOGLE_G }), busy ? 'Abriendo Google…' : 'Registrarme o entrar con Google'),
        h('small.tt-who-note', {}, cloudOn ? 'Tu partida y tus trofeos se guardan en la nube: juega desde cualquier compu.' : 'Entrar con Google funciona en la página oficial: christopherargenis.github.io/Mexcla'),
        h('div.tt-or', {}, h('span', {}, 'o')),
        h('button.tt-who-new', { disabled: list.filter((p) => p.provider !== 'google').length >= MAX_PROFILES, onclick: () => { mode = 'local-name'; chosen = null; paint(); } }, 'Jugar sin cuenta (sólo en este navegador)'),
        list.length ? h('button.tt-who-back', { onclick: () => { mode = 'list'; paint(); } }, '← Volver') : null);
      return;
    }
    const cloud = mode === 'cloud-name';
    put(h('b.tt-who-t', {}, cloud ? '¡Bienvenido! Elige tu nombre de chef' : 'Elige tu nombre de chef'),
      h('small.tt-who-note', {}, cloud ? `Cuenta: ${app.cloudPending?.email || 'Google'}. Así te van a llamar en la fonda.` : 'Así te van a llamar en la fonda.'),
      names(ses.freeNames()),
      h('div.tt-who-row', {},
        h('button.tt-btn.rosa.tt-btn-s', { disabled: !chosen || busy, onclick: () => {
          if (cloud) { busy = true; paint(); app.registerCloud(chosen).catch((e) => { busy = false; app.cloudError = e.message; paint(); }); } else { ses.create(chosen); app.go('title'); }
        } }, chosen ? `Entrar como ${chosen}` : 'Elige un nombre'),
        cloud ? null : h('button.tt-who-back', { onclick: () => { mode = list.length ? 'list' : 'start'; paint(); } }, '← Volver')));
  };
  paint();
  return box;
}

export function titleScreen(app) {
  let shift = 480;
  const user = app.session.user();
  const info = saveInfo(app);
  const look = info?.look || {};
  const [c1, c2] = info?.crew || [];

  const durButtons = DURATIONS.map((d) => h(`button.tt-chip${d.s === shift ? '.on' : ''}`, {
    onclick: (e) => {
      shift = d.s;
      durButtons.forEach((x, i) => x.classList.toggle('on', DURATIONS[i].s === shift));
      e.currentTarget.blur();
    },
  }, h('b', {}, d.n), h('small', {}, d.t)));

  const start = () => {
    if (app.hasSave()) {
      modal((close) => h('div', {},
        h('h2', {}, '¿Empezar de cero?'),
        h('p', {}, 'Ya tienes una partida guardada. Si empiezas una nueva se perderá.'),
        h('div.row', {},
          h('button.rosa', { onclick: () => { close(); app.clearSave(); app.newGame({ shiftSeconds: shift }); } }, 'Sí, nueva partida'),
          h('button.sec', { onclick: close }, 'Cancelar')),
      ));
    } else app.newGame({ shiftSeconds: shift });
  };

  const scene = h('div.tt-scene', {
    html: `${facade()}
      <span class="tt-p tt-me">${chefSvg({ ...look }, 250)}</span>
      <span class="tt-p tt-lupe">${crewSvg(c1 || { id: 'b1', color: '#e4007c' }, 190)}</span>
      <span class="tt-p tt-beto">${crewSvg(c2 || { id: 'b2', color: '#1d6fb8' }, 190)}</span>
      <span class="tt-p tt-dish">${realDishSvg('Pozole rojo', 190)}</span>
      <i class="tt-steam"></i><i class="tt-steam" style="animation-delay:.5s;margin-left:34px"></i>`,
  });

  return h('div.screen.title-screen.tt', {},
    h('div.tt-bg', { html: sun('#2a4fa8', '#22469a') + picado(11, 1920, 0) }),
    h('div.tt-grid', {},
      h('div.tt-left', {},
        h('div.tt-logo', {}, LETTERS.map(([c, col], i) => h('span', { style: { color: col, animationDelay: `${i * 0.08}s` } }, c))),
        h('div.tt-strip', {}, 'De una fonda de pueblo a franquicias por todo México'),
        user ? h('div.tt-session', {}, h('span', {}, 'Jugando como ', h('b', {}, user.name)),
          h('button', { onclick: () => app.switchPlayer() }, 'Cambiar de jugador')) : null,
        user ? h('div.tt-actions', {},
          h('button.tt-btn.rosa', { onclick: start }, h('span', { html: `<svg viewBox="0 0 60 60" width="34" height="34">${star(30, 30, 28, '#f2c14e')}</svg>` }), 'Nueva partida'),
          info ? h('button.tt-btn.verde', { onclick: () => app.continueGame() },
            h('span.tt-btn-txt', {}, 'Continuar', h('small', {}, `${info.where} · ${info.cash}`))) : null) : whoPanel(app),
        !user ? null : h('div.tt-card', {},
          h('div.tt-row', {}, h('b', {}, 'Día de servicio'), h('small', {}, '8:00 AM – 4:00 PM, en tiempo real')),
          h('div.tt-chips', {}, durButtons),
          h('b.tt-sub', {}, 'En la cocina'),
          h('div.tt-keys', {},
            h('span', {}, h('kbd', {}, 'WASD'), h('kbd', {}, 'Flechas'), ' moverte'),
            h('span', {}, h('kbd', {}, 'E'), h('kbd', {}, 'Espacio'), ' tomar, dejar, cortar'),
            h('span', {}, h('kbd', {}, 'Clic'), ' ir a una estación'),
            h('span', {}, h('kbd', {}, 'Esc'), ' pausa')))),
      scene),
    h('p.tt-foot', {}, '33 regiones · 99 platillos · Cada jugador guarda su partida en este navegador'),
  );
}
