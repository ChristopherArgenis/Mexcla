// Graba tomas del juego cuadro por cuadro con el reloj de Playwright (30 fps exactos).
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = './cap';
const VW = 1600, VH = 900;
async function setup(b, { day = 5 } = {}) {
  const p = await b.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.clock.install();
  await p.goto('http://localhost:8080/');
  await p.evaluate(() => { localStorage.clear(); window.mexcla.session.create('Chef Lupe'); });
  await p.reload(); await p.clock.runFor(1500);
  await p.evaluate(async (day) => {
    const E = await import('/src/core/economy.js');
    const s = E.newGame(5); E.openBranch(s, 'OAX');
    s.capital += 40000; window.mexcla.state = s;
  }, day);
  return p;
}
async function shoot(p, name, frames, before) {
  fs.mkdirSync(`${OUT}/${name}`, { recursive: true });
  for (let i = 0; i < frames; i++) {
    if (before) await before(i);
    await p.screenshot({ path: `${OUT}/${name}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 90 });
    await p.clock.runFor(1000 / 30);
  }
}
async function startService(p, povIndex) {
  await p.evaluate(() => window.mexcla.go('office', { tab: 'operacion' }));
  await p.clock.runFor(500);
  for (let g = 0; g < 12; g++) {
    const t = await p.textContent('.big-go');
    if (t.includes('COCINAR')) break;
    await p.click('.big-go'); await p.clock.runFor(400);
  }
  await p.click('.big-go'); await p.clock.runFor(600);
  const o = await p.$$('.pov-opt'); await o[povIndex].click(); await p.clock.runFor(300);
  // El chef automático atiende comandero y ventanilla; se adelanta a la hora pico.
  await p.evaluate(async () => {
    const { autoChef } = await import('/src/kitchen/kitchen.js');
    const k = window.mexcla.kitchen; const orig = k.update.bind(k);
    k.update = (dt, input) => { autoChef(k, dt, 0.3); return orig(dt, input); };
    document.querySelectorAll('.tuto, .hint, .tip').forEach((e) => e.remove());
  });
}
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const which = process.argv[2];
  if (which === 'top') {
    const p = await setup(b);
    await startService(p, 0);
    await p.clock.runFor(70000); // ~hora pico
    await shoot(p, 'k-top', 240);
  }
  if (which === 'fp') {
    const p = await setup(b);
    await startService(p, 1);
    await p.clock.runFor(60000);
    await shoot(p, 'k-fp', 150);
  }
  if (which === 'cook') {
    const p = await setup(b);
    await startService(p, 2);
    await p.evaluate(() => { const k = window.mexcla.kitchen; for (let i = 0; i < 1500; i++) k.update(1 / 30, {}); });
    await p.clock.runFor(200);
    await shoot(p, 'k-cook', 100);
  }
  await b.close();
})();
