// Íconos a dos tonos (relleno de color + contorno oscuro) para el menú y los paneles.
import { h } from './dom.js';
import { reliefFilter } from './art.js';

let IID = 0;

export const ICONS = {
  operacion: { f: 'M5 9l7-5 7 5v11H5z', d: 'M3 11l9-7 9 7M5 9v11h14V9M10 20v-6h4v6', c: '#ff5fa8' },
  abasto: { f: 'M2 6h12v10H2zM14 9h4l3 4v3h-7z', d: 'M2 6h12v10H2zM14 9h4l3 4v3h-7M4.5 18a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M15.5 18a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0', c: '#ffa24c' },
  inventario: { f: 'M3 7l9-4 9 4v10l-9 4-9-4z', d: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10', c: '#f2c14e' },
  cartas: { f: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z', d: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6M9 13h6', c: '#5fd38a' },
  mejoras: { f: 'M12 3l8 8h-5v9H9v-9H4z', d: 'M12 3l8 8h-5v9H9v-9H4z', c: '#ff5fa8' },
  cuadrilla: { f: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 3-5 6-5s6 2 6 5z', d: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 0 1 0 6M18 15c2 1 3 3 3 5', c: '#7fb2ff' },
  chef: { f: 'M6 13c-3-1-3-6 1-6 1-3 9-3 10 0 4 0 4 5 1 6v4H6z', d: 'M6 13c-3-1-3-6 1-6 1-3 9-3 10 0 4 0 4 5 1 6v4H6zM6 17h12v3H6zM10 13v4M14 13v4', c: '#ffffff' },
  red: { f: 'M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z', d: 'M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', c: '#ffa24c' },
  analitica: { f: 'M3 11h4v9H3zM10 5h4v15h-4zM17 14h4v6h-4z', d: 'M3 11h4v9H3zM10 5h4v15h-4zM17 14h4v6h-4z', c: '#5fd38a' },
  perfil: { f: 'M12 2l3 6 6 1-4.5 4.5 1 6.5L12 17l-5.5 3 1-6.5L3 9l6-1z', d: 'M12 2l3 6 6 1-4.5 4.5 1 6.5L12 17l-5.5 3 1-6.5L3 9l6-1z', c: '#f2c14e' },
  decoracion: { f: 'M12 3c3 3 6 4 6 9a6 6 0 0 1-12 0c0-5 3-6 6-9z', d: 'M12 3c3 3 6 4 6 9a6 6 0 0 1-12 0c0-5 3-6 6-9zM12 21v-6M9 13l3 2 3-2', c: '#2fa84f' },
  mapa: { f: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z', d: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', c: '#7fb2ff' },
};

export function icon(name, size = 28, cls = 'ico') {
  const i = ICONS[name];
  return h(`span.${cls}`, {
    'aria-hidden': 'true',
    html: (() => { const f = `if${(++IID).toString(36)}`; return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#0d1a40" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><defs>${reliefFilter(f, 0.75)}</defs><g filter="url(#${f})"><path d="${i.f}" fill="${i.c}"/><path d="${i.d}"/></g></svg>`; })(),
  });
}
