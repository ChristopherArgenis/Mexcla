// Audio del juego: música de fondo (generada con ElevenLabs), sonidos de cocina por proceso
// y efectos de interfaz sintetizados (no pesan nada). Todo pasa por Web Audio.
//
// El navegador no deja sonar nada hasta el primer clic o tecla: el módulo recuerda qué
// música se pidió y la arranca en cuanto el jugador toca la página.

import { h } from './dom.js';

const BASE = new URL('../../assets/audio/', import.meta.url);
const PREFS_KEY = 'mexcla.audio.v1';
const TRACKS = { oficina: 'musica-oficina.mp3', servicio: 'musica-servicio.mp3' };
export const PROC_SOUNDS = ['cortar', 'moler', 'asar', 'cocer', 'freir', 'hornear'];
const LOOP_VOL = { cortar: 0.55, moler: 0.5, asar: 0.55, cocer: 0.4, freir: 0.45, hornear: 0.3 };
const XF = 1.6; // segundos de cruce al repetir la canción

const prefs = (() => {
  try { return { music: true, sfx: true, ...JSON.parse(localStorage.getItem(PREFS_KEY)) }; } catch { return { music: true, sfx: true }; }
})();
const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* sin almacenamiento */ } };

let ctx = null, musicBus = null, sfxBus = null;
const buffers = new Map();
let wanted = null; // canción pedida
let track = null; // { name, gain, timer, sources }
const loops = new Map(); // proceso → { src, gain }
const listeners = new Set();

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  musicBus = ctx.createGain();
  sfxBus = ctx.createGain();
  musicBus.gain.value = prefs.music ? 0.42 : 0;
  sfxBus.gain.value = prefs.sfx ? 0.9 : 0;
  musicBus.connect(ctx.destination);
  sfxBus.connect(ctx.destination);
  return ctx;
}

function load(file) {
  if (!buffers.has(file)) {
    buffers.set(file, fetch(new URL(file, BASE))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then((b) => new Promise((ok, ko) => ensure().decodeAudioData(b, ok, ko)))
      .catch(() => null));
  }
  return buffers.get(file);
}

const ready = () => ctx && ctx.state === 'running';

// Primer gesto del jugador: se despierta el audio y suena lo que estaba pendiente.
function unlock() {
  if (!ensure()) return;
  if (ctx.state !== 'running') ctx.resume().then(() => { if (wanted && !track) startTrack(wanted); });
  else if (wanted && !track) startTrack(wanted);
}
if (typeof window !== 'undefined') {
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });
  // Clic suave en todos los botones del juego.
  window.addEventListener('click', (e) => { if (e.target.closest?.('button')) blip('click'); }, { capture: true });
}

// ───────── Música ─────────

export function music(name) {
  if (wanted === name) return;
  wanted = name;
  stopTrack();
  if (name && ready()) startTrack(name);
}

// Baja la música mientras habla el narrador del video de bienvenida.
let ducked = false;
export function duckMusic(on) {
  ducked = on;
  if (!ensure()) return;
  const now = ctx.currentTime;
  musicBus.gain.cancelScheduledValues(now);
  musicBus.gain.setValueAtTime(musicBus.gain.value, now);
  musicBus.gain.linearRampToValueAtTime(prefs.music ? (on ? 0.1 : 0.42) : 0, now + 0.6);
}

function stopTrack() {
  if (!track) return;
  const t = track;
  track = null;
  clearTimeout(t.timer);
  const now = ctx.currentTime;
  t.gain.gain.cancelScheduledValues(now);
  t.gain.gain.setValueAtTime(t.gain.gain.value, now);
  t.gain.gain.linearRampToValueAtTime(0, now + 0.9);
  setTimeout(() => { t.sources.forEach((s) => { try { s.stop(); } catch { /* ya paró */ } }); t.gain.disconnect(); }, 1000);
}

async function startTrack(name) {
  const buf = await load(TRACKS[name]);
  if (!buf || wanted !== name || track) return;
  const gain = ctx.createGain();
  gain.connect(musicBus);
  const t = { name, gain, timer: null, sources: [] };
  track = t;
  const dur = buf.duration;
  // Cada vuelta entra con fundido y se encima con la anterior: el bucle no se nota.
  const seg = (at) => {
    if (track !== t) return;
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    src.buffer = buf;
    src.connect(g).connect(gain);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(1, at + XF);
    g.gain.setValueAtTime(1, at + dur - XF);
    g.gain.linearRampToValueAtTime(0, at + dur);
    src.start(at);
    src.onended = () => { t.sources = t.sources.filter((x) => x !== src); };
    t.sources.push(src);
    const next = at + dur - XF;
    t.timer = setTimeout(() => seg(next), Math.max(0, (next - ctx.currentTime - 1) * 1000));
  };
  seg(ctx.currentTime + 0.05);
}

// ───────── Cocina: un bucle por proceso, con volumen según cuántas estaciones trabajan ─────────

export function preloadKitchen() { if (ensure()) PROC_SOUNDS.forEach((p) => load(`${p}.mp3`)); }

export function kitchenLoops(levels) {
  if (!ready()) return;
  const now = ctx.currentTime;
  for (const p of PROC_SOUNDS) {
    const lv = Math.min(1, levels[p] || 0);
    let l = loops.get(p);
    if (!l && lv > 0) {
      l = { gain: ctx.createGain(), src: null };
      l.gain.gain.value = 0;
      l.gain.connect(sfxBus);
      loops.set(p, l);
      load(`${p}.mp3`).then((buf) => {
        if (!buf || loops.get(p) !== l) return;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.loopStart = 0.05;
        src.loopEnd = Math.max(0.3, buf.duration - 0.2);
        src.connect(l.gain);
        src.start(0, Math.random() * buf.duration * 0.5);
        l.src = src;
      });
    }
    if (l) l.gain.gain.setTargetAtTime(lv * LOOP_VOL[p], now, 0.12);
  }
}

export function stopKitchen() {
  if (!ctx) return;
  for (const [, l] of loops) {
    l.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    setTimeout(() => { try { l.src?.stop(); } catch { /* ya paró */ } l.gain.disconnect(); }, 500);
  }
  loops.clear();
}

// ───────── Efectos de interfaz sintetizados ─────────

function tone(freq, start, len, { type = 'sine', vol = 0.25, to = null } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (to) o.frequency.exponentialRampToValueAtTime(to, start + len);
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(vol, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0008, start + len);
  o.connect(g).connect(sfxBus);
  o.start(start);
  o.stop(start + len + 0.02);
}

export function blip(kind) {
  if (!ready() || !prefs.sfx) return;
  const t = ctx.currentTime;
  switch (kind) {
    case 'click': tone(660, t, 0.06, { type: 'triangle', vol: 0.12 }); break;
    case 'pick': tone(520, t, 0.07, { type: 'triangle', vol: 0.16, to: 760 }); break;
    case 'drop': tone(420, t, 0.08, { type: 'triangle', vol: 0.14, to: 300 }); break;
    case 'order': tone(1175, t, 0.35, { vol: 0.2 }); tone(1568, t + 0.11, 0.45, { vol: 0.18 }); break;
    case 'done': tone(988, t, 0.18, { vol: 0.14 }); tone(1319, t + 0.07, 0.25, { vol: 0.12 }); break;
    case 'serve':
      tone(1046, t, 0.12, { type: 'square', vol: 0.07 });
      tone(1568, t + 0.08, 0.35, { type: 'square', vol: 0.07 });
      tone(2093, t + 0.16, 0.5, { vol: 0.12 });
      break;
    case 'cancel': tone(392, t, 0.22, { type: 'sawtooth', vol: 0.08, to: 262 }); tone(262, t + 0.2, 0.35, { type: 'sawtooth', vol: 0.08, to: 175 }); break;
    case 'burn': for (let i = 0; i < 3; i++) tone(220, t + i * 0.14, 0.1, { type: 'square', vol: 0.07 }); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(f, t + i * 0.11, 0.4, { type: 'triangle', vol: 0.15 })); break;
    default: break;
  }
}

// ───────── Preferencias ─────────

export const audioPrefs = () => ({ ...prefs });
export function setPref(key, on) {
  prefs[key] = on;
  savePrefs();
  if (ensure()) {
    const bus = key === 'music' ? musicBus : sfxBus;
    bus.gain.setTargetAtTime(on ? (key === 'music' ? (ducked ? 0.1 : 0.42) : 0.9) : 0, ctx.currentTime, 0.08);
  }
  listeners.forEach((fn) => fn(prefs));
}
export function onPrefs(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// Interruptores de música y efectos (también en la barra de la oficina).
export function soundToggles(compact = false) {
  const row = h(`div.snd-row${compact ? '.compact' : ''}`, {});
  const paint = () => {
    const p = audioPrefs();
    row.innerHTML = '';
    row.append(
      h(`button.snd-btn${p.music ? '.on' : ''}`, { title: 'Música', onclick: () => { setPref('music', !audioPrefs().music); paint(); } }, compact ? '♫' : p.music ? '♫ Música' : '♫ Música apagada'),
      h(`button.snd-btn${p.sfx ? '.on' : ''}`, { title: 'Efectos de sonido', onclick: () => { setPref('sfx', !audioPrefs().sfx); paint(); } }, compact ? (p.sfx ? '🔊' : '🔇') : p.sfx ? '🔊 Efectos' : '🔇 Efectos apagados'));
  };
  paint();
  return row;
}

// Estado para depurar desde la consola.
if (typeof window !== 'undefined') {
  window.mexclaAudio = () => ({ ctx: ctx?.state, track: track?.name || null, loops: [...loops.keys()], loaded: buffers.size });
}
