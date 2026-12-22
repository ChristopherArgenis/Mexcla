const { chromium } = require('playwright');
const O = './st/';
require('fs').mkdirSync(O, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('ERR', e.message));
  const snap = async (n, w = 700) => { await p.waitForTimeout(w); await p.screenshot({ path: O + n + '.png' }); };
  await p.goto('http://localhost:8080/');
  await p.evaluate(() => { localStorage.clear(); window.mexcla.session.create('Chef Lupe'); }); await p.reload();
  await snap('title', 1500);
  await p.evaluate(async () => { const E = await import('/src/core/economy.js'); window.mexcla.state = E.newGame(5); window.mexcla.go('map'); });
  await p.waitForSelector('.mx-map'); await snap('map0');
  await p.click('.mx-map path[data-id="OAX"]', { force: true }); await snap('map1');
  await p.click('text=ABRIR MI PRIMERA FONDA'); await p.waitForSelector('.big-go'); await snap('office', 1500);
  for (const t of ['abasto', 'inventario', 'cartas', 'mejoras', 'cuadrilla']) { await p.evaluate((t) => window.mexcla.go('office', { tab: t }), t); await snap(t, 1200); }
  // Red con varias sucursales y trofeos
  await p.evaluate(async () => {
    const E = await import('/src/core/economy.js'); const s = window.mexcla.state;
    for (const r of ['JAL', 'CDMX', 'YUC', 'NL', 'PUE']) { try { E.openBranch(s, r); } catch (e) {} }
    s.capital = 1250000;
    window.mexcla.session.award('dia_de_oro', { where: 'Oaxaca' }); window.mexcla.session.award('fonda_de_leyenda', { where: 'Jalisco' });
    window.mexcla.go('office', { tab: 'red' });
  });
  await snap('red', 1500);
  await p.evaluate(() => window.mexcla.go('map')); await snap('map-red', 1200);
  await p.evaluate(() => window.mexcla.go('office', { tab: 'perfil' })); await snap('perfil', 1000);
  await p.evaluate(() => window.mexcla.awardTrophies([{ id: 'millonario' }])); await snap('trofeo', 1300);
  await b.close();
})();
