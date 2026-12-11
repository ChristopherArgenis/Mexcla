// Mapa nacional: los 32 estados con su silueta real, más la zona insular, y el expediente de viabilidad.
import { h } from './dom.js';
import { icon } from './icons.js';
import { cookTip } from './shell.js';
import { ingSvg, dishSvg, CAT_BG } from './art.js';
import * as E from '../core/economy.js';
import { money } from '../core/rng.js';
import { REGIONS, REGION_BY_ID, DIFF_LABELS, SUPPLIERS, RHYTHMS } from '../data/regions.js';
import { PROCESSES, INGREDIENTS } from '../data/ingredients.js';
import { STATE_PATHS, STATE_CENTERS, MAP_W, MAP_H } from '../data/mexicoMap.js';

const STATUS = { active: ['🍳', 'Sucursal activa'], monitor: ['📡', 'Monitoreo cercano'], auto: ['🤖', 'Automatizada'] };
export const DIFF_COLORS = ['', '#5fd38a', '#b6dd5a', '#f2c14e', '#ffa24c', '#ff6b7d'];

function mapSvg(sel, owned) {
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const shape = (r) => {
    const cls = ['st', owned[r.id] ? 'owned' : ''].join(' ');
    return `<path class="${cls}" data-id="${r.id}" d="${STATE_PATHS[r.id]}" fill="${DIFF_COLORS[r.diff]}"><title>${esc(r.n)}</title></path>`;
  };
  // El estado elegido se dibuja al final, levantado y con su sombra.
  const shapes = REGIONS.filter((r) => !sel || r.id !== sel.id).map(shape).join('') + (sel
    ? `<g class="raised"><path d="${STATE_PATHS[sel.id]}" class="st-shadow" transform="translate(0 7)"/><path class="st sel" data-id="${sel.id}" d="${STATE_PATHS[sel.id]}" transform="translate(0 -4)" fill="${DIFF_COLORS[sel.diff]}"><title>${esc(sel.n)}</title></path></g>`
    : '');
  // Marcadores para poder tocar los estados pequeños y las islas.
  const STAR = 'M0 -8l2.4 5 5.4.6-4 3.7 1.1 5.3L0 3.9l-4.9 2.7 1.1-5.3-4-3.7 5.4-.6z';
  const pins = REGIONS.map((r) => {
    const [x, y] = STATE_CENTERS[r.id];
    const b = owned[r.id];
    const isSel = sel && sel.id === r.id;
    const isl = r.id === 'ISL' ? `<circle cx="${x}" cy="${y}" r="20" class="isl-ring" data-id="ISL"/>` : '';
    const body = b ? `<circle r="15" class="star-pin"/><path d="${STAR}" class="star"/>`
      : isSel ? '' : '<circle r="6" class="dot"/>';
    return `${isl}<g class="pin${b ? ' owned' : ''}" data-id="${r.id}" transform="translate(${x} ${y - (isSel ? 4 : 0)})">${body}<title>${esc(r.n)}</title></g>`;
  }).join('');
  let marker = '';
  if (sel) {
    const [x, y] = STATE_CENTERS[sel.id];
    const label = sel.n.length > 18 ? sel.id : sel.n;
    const w = label.length * 9 + 26;
    const lx = Math.min(Math.max(x, w / 2), MAP_W - w / 2);
    marker = `<g class="sel-marker" transform="translate(${x} ${y - 4})"><g class="bob"><path d="M0 0c-10-12-16-18-16-27a16 16 0 0 1 32 0c0 9-6 15-16 27z"/><circle cy="-27" r="6"/></g></g>
      <g transform="translate(${lx} ${y - 62})"><g class="sel-label"><rect x="${-w / 2}" y="-16" width="${w}" height="30" rx="12"/><text y="5" text-anchor="middle">${esc(label)}</text></g></g>`;
  }
  return `<svg viewBox="-10 -10 ${MAP_W + 20} ${MAP_H + 20}" class="mx-map" role="img" aria-label="Mapa de México por estados">${shapes}${pins}${marker}</svg>`;
}

export function mapScreen(app, params) {
  const s = app.state;
  const sel = params.sel ? REGION_BY_ID[params.sel] : null;
  const owned = Object.fromEntries(s.branches.map((b) => [b.regionId, b]));
  const first = s.branches.length === 0;
  const cost = E.expansionCost(s);

  const intro = first
    ? h('div.banner', {}, h('b', {}, 'Elige dónde abrir tu primera fonda. '), 'La primera apertura es gratis. Los niveles 1 a 4 son asistidos: recibes insumos bonificados y el subsidio te protege de la quiebra.')
    : s.yearComplete
      ? h('div.banner', {}, h('b', {}, 'Transición corporativa. '), `Tu sucursal anterior quedó a cargo de un gerente. Abrir una nueva plaza cuesta ${money(cost)}.`)
      : s.active ? h('div.banner.info', {}, 'Ya operas una sucursal activa. Termina sus 12 meses para expandirte.') : null;

  const holder = h('div.map-holder', {
    html: mapSvg(sel, owned),
    onclick: (e) => { const t = e.target.closest('[data-id]'); if (t) app.refresh({ sel: t.dataset.id }); },
  });

  return h('div.map-screen', {},
    h('header.hud-bar.map-hud', {},
      h('div.side-logo.inline', {}, 'MEXCLA'),
      h('b.map-title', {}, 'Mapa de México · 33 regiones · 396 niveles'),
      h('div.grow'),
      h('div.pill-res', { title: 'Capital' }, h('span.sym.oro', {}, '$'), h('b', {}, money(s.capital))),
      h('div.pill-res', { title: 'Sucursales abiertas' }, icon('red', 22), h('b', {}, `${s.branches.length} / 33`)),
      s.active ? h('button.verde', { onclick: () => app.go('office', { tab: 'operacion' }) }, 'Volver a la oficina') : null,
      h('button.sec', { onclick: () => app.go('title') }, 'Menú')),
    h('div.map-body', {},
      h('section.panel.map-panel', {},
        intro,
        holder,
        h('div.legend', {}, [1, 2, 3, 4, 5].map((d) => h('span', {}, h('i', { style: { background: DIFF_COLORS[d] } }), DIFF_LABELS[d])),
          h('span', {}, h('i.star', {}, '★'), 'Tus sucursales'))),
      sel ? dossier(app, sel, owned[sel.id], cost) : h('section.panel.dossier', {},
        h('h2', {}, 'Expediente de viabilidad'),
        h('p.muted', {}, 'Toca un estado del mapa para revisar sus recetas, proveedores, ritmo de comensales y volatilidad de mercancías.'),
        !first && s.yearComplete ? waitBox(app, cost) : null)));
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
  const stat = (label, value) => h('div.stat-row', {}, h('small', {}, label), h('div', {}, value));
  return h('section.panel.dossier', {},
    h('div.row', {}, h('h2', { style: { margin: 0 } }, r.n),
      h('span.diff-chip', { style: { background: DIFF_COLORS[r.diff] } }, `Complejidad ${DIFF_LABELS[r.diff]}`)),
    h('p.muted', {}, r.ops),
    stat('Recetas', `${avgSteps.toFixed(1)} pasos por platillo`),
    stat('Proveedores', [h('b', {}, SUPPLIERS[r.sup].n), ` · ${SUPPLIERS[r.sup].desc}`]),
    stat('Comensales', [h('b', {}, RHYTHMS[r.rhythm].n), ` · ${RHYTHMS[r.rhythm].desc}`]),
    stat('Volatilidad', `±${Math.round(r.vol * 100)}% mensual`),
    stat('Frescura', freshness(r)),
    stat('Renta', `${money(r.rent)}/mes`),
    h('h3', { style: { marginTop: '12px' } }, 'Platillos clave'),
    r.dishes.map((d) => h('div.dish-card', {},
      h('div.dish-row', {}, h('b', {}, d.n), h('span.muted', {}, `sugerido ${money(E.refPrice(d))}`)),
      h('div.dish-ings', {}, d.c.map((c) => h('span.ing-chip', { title: `${INGREDIENTS[c.ing].n}: ${c.steps.map((p) => PROCESSES[p].n.toLowerCase()).join(' → ')}` },
        h('span.ing-ico', { style: { background: CAT_BG[INGREDIENTS[c.ing].cat] }, html: ingSvg(c.ing, 24) }),
        h('span', {}, INGREDIENTS[c.ing].n)))))),
    h('div.grow'),
    regionTip(s, r),
    h('div', { style: { marginTop: '4px' } },
      branch ? h('p', {}, h('b', {}, STATUS[branch.status]?.[1] || 'Operada'), branch.residual ? ` · residual ${money(branch.residual)}/mes` : '')
        : h('div.row', {},
          h('button.big-go.rosa.open-btn', { disabled: !canOpen, onclick: () => { E.openBranch(s, r.id); app.go('office', { tab: 'operacion' }); } },
            h('span.big-label', {}, h('b', {}, cost ? 'ABRIR SUCURSAL AQUÍ' : 'ABRIR MI PRIMERA FONDA'), h('small', {}, cost ? `Costo de apertura ${money(cost)}` : 'La primera apertura es gratis'))),
          s.capital < cost ? h('span.bad', {}, 'Capital insuficiente') : null),
      !branch && s.yearComplete && s.capital < cost ? waitBox(app, cost) : null),
  );
}

// Un cocinero comenta la plaza según su dificultad.
function regionTip(s, r) {
  const cook = s.crew?.[0] || { name: 'Lupita', color: '#e4007c' };
  const d = r.dishes[0].n;
  const line = r.diff <= 2 ? `En ${r.n} la cocina es tranquila. ¡El ${d.toLowerCase()} nos va a salir rápido!`
    : r.diff === 3 ? `Recetas medianas. Con un poco de práctica el ${d.toLowerCase()} sale solo.`
      : `¿${d}? Va a estar difícil, jefe, pero yo le entro.`;
  return cookTip(cook, line);
}

// Mapa de la red: sólo se colorean los estados con sucursal, según su régimen.
export const NET_COLORS = { active: '#e4007c', monitor: '#f28c28', auto: '#7fb2ff' };
export function networkMapSvg(branches) {
  const own = Object.fromEntries(branches.map((b) => [b.regionId, b]));
  const STAR = 'M0 -8l2.4 5 5.4.6-4 3.7 1.1 5.3L0 3.9l-4.9 2.7 1.1-5.3-4-3.7 5.4-.6z';
  const shapes = REGIONS.map((r) => `<path class="st net${own[r.id] ? ' owned' : ''}" d="${STATE_PATHS[r.id]}" fill="${own[r.id] ? NET_COLORS[own[r.id].status] : '#e6e0d2'}"><title>${r.n}</title></path>`).join('');
  const pins = branches.map((b) => {
    const [x, y] = STATE_CENTERS[b.regionId];
    return `<g class="pin owned" transform="translate(${x} ${y})"><circle r="15" class="star-pin"/><path d="${STAR}" class="star"/></g>`;
  }).join('');
  return `<svg viewBox="-10 -10 ${MAP_W + 20} ${MAP_H + 20}" class="mx-map" role="img" aria-label="Mapa de tu red de sucursales">${shapes}${pins}</svg>`;
}
