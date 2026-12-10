import { h, modal } from './dom.js';

const DURATIONS = [
  { s: 300, n: 'Corto · 5 min' },
  { s: 480, n: 'Normal · 8 min' },
  { s: 600, n: 'Largo · 10 min' },
];

export function titleScreen(app) {
  let shift = 480;
  const durButtons = DURATIONS.map((d) => {
    const b = h('button.small' + (d.s === shift ? '' : '.sec'), {
      onclick: () => {
        shift = d.s;
        durButtons.forEach((x, i) => { x.className = 'small' + (DURATIONS[i].s === shift ? '' : ' sec'); });
      },
    }, d.n);
    return b;
  });

  const start = () => {
    if (app.hasSave()) {
      modal((close) => h('div', {},
        h('h2', {}, '¿Empezar de cero?'),
        h('p', {}, 'Ya tienes una partida guardada. Si empiezas una nueva se perderá.'),
        h('div.row', {},
          h('button.rosa', { onclick: () => { close(); app.clearSave(); app.newGame({ shiftSeconds: shift }); } }, 'Sí, nueva partida'),
          h('button.sec', { onclick: close }, 'Cancelar')),
      ));
    } else app.newGame({ shiftSeconds: shift });
  };

  return h('div.screen.title-screen', {},
    h('div.logo-big', {}, 'Mex', h('span', {}, 'cla')),
    h('div.tag', {}, 'De una fonda regional a una red de franquicias interestatales. Aquí los cajones no son infinitos: si no compraste jitomate, no hay salsa.'),
    h('div.row', { style: { justifyContent: 'center' } },
      h('button.big.rosa', { onclick: start }, 'Nueva partida'),
      app.hasSave() ? h('button.big.sec', { onclick: () => app.continueGame() }, 'Continuar') : null),
    h('div.card', { style: { maxWidth: '640px', textAlign: 'left' } },
      h('h3', {}, 'Duración del día de servicio (8:00 AM – 4:00 PM)'),
      h('div.row', {}, durButtons),
      h('h3', { style: { marginTop: '14px' } }, 'Controles en cocina'),
      h('div.keys', { style: { opacity: 1, fontSize: '14px' } },
        h('div', {}, h('kbd', {}, 'W A S D'), ' / ', h('kbd', {}, 'flechas'), ' mover al chef'),
        h('div', {}, h('kbd', {}, 'E'), ' / ', h('kbd', {}, 'Espacio'), ' tomar, dejar, cortar y moler'),
        h('div', {}, 'Clic o toque en una estación: el chef camina hasta ella y actúa'),
        h('div', {}, h('kbd', {}, 'Esc'), ' pausa'))),
    h('p.muted', { style: { fontSize: '12px' } }, 'Vertical slice v0.1 · 33 regiones · Guardado automático en este navegador'),
  );
}
