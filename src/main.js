// Punto de entrada: enrutador de pantallas, guardado y avisos globales.
import { h, modal } from './ui/dom.js';
import * as E from './core/economy.js';
import { money } from './core/rng.js';
import { titleScreen } from './ui/title.js';
import { music } from './ui/audio.js';
import { ensureLook } from './data/outfits.js';
import { ensureTraining } from './core/crew.js';
import { mapScreen } from './ui/map.js';
import { officeScreen } from './ui/office.js';
import { introScreen } from './ui/intro.js';
import { serviceScreen } from './ui/service.js';
import { turnoScreen } from './ui/turno.js';
import { evaluationScreen, monthEndScreen, yearEndScreen, bankruptScreen } from './ui/evaluation.js';

const SAVE_KEY = 'mexcla.save.v1';
const SCREENS = { title: titleScreen, intro: introScreen, map: mapScreen, office: officeScreen, service: serviceScreen, turno: turnoScreen,
  evaluation: evaluationScreen, monthEnd: monthEndScreen, yearEnd: yearEndScreen, bankrupt: bankruptScreen };

export const app = {
  state: null,
  screen: null,
  params: {},
  cleanup: null,

  save() {
    if (!this.state) return;
    if (this.state.bankrupt) { this.clearSave(); return; }
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.state)); } catch { /* almacenamiento lleno o bloqueado */ }
  },
  load() {
    try {
      const st = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (st) { ensureLook(st); ensureTraining(st.crew); }
      return st;
    } catch { return null; }
  },
  hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; } },
  clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* sin almacenamiento */ } },

  go(name, params = {}) {
    if (this.cleanup) { this.cleanup(); this.cleanup = null; }
    document.getElementById('modal-root').innerHTML = '';
    const root = document.getElementById('app');
    root.innerHTML = '';
    const scr = SCREENS[name](this, params);
    root.appendChild(scr.el || scr);
    if (scr.cleanup) this.cleanup = scr.cleanup;
    this.screen = name;
    this.params = params;
    music(name === 'service' ? 'servicio' : 'oficina');
    this.save();
    if (name !== 'service' && name !== 'title') this.checkEvents();
  },
  refresh(patch = {}) {
    this.go(this.screen, { ...this.params, ...patch });
  },

  // Préstamos, quiebra y alertas de la regla 1 + 2.
  checkEvents() {
    const s = this.state;
    if (!s) return;
    if (s.bankrupt && this.screen !== 'bankrupt') { this.go('bankrupt'); return; }
    if (s.needsLoan) {
      modal(() => h('div', {},
        h('h2', {}, 'Capital en números rojos'),
        h('p', {}, `Tu capital es de ${money(s.capital)}. Para seguir operando debes solicitar un préstamo de emergencia.`),
        h('p.muted', {}, `Plazo de ${E.LOAN_MONTHS} meses con ${E.LOAN_RATE * 100}% de interés. Cada pagaré que no cubras el día 1 de mes suma un strike financiero. Con ${E.MAX_STRIKES} strikes la licencia se cancela y la partida reinicia.`),
        s.strikes ? h('p.bad', {}, `Strikes acumulados: ${s.strikes}/${E.MAX_STRIKES}`) : null,
        h('div.row', {}, h('button.rosa', { onclick: () => { E.takeLoan(s); this.refresh(); } }, 'Solicitar préstamo de emergencia')),
      ), { dismissable: false });
      return;
    }
    if (s.alerts.length) {
      const al = s.alerts[0];
      modal((close) => h('div', {},
        h('h2', {}, `⚠️ ${al.title}`),
        h('p', {}, al.text),
        h('p.muted', {}, 'Sucursal en monitoreo cercano (regla 1 + 2): requiere una decisión ejecutiva rápida.'),
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
          al.options.map((o, i) => h('button.sec', { onclick: () => { E.resolveAlert(s, 0, i); close(); this.refresh(); } }, o.label))),
      ), { dismissable: false });
    }
  },

  newGame(settings) {
    this.state = E.newGame(undefined, settings);
    this.go('intro'); // video de bienvenida en cada partida nueva; al terminar pasa al mapa
  },
  continueGame() {
    this.state = this.load();
    if (!this.state) return this.go('title');
    if (this.state.active) this.go('office', { tab: 'operacion' });
    else this.go('map');
  },
};

window.mexcla = app; // útil para depurar desde la consola
app.go('title');
