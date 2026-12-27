// Pantalla del servicio: la cocina en vista 3/4 con su escenario y el marcador encima,
// como en un juego de cocina: comandas arriba, dinero abajo a la izquierda y reloj abajo a la derecha.
import { uiDpr } from './stage.js';
import { h } from './dom.js';
import * as E from '../core/economy.js';
import { money } from '../core/rng.js';
import { Kitchen } from '../kitchen/kitchen.js';
import { Chatter } from '../kitchen/chatter.js';
import { INGREDIENTS, PROCESSES } from '../data/ingredients.js';
import { MONTHS } from '../data/regions.js';
import { loadSprites, stationSvg, toImg } from '../kitchen/sprites.js';
import { chefSvg, crewLook } from './chefArt.js';
import { profileModal } from './profile.js';
import { ensureLook, SKINS, HAIRS, sleeveOf } from '../data/outfits.js';
import { drawFirstPerson, drawFirstPersonOver3D, pickStation, FP_AIM, FP3D_AIM } from '../kitchen/fp3d.js';
import { VIEW, drawKitchen, paintBackdrop, screenToTile } from '../kitchen/render.js';
import { KitchenFx } from '../kitchen/fx.js';
import { ingSvg, dishArt } from './art.js';
import { blip, kitchenLoops, stopKitchen, preloadKitchen, soundToggles } from './audio.js';

const SVG = (inner, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#0d1a40" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const COIN = `<svg width="64" height="64" viewBox="0 0 48 48" stroke="#0d1a40" stroke-width="3" stroke-linejoin="round"><circle cx="24" cy="24" r="20" fill="#f2c14e"/><circle cx="24" cy="24" r="14" fill="#ffd96b" stroke-width="2"/><path d="M29 18.5c-2-2.4-10-2.4-10 1.8s10 2.6 10 6.6c0 4.2-8 4.2-10 1.8M24 13v2.6M24 32.4V35" fill="none" stroke-linecap="round"/><path d="M14 16a14 14 0 0 1 8-6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>`;
// Reloj de turno: la parte naranja es lo que ya pasó del servicio.
const SUN = (frac) => {
  const a = frac * Math.PI * 2 - Math.PI / 2;
  const big = frac > 0.5 ? 1 : 0;
  const x = 24 + Math.cos(a) * 17, y = 24 + Math.sin(a) * 17;
  const pie = frac >= 0.999 ? '<circle cx="24" cy="24" r="17" fill="#f28c28" stroke="none"/>' : frac > 0.001 ? `<path d="M24 24V7A17 17 0 ${big} 1 ${x.toFixed(2)} ${y.toFixed(2)}z" fill="#f28c28" stroke="none"/>` : '';
  const ticks = [0, 1, 2, 3].map((i) => { const b = (i * Math.PI) / 2; return `M${24 + Math.cos(b) * 15} ${24 + Math.sin(b) * 15}L${24 + Math.cos(b) * 19} ${24 + Math.sin(b) * 19}`; }).join('');
  return `<svg width="58" height="58" viewBox="0 0 48 48" stroke="#0d1a40" stroke-width="2.5" stroke-linecap="round"><circle cx="24" cy="24" r="21" fill="#fff"/>${pie}<path d="${ticks}" fill="none"/><path d="M24 24L${x.toFixed(2)} ${y.toFixed(2)}" stroke-width="3"/><circle cx="24" cy="24" r="2.6" fill="#0d1a40"/></svg>`;
};
const ICONS = {
  ok: SVG('<circle cx="12" cy="12" r="9" fill="#2fa84f"/><path d="M7.5 12.5l3 3 6-6.5" stroke="#fff" stroke-width="2.6"/>', 18),
  no: SVG('<circle cx="12" cy="12" r="9" fill="#d62839"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke="#fff" stroke-width="2.6"/>', 18),
  bell: SVG('<path d="M4 17a8 8 0 0 1 16 0z" fill="#f2c14e"/><path d="M3 17h18M12 9V7"/><circle cx="12" cy="6" r="1.2" fill="#f2c14e"/>', 18),
  pause: SVG('<path d="M8 5v14M16 5v14" stroke="#fff" stroke-width="3.4"/>', 20),
};

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
};

// Sonido de cada evento de la cocina.
const SOUND_OF = { take: 'done', ready: 'done' };

export function serviceScreen(app, params) {
  const s = app.state;
  const a = s.active;
  if (!a) { setTimeout(() => app.go('map')); return h('div'); }
  const replay = params.replay || null;
  const kind = replay ? 'festivo' : (E.serviceToday(s) || 'festivo');
  const reg = E.region(s);
  const title = replay ? `Repetición · ${MONTHS[replay - 1]}` : E.serviceName(s, kind);

  const kitchen = new Kitchen({
    region: reg,
    prices: a.prices,
    inventory: a.inventory,
    upgrades: a.upgrades,
    crew: s.crew,
    plan: E.planOrders(s, kind),
    maxOrders: E.maxOrders(s),
    drinks: E.drinksFor(replay ? 'festivo' : kind, a.upgrades, E.decorBonus(s, 'bebidas')),
    boost: { coccion: E.decorBonus(s, 'coccion'), corte: E.decorBonus(s, 'corte'), paciencia: E.decorBonus(s, 'paciencia') },
    shiftSeconds: s.settings.shiftSeconds * (kind === 'domingo' ? E.SUNDAY_SHIFT : 1),
    rng: s.rng,
    group: E.GROUP,
    priceOf: (ing) => E.marketPrice(s, ing),
    onEvent: (type, data) => { blip(SOUND_OF[type] || type); chatter?.event(type, data); kitchen?.visual?.event(type, data, kitchen); },
  });
  const chatter = new Chatter(kitchen);
  app.chatter = chatter; // depuración
  preloadKitchen();
  const sprites = loadSprites(reg.dishes.map((d) => d.n));
  kitchen.visual = new KitchenFx();
  kitchen.sprites = sprites;
  // Cada quien con su ropa: el jugador con su look; los cocineros con filipina y mandil de su color.
  const look = ensureLook(s);
  kitchen.chefImgs = new Map(kitchen.agents.map((ag, i) => [ag, toImg(chefSvg(ag.isBot
    ? { outfit: 'chef', apron: ag.color, ...crewLook(ag.def) }
    : { ...look, apron: ag.color }, 170))]));
  // Manos en primera persona: tono de piel y manga de quien controlas.
  const handLook = new Map(kitchen.agents.map((ag, i) => {
    const lk = ag.isBot ? { outfit: 'chef', ...crewLook(ag.def) } : look;
    const [skin, skinDark] = SKINS[lk.skin] || SKINS.canela;
    return [ag, { skin, skinDark, sleeve: sleeveOf(lk.outfit) }];
  }));
  app.kitchen = kitchen; // depuración desde la consola: mexcla.kitchen

  // Gráficos 3D (Three.js) para la vista desde arriba. Se cargan aparte; si la compu no tiene WebGL
  // o algo falla, se queda la vista clásica.
  const looks3d = new Map(kitchen.agents.map((ag) => {
    const lk = ag.isBot ? { outfit: 'chef', ...crewLook(ag.def) } : look;
    const xmas = lk.outfit === 'navidad' || lk.outfit === 'navidena';
    return [ag, { skin: (SKINS[lk.skin] || SKINS.canela)[0], hair: HAIRS[lk.hair] || HAIRS.negro, sleeve: sleeveOf(lk.outfit),
      pants: lk.outfit === 'navidad' ? '#1f6b3a' : ['china', 'tehuana', 'jarocha', 'huipil', 'raramuri', 'vestido', 'navidena'].includes(lk.outfit) ? '#c8102e' : '#2b3a6b',
      santa: xmas, hat: lk.outfit === 'chef' || lk.outfit === 'ejecutivo' }];
  }));
  const hasGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
  if (!s.settings.gfx) s.settings.gfx = hasGL ? '3d' : '2d';
  let view3d = null, overlay3d = null, loading3d = false;
  const want3d = () => hasGL && s.settings.gfx === '3d';
  const load3d = () => {
    if (view3d || loading3d || !want3d()) return;
    loading3d = true;
    import('../kitchen/scene3d.js').then((m) => {
      if (done) return;
      view3d = m.createKitchen3D(kitchen, { looks: looks3d });
      overlay3d = m.drawOverlay3D;
      canvas.before(view3d.canvas);
    }).catch((err) => { console.error('Sin gráficos 3D:', err); s.settings.gfx = '2d'; }).finally(() => { loading3d = false; syncGfx(); });
  };
  const on3d = () => !!view3d && want3d();
  const use3d = () => on3d() && pov === 'top';
  const syncGfx = () => {
    if (view3d) view3d.canvas.style.display = on3d() ? '' : 'none';
    gfxBtns.forEach(([v, b]) => b.classList.toggle('on', s.settings.gfx === v));
    canvas.classList.toggle('over3d', on3d());
  };
  const gfxBtns = [];
  const makeGfxRow = () => h('div.gfx-row', {}, h('small', {}, 'Gráficos de la cocina'),
    ...[['3d', 'Nuevos (3D)'], ['2d', 'Clásicos']].map(([v, label]) => {
      const b = h('button', { disabled: v === '3d' && !hasGL, onclick: () => { s.settings.gfx = v; load3d(); syncGfx(); app.save(); } }, label);
      gfxBtns.push([v, b]);
      return b;
    }),
    hasGL ? null : h('small.muted', {}, 'Tu navegador no tiene 3D (WebGL): se usan los clásicos.'));
  const gfxRow = makeGfxRow();

  // Vista: desde arriba (la de siempre) o en primera persona desde los ojos del chef o de un cocinero.
  // Si eliges a un cocinero, tú lo mueves y el chef recibe y entrega en piloto automático.
  const POVS = () => ['top', ...kitchen.agents.map((_, i) => `fp${i}`)];
  let pov = POVS().includes(s.settings.pov) ? s.settings.pov : 'top';
  let fpView = null;
  const fpPick = (lx, ly) => (fpView?.pick3d && view3d ? view3d.stationAtScreen(lx, ly) : pickStation(fpView, lx, ly));
  const povName = (v) => {
    if (v === 'top') return 'Desde arriba';
    const ag = kitchen.agents[Number(v.slice(2))];
    return ag === kitchen.player ? 'Tus ojos (chef)' : `Ojos de ${ag.name}`;
  };
  // Antes de arrancar se elige la vista; luego queda fija todo el nivel (no se cambia en la pausa).
  let choosing = true;
  const setPov = (v) => {
    pov = v;
    s.settings.pov = v;
    kitchen.setControl(v === 'top' ? kitchen.player : kitchen.agents[Number(v.slice(2))]);
    talk.classList.toggle('fp', v !== 'top');
    viewTag.textContent = povName(v);
    syncGfx();
  };
  const viewTag = h('b', {});
  const POV_ICON = (ag) => ag ? chefSvg(ag.isBot ? { outfit: 'chef', apron: ag.color, ...crewLook(ag.def) } : { ...look, apron: ag.color }, 64)
    : '<svg width="64" height="64" viewBox="0 0 64 64"><rect x="6" y="10" width="52" height="44" rx="6" fill="#f3d9b1" stroke="#0d1a40" stroke-width="3"/><rect x="12" y="16" width="40" height="8" fill="#c98b4f"/><rect x="12" y="40" width="40" height="8" fill="#c98b4f"/><rect x="24" y="28" width="16" height="6" fill="#fff" stroke="#0d1a40" stroke-width="2"/><circle cx="20" cy="34" r="3" fill="#2fa84f"/><circle cx="44" cy="30" r="3" fill="#e4007c"/></svg>';
  const startWith = (v) => {
    setPov(v);
    choosing = false;
    chooser.remove();
    kitchen.paused = false;
    last = performance.now();
    blip('click');
    if (v !== 'top' && canLock) lockMouse();
  };
  const chooser = h('div.pov-pick', {},
    h('div.pov-card', {},
      h('small', {}, title.toUpperCase()),
      h('h2', {}, '¿Desde dónde juegas este nivel?'),
      h('p.muted', {}, 'La vista que elijas se queda así todo el nivel.'),
      h('div.pov-opts', {}, POVS().map((v) => {
        const ag = v === 'top' ? null : kitchen.agents[Number(v.slice(2))];
        return h(`button.pov-opt${v === pov ? '.last' : ''}`, { onclick: () => startWith(v), style: { '--c': ag ? ag.color : '#1f3c88' } },
          h('span.pov-pic', { html: POV_ICON(ag) }),
          h('b', {}, povName(v)),
          h('small', {}, !ag ? 'Toda la fonda a la vista, como siempre.' : ag.isBot ? `Cocinas con las manos de ${ag.name}. El chef recibe y entrega solo.` : 'Primera persona: recibes, cocinas y entregas tú.'),
          v === pov ? h('em', {}, 'La última vez') : null);
      })),
      gfxRow,
      h('p.pov-keys', {}, h('kbd', {}, 'W'), h('kbd', {}, 'S'), ' avanzar · ', h('kbd', {}, 'A'), h('kbd', {}, 'D'), ' girar · arrastra para mirar · ', h('kbd', {}, 'E'), ' acción (en primera persona)')));

  // Lienzo nítido en pantallas densas; el escenario fijo se pinta una vez en otro lienzo.
  const dpr = uiDpr(2.5);
  const canvas = h('canvas.kcanvas', { width: VIEW.CW * dpr, height: VIEW.CH * dpr });
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const backdrop = document.createElement('canvas');
  backdrop.width = VIEW.CW * dpr;
  backdrop.height = VIEW.CH * dpr;
  const paintBg = () => { const b = backdrop.getContext('2d'); b.setTransform(dpr, 0, 0, dpr, 0, 0); b.clearRect(0, 0, VIEW.CW, VIEW.CH); paintBackdrop(b, kitchen.layout); };
  paintBg();
  if (document.fonts?.ready) document.fonts.ready.then(paintBg); // repinta el letrero con la fuente ya cargada

  const dishPics = Object.fromEntries(reg.dishes.map((d) => [d.n, dishArt(d, 74)]));
  const emptyTk = h('div.tk.empty', {}, h('b', {}, title), h('small', {}, 'Sin comandas por ahora. Cuando llegue un cliente, recíbelo en el comandero (la barra rosa con campana).'));
  const callBar = h('i', {});
  const callTxt = h('b', {});
  const callSub = h('small', {}, 'Recíbelos en el comandero');
  const callTk = h('div.tk.call', { style: { display: 'none' } }, h('div.tk-bar', {}, callBar),
    h('div.call-in', {}, h('span.call-bell', { html: ICONS.bell }), h('div', {}, callTxt, callSub)));
  const tickets = h('div.tk-row', {}, callTk, emptyTk);
  // Globos de diálogo de la cuadrilla (encima de cada cocinero).
  const talk = h('div.ov-talk', {});
  const talkEls = new Map();
  const custLast = new WeakMap();
  const renderTalk = () => {
    const live = new Set(chatter.lines.map((l) => l.id));
    for (const [id, node] of talkEls) if (!live.has(id)) { node.remove(); talkEls.delete(id); }
    for (const l of chatter.lines) {
      let node = talkEls.get(l.id);
      if (!node) {
        node = l.cust
          ? h('div.talk.cust', {}, h('b', {}, `Cliente #${l.cust.id}: `), l.text)
          : h('div.talk', {}, h('b', { style: { color: l.agent.color } }, `${l.agent.name}: `), l.text);
        talkEls.set(l.id, node);
        talk.append(node);
      }
      const a = l.agent;
      let x, y;
      if (l.cust) {
        // El cliente habla sobre su cabeza; si ya se fue, en el último lugar donde estuvo.
        const now = on3d() ? kitchen.custProj3d?.get(l.cust) : pov === 'top' ? kitchen.custPos2d?.get(l.cust) : null;
        if (now) custLast.set(l.cust, now);
        const p = pov === 'top' || on3d() ? custLast.get(l.cust) : null;
        node.style.display = p ? '' : 'none';
        if (!p) continue;
        x = p.x; y = p.y;
      } else if (pov === 'top' && use3d() && kitchen.topProj?.get(a)) {
        const p = kitchen.topProj.get(a);
        x = p.x; y = p.y - 40;
      } else if (pov === 'top') {
        x = VIEW.MX + a.x * VIEW.T + (kitchen.drawOffset?.get(a) || 0);
        y = VIEW.MT + a.y * VIEW.TY - 84;
      } else {
        // En primera persona el globo sale sobre su cabeza si lo ves; si no, abajo a la izquierda.
        const p = a === kitchen.ctrl ? null : kitchen.fpProj?.get(a);
        const off = chatter.lines.filter((m) => !kitchen.fpProj?.get(m.agent) || m.agent === kitchen.ctrl).findIndex((m) => m.id === l.id);
        x = p ? p.x : 190;
        y = p ? p.y - 30 : VIEW.CH - 200 - 62 * Math.max(0, off);
      }
      node.style.left = `${(x / VIEW.CW) * 100}%`;
      node.style.top = `${(y / VIEW.CH) * 100}%`;
      node.classList.toggle('flip', x > VIEW.CW * 0.72);
    }
  };
  const ticketEls = new Map();
  const toastEls = new Map();
  const coinVal = h('b', {});
  const coinSub = h('div.coin-sub', {});
  const balEl = h('div.coin-bal', {});
  const clockTxt = h('b', {});
  const clockBar = h('i', {});
  const sunEl = h('span.clock-ico', {});
  const held = h('div.held2', {});
  const toasts = h('div.toasts2', {});
  // Mouse capturado en primera persona (ver los eventos del lienzo más abajo).
  const canLock = !!canvas.requestPointerLock && matchMedia('(pointer: fine)').matches;
  const locked = () => document.pointerLockElement === canvas;
  const sens = () => (s.settings.mouseSens ?? 1);
  let lockPausedAt = -1e9;
  let lockedAtK = -1e9; // cuándo se capturó el mouse (reloj de la cocina): la ayuda se muestra unos segundos
  const lockMouse = () => { try { const r = canvas.requestPointerLock({ unadjustedMovement: true }); r?.catch?.(() => canvas.requestPointerLock()); } catch { canvas.requestPointerLock(); } };
  const pauseLayer = h('div.pause-layer', { style: { display: 'none' } },
    h('div.pause-card', {},
      h('h2', {}, 'Pausa'),
      h('p.muted', {}, `${title} · el reloj de la cocina está detenido.`),
      h('button.big-go.verde', { onclick: () => { togglePause(false); if (pov !== 'top' && canLock) lockMouse(); } }, h('span.play'), h('span', {}, h('b', {}, 'CONTINUAR'), h('small', {}, 'Volver a la cocina'))),
      h('div.howto', {},
        h('b', {}, 'Cómo se arma un platillo'),
        h('ol', {}, h('li', {}, 'Toma el insumo de su caja.'), h('li', {}, 'Llévalo a la estación que pide la comanda (tabla, molcajete, comal…).'),
          h('li', {}, 'Déjalo en el plato con su número.'), h('li', {}, 'Plato completo a la ventanilla verde: sólo tú entregas.')),
        h('p', {}, h('b', {}, 'Ley de la casa: '), 'cada cliente llega al comandero (barra rosa con campana) y sólo tú le tomas la orden. Si nadie lo atiende, se va. Tus cocineros cocinan, pero sin tu ayuda no se dan abasto.'),
        h('p', {}, h('kbd', {}, 'WASD'), ' mover ', h('kbd', {}, 'E'), ' acción ', h('kbd', {}, 'Esc'), ' pausa · o haz clic en una estación'),
        h('p', {}, h('b', {}, 'Primera persona: '), 'haz clic en la cocina y mira con el mouse; ', h('kbd', {}, 'WASD'), ' moverte, clic acción, clic derecho ir a la estación que apuntas. ', h('kbd', {}, 'Esc'), ' suelta el mouse.')),
      canLock ? h('label.sens-row', {}, h('span', {}, 'Sensibilidad del mouse (primera persona)'),
        h('input', { type: 'range', min: '0.3', max: '2.5', step: '0.1', value: String(sens()), oninput: (e) => { s.settings.mouseSens = +e.target.value; } })) : null,
      h('p.muted', {}, 'Vista de este nivel: ', viewTag),
      makeGfxRow(),
      h('button.sec.pf-pause', { onclick: () => profileModal(app) }, '★ Mi perfil y trofeos'),
      soundToggles(),
      h('button.sec', { onclick: () => { togglePause(false); kitchen.finish(); } }, 'Cerrar el turno ahora (se cancelan las comandas pendientes)')));

  const input = { up: false, down: false, left: false, right: false, interact: false, click: null, fp: false, look: 0, pitch: 0, strafe: false };
  const togglePause = (v = !kitchen.paused) => { kitchen.paused = v; pauseLayer.style.display = v ? 'flex' : 'none'; };

  const onKey = (down) => (e) => {
    if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = down; e.preventDefault(); }
    if ((e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') && down && !e.repeat) { input.interact = true; e.preventDefault(); }
    if (choosing) return;
    if (e.code === 'Escape' && down && performance.now() - lockPausedAt > 400) togglePause();
  };
  const kd = onKey(true), ku = onKey(false);
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
  const onVis = () => { if (document.hidden && !choosing) togglePause(true); };
  document.addEventListener('visibilitychange', onVis);
  // En primera persona con mouse: un clic captura el puntero y el mouse mueve la cámara (izquierda/derecha
  // y arriba/abajo); clic izquierdo = acción, clic derecho = ir a la estación de la mira, A/D caminan de lado.
  // Esc suelta el mouse y pausa. En pantallas táctiles: arrastrar gira y un toque va a la estación tocada.
  let drag = null;
  const logical = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * VIEW.CW, ((e.clientY - r.top) / r.height) * VIEW.CH]; };
  canvas.addEventListener('contextmenu', (e) => { if (pov !== 'top') e.preventDefault(); });
  canvas.addEventListener('pointerdown', (e) => {
    if (choosing) return;
    const [lx, ly] = logical(e);
    if (pov === 'top') { input.click = use3d() ? view3d.pick(lx, ly) : screenToTile(kitchen, lx, ly); return; }
    if (locked()) {
      if (e.button === 2) { const st = fpPick(on3d() ? FP3D_AIM.x : FP_AIM.x, on3d() ? FP3D_AIM.y : FP_AIM.y); if (st) input.click = { x: st.x + 0.5, y: st.y + 0.5 }; }
      else input.interact = true;
      return;
    }
    if (canLock && e.pointerType === 'mouse') { lockMouse(); return; }
    drag = { x: e.clientX, moved: 0, lx, ly };
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (locked()) {
      input.look += e.movementX * 0.0032 * sens();
      input.pitch += e.movementY * 0.0026 * sens();
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x;
    drag.x = e.clientX;
    drag.moved += Math.abs(dx);
    input.look += dx * 0.006;
  });
  const onLock = () => {
    input.strafe = locked();
    if (locked()) lockedAtK = kitchen.time;
    if (!locked() && pov !== 'top' && !choosing && !kitchen.ended && !kitchen.paused) { togglePause(true); lockPausedAt = performance.now(); }
  };
  document.addEventListener('pointerlockchange', onLock);
  const endDrag = () => {
    if (drag && drag.moved < 8) {
      const st = fpPick(drag.lx, drag.ly);
      if (st) input.click = { x: st.x + 0.5, y: st.y + 0.5 };
    }
    drag = null;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', () => { drag = null; });

  const touchBtn = ('ontouchstart' in window) ? h('button.touch-btn', { onpointerdown: (e) => { e.preventDefault(); input.interact = true; } }, 'ACCIÓN') : null;

  let raf = 0, last = performance.now(), hudT = 0, done = false, prevHeld = null;
  load3d();
  // Sonido de cocina: cada estación trabajando sube el volumen del bucle de su proceso.
  const soundFrame = () => {
    const lv = {};
    if (!kitchen.paused && !kitchen.ended) {
      for (const st of kitchen.stations) {
        const proc = kitchen.stationProc(st.kind);
        const it = st.item;
        if (!proc || !it || PROCESSES[proc].manual || it.burned) continue;
        if (it.hot === proc || kitchen.canProcess(it, proc)) lv[proc] = (lv[proc] || 0) + 0.6;
      }
      for (const ag of kitchen.agents) {
        const proc = ag.working && kitchen.stationProc(ag.working.kind);
        if (proc) lv[proc] = (lv[proc] || 0) + 0.8;
      }
    }
    kitchenLoops(lv);
    const nowHeld = kitchen.ctrl.held;
    if (nowHeld !== prevHeld && !(prevHeld && prevHeld.plate && !nowHeld)) blip(nowHeld ? 'pick' : 'drop');
    prevHeld = nowHeld;
  };
  let drawErr = false;
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    input.fp = pov !== 'top';
    kitchen.update(dt, input);
    input.interact = false;
    input.click = null;
    input.look = 0;
    input.pitch = 0;
    // Un error de dibujo pierde ese cuadro, pero no congela la cocina.
    try {
      kitchen.visual.update(kitchen, dt);
      const fpOpts = () => ({ look: handLook.get(kitchen.ctrl), locked: locked(), hint: locked() ? (kitchen.time - lockedAtK < 10 ? 'Mouse mirar · WASD moverte · clic acción · clic der. ir a la estación · Esc pausa' : null) : canLock ? 'Haz clic para mirar con el mouse · W avanzar · A/D girar · E acción' : 'W avanzar · A/D girar · arrastra para mirar · E acción' });
      if (use3d()) { view3d.render(dt); overlay3d(kitchen, ctx, view3d); }
      else if (on3d()) { view3d.render(dt, { fp: kitchen.ctrl }); fpView = drawFirstPersonOver3D(kitchen, ctx, sprites, view3d, fpOpts()); }
      else if (pov === 'top') drawKitchen(kitchen, ctx, sprites, backdrop);
      else fpView = drawFirstPerson(kitchen, ctx, sprites, fpOpts());
    } catch (err) {
      if (!drawErr) { drawErr = true; console.error('Error al dibujar la cocina:', err); }
    }
    soundFrame();
    if (!choosing) chatter.update(dt);
    renderTalk();
    hudT -= dt;
    if (hudT <= 0) { hudT = 0.15; renderHud(); }
    if (kitchen.ended && !done) {
      done = true;
      stopKitchen();
      const res = kitchen.results();
      res.replayMonth = replay;
      res.kind = replay ? 'festivo' : kind;
      E.applyServiceResults(s, res, { replay: !!replay });
      app.lastService = { res, replay };
      app.afterService(res);
      setTimeout(() => app.go('evaluation'), 600);
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  const stepIcons = (steps) => (steps.length
    ? steps.map((p) => h('span.tk-step', { title: PROCESSES[p].n, html: stationSvg(PROCESSES[p].station, 18) }))
    : [h('span.tk-step.none', { title: 'Directo al plato' }, '—')]);

  function renderHud() {
    const r = kitchen.res;
    const frac = kitchen.gameMinutes / 480;
    clockTxt.textContent = kitchen.clockText();
    clockBar.style.width = `${(1 - frac) * 100}%`;
    clockBar.style.background = frac > 0.85 ? '#d62839' : frac > 0.6 ? '#f28c28' : '#2fa84f';
    sunEl.innerHTML = SUN(frac);
    const gain = r.revenue + r.tips - r.cogs - r.mermaValue;
    coinVal.textContent = money(gain);
    coinVal.classList.toggle('neg', gain < 0);
    balEl.innerHTML = '';
    balEl.append(...[h('span', {}, 'Ventas ', h('b', {}, money(r.revenue))), h('span', {}, 'Propinas ', h('b', {}, money(r.tips))),
      h('span.out', {}, 'Insumos ', h('b', {}, r.cogs ? `−${money(r.cogs)}` : money(0))), r.mermaValue ? h('span.out', {}, 'Merma ', h('b', {}, `−${money(r.mermaValue)}`)) : null].filter(Boolean));
    coinSub.innerHTML = '';
    coinSub.append(h('span', { html: ICONS.ok }), h('b', {}, r.served), h('span', { html: ICONS.no }), h('b', {}, r.cancelled),
      h('span', { html: ICONS.bell }), h('b', {}, kitchen.o.plan.length - kitchen.planIdx), h('small', {}, 'por llegar'),
      h('span.hud-cap', {}, `${kitchen.activeOrders().length}/${kitchen.maxOrders}`), h('small', {}, 'en marcha'));

    // Comandas: se crean una vez por número y luego sólo se actualizan (así no parpadean).
    const act = kitchen.activeOrders().slice(0, 6);
    const ids = new Set(act.map((o) => o.id));
    for (const [id, node] of ticketEls) if (!ids.has(id)) { node.el.remove(); ticketEls.delete(id); }
    const calling = kitchen.callingOrders();
    emptyTk.style.display = act.length || calling.length ? 'none' : '';
    callTk.style.display = calling.length ? '' : 'none';
    if (calling.length) {
      const worst = Math.min(...calling.map((o) => o.callLeft / o.callPatience));
      callTxt.textContent = calling.length === 1 ? `¡Cliente #${calling[0].id} quiere ordenar!` : `¡${calling.length} clientes quieren ordenar!`;
      callBar.style.width = `${Math.max(0, worst) * 100}%`;
      callBar.style.background = worst < 0.3 ? '#d62839' : worst < 0.55 ? '#f28c28' : '#2fa84f';
      callTk.classList.toggle('hurry', worst < 0.3);
      const full = kitchen.kitchenFull();
      callSub.textContent = full ? `Cocina llena (${kitchen.maxOrders} en marcha): entrega una y recíbelos` : 'Recíbelos en el comandero';
      callTk.classList.toggle('full', full);
    }
    for (const o of act) {
      let node = ticketEls.get(o.id);
      if (!node) {
        const barI = h('i');
        const comps = h('div.tk-comps');
        const note = h('small.tk-note');
        const el = h('div.tk', {},
          h('div.tk-bar', {}, barI),
          h('div.tk-top', {}, h('span.tk-no', {}, `#${o.id}`), h('span.tk-art', { html: dishPics[o.dish.n] || '' })),
          h('b.tk-name', {}, o.dish.n),
          h('small.tk-price', {}, `${kitchen.group} × ${money(o.price / kitchen.group)}${kitchen.drinks.rounds ? ` + aguas ${money(kitchen.group * kitchen.drinks.rounds * kitchen.drinks.price)}` : ''}`), comps, note);
        node = { el, barI, comps, note, sig: '' };
        ticketEls.set(o.id, node);
        tickets.append(el);
      }
      const full = o.comps.every((c) => c.filled);
      const f = Math.max(0, o.left / o.patience);
      node.el.className = `tk${full ? ' done' : ''}${f < 0.3 ? ' hurry' : ''}${o.status === 'waiting' ? ' waiting' : ''}`;
      node.barI.style.width = `${f * 100}%`;
      node.barI.style.background = f < 0.3 ? '#d62839' : f < 0.55 ? '#f28c28' : '#2fa84f';
      const sig = o.comps.map((c) => (c.filled ? 1 : 0)).join('');
      if (sig !== node.sig) {
        node.sig = sig;
        node.comps.innerHTML = '';
        node.comps.append(...o.comps.map((c) => h(`div.tk-comp${c.filled ? '.filled' : ''}`, { title: INGREDIENTS[c.ing].n },
          h('span.tk-ing', { html: ingSvg(c.ing, 24) }),
          c.filled ? h('span.tk-ok', {}, '✓') : h('div.tk-steps', {}, stepIcons(c.steps)))));
      }
      node.note.textContent = o.status === 'waiting' ? 'Esperando plato libre' : full ? '¡A la ventanilla!' : '';
      node.note.className = `tk-note${full ? ' good' : ''}`;
    }

    held.innerHTML = '';
    const me = kitchen.ctrl;
    const it = me.held;
    if (me.isBot) held.append(h('small.held-who', { style: { background: me.color } }, me.name));
    if (it) held.append(h('span.held-ico', { html: it.plate ? ICONS.bell : ingSvg(it.ing, 26) }), h('b', {}, kitchen.itemLabel(it)));
    else held.append(h('b', {}, me.working ? 'Trabajando…' : 'Manos libres'));

    const live = [...kitchen.toasts].reverse().slice(0, 3).filter((x) => kitchen.time - x.t <= 7);
    const keys = new Set(live.map((x) => `${x.t}|${x.text}`));
    for (const [k2, el] of toastEls) if (!keys.has(k2)) { el.remove(); toastEls.delete(k2); }
    for (const x of live) {
      const k2 = `${x.t}|${x.text}`;
      if (!toastEls.has(k2)) { const el = h(`div.toast2.${x.tone}`, {}, x.text); toastEls.set(k2, el); toasts.prepend(el); }
    }
  }

  setPov(pov);
  kitchen.setControl(kitchen.player); // mientras eliges se ve la fonda desde arriba, con el reloj detenido
  pov = 'top';
  kitchen.paused = true;
  raf = requestAnimationFrame(frame);

  const el = h('div.svc2', {},
    h('div.svc-wrap', {},
      canvas,
      talk,
      h('div.ov-tickets', {}, tickets),
      h('div.ov-top-right', {},
        h('button.pause-btn', { onclick: () => togglePause(), title: 'Pausa (Esc)', html: ICONS.pause }),
        toasts),
      h('div.ov-coin', {}, h('span.coin-ico', { html: COIN }), h('div', {}, h('small.coin-lbl', {}, 'Ganancia del día'), coinVal, balEl, coinSub)),
      h('div.ov-clock', {}, h('div', {}, h('small', {}, title), clockTxt, h('div.clock-bar', {}, clockBar)), sunEl),
      h('div.ov-held', {}, held),
      touchBtn, pauseLayer, chooser));
  return {
    el,
    cleanup: () => {
      cancelAnimationFrame(raf);
      done = true;
      view3d?.dispose();
      stopKitchen();
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('pointerlockchange', onLock);
      if (locked()) document.exitPointerLock();
    },
  };
}
