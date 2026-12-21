// Trofeos: metas muy difíciles que se quedan en tu perfil para siempre (aunque empieces otra partida).
// Son sólo un recuerdo: no dan dinero, ni mejoras, ni ninguna ventaja en el juego.
// stars: dificultad de 3 a 5 estrellas.
import { REGION_BY_ID } from '../data/regions.js';

const dayGain = (r) => r.revenue + r.tips - (r.cogs || 0) - (r.mermaValue || 0);

export const TROPHIES = [
  { id: 'domingo_perfecto', n: 'Domingo perfecto', stars: 3, icon: 'sol',
    desc: 'Sirve un domingo de servicio con 7 mesas o más, sin cancelar ninguna y sin un peso de merma.' },
  { id: 'dia_de_oro', n: 'Día de oro', stars: 3, icon: 'moneda',
    desc: 'Gana $3,000 o más en un solo servicio (ya descontados insumos y merma).' },
  { id: 'festivo_legendario', n: 'Festivo legendario', stars: 4, icon: 'cohete',
    desc: 'Sirve 12 mesas o más en un día festivo con a lo mucho una cancelación.' },
  { id: 'fonda_de_leyenda', n: 'Fonda de leyenda', stars: 4, icon: 'corona',
    desc: 'Lleva la reputación de una fonda a 95 o más.' },
  { id: 'puros_chefs', n: 'Puros chefs', stars: 4, icon: 'gorro',
    desc: 'Que toda tu cuadrilla llegue al rango de Chef.' },
  { id: 'sin_deber', n: 'Sin deberle a nadie', stars: 4, icon: 'candado',
    desc: 'Termina el año de una fonda sin haber pedido nunca un préstamo.' },
  { id: 'ni_una_tortilla', n: 'Ni una tortilla tirada', stars: 5, icon: 'tortilla',
    desc: 'Cierra un mes con merma de $0 vendiendo 300 platillos o más.' },
  { id: 'ano_verde', n: 'Año sin números rojos', stars: 5, icon: 'grafica',
    desc: 'Una fonda con utilidad positiva los 12 meses del año.' },
  { id: 'imperio', n: 'Imperio mexicano', stars: 5, icon: 'mapa',
    desc: 'Ten fondas abiertas en 10 estados.' },
  { id: 'millonario', n: 'Millonario de fonda', stars: 5, icon: 'diamante',
    desc: 'Junta $1,000,000 de capital.' },
];
export const TROPHY_BY_ID = Object.fromEntries(TROPHIES.map((t) => [t.id, t]));

const where = (state) => (state?.active ? REGION_BY_ID[state.active.regionId]?.n : '') || '';

// Al terminar un servicio (res de la cocina, ya aplicado al estado).
export function serviceTrophies(state, res) {
  const out = [];
  if (res.kind === 'domingo' && res.served >= 7 && res.cancelled === 0 && (res.mermaValue || 0) === 0) out.push('domingo_perfecto');
  if (dayGain(res) >= 3000) out.push('dia_de_oro');
  if (res.kind === 'festivo' && !res.replayMonth && res.served >= 12 && res.cancelled <= 1) out.push('festivo_legendario');
  return out.map((id) => ({ id, where: where(state) }));
}

// En cualquier momento de la partida (se revisa al cambiar de pantalla).
export function stateTrophies(state) {
  if (!state) return [];
  const out = [];
  if (state.active && state.active.rep >= 95) out.push('fonda_de_leyenda');
  if (state.crew?.length && state.crew.every((b) => b.tier >= 4)) out.push('puros_chefs');
  if (state.branches?.length >= 10) out.push('imperio');
  if (state.capital >= 1e6) out.push('millonario');
  const hist = state.history || [];
  const last = hist[hist.length - 1];
  if (last && last.merma === 0 && (last.vendidos || 0) >= 300) out.push('ni_una_tortilla');
  // Años completos por fonda: 12 meses de historial de la misma región.
  const byRegion = {};
  for (const m of hist) (byRegion[m.regionId] ||= []).push(m);
  for (const [rid, months] of Object.entries(byRegion)) {
    if (months.length < 12) continue;
    const year = months.slice(-12);
    if (year.every((m) => (m.operativa || 0) > 0)) out.push('ano_verde');
    if (year.every((m) => !m.prestamos)) out.push('sin_deber');
    void rid;
  }
  return [...new Set(out)].map((id) => ({ id, where: where(state) }));
}
