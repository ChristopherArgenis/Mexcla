import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/core/economy.js';
import { Kitchen } from '../src/kitchen/kitchen.js';
import { Bot } from '../src/kitchen/bots.js';
import { TRAINING, trainCost, ensureTraining } from '../src/core/crew.js';

const kitchenFor = (s, extra = {}) => new Kitchen({
  region: E.region(s), prices: s.active.prices, inventory: s.active.inventory, upgrades: s.active.upgrades,
  crew: s.crew, plan: [], shiftSeconds: 480, rng: s.rng, group: E.GROUP, priceOf: (i) => E.marketPrice(s, i), ...extra,
});

test('tope de comandas: 4 en marcha los primeros meses, 5 después', () => {
  const s = E.newGame(21);
  E.openBranch(s, 'JAL');
  for (const ing of Object.keys(s.active.inventory)) s.active.inventory[ing] = 300;
  assert.equal(E.maxOrders(s), 4);
  const k = kitchenFor(s, { maxOrders: E.maxOrders(s) });
  const reg = k.stations.find((st) => st.kind === 'register');
  for (let i = 0; i < 7; i++) k.spawnOrder(i % k.dishes.length);
  for (let i = 0; i < 7; i++) k.act(k.player, reg);
  assert.equal(k.activeOrders().length, 4);
  assert.equal(k.callingOrders().length, 3);
  assert.match(k.act(k.player, reg).msg, /Cocina llena/);
  s.active.month = 4;
  assert.equal(E.maxOrders(s), 5);
});

test('comandero y ventanilla separados; la ventanilla tiene dos espacios', () => {
  const s = E.newGame(22);
  E.openBranch(s, 'OAX');
  const k = kitchenFor(s);
  const reg = k.stations.find((st) => st.kind === 'register');
  const wins = k.stations.filter((st) => st.kind === 'window');
  assert.equal(wins.length, 2);
  assert.ok(Math.min(...wins.map((w) => Math.abs(w.x - reg.x))) >= 3, 'al menos dos barras entre recibir y entregar');
  assert.equal(Math.abs(wins[0].x - wins[1].x), 1);
});

test('entrenar a un cocinero cobra, sube su nivel y lo hace más rápido', () => {
  const s = E.newGame(23);
  E.openBranch(s, 'PUE');
  const lupe = s.crew[0];
  const before = new Bot(lupe, kitchenFor(s), [4.5, 7.5]);
  const cap = s.capital;
  const cost = trainCost(lupe, 'piernas');
  E.trainBot(s, 'b1', 'piernas');
  E.trainBot(s, 'b1', 'manos');
  E.trainBot(s, 'b1', 'foco');
  assert.equal(lupe.train.piernas, 1);
  assert.ok(s.capital < cap - cost);
  const after = new Bot(lupe, kitchenFor(s), [4.5, 7.5]);
  assert.ok(after.speed > before.speed);
  assert.ok(after.skill > before.skill);
  assert.ok(after.tier.mistake < before.tier.mistake);
  for (let i = 1; i < TRAINING.piernas.max; i++) E.trainBot(s, 'b1', 'piernas');
  assert.throws(() => E.trainBot(s, 'b1', 'piernas'), /máximo/);
  const old = [{ id: 'x', name: 'Viejo' }];
  ensureTraining(old);
  assert.deepEqual(old[0].train, { piernas: 0, manos: 0, cabeza: 0, foco: 0 });
});

test('jugar con los ojos de un cocinero: tú lo mueves y el chef atiende solo', () => {
  const s = E.newGame(24);
  E.openBranch(s, 'JAL');
  for (const ing of Object.keys(s.active.inventory)) s.active.inventory[ing] = 300;
  const k = kitchenFor(s, { maxOrders: 4 });
  const lupe = k.bots[0];
  k.setControl(lupe);
  assert.equal(k.ctrl, lupe);
  // El cocinero que controlas no recibe clientes: es ley de la casa.
  const reg = k.stations.find((st) => st.kind === 'register');
  assert.match(k.act(lupe, reg).msg, /chef/);
  // En primera persona: A/D giran, W avanza hacia donde miras.
  const yaw0 = lupe.yaw;
  k.update(0.25, { fp: true, right: true });
  assert.ok(lupe.yaw > yaw0);
  const [x0, y0] = [lupe.x, lupe.y];
  k.update(0.2, { fp: true, up: true });
  assert.ok(Math.hypot(lupe.x - x0, lupe.y - y0) > 0.3);
  // Llega un cliente y el chef en piloto automático lo atiende.
  k.spawnOrder(0);
  for (let i = 0; i < 300 && k.callingOrders().length; i++) k.update(0.05, { fp: true });
  assert.equal(k.callingOrders().length, 0);
  assert.equal(k.activeOrders().length, 1);
  // De vuelta a la vista de siempre, Lupita vuelve a pensar sola.
  k.setControl();
  assert.equal(k.ctrl, k.player);
  assert.equal(lupe.task, null);
});

test('mesa que se va: lo emplatado pasa a la siguiente igual y, si se enfría, es merma', () => {
  const s = E.newGame(25);
  E.openBranch(s, 'JAL');
  for (const ing of Object.keys(s.active.inventory)) s.active.inventory[ing] = 300;
  const k = kitchenFor(s, { crew: [], maxOrders: 4 });
  const serve = () => { k.spawnOrder(0); const o = k.takeOrder(); k.assignSlots(); return o; };
  const a = serve();
  a.comps[0].filled = true;
  k.cancelOrder(a, 'El cliente se fue sin comer');
  const b = serve();
  assert.equal(b.comps[0].filled, true);
  assert.equal(k.res.reused, 1);
  assert.equal(k.res.mermaValue, 0);
  b.comps[0].filled = true;
  k.cancelOrder(b, 'El cliente se fue sin comer');
  for (let t = 0; t < 50; t += 0.1) k.update(0.1, {});
  assert.equal(k.spare.length, 0);
  assert.ok(k.res.mermaValue > 0);
});

test('primera persona con mouse: A/D caminan de lado y la mirada sube y baja con tope', () => {
  const s = E.newGame(26);
  E.openBranch(s, 'JAL');
  const k = kitchenFor(s, { crew: [] });
  const p = k.player;
  p.yaw = 0; p.fx = 1; p.fy = 0;
  const [x0, y0] = [p.x, p.y];
  // Mirando hacia +x, "derecha" es +y en la cuadrícula: se mueve de lado sin girar.
  for (let i = 0; i < 3; i++) k.update(0.1, { fp: true, strafe: true, right: true });
  assert.equal(p.yaw, 0);
  assert.ok(Math.abs(p.x - x0) < 0.01 && p.y - y0 > 0.5);
  k.update(0.05, { fp: true, pitch: 5 });
  assert.equal(p.pitch, 0.45);
  k.update(0.05, { fp: true, pitch: -5 });
  assert.equal(p.pitch, -0.3);
});

test('mejoras nuevas: vitroleros suben el agua, rockola la propina, baño maría y extractor dan más tiempo', () => {
  const s = E.newGame(27);
  E.openBranch(s, 'JAL');
  assert.equal(E.drinksFor('domingo', { vitroleros: 2 }).price, E.DRINK_PRICE + 2 * E.DRINK_UP);
  const k0 = kitchenFor(s, { crew: [] });
  const k1 = kitchenFor(s, { crew: [], upgrades: { extractor: 1, banomaria: 2, rockola: 1 } });
  assert.ok(k1.burnMult > k0.burnMult);
  assert.equal(k1.spareLife, k0.spareLife + 40);
  assert.ok(k1.tipMult > 1);
});
