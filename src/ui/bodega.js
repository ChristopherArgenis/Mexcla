// Bodega como en un juego: una alacena de madera y un refri abierto. Cada insumo vive en su
// recipiente (costal, canasta, huacal, frasco o charola) y se ve tan lleno como esté.
// Los números quedan en una etiqueta colgante; el detalle sale al tocar la pieza.
import { h } from './dom.js';
import { ingSvg } from './art.js';
import { bodegaStage } from './office3d.js';

export const COLD = ['carne', 'marisco', 'lacteo'];
const KIND = { masa: 'canasta', grano: 'costal', verdura: 'huacal', fruta: 'huacal', citrico: 'huacal', especia: 'frasco', dulce: 'frasco', carne: 'charola', marisco: 'charola', lacteo: 'charola' };
const FILL = { chile_seco: '#a8281e', achiote: '#d9481c', aceituna: '#5b6b2a', membrillo: '#c8623a', chocolate: '#5a2e1a', piloncillo: '#a8611d', harina: '#f3ead6', frijol: '#4a2a22', arroz: '#f4f1e6', maiz_pozolero: '#f1e3b5', pepita: '#7da35a', nuez: '#9a6a3c', ajonjoli: '#e9d6a6' };
const INK = '#0d1a40';

// Ícono de insumo anidado dentro de otro SVG.
const icon = (ing, x, y, s) => ingSvg(ing, s).replace(/^<svg width="\d+" height="\d+"/, `<svg x="${x}" y="${y}" width="${s}" height="${s}"`);
// Montoncito: abajo 3, luego 2, arriba 1 (se llena de abajo hacia arriba).
const PILE = [[22, 0], [46, 0], [70, 0], [34, -20], [58, -20], [46, -40]];

function container(kind, ing, f) {
  const n = f <= 0 ? 0 : Math.max(1, Math.round(f * 6));
  const pile = (baseY, s = 30) => PILE.slice(0, n).map(([x, dy]) => icon(ing, x - 3, baseY + dy, s)).join('');
  switch (kind) {
    case 'canasta':
      return `${pile(44)}
        <path d="M10 70h100l-10 40H20z" fill="#d9a35c" stroke="${INK}" stroke-width="3"/>
        <path d="M14 82h92M17 94h86M30 70l-4 40M50 70l-2 40M70 70l2 40M90 70l4 40" stroke="#a8702e" stroke-width="3"/>
        <path d="M8 70h104" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M8 70h104" stroke="#e9bf7a" stroke-width="3.5" stroke-linecap="round"/>`;
    case 'huacal':
      return `${pile(42)}
        <rect x="10" y="66" width="100" height="44" rx="3" fill="#c98b4f" stroke="${INK}" stroke-width="3"/>
        <path d="M10 80h100M10 95h100" stroke="#8a5a2e" stroke-width="3"/><path d="M22 66v44M98 66v44" stroke="#8a5a2e" stroke-width="5"/>
        <rect x="40" y="84" width="40" height="14" rx="2" fill="#fff6e6" stroke="${INK}" stroke-width="2"/><path d="M46 91h28" stroke="#e4007c" stroke-width="3"/>`;
    case 'costal': {
      const top = 110 - (34 + 60 * Math.max(0.12, f)); // el costal crece con lo que tiene
      const col = FILL[ing] || '#d9b36a';
      const ly = Math.max(top + 16, 66);
      return `<path d="M22 110C8 110 8 ${top + 24} 26 ${top}H94C112 ${top + 24} 112 110 98 110z" fill="#c9a26a" stroke="${INK}" stroke-width="3"/>
        <ellipse cx="60" cy="${top}" rx="34" ry="8" fill="${col}" stroke="${INK}" stroke-width="2.5"/>
        <path d="M30 ${top + 9}q30 9 60 0" stroke="#a8803e" stroke-width="2.5"/>
        <rect x="40" y="${ly}" width="40" height="34" rx="4" fill="#fff6e6" stroke="${INK}" stroke-width="2"/>${icon(ing, 45, ly + 2, 30)}`;
    }
    case 'frasco': {
      const fh = 66 * Math.max(0, Math.min(1, f));
      const col = FILL[ing] || '#c8623a';
      return `<rect x="26" y="20" width="68" height="14" rx="4" fill="#e4007c" stroke="${INK}" stroke-width="3"/>
        <path d="M30 34h60v6c6 4 8 10 8 16v46c0 6-4 8-10 8H32c-6 0-10-2-10-8V56c0-6 2-12 8-16z" fill="#e8f6ff" stroke="${INK}" stroke-width="3"/>
        ${fh > 0 ? `<path d="M24 ${108 - fh}h72v${fh - 4}c0 3-2 4-6 4H30c-4 0-6-1-6-4z" fill="${col}" opacity=".9"/>` : ''}
        <path d="M32 50v44" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>
        <rect x="40" y="60" width="40" height="34" rx="4" fill="#fff6e6" stroke="${INK}" stroke-width="2"/>${icon(ing, 45, 62, 30)}`;
    }
    default: // charola del refri
      return `${pile(56, 28)}
        <path d="M6 86h108l-8 20H14z" fill="#b8c4d6" stroke="${INK}" stroke-width="3"/><path d="M12 92h96" stroke="#e9f0f8" stroke-width="3"/>`;
  }
}

const cobweb = '<path d="M120 0L84 0Q94 18 120 30zM120 0L100 20M120 0L108 34M120 0L90 10" stroke="#fff" stroke-width="1.6" fill="rgba(255,255,255,.35)" opacity=".8"/>';

function slot(r, opts) {
  const f = r.stock ? (r.need ? Math.min(1, r.stock / r.need) : 1) : 0;
  const kind = KIND[r.info.cat] || 'huacal';
  const tone = r.st === 'OK' ? 'ok' : r.st === 'Bajo' ? 'low' : 'out';
  const days = r.stock ? (r.days >= 99 ? '99+' : r.days.toFixed(r.days < 10 ? 1 : 0)) : '0';
  const detail = h('div.bd-pop', {},
    h('b', {}, r.info.n),
    h('span', {}, h('i', {}, 'Porciones'), h('em', {}, `${r.stock}`)),
    h('span', {}, h('i', {}, 'Alcanza para'), h('em', {}, `${Math.floor(r.stock / opts.group)} mesas`)),
    h('span', {}, h('i', {}, 'Dura'), h('em', {}, `${r.days.toFixed(1)} días`)),
    h('span', {}, h('i', {}, 'Merma'), h('em', {}, `${opts.pct(r.rate)} al día`)),
    h('span', {}, h('i', {}, 'Para estar cubierto'), h('em', {}, `${r.need}`)),
    h('span', {}, h('i', {}, 'Falta comprar'), h('em', {}, r.missing ? `${r.missing}` : r.cart ? 'en el carrito' : 'nada')),
    opts.reserve ? h('span', {}, h('i', {}, 'Reserva'), h('em', {}, `${opts.reserve}`)) : null,
    opts.central ? h('small', {}, 'Comprado en la central: se echa a perder menos') : null);
  const el = h(`button.bd-slot.${tone}`, {
    title: `${r.info.n}: ${r.stock} porciones`,
    onclick: (e) => {
      const open = el.classList.contains('open');
      el.closest('.bd')?.querySelectorAll('.bd-slot.open').forEach((x) => x.classList.remove('open'));
      if (!open) el.classList.add('open');
      e.stopPropagation();
    },
  },
  h('span.bd-art', { html: `<svg viewBox="0 0 120 112" width="100%" height="100%">${container(kind, r.ing, f)}${r.stock ? '' : cobweb}</svg>` }),
  tone !== 'ok' ? h('span.bd-alert', {}, r.stock ? '¡Se acaba!' : 'Agotado') : null,
  h('span.bd-tag', {}, h('b', {}, r.info.n), h('span', {}, h('em', {}, days), ' días')),
  detail);
  return el;
}

const shelves = (items, per, cls) => {
  const out = [];
  for (let i = 0; i < items.length; i += per) out.push(h(`div.bd-shelf.${cls}`, { style: { gridTemplateColumns: `repeat(${per}, 1fr)` } }, items.slice(i, i + per)));
  return out;
};

export function bodegaView(rows, opts) {
  const dry = rows.filter((r) => !COLD.includes(r.info.cat));
  const cold = rows.filter((r) => COLD.includes(r.info.cat));
  const mk = (r) => slot(r, { ...opts, reserve: opts.reserveOf(r.ing), central: opts.centralOf(r.ing) });
  // Propuesta 3D: alacena y refri modelados; las etiquetas (con su detalle) flotan sobre cada recipiente.
  if (!opts.flat) {
    const stage = bodegaStage(rows, rows.map(mk), { cold: (r) => COLD.includes(r.info.cat), refriLvl: opts.refriLvl });
    stage.addEventListener('click', () => stage.querySelectorAll('.bd-slot.open').forEach((x) => x.classList.remove('open')));
    return stage;
  }
  const root = h('div.bd', {},
    h('div.bd-alacena', {},
      h('div.bd-crown', {}, h('span', {}, 'ALACENA'), h('small', {}, `${dry.length} insumos`)),
      h('i.bd-door.l'), h('i.bd-door.r'),
      h('div.bd-inside', {}, dry.length ? shelves(dry.map(mk), 4, 'wood') : h('p.bd-empty', {}, 'Nada en la alacena.'))),
    h('div.bd-refri', {},
      h('div.bd-panel', {}, h('span', {}, '❄'), h('b', {}, `${4 - Math.min(3, opts.refriLvl)}°C`), h('small', {}, `Refri nivel ${opts.refriLvl}`)),
      h('div.bd-cold', {}, cold.length ? shelves(cold.map(mk), 2, 'glass') : h('p.bd-empty', {}, 'Este menú no usa insumos fríos.')),
      h('i.bd-handle')));
  root.addEventListener('click', () => root.querySelectorAll('.bd-slot.open').forEach((x) => x.classList.remove('open')));
  return root;
}
