// Fase micro: el día de servicio en tiempo real (8:00 AM – 4:00 PM).
// La simulación (update) es independiente del dibujo (render) para poder probarla sin navegador.
import { INGREDIENTS, PROCESSES, STATIONS } from '../data/ingredients.js';
import { buildLayout, adjacentFloor, findPath, W, H } from './layout.js';
import { Bot } from './bots.js';
import { TIERS, specBonus } from '../core/crew.js';

export const SHIFT_MINUTES = 480;
const PLAYER_SPEED = 4.6;
const SPARE_LIFE = 45; // segundos que aguanta lo ya emplatado de una mesa que se fue
import { CALL_PATIENCE, BOT_PACE } from './pace.js';

export { CALL_PATIENCE, BOT_PACE };
const STATION_PROC = Object.fromEntries(Object.entries(PROCESSES).map(([k, p]) => [p.station, k]));

let ITEM_ID = 1;
const newItem = (ing) => ({ id: ITEM_ID++, ing, done: [], prog: 0, over: 0, hot: null, burned: false });
const eqArr = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const isPrefix = (p, a) => p.length <= a.length && p.every((v, i) => v === a[i]);

export class Kitchen {
  /**
   * opts: { region, prices[], inventory (se modifica), upgrades, crew[], plan[{t,di}],
   *         shiftSeconds, rng {s}, priceOf(ing) }
   */
  constructor(opts) {
    this.o = opts;
    this.region = opts.region;
    this.dishes = opts.region.dishes;
    this.inv = opts.inventory;
    this.layout = buildLayout(opts.region);
    this.stations = this.layout.stations;
    this.plates = this.stations.filter((s) => s.kind === 'plate');
    this.rng = opts.rng;
    this.group = opts.group || 1;
    this.shiftSeconds = opts.shiftSeconds || 480;
    this.time = 0;
    this.ended = false;
    this.paused = false;
    this.onEvent = opts.onEvent || null; // 'order' | 'take' | 'ready' | 'serve' | 'cancel' | 'burn' | 'done'
    this.orders = [];
    this.planIdx = 0;
    this.nextOrderId = 1;
    this.claims = new Map();
    this.fx = [];
    this.toasts = [];
    // Mejoras (niveles) y adornos de la fonda (opts.boost: fracciones extra) se multiplican.
    const boost = opts.boost || {};
    this.manualSpeed = 1.1 ** (opts.upgrades.cuchillos || 0) * (1 + (boost.corte || 0));
    this.autoSpeed = 1.05 ** (opts.upgrades.estufa || 0) * (1 + (boost.coccion || 0));
    this.patienceMult = 1.05 ** (opts.upgrades.servicio || 0) * (1 + (boost.paciencia || 0));
    this.burnMult = 1.25 ** (opts.upgrades.extractor || 0);
    this.spareLife = SPARE_LIFE + 20 * (opts.upgrades.banomaria || 0);
    this.tipMult = 1.15 ** (opts.upgrades.rockola || 0);
    // Tope de comandas en marcha (aceptadas y sin servir): más de esto sería un caos en una fonda chica.
    this.maxOrders = opts.maxOrders || Infinity;
    // Aguas frescas: cada mesa servida pide bebida por comensal (rondas según el día). Margen alto.
    this.drinks = opts.drinks || { rounds: 0, price: 0, cost: 0 };
    // Porciones ya emplatadas de mesas que se fueron: se aprovechan en la siguiente comanda del mismo platillo.
    this.spare = [];
    this.res = { served: 0, cancelled: 0, revenue: 0, tips: 0, cogs: 0, mermaValue: 0, mermaUnits: 0, drinks: 0, reused: 0,
      outcomes: [], stockouts: new Set(), used: {}, log: [] };

    // Rutas de proceso posibles por insumo (un insumo puede servir a varias recetas).
    this.paths = {};
    for (const d of this.dishes) for (const c of d.c) (this.paths[c.ing] ||= []).push(c.steps);

    const [px, py] = this.layout.spawns.player;
    this.player = { name: 'Chef', x: px, y: py, fx: 0, fy: -1, held: null, working: null, path: [], pathTarget: null, color: '#2fa84f', isBot: false };
    this.bots = (opts.crew || []).map((def, i) => new Bot(def, this, this.layout.spawns.bots[i % this.layout.spawns.bots.length]));
    this.agents = [this.player, ...this.bots];
    // A quién mueve el jugador: el chef, o un cocinero (vista en primera persona). Si es un cocinero,
    // el chef sigue la ley de la casa en piloto automático: recibe clientes y entrega platos.
    this.ctrl = this.player;
    for (const a of this.agents) a.yaw = Math.atan2(a.fy, a.fx);
  }

  isHuman(agent) { return agent === this.ctrl; }

  setControl(agent = this.player) {
    const old = this.ctrl;
    if (agent === old) return;
    const reset = (a) => {
      a.path = []; a.pathTarget = null; a.working = null;
      if (a.isBot) { a.releaseAll(); a.task = null; a.stack = []; a.itemSt = null; a.goal = null; a.pause = 0.2; a.lateness = 0; a.bubble = null; }
    };
    reset(old);
    reset(agent);
    if (agent !== this.player) reset(this.player);
    agent.yaw = Math.atan2(agent.fy, agent.fx);
    this.ctrl = agent;
  }

  stationProc(kind) { return STATION_PROC[kind]; }

  // ───────── Tiempo ─────────
  get gameMinutes() { return Math.min(SHIFT_MINUTES, (this.time / this.shiftSeconds) * SHIFT_MINUTES); }
  clockText() {
    const m = Math.floor(this.gameMinutes);
    const h = 8 + Math.floor(m / 60);
    const mm = String(m % 60).padStart(2, '0');
    const h12 = h > 12 ? h - 12 : h;
    return `${h12}:${mm} ${h >= 12 ? 'PM' : 'AM'}`;
  }

  // ───────── Reglas de insumos ─────────
  canProcess(item, proc) {
    if (!item || item.burned || item.plate) return false;
    return (this.paths[item.ing] || []).some((p) => isPrefix(item.done, p) && p[item.done.length] === proc);
  }
  fitsComp(item, comp) { return item && !item.plate && !item.burned && item.ing === comp.ing && eqArr(item.done, comp.steps); }
  couldBecome(item, comp) { return item && !item.plate && !item.burned && item.ing === comp.ing && isPrefix(item.done, comp.steps); }
  itemLabel(item) {
    if (!item) return '';
    if (item.plate) return `Plato: ${item.order.dish.n}`;
    const base = INGREDIENTS[item.ing].n;
    if (item.burned) return `${base} (quemado)`;
    const done = item.done.map((p) => PROCESSES[p].n.toLowerCase()).join(' + ');
    return done ? `${base} · ${done}` : `${base} (crudo)`;
  }
  priceOf(ing) { return (this.o.priceOf ? this.o.priceOf(ing) : INGREDIENTS[ing].p) * this.group; }
  portions(ing) { return Math.floor((this.inv[ing] || 0) / this.group); }

  waste(item, why) {
    if (!item) return;
    if (item.plate) {
      for (const c of item.order.comps) if (c.filled) this.wasteValue(c.ing);
      return;
    }
    this.wasteValue(item.ing);
    if (why) this.res.log.push(why);
  }
  wasteValue(ing) {
    this.res.mermaUnits += this.group;
    this.res.mermaValue += this.priceOf(ing);
  }

  emit(type, data) { if (this.onEvent) this.onEvent(type, data); }

  toast(text, tone = 'info') {
    this.toasts.push({ text, tone, t: this.time });
    if (this.toasts.length > 10) this.toasts.shift();
  }
  float(x, y, text, color = '#fff') { this.fx.push({ x, y, y0: y, text, color, life: 1.4 }); }

  // ───────── Comandas ─────────
  pendingNeed(ing) {
    // Unidades de este insumo que las comandas activas aún necesitan y no están en circulación.
    let need = 0;
    for (const o of this.orders) {
      if (o.status !== 'active' && o.status !== 'waiting') continue;
      for (const c of o.comps) if (!c.filled && c.ing === ing) need++;
    }
    let inFlight = 0;
    for (const s of this.stations) if (s.item && !s.item.plate && s.item.ing === ing && !s.item.burned) inFlight++;
    for (const a of this.agents) if (a.held && !a.held.plate && a.held.ing === ing && !a.held.burned) inFlight++;
    return Math.max(0, need - inFlight);
  }

  // Llega un cliente: espera en el comandero a que el chef le tome la orden.
  spawnOrder(di) {
    const dish = this.dishes[di];
    const steps = dish.c.reduce((s, c) => s + c.steps.length, 0);
    const patience = (55 + 11 * steps) * this.patienceMult;
    const callPatience = CALL_PATIENCE * this.patienceMult;
    const order = { id: this.nextOrderId++, di, dish, comps: dish.c.map((c) => ({ ing: c.ing, steps: c.steps, filled: false })),
      patience, left: patience, callPatience, callLeft: callPatience, slot: null, status: 'calling',
      price: this.o.prices[di] * this.group, arrivedAt: this.time };
    this.orders.push(order);
    this.toast(`Llegó un cliente (#${order.id}): tómale la orden en el comandero`);
    this.emit('order', order);
    return order;
  }

  callingOrders() { return this.orders.filter((o) => o.status === 'calling'); }
  // La estación de ese tipo más cercana al agente (hay dos espacios de ventanilla).
  nearest(agent, kind) {
    let best = null, bd = Infinity;
    for (const st of this.stations) {
      if (st.kind !== kind) continue;
      const d = Math.hypot(st.x + 0.5 - agent.x, st.y + 0.5 - agent.y);
      if (d < bd) { bd = d; best = st; }
    }
    return best;
  }
  kitchenFull() { return this.activeOrders().length >= this.maxOrders; }

  // El chef toma la orden del cliente que más lleva esperando.
  takeOrder(o = this.callingOrders()[0]) {
    if (!o) return null;
    const dish = o.dish;
    const di = o.di;
    const order = o;
    // Desabasto: si no alcanza el inventario, la comanda se cancela de inmediato.
    const spareOf = (ing) => this.spare.filter((x) => x.di === di && x.ing === ing).length;
    const short = dish.c.filter((c) => this.portions(c.ing) + spareOf(c.ing) < this.pendingNeed(c.ing) + dish.c.filter((x) => x.ing === c.ing).length);
    order.status = 'waiting';
    order.left = order.patience;
    if (short.length) {
      order.status = 'cancelled';
      order.reason = `Desabasto de ${short.map((c) => INGREDIENTS[c.ing].n).join(', ')}`;
      short.forEach((c) => this.res.stockouts.add(c.ing));
      this.res.cancelled++;
      this.res.outcomes.push({ di, ok: false });
      this.toast(`Comanda cancelada: ${dish.n}. ${order.reason}.`, 'bad');
      this.emit('cancel', order);
    } else {
      this.toast(`Nueva comanda #${order.id}: ${dish.n}`);
      this.emit('take', order);
    }
    return order;
  }

  assignSlots() {
    for (const o of this.orders) {
      if (o.status !== 'waiting') continue;
      const free = this.plates.find((p) => !p.order);
      if (!free) break;
      free.order = o;
      free.carried = false;
      o.slot = free;
      o.status = 'active';
      this.reuseSpare(o);
    }
  }

  // Si una mesa se fue con su plato a medias, lo ya preparado pasa a la siguiente del mismo platillo.
  reuseSpare(o) {
    let n = 0;
    o.comps.forEach((c, ci) => {
      if (c.filled) return;
      const i = this.spare.findIndex((x) => x.di === o.di && x.ci === ci);
      if (i < 0) return;
      this.spare.splice(i, 1);
      c.filled = true;
      n++;
    });
    if (!n) return;
    this.res.reused += n;
    this.toast(`Se aprovechó lo ya preparado: #${o.id} arranca con ${n} de ${o.comps.length} listos`, 'good');
    if (o.comps.every((c) => c.filled)) this.emit('ready', { order: o, by: this.player });
  }

  cancelOrder(o, reason) {
    const wasCalling = o.status === 'calling';
    o.status = 'cancelled';
    o.reason = reason;
    this.res.cancelled++;
    this.res.outcomes.push({ di: o.di, ok: false });
    if (o.slot) {
      // Lo emplatado se guarda un rato para la siguiente mesa que pida lo mismo; si se enfría o cierra el turno, es merma.
      o.comps.forEach((c, ci) => { if (c.filled) this.spare.push({ di: o.di, ci, ing: c.ing, t: this.time }); });
      for (const a of this.agents) if (a.held && a.held.plate && a.held.order === o) a.held = null;
      o.slot.order = null;
      o.slot.carried = false;
      o.slot = null;
    }
    this.toast(`${wasCalling ? `Cliente #${o.id}` : o.dish.n}: ${reason}.`, 'bad');
    if (!this.ended) this.emit('cancel', o);
  }

  deliver(o) {
    o.status = 'served';
    const ratio = Math.max(0, o.left / o.patience);
    const tip = Math.round(o.price * 0.15 * ratio * this.tipMult);
    this.res.served++;
    this.res.revenue += o.price;
    this.res.tips += tip;
    const D = this.drinks;
    const drinkRev = this.group * D.rounds * D.price;
    const drinkCost = this.group * D.rounds * D.cost;
    this.res.revenue += drinkRev;
    this.res.drinks += drinkRev;
    const cost = o.comps.reduce((s, c) => s + this.priceOf(c.ing), 0) + drinkCost;
    this.res.cogs += cost;
    this.res.outcomes.push({ di: o.di, ok: true });
    o.slot.order = null;
    o.slot.carried = false;
    o.slot = null;
    // Recibo de la mesa: precio de carta por comensal, propina y lo que de verdad queda tras pagar los insumos.
    const each = Math.round(o.price / this.group);
    o.gain = o.price + drinkRev + tip - cost;
    this.toast(`¡Servido! ${o.dish.n}: ${this.group} × $${each} = $${o.price}${drinkRev ? ` + aguas $${drinkRev}` : ''}${tip ? ` + $${tip} propina` : ''} · insumos −$${Math.round(cost)} · ganas $${Math.round(o.gain)}`, 'good');
    this.emit('serve', o);
  }

  activeOrders() { return this.orders.filter((o) => o.status === 'active' || o.status === 'waiting'); }

  // ───────── Interacción (compartida por chef y bots) ─────────
  act(agent, st) {
    const held = agent.held;
    const k = st.kind;
    if (k === 'crate') {
      if (!held) {
        if (this.portions(st.ing) <= 0) {
          this.res.stockouts.add(st.ing);
          return { ok: false, msg: `Sin existencias de ${INGREDIENTS[st.ing].n}` };
        }
        this.inv[st.ing] -= this.group;
        this.res.used[st.ing] = (this.res.used[st.ing] || 0) + this.group;
        agent.held = newItem(st.ing);
        return { ok: true };
      }
      if (!held.plate && held.ing === st.ing && !held.done.length && !held.burned) {
        this.inv[st.ing] += this.group;
        this.res.used[st.ing] -= this.group;
        agent.held = null;
        return { ok: true, msg: 'Devuelto a la caja' };
      }
      return { ok: false, msg: 'Las manos están ocupadas' };
    }
    if (k === 'counter') {
      if (held && !st.item) { st.item = held; agent.held = null; return { ok: true }; }
      if (!held && st.item) { agent.held = st.item; st.item = null; return { ok: true }; }
      return { ok: false, msg: st.item ? 'La barra está ocupada' : 'No hay nada aquí' };
    }
    if (STATION_PROC[k]) {
      const proc = STATION_PROC[k];
      if (held && !st.item) {
        if (held.plate) return { ok: false, msg: 'Los platos van a la ventanilla' };
        if (!this.canProcess(held, proc)) return { ok: false, msg: `${INGREDIENTS[held.ing].n} no necesita ${PROCESSES[proc].n.toLowerCase()}` };
        st.item = held;
        held.prog = 0;
        held.over = 0;
        held.hot = null;
        agent.held = null;
        if (PROCESSES[proc].manual && (!agent.isBot || this.isHuman(agent))) agent.working = st;
        return { ok: true };
      }
      if (!held && st.item) {
        if (PROCESSES[proc].manual && this.canProcess(st.item, proc)) {
          agent.working = st;
          return { ok: true, working: true };
        }
        agent.held = st.item;
        st.item = null;
        agent.held.hot = null;
        agent.held.over = 0;
        return { ok: true };
      }
      return { ok: false, msg: st.item ? 'Estación ocupada' : 'Trae un insumo' };
    }
    if (k === 'plate') {
      const o = st.order;
      if (!o) return { ok: false, msg: 'Sin comanda asignada' };
      if (held && !held.plate) {
        const idx = o.comps.findIndex((c) => !c.filled && this.fitsComp(held, c));
        if (idx < 0) return { ok: false, msg: held.burned ? 'Está quemado: a la basura' : 'No corresponde a este plato' };
        o.comps[idx].filled = true;
        agent.held = null;
        if (o.comps.every((c) => c.filled)) this.emit('ready', { order: o, by: agent });
        return { ok: true, filled: idx };
      }
      if (!held && !st.carried && o.comps.every((c) => c.filled)) {
        if (agent.isBot && this.isHuman(agent)) return { ok: false, msg: 'Plato listo: el chef lo lleva a la ventanilla' };
        agent.held = { plate: true, order: o };
        st.carried = true;
        return { ok: true };
      }
      return { ok: false, msg: o.comps.every((c) => c.filled) ? 'Manos ocupadas' : 'El plato aún no está completo' };
    }
    if (k === 'register') {
      if (agent.isBot) return { ok: false, msg: 'Sólo el chef toma órdenes' };
      if (this.callingOrders().length && this.kitchenFull()) return { ok: false, msg: `Cocina llena: ${this.maxOrders} comandas en marcha. Entrega una primero` };
      const o = this.takeOrder();
      if (!o) return { ok: false, msg: 'No hay clientes esperando' };
      return { ok: true, msg: o.status === 'cancelled' ? 'No alcanza el insumo' : `Orden #${o.id}: ${o.dish.n}` };
    }
    if (k === 'window') {
      if (agent.isBot) return { ok: false, msg: 'Sólo el chef entrega' };
      if (held && held.plate) { this.deliver(held.order); agent.held = null; return { ok: true }; }
      return { ok: false, msg: 'Trae un plato completo' };
    }
    if (k === 'trash') {
      if (held && !held.plate) {
        this.waste(held, `${agent.name} tiró ${INGREDIENTS[held.ing].n}`);
        agent.held = null;
        return { ok: true, msg: 'Merma registrada' };
      }
      return { ok: false, msg: held ? 'No tires platos completos' : 'Nada que tirar' };
    }
    return { ok: false };
  }

  // Avance de una estación manual por el trabajo de un agente.
  work(agent, st, dt, skill = 1) {
    const proc = STATION_PROC[st.kind];
    const item = st.item;
    if (!item || !this.canProcess(item, proc)) { agent.working = null; return true; }
    item.prog += dt * this.manualSpeed * skill;
    if (item.prog >= PROCESSES[proc].t) {
      item.done.push(proc);
      item.prog = 0;
      agent.working = null;
      this.float(st.x + 0.5, st.y, '¡Va!', '#7CFC9A');
      if (!agent.isBot || this.isHuman(agent)) this.emit('done');
      return true;
    }
    return false;
  }

  // ───────── Bucle principal ─────────
  update(dt, input = {}) {
    if (this.ended || this.paused) return;
    dt = Math.min(dt, 0.1);
    this.time += dt;
    if (this.spare.length && this.spare[0].t + this.spareLife < this.time) {
      const cold = this.spare.filter((x) => x.t + this.spareLife < this.time);
      this.spare = this.spare.filter((x) => x.t + this.spareLife >= this.time);
      for (const x of cold) this.wasteValue(x.ing);
      this.toast(`Se enfrió lo que sobró de una mesa (${cold.length}): a la merma`, 'bad');
    }

    while (this.planIdx < this.o.plan.length && this.o.plan[this.planIdx].t <= this.gameMinutes) {
      this.spawnOrder(this.o.plan[this.planIdx].di);
      this.planIdx++;
    }
    this.assignSlots();
    for (const o of this.orders) {
      if (o.status === 'calling') {
        o.callLeft -= dt;
        if (o.callLeft <= 0) this.cancelOrder(o, 'Se fue porque nadie le tomó la orden');
        continue;
      }
      if (o.status !== 'active' && o.status !== 'waiting') continue;
      o.left -= dt;
      if (o.left <= 0) this.cancelOrder(o, 'El cliente se fue sin comer');
    }

    // Estaciones automáticas: cocción y quemado.
    for (const st of this.stations) {
      const proc = STATION_PROC[st.kind];
      if (!proc || !st.item || PROCESSES[proc].manual) continue;
      const it = st.item;
      if (it.burned) continue;
      if (it.hot === proc) {
        it.over += dt;
        if (it.over >= PROCESSES[proc].burn * this.burnMult) {
          it.burned = true;
          this.float(st.x + 0.5, st.y, '¡Se quemó!', '#ff6b6b');
          this.emit('burn');
          this.toast(`Se quemó ${INGREDIENTS[it.ing].n} en ${STATIONS[st.kind].n.toLowerCase()}.`, 'bad');
        }
      } else if (this.canProcess(it, proc)) {
        it.prog += dt * this.autoSpeed;
        if (it.prog >= PROCESSES[proc].t) {
          it.done.push(proc);
          it.prog = 0;
          it.hot = proc;
          it.over = 0;
          this.float(st.x + 0.5, st.y, '¡Listo!', '#ffe066');
          this.emit('done');
        }
      }
    }

    this.driveAgent(this.ctrl, dt, input);
    if (this.ctrl !== this.player) { autoChef(this, dt); this.driveAgent(this.player, dt, {}); }
    for (const b of this.bots) if (b !== this.ctrl) b.update(dt);

    for (const f of this.fx) { f.life -= dt; f.y -= dt * 0.6; }
    this.fx = this.fx.filter((f) => f.life > 0);

    if (this.gameMinutes >= SHIFT_MINUTES) this.finish();
  }

  finish() {
    if (this.ended) return;
    this.ended = true;
    for (const o of this.orders) if (o.status === 'active' || o.status === 'waiting' || o.status === 'calling') this.cancelOrder(o, 'Cierre de turno');
    const leftovers = [...this.stations.filter((s) => s.item).map((s) => s.item), ...this.agents.filter((a) => a.held).map((a) => a.held)];
    for (const it of leftovers) {
      if (it.plate) continue;
      if (!it.done.length && !it.burned) { this.inv[it.ing] += this.group; this.res.used[it.ing] -= this.group; } else this.waste(it);
    }
    for (const x of this.spare) this.wasteValue(x.ing);
    this.spare = [];
    this.stations.forEach((s) => { s.item = null; });
    this.agents.forEach((a) => { a.held = null; });
  }

  results() {
    return {
      ...this.res,
      stockouts: [...this.res.stockouts],
      bots: this.bots.map((b) => b.report()),
    };
  }

  // ───────── Chef (jugador) ─────────
  nearStation(agent, st, reach = 1.2) {
    return Math.hypot(agent.x - (st.x + 0.5), agent.y - (st.y + 0.5)) <= reach;
  }

  focusStation(p = this.ctrl) {
    const tx = p.x + p.fx * 0.75, ty = p.y + p.fy * 0.75;
    let best = null, bd = 1.0;
    for (const st of this.stations) {
      const d = Math.hypot(tx - (st.x + 0.5), ty - (st.y + 0.5));
      if (d < bd && this.nearStation(p, st, 1.35)) { bd = d; best = st; }
    }
    return best;
  }

  // Mueve a un agente con el teclado/clic. En primera persona (input.fp) arriba/abajo avanzan y
  // izquierda/derecha giran la vista; input.look es giro extra (mouse). Con input.strafe (mouse capturado)
  // izquierda/derecha caminan de lado e input.pitch inclina la mirada.
  driveAgent(p, dt, input) {
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);

    if (input.click) this.handleClick(input.click, p);

    const side = input.fp && input.strafe ? mx : 0;
    if (side) mx = 0;
    const turning = input.fp && (mx || input.look);
    if (input.fp) {
      p.yaw += mx * dt * 2.6 + (input.look || 0);
      if (input.pitch) p.pitch = Math.max(-0.3, Math.min(0.45, (p.pitch || 0) + input.pitch));
      const walk = -my;
      if (turning || walk || side) { p.fx = Math.cos(p.yaw); p.fy = Math.sin(p.yaw); }
      mx = 0; my = 0;
      if (walk || side) {
        p.path = []; p.pathTarget = null; p.working = null;
        p.walking = true;
        // Adelante/atrás sobre la mirada y de lado sobre su perpendicular (como en cualquier juego en primera persona).
        const len = Math.hypot(walk, side);
        const vx = (p.fx * walk - p.fy * side) / len, vy = (p.fy * walk + p.fx * side) / len;
        this.moveCircle(p, vx * PLAYER_SPEED * 0.85 * dt, vy * PLAYER_SPEED * 0.85 * dt);
      } else p.walking = false;
    }
    if (mx || my) {
      p.path = [];
      p.pathTarget = null;
      p.working = null;
      const len = Math.hypot(mx, my);
      mx /= len; my /= len;
      p.fx = mx; p.fy = my;
      this.moveCircle(p, mx * PLAYER_SPEED * dt, my * PLAYER_SPEED * dt);
    } else if (p.path.length) {
      const [tx, ty] = p.path[0];
      const cx = tx + 0.5, cy = ty + 0.5;
      const dx = cx - p.x, dy = cy - p.y, d = Math.hypot(dx, dy);
      const stepLen = PLAYER_SPEED * dt;
      if (d <= stepLen) { p.x = cx; p.y = cy; p.path.shift(); } else { p.x += (dx / d) * stepLen; p.y += (dy / d) * stepLen; p.fx = dx / d; p.fy = dy / d; }
      if (!p.path.length && p.pathTarget) {
        const st = p.pathTarget;
        p.pathTarget = null;
        p.fx = Math.sign(st.x + 0.5 - p.x) * (Math.abs(st.x + 0.5 - p.x) > 0.3 ? 1 : 0);
        p.fy = Math.sign(st.y + 0.5 - p.y) * (Math.abs(st.y + 0.5 - p.y) > 0.3 ? 1 : 0);
        this.playerAct(st, p);
      }
    }
    // Si no gira a mano, la mirada sigue hacia donde camina o hacia la estación a la que llegó.
    if (!turning) {
      const want = Math.atan2(p.fy, p.fx);
      let d = want - p.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      p.yaw += d * Math.min(1, dt * 9);
    }

    if (input.interact) {
      const st = this.focusStation(p);
      if (st) this.playerAct(st, p);
    }

    if (p.working) {
      if (!this.nearStation(p, p.working, 1.45)) p.working = null;
      else this.work(p, p.working, dt, p.isBot ? specBonus(p.def, STATION_PROC[p.working.kind]) : 1); // con las manos de un cocinero, su especialidad cuenta
    }
  }

  playerAct(st, agent = this.ctrl) {
    const r = this.act(agent, st);
    if (!r.ok && r.msg) this.float(st.x + 0.5, st.y + 0.2, r.msg, '#ffd0d0');
    else if (r.msg) this.float(st.x + 0.5, st.y + 0.2, r.msg, '#e0ffe0');
  }

  handleClick({ x, y }, p = this.ctrl) {
    const tx = Math.floor(x), ty = Math.floor(y);
    const st = this.layout.stationAt(tx, ty);
    const from = [Math.floor(p.x), Math.floor(p.y)];
    if (st) {
      if (this.nearStation(p, st, 1.2)) { this.playerAct(st, p); return; }
      const path = findPath(this.layout, from, adjacentFloor(this.layout, st));
      if (path) { p.path = path; p.pathTarget = st; p.working = null; }
    } else if (this.layout.isFloor(tx, ty)) {
      const path = findPath(this.layout, from, [[tx, ty]]);
      if (path) { p.path = path; p.pathTarget = null; p.working = null; }
    }
  }

  moveCircle(a, dx, dy) {
    const r = 0.3;
    const blocked = (x, y) => {
      for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
        const tx = Math.floor(x + ox), ty = Math.floor(y + oy);
        if (!this.layout.isFloor(tx, ty)) return true;
      }
      return false;
    };
    const nudge = 0.45; // asistencia de esquinas: desliza al rozar un borde
    if (!blocked(a.x + dx, a.y)) a.x += dx;
    else if (dx && !dy) {
      for (const o of [nudge, -nudge]) if (!blocked(a.x + dx, a.y + o)) { a.y += Math.sign(o) * Math.abs(dx); break; }
    }
    if (!blocked(a.x, a.y + dy)) a.y += dy;
    else if (dy && !dx) {
      for (const o of [nudge, -nudge]) if (!blocked(a.x + o, a.y + dy)) { a.x += Math.sign(o) * Math.abs(dy); break; }
    }
  }
}

// Chef automático para simulaciones y pruebas: atiende el comandero y la ventanilla (no cocina),
// con un pequeño tiempo de reacción. Es el mínimo que un jugador hace en cada servicio.
export function autoChef(k, dt, react = 0.6) {
  const p = k.player;
  if (k.ended || k.paused || p.path.length) return;
  p.think = (p.think || 0) - dt;
  if (p.think > 0) return;
  p.think = react;
  const go = (st) => k.handleClick({ x: st.x + 0.5, y: st.y + 0.5 }, p);
  if (p.held && p.held.plate) return go(k.nearest(p, 'window'));
  if (p.held) return go(k.stations.find((s) => s.kind === 'trash'));
  if (k.callingOrders().length && !k.kitchenFull()) return go(k.stations.find((s) => s.kind === 'register'));
  const ready = k.plates.find((pl) => pl.order && !pl.carried && pl.order.comps.every((c) => c.filled));
  if (ready) return go(ready);
}

export { TIERS };
