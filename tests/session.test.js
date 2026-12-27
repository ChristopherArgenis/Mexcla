import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession, localBackend, PLAYER_NAMES, MAX_PROFILES } from '../src/core/session.js';
import { createCrew, customizeCook, CREW_NAMES, specBonus, trainedTier } from '../src/core/crew.js';

const memStorage = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('sesión: sólo nombres de la lista, cada jugador con su propia partida', () => {
  const store = memStorage();
  store.setItem('mexcla.save.v1', '{"capital":123}'); // partida de antes de las sesiones
  const ses = createSession(localBackend(store));
  assert.equal(ses.user(), null);
  assert.throws(() => ses.create('xX_Pro_Xx'), /lista/);
  const a = ses.create(PLAYER_NAMES[0]);
  assert.equal(ses.user().id, a.id);
  assert.equal(JSON.parse(ses.readSave()).capital, 123); // la primera cuenta hereda la partida vieja
  assert.equal(store.getItem('mexcla.save.v1'), null);
  assert.throws(() => ses.create(PLAYER_NAMES[0]), /ya lo usa/);
  const b = ses.create(PLAYER_NAMES[1]);
  assert.equal(ses.readSave(), null);
  ses.writeSave('{"capital":7}');
  ses.signIn(a.id);
  assert.equal(JSON.parse(ses.readSave()).capital, 123);
  ses.signIn(b.id);
  assert.equal(JSON.parse(ses.readSave()).capital, 7);
  assert.ok(!ses.freeNames().includes(PLAYER_NAMES[0]));
  ses.remove(b.id);
  assert.equal(ses.user(), null);
  assert.equal(ses.profiles().length, 1);
  for (let i = 2; ses.profiles().length < MAX_PROFILES; i++) ses.create(PLAYER_NAMES[i]);
  assert.throws(() => ses.create(PLAYER_NAMES[10]), /Máximo/);
});

test('cuadrilla: nombre, color y especialidad se eligen de listas y no se repiten', () => {
  const crew = createCrew();
  assert.throws(() => customizeCook(crew, 'b1', { name: 'Pepito123' }), /lista/);
  assert.throws(() => customizeCook(crew, 'b1', { name: 'Beto' }), /otro cocinero/);
  assert.throws(() => customizeCook(crew, 'b1', { color: crew[1].color }), /otro cocinero/);
  customizeCook(crew, 'b1', { name: CREW_NAMES[4], skin: 'clara', hair: 'canoso', spec: 'cuchillo' });
  assert.equal(crew[0].name, CREW_NAMES[4]);
  assert.deepEqual(crew[0].look, { skin: 'clara', hair: 'canoso' });
  assert.equal(specBonus(crew[0], 'cortar'), 1.25);
  assert.equal(specBonus(crew[0], 'moler'), 1.1); // a Lupita le gusta moler: +10% aunque no sea su especialidad
  assert.equal(specBonus(crew[0], 'asar'), 1);
  const base = trainedTier(crew[1]).walk;
  customizeCook(crew, 'b2', { spec: 'pies' });
  assert.ok(trainedTier(crew[1]).walk > base);
});
