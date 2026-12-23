// Efectos visuales de la cocina (sólo navegador): partículas, flamas, cuchillo, humo, monedas y rachas.
// No cambian la simulación: leen el estado de kitchen.js y los eventos que emite.
import { INGREDIENTS, PROCESSES } from '../data/ingredients.js';

const INK = '#0d1a40';
const BITS = { verdura: ['#e53935', '#7cb342', '#fff7e8'], fruta: ['#f2b632', '#c0263a'], citrico: ['#7cb342', '#eadf5a'], carne: ['#c0392b', '#f5a3a3'],
  marisco: ['#ff9a7a', '#dff1ff'], masa: ['#f2cf63', '#fbe7b9'], lacteo: ['#fffbe8', '#f7e7a8'], especia: ['#a8321e', '#6b3e1f'], grano: ['#f3e6cf', '#3a1f2e'], dulce: ['#8a4f1c', '#f2c14e'] };
const HOT = { comal: 1, freidora: 1, olla: 1, horno: 1 };

export class KitchenFx {
  constructor() {
    this.parts = [];
    this.pops = new Map(); // comanda → instante en que quedó completa
    this.streak = 0;
    this.seenBurn = new WeakSet();
    this.t = 0;
    this.acc = new Map();
  }

  // Geometría del dibujo (la pasa render.js para no depender de él).
  setGeometry(G) { this.G = G; }
  top(st) { if (this.G.top) return this.G.top(st); const { px, py, T, TY, BH } = this.G; return [px(st.x) + T / 2, py(st.y) - BH + TY / 2]; }

  add(p) { if (this.parts.length < 420) this.parts.push({ vx: 0, vy: 0, g: 0, r: 3, rot: 0, vr: 0, grow: 0, life0: p.life, ...p }); }
  // Emisión continua: rate partículas por segundo, sin depender de los cuadros por segundo.
  every(key, rate, dt, fn) {
    let a = (this.acc.get(key) || 0) + rate * dt;
    while (a >= 1) { fn(); a -= 1; }
    this.acc.set(key, a);
  }

  event(type, data, k) {
    if (!this.G) return;
    if (type === 'ready' && data?.order?.slot) {
      this.pops.set(data.order, this.t);
      const [x, y] = this.top(data.order.slot);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        this.add({ kind: 'spark', x, y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 70 - 20, life: 0.7, r: 5 + (i % 3), col: i % 2 ? '#f2c14e' : '#fff3c4', vr: 6 });
      }
    } else if (type === 'serve') {
      const win = k.nearest ? k.nearest(k.player, 'window') : k.stations.find((s) => s.kind === 'window');
      if (!win) return;
      const [x, y] = this.top(win);
      for (let i = 0; i < 10; i++) {
        this.add({ kind: 'coin', x, y: y - 6, vx: (i - 4.5) * 26 + (Math.random() - 0.5) * 20, vy: -170 - Math.random() * 90, g: 420, life: 1.1, r: 7, vr: 14 });
      }
      this.add({ kind: 'text', x, y: y - 36, vy: -34, life: 1.6, text: `+$${data?.price ?? ''}`, col: '#5fd38a', size: 22 });
      this.streak++;
      if (this.streak >= 2) this.add({ kind: 'text', x: x + 4, y: y - 66, vy: -22, life: 1.8, text: `¡Racha ×${this.streak}!`, col: '#ff5fa8', size: 18, wobble: true });
      this.add({ kind: 'ring', x, y, life: 0.5, r: 10, col: '#f2c14e' });
    } else if (type === 'cancel') {
      this.streak = 0;
    }
  }

  update(k, dt) {
    if (!this.G) return;
    this.t += dt;
    for (const st of k.stations) {
      const it = st.item;
      if (!it || it.plate) continue;
      const [x, y] = this.top(st);
      const id = `${st.x},${st.y}`;
      if (it.burned) {
        if (!this.seenBurn.has(it)) {
          this.seenBurn.add(it);
          for (let i = 0; i < 12; i++) this.add({ kind: 'puff', x: x + (Math.random() - 0.5) * 20, y: y - 4, vx: (Math.random() - 0.5) * 50, vy: -40 - Math.random() * 40, life: 1.4, r: 7, grow: 14, col: '#3a3f4f' });
          this.add({ kind: 'ring', x, y, life: 0.6, r: 12, col: '#d62839' });
        }
        this.every(`s${id}`, 4, dt, () => this.add({ kind: 'puff', x: x + (Math.random() - 0.5) * 16, y: y - 6, vx: (Math.random() - 0.5) * 16, vy: -36, life: 1.6, r: 6, grow: 12, col: Math.random() < 0.5 ? '#4a4e58' : '#2f333d' }));
        continue;
      }
      if (HOT[st.kind]) {
        const proc = k.stationProc(st.kind);
        const active = it.hot === proc || (proc && k.canProcess(it, proc));
        if (!active) continue;
        if (st.kind === 'comal' || st.kind === 'freidora') {
          this.every(`o${id}`, st.kind === 'freidora' ? 9 : 6, dt, () => this.add({ kind: 'dot', x: x + (Math.random() - 0.5) * 24, y: y - 4, vx: (Math.random() - 0.5) * 70, vy: -70 - Math.random() * 60, g: 300, life: 0.55, r: 1.8 + Math.random() * 1.4, col: st.kind === 'freidora' ? '#ffe08a' : '#fff3c4' }));
          this.every(`w${id}`, 2.2, dt, () => this.add({ kind: 'wave', x: x + (Math.random() - 0.5) * 22, y: y - 8, vy: -26, life: 1.1, r: 6 }));
        } else if (st.kind === 'olla') {
          this.every(`b${id}`, 6, dt, () => this.add({ kind: 'bubble', x: x + (Math.random() - 0.5) * 18, y: y - 6 + (Math.random() - 0.5) * 4, life: 0.5, r: 1.5, grow: 5 }));
          this.every(`v${id}`, 2.6, dt, () => this.add({ kind: 'puff', x: x + (Math.random() - 0.5) * 14, y: y - 14, vx: (Math.random() - 0.5) * 12, vy: -30, life: 1.5, r: 5, grow: 10, col: '#ffffff', alpha: 0.7 }));
        } else if (st.kind === 'horno') {
          this.every(`v${id}`, 1.4, dt, () => this.add({ kind: 'puff', x: x + (Math.random() - 0.5) * 10, y: y - 18, vy: -24, life: 1.4, r: 4, grow: 8, col: '#ffffff', alpha: 0.6 }));
        }
        // Advertencia: ya está listo y empieza a pasarse.
        if (it.hot === proc && it.over > 0.45 * (PROCESSES[proc].burn || 8)) {
          this.every(`h${id}`, 3, dt, () => this.add({ kind: 'puff', x: x + (Math.random() - 0.5) * 14, y: y - 8, vy: -30, life: 1.1, r: 4, grow: 8, col: '#8d929e', alpha: 0.7 }));
        }
      } else if ((st.kind === 'tabla' || st.kind === 'molcajete') && k.agents.some((a) => a.working === st)) {
        const cols = BITS[INGREDIENTS[it.ing]?.cat] || BITS.verdura;
        this.every(`c${id}`, st.kind === 'tabla' ? 9 : 4, dt, () => this.add({ kind: 'bit', x: x + 6 + (Math.random() - 0.5) * 8, y: y - 2, vx: (Math.random() - 0.5) * 120, vy: -80 - Math.random() * 70, g: 360, life: 0.6, r: 2.6, col: cols[Math.floor(Math.random() * cols.length)], vr: (Math.random() - 0.5) * 20 }));
      }
    }
    for (const p of this.parts) {
      p.life -= dt;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    for (const [o] of this.pops) if (o.status !== 'active' && o.status !== 'waiting') this.pops.delete(o);
  }

  // Temblor de una estación con algo quemándose.
  shake(st) {
    const it = st.item;
    if (!it || it.plate || !it.burned) return 0;
    return Math.sin(this.t * 60 + st.x) * 1.6;
  }

  // Escala de "rebote" del platillo recién completado.
  pop(order) {
    const t0 = this.pops.get(order);
    if (t0 == null) return 1;
    const u = (this.t - t0) / 0.55;
    if (u >= 1) return 1;
    return u < 0.35 ? (u / 0.35) * 1.22 : 1 + 0.22 * Math.cos(((u - 0.35) / 0.65) * Math.PI * 1.5) * (1 - u);
  }

  // Encima de la estación (antes del insumo): flamas vivas y el brillo del fuego.
  under(ctx, k, st, X, Y, T, TY) {
    if (!this.G) return;
    const it = st.item;
    if (!HOT[st.kind] || !it || it.plate || it.burned) return;
    const t = this.t;
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 9 + st.x);
    const g = ctx.createRadialGradient(X + T / 2, Y + TY / 2, 2, X + T / 2, Y + TY / 2, T * 0.6);
    g.addColorStop(0, '#ffd25e');
    g.addColorStop(1, 'rgba(242,140,40,0)');
    ctx.fillStyle = g;
    ctx.fillRect(X - 6, Y - 6, T + 12, TY + 12);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      const fx = X + 9 + i * ((T - 18) / 3), h = 6 + 4 * Math.abs(Math.sin(t * 11 + i * 1.9 + st.x));
      const base = Y + TY - 1;
      ctx.fillStyle = '#f28c28';
      ctx.beginPath(); ctx.moveTo(fx - 4, base); ctx.quadraticCurveTo(fx - 3, base - h * 0.6, fx, base - h); ctx.quadraticCurveTo(fx + 3, base - h * 0.6, fx + 4, base); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd96b';
      ctx.beginPath(); ctx.moveTo(fx - 2, base); ctx.quadraticCurveTo(fx, base - h * 0.7, fx + 2, base); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // Encima de todo en la estación: cuchillo picando o tejolote moliendo.
  over(ctx, k, st, X, Y, T, TY) {
    if (!this.G || !(st.kind === 'tabla' || st.kind === 'molcajete') || !st.item || !k.agents.some((a) => a.working === st)) return;
    const t = this.t;
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    if (st.kind === 'tabla') {
      const lift = Math.abs(Math.sin(t * 14)) * 10;
      ctx.translate(X + T * 0.72, Y + TY * 0.42 - lift);
      ctx.rotate(-0.5 + lift * 0.02);
      ctx.fillStyle = '#e9edf6';
      ctx.beginPath(); ctx.moveTo(-14, 4); ctx.lineTo(8, 4); ctx.lineTo(8, -3); ctx.quadraticCurveTo(-6, -4, -14, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3a2418';
      ctx.beginPath(); ctx.roundRect?.(8, -2, 11, 5, 2); ctx.fill(); ctx.stroke();
      if (lift < 2) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-18, 8); ctx.lineTo(-22, 10); ctx.moveTo(-6, 9); ctx.lineTo(-6, 13); ctx.stroke(); }
    } else {
      const a = t * 7;
      ctx.translate(X + T / 2 + Math.cos(a) * 6, Y + TY / 2 - 6 + Math.sin(a) * 3);
      ctx.rotate(0.5 + Math.sin(a) * 0.2);
      ctx.fillStyle = '#8d929e';
      ctx.beginPath(); ctx.ellipse(0, -6, 4, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  draw(ctx) {
    for (const p of this.parts) {
      const u = Math.max(0, p.life / p.life0);
      ctx.save();
      ctx.globalAlpha = Math.min(1, u * 1.6) * (p.alpha ?? 1);
      ctx.strokeStyle = INK;
      if (p.kind === 'dot') {
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'bit') {
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.col; ctx.lineWidth = 1;
        ctx.fillRect(-p.r, -p.r, p.r * 2, p.r * 2); ctx.strokeRect(-p.r, -p.r, p.r * 2, p.r * 2);
      } else if (p.kind === 'puff') {
        const r = p.r + p.grow * (1 - u);
        ctx.globalAlpha *= 0.85;
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.arc(p.x + r * 0.7, p.y + r * 0.2, r * 0.7, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'bubble') {
        const r = p.r + p.grow * (1 - u);
        ctx.strokeStyle = '#ffe1cf'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
      } else if (p.kind === 'wave') {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.globalAlpha *= 0.7;
        ctx.beginPath(); ctx.moveTo(p.x, p.y + 8);
        ctx.quadraticCurveTo(p.x + 5, p.y + 4, p.x, p.y); ctx.quadraticCurveTo(p.x - 5, p.y - 4, p.x, p.y - 8); ctx.stroke();
      } else if (p.kind === 'spark') {
        ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(0.6 + u * 0.6, 0.6 + u * 0.6);
        ctx.fillStyle = p.col; ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) { const rr = i % 2 ? p.r * 0.35 : p.r; const a = (i / 8) * Math.PI * 2; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'coin') {
        ctx.translate(p.x, p.y); ctx.scale(Math.max(0.15, Math.abs(Math.cos(p.rot))), 1);
        ctx.fillStyle = '#f2c14e'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#a87a12'; ctx.font = '900 9px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 0, 0.5);
      } else if (p.kind === 'ring') {
        ctx.strokeStyle = p.col; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r + (1 - u) * 26, 0, Math.PI * 2); ctx.stroke();
      } else if (p.kind === 'text') {
        const s = p.wobble ? 1 + 0.08 * Math.sin(this.t * 12) : Math.min(1.15, 0.6 + (1 - u) * 4);
        ctx.translate(p.x, p.y); ctx.scale(s, s);
        ctx.font = `${p.size}px "Lilita One", Nunito, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        ctx.lineWidth = 5; ctx.strokeText(p.text, 0, 0);
        ctx.fillStyle = p.col; ctx.fillText(p.text, 0, 0);
      }
      ctx.restore();
    }
  }
}
