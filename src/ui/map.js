// Mapa nacional: cartograma de 33 regiones con expediente de viabilidad.
import { h } from './dom.js';
import { topbar } from './topbar.js';
import * as E from '../core/economy.js';
import { money } from '../core/rng.js';
import { REGIONS, REGION_BY_ID, DIFF_LABELS, SUPPLIERS, RHYTHMS } from '../data/regions.js';
import { PROCESSES, INGREDIENTS } from '../data/ingredients.js';

const STATUS = { active: ['🍳', 'Sucursal activa'], monitor: ['📡', 'Monitoreo cercano'], auto: ['🤖', 'Automatizada'] };

export function mapScreen(app, params) {
  const s = app.state;
  const sel = params.sel ? REGION_BY_ID[params.sel] : null;
  const owned = Object.fromEntries(s.branches.map((b) => [b.regionId, b]));

  const tiles = REGIONS.map((r) => {
    const b = owned[r.id];
    return h(`div.tile.d${r.diff}${sel && sel.id === r.id ? '.sel' : ''}${b ? '.owned' : ''}`, {
      style: { gridColumn: r.gx + 1, gridRow: r.gy + 1 },
      title: r.n,
      onclick: () => app.refresh({ sel: r.id }),
    }, r.id, h('small', {}, DIFF_LABELS[r.diff]), b ? h('span.badge', {}, STATUS[b.status]?.[0] || '✅') : null);
  });

  const first = s.branches.length === 0;
  const cost = E.expansionCost(s);
  const intro = first
    ? h('div.banner.info', {}, h('b', {}, 'Selección inicial libre. '), 'Elige cualquier estado para abrir tu primera fonda. Los niveles 1 a 4 son de fase asistida: recibes insumos bonificados y el subsidio te protege de la quiebra.')
    : s.yearComplete
      ? h('div.banner', {}, h('b', {}, 'Transición corporativa. '), `Tu sucursal anterior quedó a cargo de un gerente. Abrir una nueva plaza cuesta ${money(cost)} (cuotas crecientes).`)
      : s.active ? h('div.banner.info', {}, 'Ya operas una sucursal activa. Termina sus 12 meses para expandirte.') : null;

  return h('div', { style: { display: 'flex', flexDirection: 'column', height: '100%' } },
    topbar(app, s.active ? [h('button.small.verde', { onclick: () => app.go('office', { tab: 'operacion' }) }, 'Volver a la oficina')] : []),
    h('div.screen', {},
      h('div.map-wrap', {},
        h('div', {},
          h('h2', {}, 'Mapa nacional · 33 regiones · 396 niveles'),
          intro,
          h('div.cartogram', { style: { marginTop: '10px' } }, tiles),
          h('div.legend', {}, [1, 2, 3, 4, 5].map((d) => h('span', {}, h(`i.d${d}`), DIFF_LABELS[d])),
            h('span', {}, '🍳 activa · 📡 monitoreo · 🤖 automatizada'))),
        sel ? dossier(app, sel, owned[sel.id], cost) : h('div.card', {}, h('h3', {}, 'Expediente de viabilidad'),
          h('p.muted', {}, 'Selecciona una región del mapa para revisar su complejidad de recetas, red de proveedores, ritmo de comensales y volatilidad de mercancías.'),
          !first && s.yearComplete ? waitBox(app, cost) : null),
      )),
  );
}

function waitBox(app, cost) {
  const s = app.state;
  const residual = s.branches.reduce((t, b) => t + (b.status !== 'active' ? b.residual : 0), 0);
  return h('div', { style: { marginTop: '12px' } },
    h('p', {}, `Ingreso residual de tu red: ${money(residual)}/mes.`),
    s.capital < cost ? h('p.warn', {}, `Te faltan ${money(cost - s.capital)} para la siguiente apertura.`) : null,
    h('button.sec', { onclick: () => { E.waitMonth(s); app.refresh(); } }, 'Consolidar un mes (cobrar residuales)'));
}

// Qué tan seguido hay que reabastecer: los menús de mariscos castigan las compras espaciadas.
function freshness(r) {
  const ings = [...new Set(r.dishes.flatMap((d) => d.c.map((c) => c.ing)))];
  const worst = Math.max(...ings.map((i) => INGREDIENTS[i].perish));
  const avg = ings.reduce((t, i) => t + INGREDIENTS[i].perish, 0) / ings.length;
  if (worst >= 0.03 && avg >= 0.02) return h('span', {}, h('b.bad', {}, 'Exigente'), ' · cadena en frío: reabastece cada ~10 días o perderás ventas');
  if (worst >= 0.03) return h('span', {}, h('b.warn', {}, 'Media'), ' · algunos insumos muy perecederos');
  return h('span', {}, h('b.good', {}, 'Holgada'), ' · se puede comprar dos veces al mes');
}

function dossier(app, r, branch, cost) {
  const s = app.state;
  const avgSteps = r.dishes.reduce((t, d) => t + E.dishSteps(d), 0) / r.dishes.length;
  const canOpen = !s.active && !branch && s.capital >= cost;
  return h('div.card', {},
    h('div.row', {}, h('h2', { style: { margin: 0 } }, r.n), h(`span.pill`, {}, `Complejidad ${DIFF_LABELS[r.diff]}`)),
    h('p.muted', {}, r.ops),
    h('table', {},
      h('tr', {}, h('td', {}, 'Complejidad de recetas'), h('td', {}, `${avgSteps.toFixed(1)} pasos por platillo (corte, molienda, cocción simultánea)`)),
      h('tr', {}, h('td', {}, 'Red de proveedores'), h('td', {}, h('b', {}, SUPPLIERS[r.sup].n), ` · ${SUPPLIERS[r.sup].desc}`)),
      h('tr', {}, h('td', {}, 'Ritmo de comensales'), h('td', {}, h('b', {}, RHYTHMS[r.rhythm].n), ` · ${RHYTHMS[r.rhythm].desc}`)),
      h('tr', {}, h('td', {}, 'Volatilidad de mercancías'), h('td', {}, `±${Math.round(r.vol * 100)}% mensual`)),
      h('tr', {}, h('td', {}, 'Frescura de insumos'), h('td', {}, freshness(r))),
      h('tr', {}, h('td', {}, 'Renta del inmueble'), h('td', {}, `${money(r.rent)}/mes`)),
    ),
    h('h3', { style: { marginTop: '12px' } }, 'Platillos clave'),
    r.dishes.map((d) => h('div', { style: { marginBottom: '6px' } },
      h('b', {}, d.n), h('span.muted', {}, ` · precio sugerido ${money(E.refPrice(d))}`),
      h('div', {}, d.c.map((c) => h('span.step', {}, `${c.ing.replace(/_/g, ' ')}: ${c.steps.map((p) => PROCESSES[p].n.toLowerCase()).join(' → ')}`))))),
    h('div', { style: { marginTop: '12px' } },
      branch ? h('p', {}, h('b', {}, STATUS[branch.status]?.[1] || 'Operada'), branch.residual ? ` · residual ${money(branch.residual)}/mes` : '')
        : h('div.row', {},
          h('button.big.rosa', { disabled: !canOpen, onclick: () => { E.openBranch(s, r.id); app.go('office', { tab: 'operacion' }); } },
            cost ? `Abrir sucursal (${money(cost)})` : 'Abrir mi primera fonda aquí'),
          s.capital < cost ? h('span.bad', {}, 'Capital insuficiente') : null),
      !branch && s.yearComplete && s.capital < cost ? waitBox(app, cost) : null),
  );
}
