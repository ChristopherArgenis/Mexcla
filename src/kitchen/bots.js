// Bots de cocina: eligen tareas con una política softmax sobre rasgos lineales (pesos aprendidos
// con las calificaciones del chef) y las ejecutan como una pequeña máquina de estados.
import { rand } from '../core/rng.js';
import { trainedTier, memoryBonus, specBonus } from '../core/crew.js';
import { PROCESSES, INGREDIENTS } from '../data/ingredients.js';
import { adjacentFloor, findPath } from './layout.js';
import { BOT_PACE } from './pace.js';

const STATION_PROC = Object.fromEntries(Object.entries(PROCESSES).map(([k, p]) => [p.station, k]));

export class Bot {
  constructor(def, kitchen, spawn) {
    this.def = def;
    this.k = kitchen;
    this.name = def.name;
    this.color = def.color;
    this.look = def.look;
    this.spec = def.spec || null;
    this.def = def;
    this.isBot = true;
    this.x = spawn[0];
    this.y = spawn[1];
    this.fx = 0;
    this.fy = 1;
    this.held = null;
    this.working = null;
    this.tier = trainedTier(def); // nivel técnico + entrenamiento comprado
    this.speed = 3.3 * this.tier.speed * this.tier.walk * (1 + Math.min(def.xp, 1200) / 5000) * BOT_PACE;
    this.skill = this.tier.speed * this.tier.hands * BOT_PACE;
    this.path = [];
    this.goal = null;
    this.task = null;
    this.itemSt = null;
    this.stack = [];
    this.pause = 0;
    this.lateness = 0;
    this.bubble = null;
    this.idleFor = 0;
    this.stats = { tasksDone: 0, mistakes: 0, spills: 0, burns: 0, deliveries: 0, idle: 0, decisions: [] };
  }

  rng() { return rand(this.k.rng); }
  tile() { return [Math.floor(this.x), Math.floor(this.y)]; }
  claimedByOther(key) { const c = this.k.claims.get(key); return !!c && c !== this; }
  claim(key) { if (this.claimedByOther(key)) return false; this.k.claims.set(key, this); return true; }
  release(key) { if (this.k.claims.get(key) === this) this.k.claims.delete(key); }
  releaseAll() { for (const [key, v] of [...this.k.claims]) if (v === this) this.k.claims.delete(key); }

  face(st) {
    const dx = st.x + 0.5 - this.x, dy = st.y + 0.5 - this.y;
    const d = Math.hypot(dx, dy) || 1;
    this.fx = dx / d;
    this.fy = dy / d;
  }

  // Devuelve true cuando el bot está junto a la estación.
  goTo(st) {
    const L = this.k.layout;
    const [tx, ty] = this.tile();
    const adj = adjacentFloor(L, st);
    const centered = Math.hypot(this.x - (tx + 0.5), this.y - (ty + 0.5)) < 0.08;
    if (!this.path.length && centered && adj.some(([x, y]) => x === tx && y === ty)) {
      this.face(st);
      return true;
    }
    if (this.path.length && this.goal === st) return false;
    let blocked = null;
    if (this.tier.avoid) {
      blocked = new Set(this.k.agents.filter((a) => a !== this).map((a) => `${Math.floor(a.x)},${Math.floor(a.y)}`));
    }
    let p = findPath(L, [tx, ty], adj, blocked);
    if (!p && blocked) p = findPath(L, [tx, ty], adj);
    if (!p) { this.pause = 0.3; return false; }
    this.path = p.length ? p : [[tx, ty]];
    this.goal = st;
    return false;
  }

  move(dt) {
    const [tx, ty] = this.path[0];
    const cx = tx + 0.5, cy = ty + 0.5;
    const dx = cx - this.x, dy = cy - this.y, d = Math.hypot(dx, dy);
    const step = this.speed * dt;
    if (d <= step) { this.x = cx; this.y = cy; this.path.shift(); } else {
      this.x += (dx / d) * step;
      this.y += (dy / d) * step;
      this.fx = dx / d;
      this.fy = dy / d;
    }
  }

  // ───────── Decisión ─────────
  candidates() {
    const k = this.k;
    const [bx, by] = this.tile();
    const dist = (st) => (Math.abs(st.x - bx) + Math.abs(st.y - by)) / 20;
    const out = [];
    for (const pl of k.plates) {
      const o = pl.order;
      if (!o || pl.carried) continue;
      const urg = 1 - o.left / o.patience;
      if (o.comps.every((c) => c.filled)) continue; // entregar es trabajo del chef
      o.comps.forEach((c, i) => {
        if (c.filled) return;
        const key = `c:${o.id}:${i}`;
        if (this.claimedByOther(key)) return;
        let src = null;
        let doneLen = 0;
        if (this.held) {
          if (!k.couldBecome(this.held, c)) return;
          src = { kind: 'held' };
          doneLen = this.held.done.length;
        } else {
          const st = k.stations.find((s) => s.item && !s.item.plate && k.couldBecome(s.item, c)
            && !this.claimedByOther(`i:${s.item.id}`) && !k.agents.some((a) => a !== this && a.working === s));
          if (st) { src = { kind: 'station', st, item: st.item }; doneLen = st.item.done.length; } else {
            const crate = k.stations.find((s) => s.kind === 'crate' && s.ing === c.ing);
            if (crate && k.portions(c.ing) > 0) src = { kind: 'crate', st: crate };
          }
        }
        if (!src) return;
        const remaining = c.steps.length - doneLen;
        const firstProc = c.steps[doneLen];
        const free = !firstProc || k.stations.some((s) => s.kind === PROCESSES[firstProc].station && !s.item && !this.claimedByOther(`s:${s.id}`)) ? 1 : 0;
        out.push({ type: 'prep', key, order: o, comp: c, src, phi: [urg, src.st ? dist(src.st) : 0, 0, remaining / 3, free, src.kind === 'crate' ? 0 : 1] });
      });
    }
    return out;
  }

  choose() {
    const cands = this.candidates();
    if (!cands.length) {
      if (this.held) this.task = { type: 'dispose' };
      return;
    }
    const w = this.def.w;
    const scores = cands.map((c) => c.phi.reduce((s, v, i) => s + v * w[i], 0) + (this.tier.memory ? memoryBonus(this.def, c.phi) : 0));
    const m = Math.max(...scores);
    const ex = scores.map((s) => Math.exp((s - m) / this.tier.temp));
    const sum = ex.reduce((a, b) => a + b, 0);
    const p = ex.map((e) => e / sum);
    let r = this.rng(), idx = 0;
    while (idx < p.length - 1 && r > p[idx]) { r -= p[idx]; idx++; }
    const c = cands[idx];
    const expected = c.phi.map((_, j) => cands.reduce((s, cc, i) => s + p[i] * cc.phi[j], 0));
    this.stats.decisions.push({ chosen: c.phi, expected });
    this.claim(c.key);
    if (c.src && c.src.kind === 'station') {
      this.claim(`i:${c.src.item.id}`);
      this.itemSt = c.src.st;
      c.itemId = c.src.item.id;
    }
    if (c.src && c.src.kind === 'held') c.itemId = this.held.id;
    this.task = c;
    this.pause = this.rng() * this.tier.hesitate * 2 * (this.tier.rush > 1 && this.k.activeOrders().length >= 3 ? this.tier.rush : 1); // los nerviosos dudan más con prisas
    this.bubble = this.pause > 0.3 ? 'duda' : null;
  }

  abandon() {
    this.releaseAll();
    this.task = null;
    this.itemSt = null;
    this.working = null;
    this.path = [];
    this.lateness = 0;
    this.stack = [];
  }

  finishTask() {
    this.stats.tasksDone++;
    this.release(this.task.key);
    if (this.stack.length) {
      const prev = this.stack.pop();
      this.task = prev.task;
      this.itemSt = prev.itemSt;
      return;
    }
    this.releaseAll();
    this.task = null;
    this.itemSt = null;
  }

  // ───────── Ejecución ─────────
  update(dt) {
    if (this.k.ended) return;
    if (this.pause > 0) { this.pause -= dt; this.stats.idle += dt; return; }
    if (this.path.length) { this.move(dt); return; }
    if (!this.task) {
      this.choose();
      if (!this.task) {
        this.stats.idle += dt;
        this.idleFor += dt;
        this.bubble = this.idleFor > 3 ? 'zz' : null;
        this.pause = 0.25;
      } else this.idleFor = 0;
      return;
    }
    this.bubble = this.lateness > 0 ? 'cel' : this.bubble === 'duda' ? null : this.bubble;
    if (this.task.type === 'deliver') this.stepDeliver();
    else if (this.task.type === 'dispose') this.stepDispose();
    else this.stepPrep(dt);
  }

  stepDeliver() {
    const t = this.task;
    const k = this.k;
    if (!this.held) {
      if (t.order.status !== 'active' || t.slot.carried || t.slot.order !== t.order) return this.finishTask();
      if (!this.goTo(t.slot)) return;
      const r = k.act(this, t.slot);
      if (!r.ok) return this.abandon();
      return;
    }
    if (!this.held.plate) return this.abandon();
    const win = this.goal && this.goal.kind === 'window' ? this.goal : k.nearest(this, 'window');
    if (!this.goTo(win)) return;
    k.act(this, win);
    this.stats.deliveries++;
    this.finishTask();
  }

  stepDispose() {
    const k = this.k;
    const it = this.held;
    if (!it) { this.task = null; return; }
    const raw = !it.plate && !it.done.length && !it.burned;
    const target = raw ? k.stations.find((s) => s.kind === 'crate' && s.ing === it.ing) : k.stations.find((s) => s.kind === 'trash');
    if (it.plate) { this.task = null; return; }
    if (!this.goTo(target)) return;
    k.act(this, target);
    this.task = null;
  }

  stepPrep(dt) {
    const t = this.task;
    const k = this.k;
    const o = t.order;
    const c = t.comp;
    if (o.status !== 'active' || c.filled) return this.abandon();

    // 1) Mi insumo está en una estación.
    if (this.itemSt) {
      const st = this.itemSt;
      const it = st.item;
      if (!it || it.id !== t.itemId) return this.abandon();
      const proc = STATION_PROC[st.kind];
      const stillHere = proc && !it.burned && k.canProcess(it, proc) && c.steps[it.done.length] === proc;
      if (stillHere) {
        if (PROCESSES[proc].manual) {
          if (!this.goTo(st)) return;
          this.working = st;
          k.work(this, st, dt, this.skill * specBonus(this.def, proc));
          return;
        }
        // Estación automática: esperar (o aprovechar el tiempo si el nivel lo permite).
        if (this.lateness > 0) { this.lateness -= dt; this.stats.idle += dt; return; }
        const remaining = PROCESSES[proc].t / k.autoSpeed - it.prog;
        if (this.tier.parallel && remaining > 2.5) {
          const del = this.candidates().find((x) => x.type === 'deliver');
          if (del) {
            this.stack.push({ task: t, itemSt: st });
            this.claim(del.key);
            this.task = del;
            this.itemSt = null;
            this.stats.decisions.push({ chosen: del.phi, expected: del.phi });
            return;
          }
        }
        if (!this.goTo(st)) return;
        this.stats.idle += dt * 0.5;
        return;
      }
      if (proc && it.hot === proc && this.lateness > 0) { this.lateness -= dt; this.stats.idle += dt; return; }
      // Ya terminó aquí (o está en una barra): recogerlo.
      if (!this.goTo(st)) return;
      if (st.item !== it) return this.abandon();
      this.held = it;
      st.item = null;
      it.hot = null;
      it.over = 0;
      this.itemSt = null;
      this.lateness = 0;
      if (it.burned) {
        this.stats.burns++;
        this.stats.mistakes++;
      }
      return;
    }

    // 2) Conseguir el insumo.
    if (!this.held) {
      const crate = k.stations.find((s) => s.kind === 'crate' && s.ing === c.ing);
      if (!this.goTo(crate)) return;
      const r = k.act(this, crate);
      if (!r.ok) return this.abandon();
      t.itemId = this.held.id;
      return;
    }

    const it = this.held;
    if (it.plate) return this.abandon();
    if (it.burned) {
      const trash = k.stations.find((s) => s.kind === 'trash');
      if (!this.goTo(trash)) return;
      k.act(this, trash);
      t.src = { kind: 'crate' };
      return;
    }
    if (!k.couldBecome(it, c)) return this.abandon();

    // 3) Procesar el siguiente paso.
    if (it.done.length < c.steps.length) {
      const proc = c.steps[it.done.length];
      const kind = PROCESSES[proc].station;
      if (!t.target || t.target.item || t.target.kind !== kind) {
        if (t.target) this.release(`s:${t.target.id}`);
        const [bx, by] = this.tile();
        const options = k.stations.filter((s) => s.kind === kind && !s.item && !this.claimedByOther(`s:${s.id}`))
          .sort((a, b) => (Math.abs(a.x - bx) + Math.abs(a.y - by)) - (Math.abs(b.x - bx) + Math.abs(b.y - by)));
        if (!options.length) { this.pause = 0.35; this.bubble = 'espera'; this.stats.idle += 0.35; return; }
        t.target = options[0];
        this.claim(`s:${t.target.id}`);
      }
      if (!this.goTo(t.target)) return;
      const st = t.target;
      this.release(`s:${st.id}`);
      t.target = null;
      if (st.item) return;
      if (this.rng() < this.tier.mistake) {
        k.waste(it, `${this.name} tiró ${INGREDIENTS[it.ing].n}`);
        k.float(st.x + 0.5, st.y, '¡Ups! Se cayó', '#ffb4b4');
        this.held = null;
        this.stats.spills++;
        this.stats.mistakes++;
        return;
      }
      st.item = it;
      it.prog = 0;
      it.hot = null;
      it.over = 0;
      this.held = null;
      this.itemSt = st;
      this.claim(`i:${it.id}`);
      if (!PROCESSES[proc].manual && this.rng() < this.tier.mistake * 2.5) {
        this.lateness = PROCESSES[proc].t + this.rng() * PROCESSES[proc].burn * 1.3;
      }
      return;
    }

    // 4) Emplatar.
    if (!o.slot) return this.abandon();
    if (!this.goTo(o.slot)) return;
    const r = k.act(this, o.slot);
    if (r.ok) this.finishTask(); else this.abandon();
  }

  report() {
    return { id: this.def.id, name: this.name, tier: this.def.tier, ...this.stats, idle: Math.round(this.stats.idle) };
  }
}
