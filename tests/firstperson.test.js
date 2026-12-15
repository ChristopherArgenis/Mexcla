import test from 'node:test';
import assert from 'node:assert/strict';
import { ChefShift, FP } from '../src/kitchen/firstperson.js';

const step = (s, secs) => { for (let t = 0; t < secs; t += 0.05) s.update(0.05); };

test('comal: poner, voltear al punto y sacar una tortilla', () => {
  const s = new ChefShift(() => 0.5);
  s.lookAt(0);
  assert.equal(s.act(0), 'lay');
  assert.equal(s.act(0), 'early');
  step(s, FP.COOK * 1.1);
  assert.equal(s.act(0), 'flip');
  step(s, FP.COOK * 1.1);
  assert.equal(s.act(0), 'take');
  assert.equal(s.stock.tortilla, 1);
  assert.equal(s.perfect, 2);
});

test('comal: si te descuidas se quema y hay que tirarla', () => {
  const s = new ChefShift(() => 0.5);
  s.lookAt(0); s.act(1);
  step(s, FP.COOK * FP.BURN + 0.5);
  assert.ok(s.comal[1].burned);
  assert.equal(s.burned, 1);
  assert.equal(s.act(), 'toss');
  assert.equal(s.comal[1], null);
});

test('tabla y molcajete rinden dos porciones', () => {
  const s = new ChefShift(() => 0.5);
  s.lookAt(1);
  for (let i = 0; i < FP.CHOPS; i++) s.act();
  assert.equal(s.stock.cebolla, 2);
  s.lookAt(2);
  for (let i = 0; i < FP.GRINDS; i++) s.act();
  assert.equal(s.stock.salsa, 2);
});

test('servir gasta lo pedido y paga; si falta algo no se entrega', () => {
  const s = new ChefShift(() => 0.5);
  step(s, 1.5);
  const o = s.orders[0];
  assert.ok(o);
  assert.equal(s.serve(0), null);
  assert.ok(s.events.some((e) => e.type === 'missing'));
  s.stock = { tortilla: 9, cebolla: 9, salsa: 9 };
  const before = { ...s.stock };
  assert.ok(s.serve(0));
  for (const k of Object.keys(o.need)) assert.equal(s.stock[k], before[k] - o.need[k]);
  assert.ok(s.money >= o.price);
  assert.equal(s.served, 1);
});

test('las comandas se van si esperan de más y el turno termina', () => {
  const s = new ChefShift(() => 0.5);
  step(s, FP.LEN + 1);
  assert.ok(s.lost >= 1);
  assert.ok(s.ended);
  assert.ok(s.orders.length <= FP.MAX_ORDERS);
  assert.equal(s.act(), null);
});
