const { chromium } = require('playwright');
const O = './st/';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('ERR', e.message));
  const snap = async (n, w = 700) => { await p.waitForTimeout(w); await p.screenshot({ path: O + n + '.png' }); };
  await p.goto('http://localhost:8080/');
  await p.evaluate(() => { localStorage.clear(); window.mexcla.session.create('Chef Lupe'); }); await p.reload(); await p.waitForTimeout(800);
  await p.evaluate(async () => {
    const E = await import('/src/core/economy.js'); const s = E.newGame(5);
    E.openBranch(s, 'OAX');
    const extra = ['JAL', 'CDMX', 'YUC', 'NL', 'PUE', 'CHIS', 'BC', 'VER'];
    extra.forEach((r, i) => s.branches.push({ regionId: r, status: i < 6 ? 'auto' : 'monitor', residual: 4000 + i * 900, profits: [9000], completedAt: i }));
    s.capital = 380000;
    window.mexcla.state = s; window.mexcla.go('map');
  });
  await snap('map-net', 1500);
  await p.evaluate(() => window.mexcla.go('office', { tab: 'red' })); await snap('red-net', 1500);
  await p.evaluate(() => window.mexcla.go('office', { tab: 'perfil' })); await p.waitForTimeout(1000);
  await p.evaluate(() => window.mexcla.awardTrophies([{ id: 'imperio', where: 'México' }])); await snap('trofeo-pop', 900);
  await b.close();
})();
