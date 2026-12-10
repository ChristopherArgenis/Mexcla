// Pantalla del día de servicio: canvas de cocina, comandas y controles.
import { h } from './dom.js';
import * as E from '../core/economy.js';
import { money } from '../core/rng.js';
import { Kitchen } from '../kitchen/kitchen.js';
import { W, H } from '../kitchen/layout.js';
import { INGREDIENTS, PROCESSES } from '../data/ingredients.js';
import { MONTHS } from '../data/regions.js';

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

  app.kitchen = kitchen; // depuración desde la consola: mexcla.kitchen
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const canvas = h('canvas', { width: W * T * dpr, height: H * T * dpr });
  canvas.style.width = `${W * T}px`;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const clock = h('div.clock', {}, kitchen.clockText());
  const score = h('div', {});
  const held = h('div.held', {}, 'Manos libres');
  const side = h('div.side', {});
  const toasts = h('div.toasts', {});
  const pauseLayer = h('div', { style: { display: 'none', position: 'absolute', inset: 0, background: '#000a', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '12px', zIndex: 5 } },
    h('h2', { style: { color: '#fff' } }, 'Pausa'),
    h('button.big.verde', { onclick: () => togglePause(false) }, 'Continuar'),
    h('button.sec', { onclick: () => { kitchen.finish(); } }, 'Cerrar el turno ahora (se cancelan las comandas pendientes)'));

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

  const touchBtn = ('ontouchstart' in window) ? h('button.touch-btn', { onpointerdown: (e) => { e.preventDefault(); input.interact = true; } }, 'Acción') : null;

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

  function renderHud() {
    clock.textContent = kitchen.clockText();
    const r = kitchen.res;
    score.innerHTML = '';
    score.append(
      h('span', {}, `✅ ${r.served}  `), h('span', {}, `❌ ${r.cancelled}  `),
      h('span', {}, `💰 ${money(r.revenue + r.tips)}  `),
      h('span', { style: { opacity: 0.7 } }, `Comandas restantes por llegar: ${kitchen.o.plan.length - kitchen.planIdx}`));
    held.textContent = kitchen.player.held ? `En manos: ${kitchen.itemLabel(kitchen.player.held)}` : kitchen.player.working ? 'Trabajando…' : 'Manos libres';
    side.innerHTML = '';
    side.append(h('b', {}, `Comandas · ${replay ? `Repetición de ${MONTHS[replay - 1]}` : E.festiveName(s)}`));
    const act = kitchen.activeOrders();
    if (!act.length) side.append(h('div.muted', { style: { color: '#fff9', fontSize: '13px' } }, 'Sin comandas por ahora.'));
    for (const o of act) {
      const full = o.comps.every((c) => c.filled);
      side.append(h(`div.ticket${o.status === 'waiting' ? '.waiting' : ''}${full ? '.done' : ''}`, {},
        h('b', {}, `#${o.id} ${o.dish.n}`),
        h('div.bar', { style: { margin: '4px 0' } }, h('i', { style: { width: `${Math.max(0, (o.left / o.patience) * 100)}%`, background: o.left / o.patience < 0.3 ? '#d62839' : '#2a9d8f' } })),
        o.status === 'waiting' ? h('small', {}, 'Esperando plato libre') : null,
        h('div.comps', {}, o.comps.map((c) => h(`div.comp${c.filled ? '.filled' : ''}`, {},
          h('span', {}, `${INGREDIENTS[c.ing].e} ${INGREDIENTS[c.ing].n}`),
          h('span', {}, c.filled ? '✓' : c.steps.map((p) => PROCESSES[p].n).join('→')))))));
    }
    side.append(h('div.keys', { style: { marginTop: 'auto' } },
      h('div', {}, h('kbd', {}, 'WASD'), ' mover · ', h('kbd', {}, 'E'), ' acción · ', h('kbd', {}, 'Esc'), ' pausa'),
      h('div', {}, 'Clic en una estación para ir y usarla.'),
      h('div', {}, 'Caja → estación(es) → plato con comanda → plato completo → 🛎️ ventanilla.')));
    toasts.innerHTML = '';
    for (const t of [...kitchen.toasts].reverse()) toasts.append(h(`div.${t.tone}`, { style: { opacity: kitchen.time - t.t < 6 ? 1 : 0.55 } }, t.text));
  }

  raf = requestAnimationFrame(frame);

  const el = h('div', { style: { height: '100%' } },
    h('div.service', {},
      side,
      h('div.stage', {},
        h('div.hud', {}, clock, h('div.grow', {}, score), h('button.small.sec', { onclick: () => togglePause() }, 'Pausa')),
        canvas,
        h('div', { style: { marginTop: '10px' } }, held),
        touchBtn, pauseLayer),
      h('div.feed', {}, h('b', {}, 'Avisos de cocina'), toasts)));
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
