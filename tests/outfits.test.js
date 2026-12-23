import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/core/economy.js';
import { OUTFITS, ensureLook, outfitStatus, buyOutfit, wearOutfit } from '../src/data/outfits.js';
import { chefSvg } from '../src/ui/chefArt.js';

test('atuendos: sin sarape, cada uno se dibuja', () => {
  assert.ok(!OUTFITS.some((o) => o.id === 'sarape'));
  for (const o of OUTFITS) assert.match(chefSvg({ outfit: o.id }, 100), /^<svg[^>]+viewBox="0 0 120 170"/);
});

test('partida nueva: chef clásico puesto; partidas viejas se migran', () => {
  const s = E.newGame(7);
  assert.equal(s.look.outfit, 'chef');
  assert.ok(outfitStatus(s, 'chef').ok);
  const old = E.newGame(8);
  delete old.look;
  assert.equal(ensureLook(old).outfit, 'chef');
  old.look.outfit = 'sarape';
  assert.equal(ensureLook(old).outfit, 'chef');
});

test('candados: región, precio, reputación y franquicia', () => {
  const s = E.newGame(9);
  s.branches = [{ regionId: 'JAL', status: 'active', rep: 50 }];
  assert.ok(outfitStatus(s, 'charro').ok);
  assert.equal(outfitStatus(s, 'tehuana').ok, false);
  assert.equal(wearOutfit(s, 'tehuana'), false);
  assert.equal(outfitStatus(s, 'smoking').ok, false);
  s.branches[0].rep = 85;
  assert.ok(outfitStatus(s, 'smoking').ok);
  assert.equal(outfitStatus(s, 'ejecutivo').ok, false);
  s.branches.push({ regionId: 'PUE', status: 'auto', rep: 60 });
  assert.ok(outfitStatus(s, 'ejecutivo').ok);
  assert.ok(wearOutfit(s, 'charro'));
  assert.equal(s.look.outfit, 'charro');
});

test('comprar un atuendo descuenta el capital una sola vez', () => {
  const s = E.newGame(10);
  s.capital = 3000;
  assert.equal(buyOutfit(s, 'gala'), false);
  assert.ok(buyOutfit(s, 'guayabera'));
  assert.equal(s.capital, 500);
  assert.ok(buyOutfit(s, 'guayabera'));
  assert.equal(s.capital, 500);
  assert.ok(wearOutfit(s, 'guayabera'));
});

test('skins navideñas: sólo del 25 de diciembre al 1 de enero, gratis y para siempre', async () => {
  const { xmasOpen, grantXmas } = await import('../src/data/outfits.js');
  assert.ok(xmasOpen(new Date(2026, 11, 25)));
  assert.ok(xmasOpen(new Date(2026, 11, 31, 23, 59)));
  assert.ok(xmasOpen(new Date(2027, 0, 1, 22)));
  assert.equal(xmasOpen(new Date(2026, 11, 24, 23, 59)), false);
  assert.equal(xmasOpen(new Date(2027, 0, 2)), false);
  const s = E.newGame(12);
  const cap = s.capital;
  assert.equal(outfitStatus(s, 'navidad').ok, false);
  assert.equal(buyOutfit(s, 'navidad'), false);
  assert.ok(grantXmas(s));
  assert.equal(grantXmas(s), false);
  assert.ok(outfitStatus(s, 'navidena').ok);
  assert.ok(wearOutfit(s, 'navidena'));
  assert.equal(s.capital, cap);
});
