// Banco de pruebas de balance: simula un año en cada región con distintos perfiles de jugador.
// Uso: node scripts/balance.mjs [REGIONES separadas por coma] [--perfil=experto|promedio|descuidado]
import * as E from '../src/core/economy.js';
import { REGIONS } from '../src/data/regions.js';
import { Kitchen, autoChef } from '../src/kitchen/kitchen.js';
import { applyRating } from '../src/core/crew.js';

const PROFILES = {
  // Va a la central los días 1, 11 y 21, completa en directa a media semana y califica bien a los bots.
  experto: { central: [1, 11, 21], buys: [[6, 1], [16, 1], [26, 1]], topUpService: true, rating: 8, chef: 0.35 },
  // Compra lo sugerido cada ~10 días y completa el servicio.
  promedio: { buys: [[1, 1], [11, 1], [21, 1]], topUpService: true, rating: 6, chef: 0.15 },
  // Compra dos veces al mes y no completa el servicio.
  irregular: { buys: [[1, 1], [15, 1]], topUpService: false, rating: 5, chef: 0.1 },
  // Compra lo sugerido una sola vez al mes y nunca completa el servicio.
  descuidado: { buys: [[1, 1]], topUpService: false, rating: 5, chef: 0 },
};

function playService(s, prof, kind = 'festivo') {
  const k = new Kitchen({ region: E.region(s), prices: s.active.prices, inventory: s.active.inventory, upgrades: s.active.upgrades,
    crew: s.crew, plan: E.planOrders(s, kind), maxOrders: E.maxOrders(s), drinks: E.drinksFor(kind, s.active.upgrades), shiftSeconds: kind === 'domingo' ? 480 * E.SUNDAY_SHIFT : 480, rng: s.rng, group: E.GROUP, priceOf: (i) => E.marketPrice(s, i) });
  while (!k.ended) { autoChef(k, 1 / 15); k.update(1 / 15, {}); }
  const res = k.results();
  // El chef humano rescata una fracción de las mesas que los bots no alcanzaron (si había insumos).
  const rescued = Math.round(res.outcomes.filter((o) => !o.ok).length * prof.chef);
  for (let i = 0, n = 0; i < res.outcomes.length && n < rescued; i++) {
    const o = res.outcomes[i];
    if (o.ok) continue;
    const dish = E.region(s).dishes[o.di];
    if (dish.c.some((c) => s.active.inventory[c.ing] < E.GROUP)) continue;
    dish.c.forEach((c) => { s.active.inventory[c.ing] -= E.GROUP; });
    o.ok = true; n++;
    res.served++; res.cancelled--;
    const D = E.drinksFor(kind, s.active.upgrades);
    res.revenue += s.active.prices[o.di] * E.GROUP + E.GROUP * D.rounds * D.price;
    res.cogs += dish.c.reduce((t, c) => t + E.marketPrice(s, c.ing) * E.GROUP, 0) + E.GROUP * D.rounds * D.cost;
  }
  res.kind = kind;
  E.applyServiceResults(s, res);
  for (const b of res.bots) applyRating(s.crew.find((c) => c.id === b.id), prof.rating, b, kind === 'domingo' ? E.SUNDAY_XP : 1);
  return res;
}

export function simulateYear(regionId, profileName, seed = 1234) {
  const prof = PROFILES[profileName];
  const s = E.newGame(seed);
  E.openBranch(s, regionId);
  let loans = 0;
  const out = { regionId, profile: profileName, months: [] };
  for (let m = 1; m <= 12 && !s.bankrupt; m++) {
    let served = 0, orders = 0;
    while (s.active.day < E.SERVICE_DAY && !s.bankrupt) {
      if (E.serviceToday(s) === 'domingo') {
        if (prof.topUpService) { try { E.buyMissingForService(s); } catch { /* sin capital */ } }
        const r = playService(s, prof, 'domingo');
        served += r.served; orders += r.served + r.cancelled;
        if (s.needsLoan) { E.takeLoan(s); loans++; }
        continue;
      }
      if (prof.central?.includes(s.active.day)) {
        const needs = E.forecastNeeds(s);
        for (const [ing, q] of Object.entries(needs)) {
          const want = q - s.active.inventory[ing];
          if (want > 0) s.active.cart[ing] = want;
        }
        if (E.cartTotal(s) <= s.capital && E.cartTotal(s) > 0) { E.checkoutCentral(s); if (s.needsLoan) { E.takeLoan(s); loans++; } continue; }
        s.active.cart = {};
      }
      for (const [day, frac] of prof.buys) {
        if (s.active.day !== day) continue;
        const needs = E.forecastNeeds(s);
        for (const [ing, q] of Object.entries(needs)) {
          const want = Math.ceil(q * frac) - s.active.inventory[ing];
          if (want > 0) { try { E.buyDirect(s, ing, want); } catch { /* sin capital */ } }
        }
      }
      E.advanceDay(s);
      if (s.needsLoan) { E.takeLoan(s); loans++; }
    }
    if (s.bankrupt) break;
    if (prof.topUpService) { try { E.buyMissingForService(s); } catch { /* sin capital */ } }
    const res = playService(s, prof);
    served += res.served; orders += res.served + res.cancelled;
    if (s.needsLoan) { E.takeLoan(s); loans++; }
    const { sum } = E.closeMonth(s);
    if (s.needsLoan) { E.takeLoan(s); loans++; }
    out.months.push({ m, operativa: sum.operativa, ingresos: sum.ingresos, merma: sum.merma, vendidos: sum.vendidos, perdidos: sum.perdidos, served, orders, capital: s.capital });
  }
  const ms = out.months;
  const sum = (k) => ms.reduce((t, x) => t + x[k], 0);
  Object.assign(out, {
    bankrupt: s.bankrupt, loans, strikes: s.strikes,
    capital: Math.round(s.capital), debt: Math.round(s.loan?.remaining || 0),
    profit: Math.round(sum('operativa')),
    postTutorial: Math.round(ms.slice(4).reduce((t, x) => t + x.operativa, 0) / Math.max(1, ms.length - 4)),
    mermaPct: sum('merma') / Math.max(1, sum('ingresos')),
    lostPct: sum('perdidos') / Math.max(1, sum('vendidos') + sum('perdidos')),
    servedPct: sum('served') / Math.max(1, sum('orders')),
    residual: s.branches[0].residual,
    nextCost: E.expansionCost(s),
  });
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const ids = (args.find((a) => !a.startsWith('--')) || REGIONS.map((r) => r.id).join(',')).split(',');
  const profiles = args.find((a) => a.startsWith('--perfil='))?.split('=')[1].split(',') || Object.keys(PROFILES);
  const money = (v) => `${v < 0 ? '-' : ''}$${Math.abs(Math.round(v / 1000))}k`;
  for (const p of profiles) {
    console.log(`\n== ${p} ==`);
    console.log('region  capital  deuda  utilAño  util/mes(5-12)  merma  perdidas  mesas  préstamos strikes quiebra');
    const rows = ids.map((id) => simulateYear(id, p));
    for (const r of rows) {
      console.log(`${r.regionId.padEnd(6)} ${money(r.capital).padStart(8)} ${money(r.debt).padStart(6)} ${money(r.profit).padStart(8)} ${money(r.postTutorial).padStart(14)}  ${(r.mermaPct * 100).toFixed(0).padStart(4)}%  ${(r.lostPct * 100).toFixed(0).padStart(6)}%  ${(r.servedPct * 100).toFixed(0).padStart(4)}%  ${String(r.loans).padStart(8)} ${String(r.strikes).padStart(7)} ${r.bankrupt ? 'SÍ' : 'no'}`);
    }
    const med = (k) => { const v = rows.map((r) => r[k]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
    console.log(`mediana: capital ${money(med('capital'))} · util/mes ${money(med('postTutorial'))} · quiebras ${rows.filter((r) => r.bankrupt).length}/${rows.length} · siguiente plaza ${money(rows[0].nextCost)}`);
  }
}
