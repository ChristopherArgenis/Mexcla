import test from 'node:test';
import assert from 'node:assert/strict';
import { TROPHIES, serviceTrophies, stateTrophies } from '../src/core/trophies.js';
import { createSession, localBackend, PLAYER_NAMES, MAX_PROFILES } from '../src/core/session.js';
import * as E from '../src/core/economy.js';

const memStorage = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const ids = (l) => l.map((x) => x.id).sort();

test('trofeos: diez metas de 3 a 5 estrellas', () => {
  assert.equal(TROPHIES.length, 10);
  assert.ok(TROPHIES.every((t) => t.stars >= 3 && t.stars <= 5));
  assert.equal(new Set(TROPHIES.map((t) => t.id)).size, 10);
});

test('trofeos: una partida nueva no regala nada', () => {
  const s = E.newGame(5);
  E.openBranch(s, 'OAX');
  assert.deepEqual(stateTrophies(s), []);
  const normal = { kind: 'normal', revenue: 1800, tips: 200, cogs: 600, mermaValue: 40, served: 10, cancelled: 1 };
  assert.deepEqual(serviceTrophies(s, normal), []);
});

test('trofeos: se ganan al cumplir la meta difícil', () => {
  const s = E.newGame(5);
  E.openBranch(s, 'OAX');
  const oro = serviceTrophies(s, { kind: 'normal', revenue: 3200, tips: 300, cogs: 400, mermaValue: 0, served: 14, cancelled: 0 });
  assert.deepEqual(ids(oro), ['dia_de_oro']);
  assert.equal(oro[0].where, 'Oaxaca');
  assert.deepEqual(ids(serviceTrophies(s, { kind: 'domingo', revenue: 900, tips: 50, cogs: 300, mermaValue: 0, served: 7, cancelled: 0 })), ['domingo_perfecto']);
  assert.deepEqual(serviceTrophies(s, { kind: 'domingo', revenue: 900, tips: 50, cogs: 300, mermaValue: 5, served: 7, cancelled: 0 }), []);
  s.capital = 1e6;
  s.history = Array.from({ length: 12 }, () => ({ regionId: 'OAX', operativa: 100, prestamos: 0, merma: 0, vendidos: 320 }));
  assert.deepEqual(ids(stateTrophies(s)), ['ano_verde', 'millonario', 'ni_una_tortilla', 'sin_deber']);
  s.history[3].prestamos = 5000; s.history[11].operativa = -1;
  assert.deepEqual(ids(stateTrophies(s)), ['millonario', 'ni_una_tortilla']);
});

test('sesión: trofeos y estadísticas por jugador; cuenta en la nube aparte del límite', () => {
  const ses = createSession(localBackend(memStorage()));
  for (let i = 0; i < MAX_PROFILES; i++) ses.create(PLAYER_NAMES[i]);
  assert.throws(() => ses.create(PLAYER_NAMES[MAX_PROFILES]), /Máximo/);
  const g = ses.linkCloud('abc', PLAYER_NAMES[MAX_PROFILES], { email: 'x@y.z' });
  assert.equal(g.provider, 'cloud');
  assert.equal(ses.user().id, 'g_abc');
  assert.equal(ses.award('dia_de_oro', { where: 'Oaxaca' }), true);
  assert.equal(ses.award('dia_de_oro', { where: 'Jalisco' }), false); // sólo la primera vez cuenta
  assert.equal(ses.user().trophies.dia_de_oro.where, 'Oaxaca');
  ses.bumpStats((st) => ({ ...st, services: (st.services || 0) + 1 }));
  assert.equal(ses.user().stats.services, 1);
  ses.signIn(ses.profiles()[0].id);
  assert.deepEqual(ses.user().trophies, {}); // cada jugador tiene sus propios trofeos
});
