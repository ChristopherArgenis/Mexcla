// Fase micro: el día de servicio en tiempo real (8:00 AM – 4:00 PM).
// La simulación (update) es independiente del dibujo (render) para poder probarla sin navegador.
import { INGREDIENTS, PROCESSES, STATIONS } from '../data/ingredients.js';
import { blit } from './sprites.js';
import { buildLayout, adjacentFloor, findPath, W, H } from './layout.js';
import { Bot } from './bots.js';
import { TIERS } from '../core/crew.js';

export const SHIFT_MINUTES = 480;
const PLAYER_SPEED = 4.6;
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
    this.orders = [];
    this.planIdx = 0;
    this.nextOrderId = 1;
    this.claims = new Map();
    this.fx = [];
    this.toasts = [];
    this.manualSpeed = 1.1 ** (opts.upgrades.cuchillos || 0);
    this.autoSpeed = 1.05 ** (opts.upgrades.estufa || 0);
    this.patienceMult = 1.05 ** (opts.upgrades.servicio || 0);
    this.res = { served: 0, cancelled: 0, revenue: 0, tips: 0, cogs: 0, mermaValue: 0, mermaUnits: 0,
      outcomes: [], stockouts: new Set(), used: {}, log: [] };

    // Rutas de proceso posibles por insumo (un insumo puede servir a varias recetas).
    this.paths = {};
    for (const d of this.dishes) for (const c of d.c) (this.paths[c.ing] ||= []).push(c.steps);

    const [px, py] = this.layout.spawns.player;
    this.player = { name: 'Chef', x: px, y: py, fx: 0, fy: -1, held: null, working: null, path: [], pathTarget: null, color: '#2fa84f', isBot: false };
    this.bots = (opts.crew || []).map((def, i) => new Bot(def, this, this.layout.spawns.bots[i % 2]));
    this.agents = [this.player, ...this.bots];
  }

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

  toast(text, tone = 'info') {
    this.toasts.push({ text, tone, t: this.time });
    if (this.toasts.length > 10) this.toasts.shift();
  }
  float(x, y, text, color = '#fff') { this.fx.push({ x, y, text, color, life: 1.4 }); }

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

  spawnOrder(di) {
    const dish = this.dishes[di];
    const steps = dish.c.reduce((s, c) => s + c.steps.length, 0);
    const patience = (55 + 11 * steps) * this.patienceMult;
    const order = { id: this.nextOrderId++, di, dish, comps: dish.c.map((c) => ({ ing: c.ing, steps: c.steps, filled: false })),
      patience, left: patience, slot: null, status: 'waiting', price: this.o.prices[di] * this.group, arrivedAt: this.time };
    // Desabasto: si no alcanza el inventario, la comanda se cancela de inmediato.
    const short = dish.c.filter((c) => this.portions(c.ing) < this.pendingNeed(c.ing) + dish.c.filter((x) => x.ing === c.ing).length);
    if (short.length) {
      order.status = 'cancelled';
      order.reason = `Desabasto de ${short.map((c) => INGREDIENTS[c.ing].n).join(', ')}`;
      short.forEach((c) => this.res.stockouts.add(c.ing));
      this.res.cancelled++;
      this.res.outcomes.push({ di, ok: false });
      this.toast(`Comanda cancelada: ${dish.n}. ${order.reason}.`, 'bad');
    } else {
      this.toast(`Nueva comanda: ${dish.n}`);
    }
    this.orders.push(order);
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
    }
  }

  cancelOrder(o, reason) {
    o.status = 'cancelled';
    o.reason = reason;
    this.res.cancelled++;
    this.res.outcomes.push({ di: o.di, ok: false });
    if (o.slot) {
      for (const c of o.comps) if (c.filled) this.wasteValue(c.ing);
      for (const a of this.agents) if (a.held && a.held.plate && a.held.order === o) a.held = null;
      o.slot.order = null;
      o.slot.carried = false;
      o.slot = null;
    }
    this.toast(`${o.dish.n}: ${reason}.`, 'bad');
  }

  deliver(o) {
    o.status = 'served';
    const ratio = Math.max(0, o.left / o.patience);
    const tip = Math.round(o.price * 0.15 * ratio);
    this.res.served++;
    this.res.revenue += o.price;
    this.res.tips += tip;
    this.res.cogs += o.comps.reduce((s, c) => s + this.priceOf(c.ing), 0);
    this.res.outcomes.push({ di: o.di, ok: true });
    o.slot.order = null;
    o.slot.carried = false;
    o.slot = null;
    this.toast(`¡Servido! ${o.dish.n} · $${o.price}${tip ? ` + $${tip} de propina` : ''}`, 'good');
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
        if (PROCESSES[proc].manual && !agent.isBot) agent.working = st;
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
        return { ok: true, filled: idx };
      }
      if (!held && !st.carried && o.comps.every((c) => c.filled)) {
        agent.held = { plate: true, order: o };
        st.carried = true;
        return { ok: true };
      }
      return { ok: false, msg: o.comps.every((c) => c.filled) ? 'Manos ocupadas' : 'El plato aún no está completo' };
    }
    if (k === 'window') {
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
      return true;
    }
    return false;
  }

  // ───────── Bucle principal ─────────
  update(dt, input = {}) {
    if (this.ended || this.paused) return;
    dt = Math.min(dt, 0.1);
    this.time += dt;

    while (this.planIdx < this.o.plan.length && this.o.plan[this.planIdx].t <= this.gameMinutes) {
      this.spawnOrder(this.o.plan[this.planIdx].di);
      this.planIdx++;
    }
    this.assignSlots();
    for (const o of this.orders) {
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
        if (it.over >= PROCESSES[proc].burn) {
          it.burned = true;
          this.float(st.x + 0.5, st.y, '¡Se quemó!', '#ff6b6b');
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
        }
      }
    }

    this.updatePlayer(dt, input);
    for (const b of this.bots) b.update(dt);

    for (const f of this.fx) { f.life -= dt; f.y -= dt * 0.6; }
    this.fx = this.fx.filter((f) => f.life > 0);

    if (this.gameMinutes >= SHIFT_MINUTES) this.finish();
  }

  finish() {
    if (this.ended) return;
    this.ended = true;
    for (const o of this.orders) if (o.status === 'active' || o.status === 'waiting') this.cancelOrder(o, 'Cierre de turno');
    const leftovers = [...this.stations.filter((s) => s.item).map((s) => s.item), ...this.agents.filter((a) => a.held).map((a) => a.held)];
    for (const it of leftovers) {
      if (it.plate) continue;
      if (!it.done.length && !it.burned) { this.inv[it.ing] += this.group; this.res.used[it.ing] -= this.group; } else this.waste(it);
    }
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

  focusStation() {
    const p = this.player;
    const tx = p.x + p.fx * 0.75, ty = p.y + p.fy * 0.75;
    let best = null, bd = 1.0;
    for (const st of this.stations) {
      const d = Math.hypot(tx - (st.x + 0.5), ty - (st.y + 0.5));
      if (d < bd && this.nearStation(p, st, 1.35)) { bd = d; best = st; }
    }
    return best;
  }

  updatePlayer(dt, input) {
    const p = this.player;
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);

    if (input.click) this.handleClick(input.click);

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
        this.playerAct(st);
      }
    }

    if (input.interact) {
      const st = this.focusStation();
      if (st) this.playerAct(st);
    }

    if (p.working) {
      if (!this.nearStation(p, p.working, 1.45)) p.working = null;
      else this.work(p, p.working, dt, 1);
    }
  }

  playerAct(st) {
    const r = this.act(this.player, st);
    if (!r.ok && r.msg) this.float(st.x + 0.5, st.y + 0.2, r.msg, '#ffd0d0');
    else if (r.msg) this.float(st.x + 0.5, st.y + 0.2, r.msg, '#e0ffe0');
  }

  handleClick({ x, y }) {
    const tx = Math.floor(x), ty = Math.floor(y);
    const p = this.player;
    const st = this.layout.stationAt(tx, ty);
    const from = [Math.floor(p.x), Math.floor(p.y)];
    if (st) {
      if (this.nearStation(p, st, 1.2)) { this.playerAct(st); return; }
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

  // ───────── Dibujo ─────────
  // this.sprites lo pone la pantalla de servicio (ver sprites.js); sin él se dibuja con formas simples.
  render(ctx, T) {
    const L = this.layout;
    const S = this.sprites;
    ctx.save();
    ctx.clearRect(0, 0, W * T, H * T);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (L.isFloor(x, y)) {
          ctx.fillStyle = (x + y) % 2 ? '#f3e4c6' : '#ead6b0';
          ctx.fillRect(x * T, y * T, T, T);
        } else if (!L.stationAt(x, y)) {
          if (S) blit(ctx, S.st.wall, x * T, y * T, T);
          else { ctx.fillStyle = '#1f3c88'; ctx.fillRect(x * T, y * T, T, T); }
        }
      }
    }
    // Sombra suave del borde interior de las barras.
    ctx.fillStyle = 'rgba(13,26,64,0.08)';
    ctx.fillRect(2 * T, 2 * T, (W - 4) * T, 5);
    const focus = this.focusStation();
    for (const st of this.stations) this.drawStation(ctx, st, T, st === focus || st === this.player.pathTarget);
    for (const a of [...this.agents].sort((p, q) => p.y - q.y)) this.drawAgent(ctx, a, T);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(T * 0.3)}px Nunito, system-ui, sans-serif`;
    ctx.lineJoin = 'round';
    for (const f of this.fx) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0d1a40';
      ctx.strokeText(f.text, f.x * T, f.y * T);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x * T, f.y * T);
    }
    ctx.restore();
  }

  drawStation(ctx, st, T, focused) {
    const x = st.x * T, y = st.y * T;
    const S = this.sprites;
    const art = S && (S.st[st.kind] || S.st.counter);
    if (art) blit(ctx, art, x, y, T);
    else {
      ctx.fillStyle = { crate: '#c98b4f', plate: '#d9a066', window: '#2fa84f', trash: '#7a8199' }[st.kind] || STATIONS[st.kind]?.color || '#d9a066';
      ctx.fillRect(x + 1, y + 1, T - 2, T - 2);
    }
    if (focused) {
      ctx.strokeStyle = '#f2c14e';
      ctx.lineWidth = 4;
      roundRect(ctx, x + 2, y + 2, T - 4, T - 4, 7);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (st.kind === 'crate') {
      const n = this.portions(st.ing);
      if (S) blit(ctx, S.ing[st.ing], x + T * 0.16, y + T * 0.1, T * 0.68);
      else { ctx.fillStyle = INGREDIENTS[st.ing].color; ctx.beginPath(); ctx.arc(x + T / 2, y + T * 0.44, T * 0.26, 0, Math.PI * 2); ctx.fill(); }
      const txt = n === 0 ? 'AGOTADO' : `×${n}`;
      ctx.font = `900 ${Math.round(T * (n === 0 ? 0.17 : 0.24))}px Nunito, system-ui, sans-serif`;
      const w = ctx.measureText(txt).width + 8;
      ctx.fillStyle = n === 0 ? '#d62839' : n < 5 ? '#f28c28' : '#0d1a40';
      roundRect(ctx, x + T / 2 - w / 2, y + T * 0.72, w, T * 0.25, 6);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(txt, x + T / 2, y + T * 0.85);
      if (n === 0) { ctx.fillStyle = 'rgba(13,26,64,0.35)'; roundRect(ctx, x + 2, y + 2, T - 4, T * 0.68, 5); ctx.fill(); }
    } else if (st.kind === 'plate') {
      this.drawPlate(ctx, st, T);
    }
    if (st.item) this.drawItem(ctx, st.item, x + T / 2, y + T / 2, T * 0.72);
    if (st.item && !st.item.plate) {
      const proc = STATION_PROC[st.kind];
      if (proc && (this.canProcess(st.item, proc) || st.item.hot === proc)) {
        const P = PROCESSES[proc];
        let frac, col;
        if (st.item.hot === proc) { frac = st.item.over / P.burn; col = frac > 0.6 ? '#d62839' : '#f28c28'; } else { frac = st.item.prog / P.t; col = '#2fa84f'; }
        bar(ctx, x + 4, y - 8, T - 8, 8, Math.min(1, frac), col);
      }
    }
  }

  drawPlate(ctx, st, T) {
    const x = st.x * T, y = st.y * T;
    const o = st.order;
    const cx = x + T / 2, cy = y + T / 2;
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#0d1a40';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, T * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#c9d6f2';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, T * 0.3, 0, Math.PI * 2); ctx.stroke();
    if (!o) return;
    const frac = Math.max(0, o.left / o.patience);
    bar(ctx, x + 3, y - 6, T - 6, 7, frac, frac > 0.5 ? '#2fa84f' : frac > 0.25 ? '#f28c28' : '#d62839');
    if (st.carried) return;
    const n = o.comps.length;
    o.comps.forEach((c, i) => {
      const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
      const px = cx + Math.cos(ang) * T * 0.22 - T * 0.15, py = cy + Math.sin(ang) * T * 0.22 - T * 0.15;
      ctx.globalAlpha = c.filled ? 1 : 0.3;
      if (this.sprites) blit(ctx, this.sprites.ing[c.ing], px, py, T * 0.3);
      ctx.globalAlpha = 1;
    });
    // Número de comanda en una etiqueta.
    ctx.font = `900 ${Math.round(T * 0.2)}px Nunito, system-ui, sans-serif`;
    const label = `#${o.id}`;
    const w = ctx.measureText(label).width + 8;
    ctx.fillStyle = '#e4007c';
    roundRect(ctx, x + T - w - 1, y + T - T * 0.26, w, T * 0.24, 5);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(label, x + T - w / 2 - 1, y + T - T * 0.14);
    if (o.comps.every((c) => c.filled)) {
      ctx.strokeStyle = '#f2c14e';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, cy, T * 0.46, 0, Math.PI * 2); ctx.stroke();
    }
  }

  drawItem(ctx, it, cx, cy, size) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (it.plate) {
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#0d1a40';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const comps = it.order.comps;
      comps.forEach((c, i) => {
        const ang = (i / comps.length) * Math.PI * 2 - Math.PI / 2;
        if (this.sprites) blit(ctx, this.sprites.ing[c.ing], cx + Math.cos(ang) * size * 0.2 - size * 0.16, cy + Math.sin(ang) * size * 0.2 - size * 0.16, size * 0.32);
      });
      return;
    }
    const S = this.sprites;
    ctx.fillStyle = it.done.length ? '#fff3c4' : '#ffffff';
    ctx.strokeStyle = it.done.length ? '#f2c14e' : '#0d1a40';
    ctx.lineWidth = it.done.length ? 3 : 2;
    ctx.beginPath(); ctx.arc(cx, cy, size * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (it.burned) { if (S) blit(ctx, S.st.smoke, cx - size * 0.36, cy - size * 0.36, size * 0.72); }
    else if (S) blit(ctx, S.ing[it.ing], cx - size * 0.32, cy - size * 0.32, size * 0.64);
    else { ctx.fillStyle = INGREDIENTS[it.ing].color; ctx.beginPath(); ctx.arc(cx, cy, size * 0.28, 0, Math.PI * 2); ctx.fill(); }
    // Un punto verde por cada paso ya hecho.
    it.done.forEach((_, i) => {
      const dx = (i - (it.done.length - 1) / 2) * size * 0.2;
      ctx.fillStyle = '#2fa84f';
      ctx.strokeStyle = '#0d1a40';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(cx + dx, cy + size * 0.42, size * 0.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
  }

  drawAgent(ctx, a, T) {
    const cx = a.x * T, cy = a.y * T;
    const bob = a.working ? Math.sin(this.time * 18) * 1.5 : Math.sin(this.time * 4 + cx) * 0.8;
    ctx.fillStyle = 'rgba(13,26,64,0.22)';
    ctx.beginPath(); ctx.ellipse(cx, cy + T * 0.3, T * 0.3, T * 0.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0d1a40';
    ctx.lineWidth = 2.5;
    // Cuerpo con mandil
    ctx.fillStyle = a.color;
    ctx.beginPath(); ctx.arc(cx, cy + 4 + bob, T * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    roundRect(ctx, cx - T * 0.11, cy + T * 0.02 + bob, T * 0.22, T * 0.24, 3);
    ctx.fill(); ctx.stroke();
    // Cabeza, ojos y gorro
    const hy = cy - T * 0.2 + bob;
    ctx.fillStyle = a.skin || (a.isBot ? (a.name === 'Beto' ? '#a8704a' : '#c98a5c') : '#e0ac7e');
    ctx.beginPath(); ctx.arc(cx, hy, T * 0.18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0d1a40';
    const ex = (a.fx || 0) * T * 0.06, ey = (a.fy || 0) * T * 0.05;
    ctx.beginPath();
    ctx.arc(cx + ex - T * 0.06, hy + ey + 1, 2.2, 0, Math.PI * 2);
    ctx.arc(cx + ex + T * 0.06, hy + ey + 1, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(cx - T * 0.17, hy - T * 0.1);
    ctx.bezierCurveTo(cx - T * 0.28, hy - T * 0.42, cx - T * 0.02, hy - T * 0.46, cx, hy - T * 0.32);
    ctx.bezierCurveTo(cx + T * 0.02, hy - T * 0.46, cx + T * 0.28, hy - T * 0.42, cx + T * 0.17, hy - T * 0.1);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Etiqueta con el nombre
    ctx.font = `900 ${Math.round(T * 0.19)}px Nunito, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(a.name).width + 10;
    ctx.fillStyle = a.color;
    roundRect(ctx, cx - w / 2, cy + T * 0.42, w, T * 0.24, 7);
    ctx.fill();
    ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillText(a.name, cx, cy + T * 0.54);
    if (a.held) this.drawItem(ctx, a.held, cx + T * 0.32, cy - T * 0.36 + bob, T * 0.56);
    if (a.working) {
      // Anillo que gira mientras trabaja.
      ctx.strokeStyle = '#f2c14e';
      ctx.lineWidth = 3;
      const s0 = this.time * 8;
      ctx.beginPath(); ctx.arc(cx - T * 0.34, cy - T * 0.42, T * 0.1, s0, s0 + Math.PI * 1.3); ctx.stroke();
    }
    if (a.isBot && a.bubble) this.drawBubble(ctx, a.bubble, cx - T * 0.38, cy - T * 0.5, T);
  }

  // Globo con lo que piensa un cocinero: duda, sueño, celular o espera.
  drawBubble(ctx, kind, x, y, T) {
    const r = T * 0.19;
    ctx.fillStyle = kind === 'cel' ? '#fff0f0' : '#fff';
    ctx.strokeStyle = kind === 'cel' ? '#d62839' : '#0d1a40';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + r * 0.7, y + r * 1.1, r * 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (kind === 'cel' && this.sprites) { blit(ctx, this.sprites.st.phone, x - r * 0.8, y - r * 0.8, r * 1.6); return; }
    ctx.fillStyle = '#0d1a40';
    ctx.font = `900 ${Math.round(T * 0.22)}px Nunito, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText({ duda: '?', zz: 'Zz', espera: '…', cel: '!' }[kind] || '…', x, y + 1);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, col) {
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#0d1a40';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill(); ctx.stroke();
  if (frac > 0) {
    ctx.fillStyle = col;
    roundRect(ctx, x + 1.5, y + 1.5, Math.max(h - 3, (w - 3) * frac), h - 3, (h - 3) / 2);
    ctx.fill();
  }
}

export { TIERS };
