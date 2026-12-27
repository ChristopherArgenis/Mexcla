// Menú de inicio en papel recortado: papel picado, logo de letras recortadas y la fonda con su gente.
import { h, modal } from './dom.js';
import { uiScale } from './stage.js';
import { picado, star, sun } from './intro.js';
import { chefSvg, crewSvg } from './chefArt.js';
import { MAX_PROFILES } from '../core/session.js';
import { cloudAvailable } from '../core/cloud.js';
import { realDishSvg } from './dishes.js';
import { money } from '../core/rng.js';
import { xmasOpen } from '../data/outfits.js';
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

// Sobre: el ícono de las cuentas con correo.
const MAIL = '<svg width="20" height="20" viewBox="0 0 24 24"><rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="#fff" stroke="#1f3c88" stroke-width="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5" fill="none" stroke="#e4007c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// ¿Quién va a cocinar? Jugadores de este navegador, cuenta con correo o jugar sin cuenta.
function whoPanel(app) {
  const ses = app.session;
  const list = ses.profiles();
  const cloudOn = cloudAvailable();
  let mode = app.cloudPending ? 'cloud-name' : list.length ? 'list' : 'start';
  let chosen = null;
  let busy = false;
  let kind = 'signup'; // 'signup' crear cuenta · 'login' ya tengo cuenta
  let email = '';
  let pass = '';
  let err = '';
  const box = h('div.tt-who');
  const put = (...xs) => box.append(...xs.filter(Boolean));
  const openAccount = (k, mail = '') => { kind = k; email = mail; pass = ''; err = ''; mode = 'account'; paint(); };
  const submit = (e) => {
    e.preventDefault();
    if (busy) return;
    err = '';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) err = 'Escribe un correo válido.';
    else if (pass.length < 6) err = 'La contraseña debe tener al menos 6 caracteres.';
    if (err) { paint(); return; }
    busy = true; paint();
    app.cloudAuth(kind, email.trim(), pass).catch((x) => { busy = false; err = x.message || String(x); paint(); });
  };
  const names = (free) => h('div.tt-names', {}, free.map((n) => h(`button.tt-name${chosen === n ? '.on' : ''}`, { onclick: () => { chosen = n; paint(); } }, n)));
  const paint = () => {
    box.innerHTML = '';
    if (app.cloudError && mode !== 'account') put(h('small.tt-who-err', {}, `No se pudo conectar con la nube: ${app.cloudError}`));
    if (mode === 'list') {
      put(h('b.tt-who-t', {}, '¿Quién va a cocinar?'),
        h('div.tt-who-list', {}, list.map((p) => {
          const info = describe(ses.saveInfoOf(p.id));
          const isC = p.provider === 'cloud';
          // Una cuenta de la nube sólo entra si su sesión sigue abierta; si no, se pide la contraseña.
          const pick = () => (isC && cloudOn && app.cloudUser?.id !== p.cloudId ? openAccount('login', p.email || '') : app.switchPlayer(p.id));
          return h('button.tt-who-p', { onclick: pick },
            h('span.tt-who-face', { html: chefSvg({ ...(info?.look || {}) }, 64) }),
            h('span', {}, h('b', {}, p.name, isC ? h('i.tt-g', { html: MAIL, title: 'Con cuenta: se guarda en la nube' }) : null),
              h('small', {}, info ? `${info.where} · ${info.cash}` : 'Sin partida todavía')));
        })),
        h('button.tt-who-new', { onclick: () => { mode = 'start'; paint(); } }, '+ Nuevo jugador'));
      return;
    }
    if (mode === 'start') {
      put(h('b.tt-who-t', {}, 'Crea tu jugador'),
        h('div.tt-who-row', {},
          h('button.tt-acc', { disabled: !cloudOn, onclick: () => openAccount('signup') }, h('span', { html: MAIL }), 'Crear cuenta'),
          h('button.tt-acc.sec', { disabled: !cloudOn, onclick: () => openAccount('login') }, 'Ya tengo cuenta')),
        h('small.tt-who-note', {}, cloudOn ? 'Con cuenta tu partida y tus trofeos se guardan en la nube: juega desde cualquier compu.' : 'Las cuentas funcionan en la página oficial: christopherargenis.github.io/Mexcla'),
        h('div.tt-or', {}, h('span', {}, 'o')),
        h('button.tt-who-new', { disabled: list.filter((p) => p.provider !== 'cloud').length >= MAX_PROFILES, onclick: () => { mode = 'local-name'; chosen = null; paint(); } }, 'Jugar sin cuenta (sólo en este navegador)'),
        list.length ? h('button.tt-who-back', { onclick: () => { mode = 'list'; paint(); } }, '← Volver') : null);
      return;
    }
    if (mode === 'account') {
      const signup = kind === 'signup';
      const form = h('form.tt-form', { novalidate: true, onsubmit: submit },
        h('label', {}, h('span', {}, 'Correo'),
          h('input', { type: 'email', autocomplete: 'email', value: email, placeholder: 'tucorreo@ejemplo.com', oninput: (e) => { email = e.target.value; } })),
        h('label', {}, h('span', {}, signup ? 'Contraseña (mínimo 6)' : 'Contraseña'),
          h('input', { type: 'password', autocomplete: signup ? 'new-password' : 'current-password', value: pass, oninput: (e) => { pass = e.target.value; } })),
        err ? h('small.tt-who-err', {}, err) : null,
        h('div.tt-who-row', {},
          h('button.tt-btn.rosa.tt-btn-s', { type: 'submit', disabled: busy }, busy ? 'Conectando…' : signup ? 'Crear cuenta' : 'Entrar'),
          h('button.tt-who-back', { type: 'button', onclick: () => { mode = list.length ? 'list' : 'start'; err = ''; paint(); } }, '← Volver')));
      put(h('b.tt-who-t', {}, signup ? 'Crea tu cuenta' : 'Entra a tu cuenta'),
        form,
        h('button.tt-switch', { type: 'button', onclick: () => openAccount(signup ? 'login' : 'signup', email) },
          signup ? '¿Ya tienes cuenta? Entra aquí' : '¿No tienes cuenta? Créala aquí'));
      setTimeout(() => box.querySelector(email ? 'input[type=password]' : 'input[type=email]')?.focus(), 0);
      return;
    }
    const cloud = mode === 'cloud-name';
    put(h('b.tt-who-t', {}, cloud ? '¡Bienvenido! Elige tu nombre de chef' : 'Elige tu nombre de chef'),
      h('small.tt-who-note', {}, cloud ? `Cuenta: ${app.cloudPending?.email || ''}. Así te van a llamar en la fonda.` : 'Así te van a llamar en la fonda.'),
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

// Letrerito de "DEMO" colgado de un mecate con dos ganchos de madera, abajo a la izquierda.
const PINZA = '<svg viewBox="0 0 22 54" width="18" height="44"><rect x="2" y="2" width="8" height="50" rx="3" fill="#c98a4b" stroke="#5e3620" stroke-width="2"/><rect x="12" y="2" width="8" height="50" rx="3" fill="#d99a5b" stroke="#5e3620" stroke-width="2"/><rect x="1" y="20" width="20" height="9" rx="3" fill="#9aa3b5" stroke="#4a5266" stroke-width="2"/><path d="M5 8v8M17 8v8" stroke="#a86d36" stroke-width="1.5" opacity=".7"/></svg>';
function demoSign() {
  return h('div.tt-demo', { title: 'El juego sigue en desarrollo: puede cambiar' },
    h('span.tt-demo-rope'),
    h('span.tt-demo-pin.l', { html: PINZA }), h('span.tt-demo-pin.r', { html: PINZA }),
    h('div.tt-demo-card', {}, h('b', {}, 'DEMO'), h('small', {}, 'en desarrollo')));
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

  const sign = demoSign();
  const el = h('div.screen.title-screen.tt', {},
    h('div.tt-bg', { html: sun('#2a4fa8', '#22469a') + picado(11, 1920, 0) }),
    sign,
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
    h('p.tt-foot', {}, '33 regiones · 99 platillos · Con cuenta se guarda en la nube; sin cuenta, en este navegador'),
  );
  placeDemo(el, sign);
  if (xmasOpen()) xmasNotice();
  return el;
}

// Anuncio de las skins navideñas: sale una vez al llegar a la portada (del 25 de dic al 1 de ene).
function xmasNotice() {
  if (sessionStorage.getItem('mexcla-xmas')) return;
  sessionStorage.setItem('mexcla-xmas', '1');
  setTimeout(() => modal((close) => h('div.xmas-ad', {},
    h('small', {}, '🎄 Edición navideña · por tiempo limitado'),
    h('div.xmas-duo', { html: chefSvg({ outfit: 'navidad' }, 170) + chefSvg({ outfit: 'navidena', skin: 'morena', hair: 'castano' }, 170) }),
    h('h2', {}, 'Entra para desbloquear tu skin de navidad'),
    h('p.xmas-date', {}, 'Del 25 de Dic al 1 de Enero'),
    h('p.muted', {}, 'Gratis: no cuesta dinero del juego. Entra a tu partida y quedan tuyas para siempre.'),
    h('button.rosa', { onclick: close }, '¡Vamos!'))), 700);
}

// El letrero va en la esquina inferior izquierda; si ahí tapa la columna del menú
// (pantallas bajas), se cuelga a la derecha de esa columna.
function placeDemo(el, sign) {
  const place = () => {
    if (!el.isConnected) { removeEventListener('resize', place); return; }
    sign.style.left = '';
    const col = el.querySelector('.tt-left')?.getBoundingClientRect();
    if (!col) return;
    // Medidas de acomodo (sin la animación de entrada): esquina del letrero contra la columna.
    // Los rectángulos vienen en píxeles de pantalla y offset* en píxeles del escenario (escalado).
    const S = uiScale(), box = el.getBoundingClientRect();
    const top = box.top + (sign.offsetTop + sign.offsetHeight * (1 - (parseFloat(getComputedStyle(sign).scale) || 1))) * S;
    if (box.left + sign.offsetLeft * S < col.right && top < col.bottom) sign.style.left = `${Math.round((col.right - box.left) / S + 24)}px`;
  };
  requestAnimationFrame(place);
  addEventListener('resize', place);
}
