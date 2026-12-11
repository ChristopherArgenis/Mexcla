// Pantalla del día de servicio: canvas de cocina, comandas y controles.
import { h } from './dom.js';
import * as E from '../core/economy.js';
import { money } from '../core/rng.js';
import { Kitchen } from '../kitchen/kitchen.js';
import { W, H } from '../kitchen/layout.js';
import { INGREDIENTS, PROCESSES } from '../data/ingredients.js';
import { MONTHS } from '../data/regions.js';
import { loadSprites } from '../kitchen/sprites.js';
import { ingSvg, dishArt } from './art.js';

// Íconos chicos del marcador del turno (lienzo 24 × 24).
const SVG = (inner) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0d1a40" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const HUD_ICONS = {
  ok: SVG('<circle cx="12" cy="12" r="9" fill="#2fa84f"/><path d="M7.5 12.5l3 3 6-6.5" stroke="#fff" stroke-width="2.6"/>'),
  no: SVG('<circle cx="12" cy="12" r="9" fill="#d62839"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke="#fff" stroke-width="2.6"/>'),
  coin: SVG('<circle cx="12" cy="12" r="9" fill="#f2c14e"/><path d="M14.5 9c-1-1.2-5-1.2-5 .9s5 1.3 5 3.3c0 2.1-4 2.1-5 .9M12 6.5v1.3M12 16.2v1.3"/>'),
  bell: SVG('<path d="M4 17a8 8 0 0 1 16 0z" fill="#f2c14e"/><path d="M3 17h18M12 9V7"/><circle cx="12" cy="6" r="1.2" fill="#f2c14e"/>'),
  clock: SVG('<circle cx="12" cy="12" r="9" fill="#fff"/><path d="M12 7v5l3 2"/>'),
};

const T = 48;
const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
};

export function serviceScreen(app, params) {
  const s = app.state;
  const a = s.active;
  if (!a) { setTimeout(() => app.go('map')); return h('div'); }
  const replay = params.replay || null;
  const reg = E.region(s);

  const kitchen = new Kitchen({
    region: reg,
    prices: a.prices,
    inventory: a.inventory,
    upgrades: a.upgrades,
    crew: s.crew,
    plan: E.planOrders(s),
    shiftSeconds: s.settings.shiftSeconds,
    rng: s.rng,
    group: E.GROUP,
    priceOf: (ing) => E.marketPrice(s, ing),
  });

  kitchen.sprites = loadSprites();
  app.kitchen = kitchen; // depuración desde la consola: mexcla.kitchen
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const canvas = h('canvas', { width: W * T * dpr, height: H * T * dpr });
  canvas.style.width = `${W * T}px`; canvas.classList.add("kcanvas");
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const clock = h('b', {}, kitchen.clockText());
  const dishPics = Object.fromEntries(reg.dishes.map((d) => [d.n, dishArt(d, 64)]));
  const score = h('div', {});
  const held = h('div.held', {});
  const side = h('div.side', {});
  const toasts = h('div.toasts', {});
  const pauseLayer = h('div.pause-layer', { style: { display: 'none' } },
    h('div.pause-card', {},
      h('h2', {}, 'Pausa'),
      h('p.muted', {}, 'El reloj de la cocina está detenido.'),
      h('button.big-go.verde', { onclick: () => togglePause(false) }, h('span.play'), h('span', {}, h('b', {}, 'CONTINUAR'), h('small', {}, 'Volver a la cocina'))),
      h('button.sec', { onclick: () => { kitchen.finish(); } }, 'Cerrar el turno ahora (se cancelan las comandas pendientes)')));
  const input = { up: false, down: false, left: false, right: false, interact: false, click: null };
  const togglePause = (v = !kitchen.paused) => { kitchen.paused = v; pauseLayer.style.display = v ? 'flex' : 'none'; };

  const onKey = (down) => (e) => {
    if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = down; e.preventDefault(); }
    if ((e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') && down && !e.repeat) { input.interact = true; e.preventDefault(); }
    if (e.code === 'Escape' && down) togglePause();
  };
  const kd = onKey(true), ku = onKey(false);
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
  const onVis = () => { if (document.hidden) togglePause(true); };
  document.addEventListener('visibilitychange', onVis);
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.click = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  });

  const touchBtn = ('ontouchstart' in window) ? h('button.touch-btn', { onpointerdown: (e) => { e.preventDefault(); input.interact = true; } }, 'ACCIÓN') : null;

  let raf = 0, last = performance.now(), hudT = 0, done = false;
  const frame = (now) => {
    const dt = (now - last) / 1000;
    last = now;
    kitchen.update(dt, input);
    input.interact = false;
    input.click = null;
    kitchen.render(ctx, T);
    hudT -= dt;
    if (hudT <= 0) { hudT = 0.15; renderHud(); }
    if (kitchen.ended && !done) {
      done = true;
      const res = kitchen.results();
      res.replayMonth = replay;
      E.applyServiceResults(s, res, { replay: !!replay });
      app.lastService = { res, replay };
      setTimeout(() => app.go('evaluation'), 600);
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  const ico = (k) => h('span.hico', { html: HUD_ICONS[k] });
  function renderHud() {
    clock.textContent = kitchen.clockText();
    const r = kitchen.res;
    score.innerHTML = '';
    score.append(
      h('div.s-chip', { title: 'Mesas servidas' }, ico('ok'), h('b', {}, r.served)),
      h('div.s-chip', { title: 'Comandas canceladas' }, ico('no'), h('b', {}, r.cancelled)),
      h('div.s-chip', { title: 'Ingreso + propinas' }, ico('coin'), h('b', {}, money(r.revenue + r.tips))),
      h('div.s-chip.soft', { title: 'Comandas que faltan por llegar' }, ico('bell'), h('b', {}, kitchen.o.plan.length - kitchen.planIdx), h('small', {}, 'por llegar')));
    held.innerHTML = '';
    const it = kitchen.player.held;
    if (it && !it.plate) {
      held.append(h('span.held-ico', { html: ingSvg(it.ing, 30) }), h('span', {}, h('small', {}, 'En manos'), h('b', {}, kitchen.itemLabel(it))));
    } else if (it) {
      held.append(h('span.held-ico', { html: HUD_ICONS.bell }), h('span', {}, h('small', {}, 'En manos'), h('b', {}, kitchen.itemLabel(it))));
    } else {
      held.append(h('span', {}, h('small', {}, kitchen.player.working ? 'Trabajando…' : 'Manos libres'), h('b', {}, 'Toma un insumo de su caja')));
    }
    side.innerHTML = '';
    side.append(h('div.svc-title', {}, h('small', {}, replay ? 'Repetición' : 'Servicio'), h('h2', {}, replay ? MONTHS[replay - 1] : E.festiveName(s))));
    const act = kitchen.activeOrders();
    if (!act.length) side.append(h('div.ticket.empty', {}, h('b', {}, 'Sin comandas por ahora'), h('small', {}, 'Adelanta insumos: corta, muele o asa lo que más se pide.')));
    for (const o of act) {
      const full = o.comps.every((c) => c.filled);
      const frac = Math.max(0, o.left / o.patience);
      side.append(h(`div.ticket${o.status === 'waiting' ? '.waiting' : ''}${full ? '.done' : ''}${frac < 0.3 ? '.hurry' : ''}`, {},
        h('div.t-head', {},
          h('span.t-art', { html: dishPics[o.dish.n] || '' }),
          h('div.grow', {}, h('span.t-no', {}, `#${o.id}`), h('b', {}, o.dish.n),
            o.status === 'waiting' ? h('small', {}, 'Esperando plato libre') : full ? h('small.good', {}, '¡Listo! Llévalo a la ventanilla') : null)),
        h('div.t-bar', {}, h('i', { style: { width: `${frac * 100}%`, background: frac < 0.3 ? '#d62839' : frac < 0.55 ? '#f28c28' : '#2fa84f' } })),
        h('div.comps', {}, o.comps.map((c) => h(`div.comp${c.filled ? '.filled' : ''}`, {},
          h('span.c-ico', { html: ingSvg(c.ing, 22) }),
          h('span.grow', {}, INGREDIENTS[c.ing].n),
          c.filled ? h('span.c-ok', {}, '✓') : h('span.steps', {}, c.steps.length ? c.steps.map((p) => h('em', {}, PROCESSES[p].n)) : h('em', {}, 'directo')))))));
    }
    toasts.innerHTML = '';
    for (const t of [...kitchen.toasts].reverse().slice(0, 9)) toasts.append(h(`div.toast.${t.tone}`, { style: { opacity: kitchen.time - t.t < 6 ? 1 : 0.55 } }, t.text));
  }

  raf = requestAnimationFrame(frame);

  const el = h('div', { style: { height: '100%' } },
    h('div.service', {},
      side,
      h('div.stage', {},
        h('div.svc-hud', {}, h('div.s-clock', {}, ico('clock'), clock), h('div.s-score', {}, score), h('div.grow'),
          h('button.chunky.azul', { onclick: () => togglePause() }, 'PAUSA')),
        h('div.kitchen-frame', {}, canvas),
        h('div.svc-foot', {}, held,
          h('div.keys', {}, h('kbd', {}, 'WASD'), ' mover', h('kbd', {}, 'E'), ' acción', h('kbd', {}, 'Esc'), ' pausa', h('span.muted', {}, ' · o haz clic en una estación'))),
        touchBtn, pauseLayer),
      h('div.feed', {},
        h('h3', {}, 'Avisos de cocina'), toasts,
        h('div.howto', {},
          h('b', {}, 'Cómo se arma un platillo'),
          h('ol', {}, h('li', {}, 'Toma el insumo de su caja.'), h('li', {}, 'Llévalo a la estación que pide la comanda.'),
            h('li', {}, 'Déjalo en el plato con su número.'), h('li', {}, 'Plato completo a la ventanilla verde.'))))));
  return {
    el,
    cleanup: () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      document.removeEventListener('visibilitychange', onVis);
    },
  };
}
