import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/core/economy.js';
import { REGIONS, REGION_BY_ID } from '../src/data/regions.js';
import { Kitchen, autoChef } from '../src/kitchen/kitchen.js';
import { applyRating, createCrew, tierFor } from '../src/core/crew.js';
import * as require_decor from '../src/core/decor.js';

const kitchenFor = (s, extra = {}) => new Kitchen({
  region: E.region(s), prices: s.active.prices, inventory: s.active.inventory, upgrades: s.active.upgrades,
  crew: [], plan: [], shiftSeconds: 480, rng: s.rng, group: E.GROUP, priceOf: (i) => E.marketPrice(s, i), ...extra,
});

// Avanza hasta el día dado; los domingos con servicio se juegan con un resultado fijo.
const advanceTo = (s, day, res = { served: 0, cancelled: 0, revenue: 0, tips: 0, cogs: 0, mermaValue: 0, outcomes: [] }) => {
  while (s.active.day < day) {
    if (E.serviceToday(s) === 'domingo') E.applyServiceResults(s, { ...res, kind: 'domingo' });
    else E.advanceDay(s);
  }
};

test('mapa: 33 regiones, posiciones únicas y 396 niveles', () => {
  assert.equal(REGIONS.length, 33);
  assert.equal(new Set(REGIONS.map((r) => r.id)).size, 33);
  assert.equal(new Set(REGIONS.map((r) => `${r.gx},${r.gy}`)).size, 33);
  assert.equal(REGIONS.length * 12, 396);
  for (const r of REGIONS) assert.equal(r.dishes.length, 3, r.id);
});

test('fase asistida: el subsidio evita números rojos en los niveles 1-4', () => {
  const s = E.newGame(1);
  E.openBranch(s, 'NL');
  s.capital = 100;
  E.advanceDay(s);
  advanceTo(s, E.SERVICE_DAY);
  assert.ok(s.capital >= 0);
  assert.equal(s.needsLoan, false);
});

test('préstamo de emergencia y quiebra al tercer strike', () => {
  const s = E.newGame(2);
  E.openBranch(s, 'CDMX');
  s.level = 5; // fuera de la fase asistida
  s.capital = -1000;
  E.checkSolvency(s);
  assert.equal(s.needsLoan, true);
  E.takeLoan(s);
  assert.ok(s.capital > 0 && s.loan);
  assert.ok(E.replayableMonths(s).length === 0); // mes 1: nada que repetir aún
  for (let i = 0; i < 3; i++) {
    s.capital = 0;
    E.payInstallment(s);
  }
  assert.equal(s.strikes, 3);
  assert.equal(s.bankrupt, true);
});

test('techo operativo: ningún platillo supera 2.0x su línea base', () => {
  const s = E.newGame(3);
  E.openBranch(s, 'OAX');
  s.active.growth = 1.3;
  s.active.rep = 100;
  s.active.prices = s.active.prices.map(() => 5);
  const reg = E.region(s);
  reg.dishes.forEach((d, i) => assert.ok(E.dailyDemand(s, i) <= E.baseDaily(reg, d) * 2 + 1e-9));
});

test('la reserva de servicio protege el inventario de las ventas ordinarias', () => {
  const s = E.newGame(4);
  E.openBranch(s, 'YUC');
  const need = E.serviceNeeds(s);
  for (const ing of Object.keys(s.active.inventory)) s.active.inventory[ing] = need[ing];
  s.active.day = E.RESERVE_FROM_DAY; // la reserva se aparta en la última semana
  E.advanceDay(s);
  for (const [ing, q] of Object.entries(need)) assert.ok(s.active.inventory[ing] >= q - 2, ing); // sólo merma
});

test('cocina: el chef prepara, emplata y entrega una mesa completa', () => {
  const s = E.newGame(5);
  E.openBranch(s, 'DGO'); // Ate con queso: membrillo:cortar, queso:cortar
  for (const ing of Object.keys(s.active.inventory)) s.active.inventory[ing] = 40;
  const k = kitchenFor(s);
  const order = k.spawnOrder(2);
  assert.equal(order.status, 'calling');
  assert.equal(k.act(k.bots[0] || { isBot: true }, k.stations.find((x) => x.kind === 'register')).ok, false); // sólo el chef toma órdenes
  assert.ok(k.act(k.player, k.stations.find((x) => x.kind === 'register')).ok);
  k.assignSlots();
  const p = k.player;
  const tabla = k.stations.find((x) => x.kind === 'tabla');
  for (const c of order.comps) {
    assert.ok(k.act(p, k.stations.find((x) => x.kind === 'crate' && x.ing === c.ing)).ok);
    assert.ok(k.act(p, tabla).ok); // coloca y empieza a cortar
    while (!k.work(p, tabla, 0.1));
    assert.ok(k.act(p, tabla).ok); // recoge cortado
    assert.ok(k.act(p, order.slot).ok); // emplata
  }
  assert.ok(k.act(p, order.slot).ok); // toma el plato completo
  assert.ok(k.act(p, k.stations.find((x) => x.kind === 'window')).ok);
  assert.equal(k.res.served, 1);
  assert.equal(k.res.revenue, s.active.prices[2] * E.GROUP);
  assert.equal(s.active.inventory.membrillo, 40 - E.GROUP);
});

test('cocina: sin insumos la comanda se cancela de inmediato por desabasto', () => {
  const s = E.newGame(6);
  E.openBranch(s, 'BC');
  for (const ing of Object.keys(s.active.inventory)) s.active.inventory[ing] = 0;
  const k = kitchenFor(s);
  const o = k.takeOrder(k.spawnOrder(0));
  assert.equal(o.status, 'cancelled');
  assert.match(o.reason, /Desabasto/);
});

test('cocina: lo que se deja en el comal se quema', () => {
  const s = E.newGame(7);
  E.openBranch(s, 'NL');
  s.active.inventory.huevo = 8;
  const k = kitchenFor(s);
  const comal = k.stations.find((x) => x.kind === 'comal');
  k.act(k.player, k.stations.find((x) => x.kind === 'crate' && x.ing === 'huevo'));
  k.act(k.player, comal);
  for (let t = 0; t < 30; t += 0.1) k.update(0.1, {});
  assert.equal(comal.item.burned, true);
});

test('bots: el nivel Super Hard sirve más mesas que el nivel Fácil', () => {
  const run = (tier) => {
    const s = E.newGame(11);
    E.openBranch(s, 'PUE');
    for (const ing of Object.keys(s.active.inventory)) s.active.inventory[ing] = 200;
    s.crew.forEach((b) => { b.tier = tier; });
    const k = kitchenFor(s, { crew: s.crew, plan: E.planOrders(s) });
    while (!k.ended) { autoChef(k, 1 / 20); k.update(1 / 20, {}); }
    return k.res.served;
  };
  assert.ok(run(4) > run(1));
});

test('comandero: sin chef no entra ninguna comanda y los clientes se van', () => {
  const s = E.newGame(12);
  E.openBranch(s, 'PUE');
  for (const ing of Object.keys(s.active.inventory)) s.active.inventory[ing] = 200;
  const k = kitchenFor(s, { crew: s.crew, plan: E.planOrders(s) });
  while (!k.ended) k.update(1 / 20, {});
  assert.equal(k.res.served, 0);
  assert.ok(k.res.cancelled > 0);
});

test('calificaciones: suben experiencia, nivel y memoria táctica', () => {
  const [bot] = createCrew();
  const log = { tasksDone: 20, decisions: [{ chosen: [1, 0.1, 1, 0, 1, 0], expected: [0.5, 0.3, 0.2, 0.3, 0.6, 0.2] }] };
  const before = bot.w[2];
  for (let i = 0; i < 6; i++) applyRating(bot, 10, log);
  assert.ok(bot.w[2] > before, 'refuerza entregar platos');
  assert.equal(bot.tier, tierFor(bot.xp));
  assert.ok(bot.tier >= 3);
  assert.ok(bot.memory.length > 0);
  const w = bot.w[2];
  applyRating(bot, 1, log);
  assert.ok(bot.w[2] < w, 'castiga con calificación baja');
});

test('un año completo pasa la sucursal a régimen pasivo', () => {
  const s = E.newGame(8);
  E.openBranch(s, 'AGS');
  s.capital = 1e7;
  for (let m = 0; m < 12; m++) {
    advanceTo(s, E.SERVICE_DAY);
    E.applyServiceResults(s, { served: 15, cancelled: 1, revenue: 9000, tips: 300, cogs: 2500, mermaValue: 100, outcomes: [] });
    E.closeMonth(s);
  }
  assert.equal(s.yearComplete, true);
  assert.equal(s.active, null);
  assert.equal(s.branches[0].status, 'monitor');
  assert.ok(s.branches[0].residual > 0);
  assert.ok(E.expansionCost(s) > 0);
  E.openBranch(s, 'ZAC');
  assert.equal(REGION_BY_ID[s.active.regionId].n, 'Zacatecas');
});

test('balance: el experto gana más que el promedio y el descuidado pierde', async () => {
  const { simulateYear } = await import('../scripts/balance.mjs');
  for (const id of ['NL', 'OAX']) {
    const exp = simulateYear(id, 'experto');
    const avg = simulateYear(id, 'promedio');
    const bad = simulateYear(id, 'descuidado');
    assert.ok(exp.capital > avg.capital, `${id}: experto ${exp.capital} vs promedio ${avg.capital}`);
    assert.ok(avg.postTutorial > 0 && !avg.bankrupt, `${id}: el promedio debe ser rentable`);
    assert.ok(bad.postTutorial < 0, `${id}: el descuidado debe perder`);
    assert.ok(avg.capital > avg.nextCost, `${id}: el promedio puede pagar la siguiente plaza`);
  }
});

test('domingos: servicio los días 7, 14 y 21; el festivo cierra el mes', () => {
  const s = E.newGame(9);
  E.openBranch(s, 'OAX');
  advanceTo(s, 7);
  assert.equal(E.serviceToday(s), 'domingo');
  assert.throws(() => E.advanceDay(s), /domingo/);
  assert.ok(E.serviceOrders(s) < E.expectedOrders(s));
  // Ritmo del domingo: 7-11 mesas, la primera llega pronto y no hay huecos muertos.
  const plan = E.planOrders({ ...s, rng: { ...s.rng } }, 'domingo');
  assert.ok(plan.length >= 7 && plan.length <= 11);
  assert.ok(plan[0].t < 60);
  plan.slice(1).forEach((p, i) => assert.ok(p.t - plan[i].t < 90));
  assert.ok(plan.at(-1).t <= 390);
  const level = s.level;
  E.applyServiceResults(s, { kind: 'domingo', served: 6, cancelled: 1, revenue: 3000, tips: 120, cogs: 900, mermaValue: 0, outcomes: [{ di: 0, ok: true }] });
  assert.equal(E.serviceToday(s), null);
  assert.equal(s.level, level); // el domingo no sube de nivel
  const entry = E.advanceDay(s);
  assert.equal(entry.service, true);
  assert.equal(entry.revenue, 3120);
  advanceTo(s, 28);
  assert.equal(E.serviceToday(s), null); // el 28 se descansa
  advanceTo(s, E.SERVICE_DAY);
  assert.equal(E.serviceToday(s), 'festivo');
  assert.equal(Object.keys(s.active.sundays).length, 3);
});

test('cuadrilla: se contratan los puestos 3 y 4 con dinero del juego, y no más', () => {
  const s = E.newGame(21);
  E.openBranch(s, 'PUE');
  s.capital = 1000;
  assert.throws(() => E.hireCook(s), /Capital insuficiente/);
  s.capital = 200000;
  const c3 = E.hireCost(s);
  const b3 = E.hireCook(s);
  assert.equal(s.capital, 200000 - c3);
  assert.equal(s.crew.length, 3);
  assert.equal(b3.tier, 1);
  assert.ok(!s.crew.slice(0, 2).some((b) => b.name === b3.name || b.color === b3.color), 'nombre y color libres');
  assert.ok(E.hireCost(s) > c3, 'el 4.º puesto cuesta más');
  E.hireCook(s);
  assert.equal(s.crew.length, 4);
  assert.equal(E.hireCost(s), null);
  assert.throws(() => E.hireCook(s), /completa/);
  assert.equal(new Set(s.crew.map((b) => b.id)).size, 4);
});

test('cuadrilla: con 4 cocineros la cocina sirve al menos lo mismo que con 2', () => {
  const run = (n) => {
    const s = E.newGame(13);
    E.openBranch(s, 'PUE');
    for (const ing of Object.keys(s.active.inventory)) s.active.inventory[ing] = 200;
    s.capital = 500000;
    while (s.crew.length < n) E.hireCook(s);
    const k = kitchenFor(s, { crew: s.crew, plan: E.planOrders(s) });
    while (!k.ended) { autoChef(k, 1 / 20); k.update(1 / 20, {}); }
    return k.res.served;
  };
  const two = run(2), four = run(4);
  assert.ok(four >= two, `4 cocineros (${four}) vs 2 (${two})`);
});

test('eventos: llega a lo más uno al mes y aceptar la boda deja anticipo y más mesas', () => {
  let found = null;
  for (let seed = 1; seed < 400 && !found; seed++) {
    const s = E.newGame(seed);
    E.openBranch(s, 'PUE');
    s.capital = 500000;
    for (const ing of Object.keys(s.active.inventory)) s.active.inventory[ing] = 500;
    advanceTo(s, 26);
    if (s.active.event?.kind === 'boda' && s.active.event.status === 'offer') found = s;
  }
  assert.ok(found, 'alguna partida recibe una boda');
  const s = found;
  const before = s.capital, orders = E.serviceOrders(s, 'festivo');
  E.acceptEvent(s);
  assert.equal(s.active.event.status, 'active');
  assert.ok(s.capital > before, 'anticipo cobrado');
  s.active.day = s.active.event.forDay;
  assert.ok(E.serviceOrders(s, E.serviceToday(s) || 'festivo') >= orders, 'más mesas el día de la boda');
  const rep = s.active.rep;
  E.applyServiceResults(s, { kind: E.serviceToday(s) || 'festivo', served: 10, cancelled: 0, revenue: 0, tips: 0, cogs: 0, mermaValue: 0, outcomes: [] });
  assert.equal(s.active.event.status, 'done');
  assert.ok(s.active.rep > rep, 'boda bien servida sube la reputación');
  assert.throws(() => E.acceptEvent(s), /pendiente/);
});

test('eventos: los turistas suben la demanda una semana y la oferta caduca a los 3 días', () => {
  const s = E.newGame(3);
  E.openBranch(s, 'PUE');
  s.capital = 500000;
  for (const ing of Object.keys(s.active.inventory)) s.active.inventory[ing] = 500;
  s.active.event = { kind: 'turistas', status: 'offer', offeredDay: s.active.day };
  const d0 = E.dailyDemand(s, 0);
  E.acceptEvent(s);
  assert.ok(E.dailyDemand(s, 0) > d0);
  advanceTo(s, s.active.event.until);
  assert.equal(s.active.event.status, 'done');
  const s2 = E.newGame(4);
  E.openBranch(s2, 'PUE');
  for (const ing of Object.keys(s2.active.inventory)) s2.active.inventory[ing] = 500;
  s2.active.day = 2;
  s2.active.event = { kind: 'critico', status: 'offer', offeredDay: 2 };
  advanceTo(s2, 5);
  assert.equal(s2.active.event.status, 'missed');
});

test('personalidad: le encanta su especialidad, el ánimo afecta el rendimiento y se cansa tras servir', async () => {
  const { trainedTier, specBonus, loves } = await import('../src/core/crew.js');
  const s = E.newGame(8);
  E.openBranch(s, 'PUE');
  const [lupe] = s.crew; // alegre, le gusta moler
  lupe.spec = 'molcajete';
  assert.ok(loves(lupe));
  assert.ok(specBonus(lupe, 'moler') > 1.25 * 1.1 - 1e-9);
  const happy = trainedTier({ ...lupe, mood: 100 }), tired = trainedTier({ ...lupe, mood: 20 });
  assert.ok(happy.hands > tired.hands && happy.mistake < tired.mistake);
  const m0 = lupe.mood;
  E.applyServiceResults(s, { kind: 'domingo', served: 4, cancelled: 8, revenue: 0, tips: 0, cogs: 0, mermaValue: 0, outcomes: [] });
  assert.ok(lupe.mood < m0, 'un servicio pesado cansa');
  const m1 = lupe.mood; s.active.day = 2; E.advanceDay(s);
  assert.ok(lupe.mood > m1, 'descansar recupera ánimo');
});

test('decoración: se compra con dinero del juego, se coloca en su lugar y da bonos', () => {
  const s = E.newGame(9);
  E.openBranch(s, 'PUE');
  s.capital = 100000;
  const d0 = E.dailyDemand(s, 0);
  assert.equal(E.buyDecor(s, 'talavera'), 'pared-a');
  assert.ok(E.dailyDemand(s, 0) > d0, 'el mural atrae clientes');
  assert.throws(() => E.buyDecor(s, 'talavera'), /Ya tienes/);
  const { placeDecor, removeDecor, decorBonus } = require_decor;
  assert.throws(() => placeDecor(s, 'talavera', 'piso-a'), /pared/);
  placeDecor(s, 'talavera', 'pared-b');
  assert.equal(s.decor.placed['pared-b'], 'talavera');
  assert.equal(s.decor.placed['pared-a'], undefined);
  removeDecor(s, 'talavera');
  assert.equal(decorBonus(s, 'demanda'), 0);
  const cap = s.capital;
  E.setDecorStyle(s, 'rockola', 'dorada');
  assert.ok(s.capital < cap);
  E.setDecorStyle(s, 'rockola', 'roja');
  E.setDecorStyle(s, 'rockola', 'dorada');
  assert.equal(s.capital, cap - 9000, 'un estilo comprado no se vuelve a cobrar');
  s.capital = 0;
  assert.throws(() => E.buyDecor(s, 'fuente'), /Capital/);
});

test('adornos con potenciador: cocina más rápida, menos merma, Central más barata y aguas más caras', () => {
  const s = E.newGame(11);
  E.openBranch(s, 'PUE');
  s.capital = 500000;
  const { decorBonus, DECOR, DECOR_SLOTS } = require_decor;
  // Cada adorno tiene un lugar que existe y al menos un bono.
  for (const it of Object.values(DECOR)) { assert.ok(Object.values(DECOR_SLOTS).some((sl) => sl.kind === it.kind)); assert.ok(Object.keys(it.bonus).length); }
  const ing = Object.keys(s.active.inventory)[0];
  const central0 = E.centralPrice(s, ing);
  E.buyDecor(s, 'comal'); E.buyDecor(s, 'alacena'); E.buyDecor(s, 'bici'); E.buyDecor(s, 'barril');
  assert.equal(decorBonus(s, 'coccion'), 0.06);
  assert.equal(decorBonus(s, 'merma'), 0.1);
  assert.ok(E.centralPrice(s, ing) < central0, 'la bici abarata la Central');
  assert.equal(E.drinksFor('festivo', {}, decorBonus(s, 'bebidas')).price, E.DRINK_PRICE + 3);
  const k0 = kitchenFor(s), k1 = kitchenFor(s, { boost: { coccion: decorBonus(s, 'coccion'), corte: 0.08, paciencia: 0.06 } });
  assert.ok(k1.autoSpeed > k0.autoSpeed && k1.manualSpeed > k0.manualSpeed && k1.patienceMult > k0.patienceMult);
  // Los bonos que reducen tienen tope.
  s.decor.placed = { 'cocina-a': 'alacena', 'piso-a': 'tinaja', 'piso-b': 'tinaja', 'pared-a': 'tinaja', 'pared-b': 'tinaja' };
  assert.equal(decorBonus(s, 'merma'), 0.3);
});
