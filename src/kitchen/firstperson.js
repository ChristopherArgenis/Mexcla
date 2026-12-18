// "Turno del Chef": mini-modo en primera persona (prototipo). Sólo la lógica: sin DOM ni canvas,
// para que se pueda probar. Tres estaciones frente al chef: comal, tabla y molcajete.
//
// Comal: hasta 3 tortillas. Cada lado se cuece en COOK segundos; voltearla o sacarla entre
// 1.0 y PERFECT es "al punto"; pasando BURN se quema y hay que tirarla.
// Tabla: CHOPS golpes de cuchillo = 2 porciones de cebolla picada.
// Molcajete: GRINDS machacadas = 2 porciones de salsa.

export const FP = {
  LEN: 60, // segundos del turno
  COOK: 2.6, // segundos por lado
  PERFECT: 1.45, // hasta aquí (en fracción del lado) está "al punto"
  BURN: 2.0, // a partir de aquí se quema
  CHOPS: 7,
  GRINDS: 9,
  PATIENCE: 28,
  MAX_ORDERS: 3,
};
export const STATIONS = ['comal', 'tabla', 'molcajete'];

export class ChefShift {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.time = 0;
    this.view = 1; // empieza mirando la tabla (centro)
    this.comal = [null, null, null];
    this.stock = { tortilla: 0, cebolla: 0, salsa: 0 };
    this.chops = 0;
    this.grinds = 0;
    this.orders = [];
    this.nextId = 1;
    this.nextOrderIn = 1.2;
    this.money = 0;
    this.tips = 0;
    this.served = 0;
    this.lost = 0;
    this.combo = 0;
    this.best = 0;
    this.perfect = 0;
    this.burned = 0;
    this.events = []; // para sonidos y efectos: { type, ...datos }
    this.ended = false;
  }

  get left() { return Math.max(0, FP.LEN - this.time); }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  look(dir) { const v = Math.max(0, Math.min(2, this.view + dir)); if (v !== this.view) { this.view = v; this.emit('look', { view: v }); } }
  lookAt(v) { if (v >= 0 && v <= 2 && v !== this.view) { this.view = v; this.emit('look', { view: v }); } }

  makeOrder() {
    // Al principio pedidos sencillos; con el tiempo, más tortillas y más complementos.
    const late = this.time / FP.LEN;
    const tortilla = 1 + Math.floor(this.rng() * (late > 0.4 ? 3 : 2));
    const cebolla = this.rng() < 0.45 + late * 0.3 ? 1 : 0;
    const salsa = this.rng() < 0.35 + late * 0.35 ? 1 : 0;
    const price = tortilla * 22 + cebolla * 8 + salsa * 10;
    const o = { id: this.nextId++, need: { tortilla, cebolla, salsa }, patience: FP.PATIENCE, left: FP.PATIENCE, price };
    this.orders.push(o);
    this.emit('order', { order: o });
    return o;
  }

  update(dt) {
    if (this.ended) return;
    this.time += dt;
    // Comandas: llegan más seguido conforme avanza el turno.
    this.nextOrderIn -= dt;
    if (this.nextOrderIn <= 0 && this.time < FP.LEN - 6) {
      if (this.orders.length < FP.MAX_ORDERS) this.makeOrder();
      this.nextOrderIn = 8.5 - 4 * (this.time / FP.LEN) + this.rng() * 2;
    }
    for (const o of [...this.orders]) {
      o.left -= dt;
      if (o.left <= 0) {
        this.orders.splice(this.orders.indexOf(o), 1);
        this.lost++;
        this.combo = 0;
        this.emit('lost', { order: o });
      }
    }
    // Comal
    this.comal.forEach((t, i) => {
      if (!t || t.burned) return;
      t.t += dt / FP.COOK;
      if (t.t >= FP.BURN) { t.burned = true; this.burned++; this.emit('burn', { spot: i }); }
    });
    if (this.time >= FP.LEN) { this.ended = true; this.emit('end'); }
  }

  // Acción en la estación que estás mirando (barra espaciadora / clic). spot: tortilla elegida en el comal.
  act(spot = null) {
    if (this.ended) return null;
    const st = STATIONS[this.view];
    if (st === 'comal') return this.actComal(spot);
    if (st === 'tabla') {
      this.chops++;
      this.emit('chop', { n: this.chops });
      if (this.chops >= FP.CHOPS) { this.chops = 0; this.stock.cebolla += 2; this.emit('ready', { what: 'cebolla', n: 2 }); }
      return 'chop';
    }
    this.grinds++;
    this.emit('grind', { n: this.grinds });
    if (this.grinds >= FP.GRINDS) { this.grinds = 0; this.stock.salsa += 2; this.emit('ready', { what: 'salsa', n: 2 }); }
    return 'grind';
  }

  // Sin spot elegido se atiende lo más urgente: tirar quemada > sacar lista > voltear > poner nueva.
  actComal(spot) {
    const c = this.comal;
    const pick = spot != null ? spot
      : c.findIndex((t) => t && t.burned) >= 0 ? c.findIndex((t) => t && t.burned)
        : c.findIndex((t) => t && t.side === 1 && t.t >= 1) >= 0 ? c.findIndex((t) => t && t.side === 1 && t.t >= 1)
          : c.findIndex((t) => t && t.side === 0 && t.t >= 1) >= 0 ? c.findIndex((t) => t && t.side === 0 && t.t >= 1)
            : c.findIndex((t) => !t);
    if (pick < 0) { this.emit('wait'); return 'wait'; }
    const t = c[pick];
    if (!t) { c[pick] = { side: 0, t: 0, burned: false, good: 0 }; this.emit('lay', { spot: pick }); return 'lay'; }
    if (t.burned) { c[pick] = null; this.emit('toss', { spot: pick }); return 'toss'; }
    if (t.t < 1) { this.emit('early', { spot: pick }); return 'early'; }
    const perfect = t.t <= FP.PERFECT;
    if (perfect) { t.good++; this.perfect++; }
    if (t.side === 0) { t.side = 1; t.t = 0; this.emit('flip', { spot: pick, perfect }); return 'flip'; }
    c[pick] = null;
    this.stock.tortilla++;
    this.emit('take', { spot: pick, perfect: perfect && t.good === 2 });
    return 'take';
  }

  canServe(o) { return o && Object.entries(o.need).every(([k, n]) => this.stock[k] >= n); }
  missing(o) { return Object.entries(o.need).filter(([k, n]) => this.stock[k] < n).map(([k]) => k); }

  // Sirve una comanda (por número en el riel) o, sin índice, la más antigua que se pueda.
  serve(idx = null) {
    if (this.ended) return null;
    const o = idx == null ? this.orders.find((x) => this.canServe(x)) : this.orders[idx];
    if (!o) { this.emit('nothing'); return null; }
    if (!this.canServe(o)) { this.emit('missing', { order: o, missing: this.missing(o) }); return null; }
    for (const [k, n] of Object.entries(o.need)) this.stock[k] -= n;
    this.orders.splice(this.orders.indexOf(o), 1);
    const tip = Math.round(o.price * 0.3 * (o.left / o.patience));
    this.combo++;
    this.best = Math.max(this.best, this.combo);
    const bonus = this.combo >= 3 ? 5 * (this.combo - 2) : 0;
    this.money += o.price + tip + bonus;
    this.tips += tip + bonus;
    this.served++;
    this.emit('serve', { order: o, tip: tip + bonus, total: o.price + tip + bonus, combo: this.combo });
    return o;
  }

  // 1 a 3 estrellas según lo ganado.
  stars() { return this.money >= 520 ? 3 : this.money >= 300 ? 2 : this.money >= 120 ? 1 : 0; }
}
