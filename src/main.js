// Punto de entrada: enrutador de pantallas, guardado y avisos globales.
import './ui/stage.js'; // primero: fija la escala del escenario antes de dibujar nada
import { h, modal } from './ui/dom.js';
import * as E from './core/economy.js';
import { money } from './core/rng.js';
import { titleScreen } from './ui/title.js';
import { music } from './ui/audio.js';
import { ensureLook, xmasOpen, grantXmas } from './data/outfits.js';
import { chefSvg } from './ui/chefArt.js';
import { ensureCrew } from './core/crew.js';
import { createSession } from './core/session.js';
import { TROPHY_BY_ID, serviceTrophies, stateTrophies } from './core/trophies.js';
import * as Cloud from './core/cloud.js';
import { mapScreen } from './ui/map.js';
import { officeScreen } from './ui/office.js';
import { introScreen } from './ui/intro.js';
import { serviceScreen } from './ui/service.js';
import { evaluationScreen, monthEndScreen, yearEndScreen, bankruptScreen } from './ui/evaluation.js';

const SCREENS = { title: titleScreen, intro: introScreen, map: mapScreen, office: officeScreen, service: serviceScreen,
  evaluation: evaluationScreen, monthEnd: monthEndScreen, yearEnd: yearEndScreen, bankrupt: bankruptScreen };

export const app = {
  state: null,
  screen: null,
  params: {},
  cleanup: null,
  // Quién juega: cada jugador tiene su propia partida (src/core/session.js).
  session: createSession(),

  save() {
    if (!this.state) return;
    if (this.state.bankrupt) { this.clearSave(); return; }
    this.session.writeSave(JSON.stringify(this.state));
  },
  load() {
    try {
      const st = JSON.parse(this.session.readSave());
      if (st) { ensureLook(st); ensureCrew(st.crew); }
      return st;
    } catch { return null; }
  },
  hasSave() { return !!this.session.readSave(); },
  // ───── Nube (Supabase): sólo para jugadores con cuenta (correo y contraseña) ─────
  cloudUser: null,
  cloudPending: null, // cuenta nueva que todavía no elige su nombre de chef
  cloudError: null,
  async startCloud() {
    if (!Cloud.cloudAvailable()) return;
    try {
      const user = await Cloud.cloudInit();
      if (user) await this.enterCloud(user);
    } catch (e) { this.cloudError = e.message || String(e); if (this.screen === 'title') this.go('title'); }
  },
  // Ya hay usuario de Supabase: si tiene perfil se carga su partida; si es nuevo, elige nombre.
  async enterCloud(user) {
    this.cloudUser = user;
    this.cloudError = null;
    const remote = await Cloud.getProfile(user.id);
    if (!remote) { this.cloudPending = user; this.session.signOut(); this.go('title'); return; }
    this.session.linkCloud(user.id, remote.name, { email: user.email, trophies: remote.trophies || {}, stats: remote.stats || {} });
    await this.pullCloudSave();
    if (this.screen === 'title') this.go('title');
  },
  // Crear cuenta ('signup') o entrar ('login') desde la pantalla de inicio.
  async cloudAuth(kind, email, password) {
    const user = kind === 'signup' ? await Cloud.signUpEmail(email, password) : await Cloud.signInEmail(email, password);
    await this.enterCloud(user);
  },
  async registerCloud(name) {
    const user = this.cloudPending;
    if (!user) return;
    const p = this.session.linkCloud(user.id, name, { email: user.email });
    await Cloud.putProfile({ id: user.id, name, trophies: p.trophies, stats: p.stats });
    this.cloudPending = null;
    this.go('title');
  },
  async pullCloudSave() {
    const u = this.session.user();
    if (u?.provider !== 'cloud') return;
    const remote = await Cloud.pullSave(u.cloudId);
    if (remote && remote.at > (u.savedAt || 0)) { this.session.backend.writeSave(u.id, remote.json); this.session.updateProfile(u.id, { savedAt: remote.at }); }
  },
  pushTimer: 0,
  queueCloudPush() {
    const u = this.session.user();
    if (u?.provider !== 'cloud' || !this.cloudUser) return;
    clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => {
      const json = this.session.readSave();
      const cur = this.session.user();
      if (json) Cloud.pushSave(cur.cloudId, json).catch(() => { /* se reintenta en el siguiente guardado */ });
      Cloud.putProfile({ id: cur.cloudId, name: cur.name, trophies: cur.trophies, stats: cur.stats }).catch(() => {});
    }, 3000);
  },

  // ───── Trofeos y estadísticas de carrera (sólo recuerdo, no dan ventajas) ─────
  awardTrophies(list) {
    const fresh = list.filter((t) => this.session.award(t.id, { where: t.where }));
    if (!fresh.length) return;
    this.queueCloudPush();
    fresh.forEach((t, i) => setTimeout(() => this.celebrate(TROPHY_BY_ID[t.id]), i * 4200));
  },
  // Skins navideñas: se ganan entrando del 25 de dic al 1 de ene. El perfil lo recuerda, así que
  // también aparecen en partidas nuevas que empiece después.
  checkXmas() {
    const open = xmasOpen();
    const had = !!this.session.user()?.stats?.navidad;
    if (!open && !had) return;
    if (open && !had) { this.session.bumpStats((st) => ({ ...st, navidad: new Date().getFullYear() })); this.queueCloudPush(); }
    if (grantXmas(this.state)) { this.save(); if (open) setTimeout(() => this.giftXmas(), 600); }
  },
  giftXmas() {
    const look = this.state ? ensureLook(this.state) : {};
    const el = h('div.trophy-pop.xmas-pop', { onclick: () => el.remove() },
      h('div.trophy-pop-in', {},
        h('small', {}, '🎄 ¡REGALO DE NAVIDAD! 🎄'),
        h('div.xmas-duo', { html: chefSvg({ ...look, outfit: 'navidad' }, 150) + chefSvg({ ...look, outfit: 'navidena' }, 150) }),
        h('b', {}, '¡Skins navideñas desbloqueadas!'),
        h('p', {}, 'Ya son tuyas para siempre. Póntelas en Mi chef.')));
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('out'), 5200);
    setTimeout(() => el.remove(), 5800);
  },
  celebrate(t) {
    const el = h('div.trophy-pop', { onclick: () => el.remove() },
      h('div.trophy-pop-in', {},
        h('small', {}, '¡TROFEO DESBLOQUEADO!'),
        h('div.trophy-pop-stars', {}, Array.from({ length: 5 }, (_, i) => h(`span${i < t.stars ? '.on' : ''}`, {}, '★'))),
        h('b', {}, t.n), h('p', {}, t.desc)));
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('out'), 3800);
    setTimeout(() => el.remove(), 4400);
  },
  afterService(res) {
    const gain = res.revenue + res.tips - (res.cogs || 0) - (res.mermaValue || 0);
    this.session.bumpStats((st) => ({ ...st, services: (st.services || 0) + 1, tables: (st.tables || 0) + res.served,
      bestDay: Math.max(st.bestDay || 0, Math.round(gain)), earned: (st.earned || 0) + Math.round(gain) }));
    this.awardTrophies(serviceTrophies(this.state, res));
  },

  clearSave() {
    const u = this.session.user();
    this.session.clearSave();
    if (u?.provider === 'cloud' && this.cloudUser) Cloud.deleteSave(u.cloudId).catch(() => {});
  },
  // Cambiar de jugador: se cierra la partida en curso y se vuelve al inicio.
  switchPlayer(id = null) {
    this.save();
    this.state = null;
    const was = this.session.user();
    if (was?.provider === 'cloud' && !id) { this.cloudUser = null; Cloud.cloudSignOut().catch(() => {}); }
    if (id) this.session.signIn(id); else this.session.signOut();
    this.go('title');
  },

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
    this.queueCloudPush();
    if (this.state && name !== 'title') this.checkXmas();
    if (this.state && name !== 'service' && name !== 'title') this.awardTrophies(stateTrophies(this.state));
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
app.startCloud();
