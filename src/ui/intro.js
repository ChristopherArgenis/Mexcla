// Video de bienvenida (≈31 s) en estilo papel recortado. Suena la voz de ElevenLabs y
// cada escena entra al compás de lo que dice; los subtítulos usan los tiempos de cada palabra.
// No se puede saltar: aparece cada vez que empieza una partida nueva.
import { stageSize } from './stage.js';
import { h } from './dom.js';
import { chefSvg } from './chefArt.js';
import { ingSvg } from './art.js';
import { realDishSvg } from './dishes.js';
import { duckMusic } from './audio.js';
import { STATE_PATHS, STATE_CENTERS, MAP_W, MAP_H } from '../data/mexicoMap.js';

const VOICE = new URL('../../assets/audio/intro-voz.mp3', import.meta.url).href;
const LENGTH = 31.9; // la voz dura 31.1 s; un respiro al final

// Subtítulos: [inicio, fin, texto] (segundos, de los tiempos por palabra de la narración).
export const SUBS = [
  [0.1, 2.6, '¡Qué onda, chef! Bienvenido a Mexcla.'],
  [2.68, 5.76, 'Escoge un estado en el mapa y abre tu primera fonda.'],
  [5.8, 10.48, 'En la oficina surte la bodega, arma tu carta y ponle precio a cada platillo.'],
  [10.56, 13.76, 'Ojo: si no compraste jitomate, no hay salsa.'],
  [13.8, 18.32, 'Ya en la cocina, tú recibes cada comanda: sin ti no entra ningún pedido.'],
  [18.36, 21.6, 'Tu cuadrilla te echa la mano, pero a veces te va a necesitar.'],
  [21.68, 24.72, 'Sirve rápido, que nada se queme, y junta propinas.'],
  [24.77, 29.68, 'Gana reputación, abre sucursales por todo México… ¡y conviértete en leyenda!'],
  [29.7, 31.5, '¡Órale, a cocinar!'],
];
// Cada escena entra con su frase (la primera desde el arranque).
const SCENES = SUBS.map(([t], i) => (i === 0 ? 0 : t - 0.12));

const PAPER = ['#e4007c', '#f2c14e', '#2fa84f', '#f28c28', '#9b5de5', '#1fb5c9'];
const d = (s) => `--d:${s}s`;

// ───────── Piezas de papel ─────────
// Bandera de papel picado como franja inferior con dientes (se arma desde abajo).
const flagPath = (x, y, w, hgt) => {
  let p = `M${x} ${y}h${w}v${hgt}`;
  const n = 8, tw = w / n;
  for (let k = 0; k < n; k++) p += `l${-tw / 2} 12l${-tw / 2} -12`;
  return `${p}z`;
};

export function picado(n = 9, w = 1600, y = 0) {
  const fw = w / n;
  let s = `<svg class="picado" viewBox="0 0 ${w} 150" width="${w}" height="150" style="top:${y}px"><path d="M0 14 Q${w / 2} 40 ${w} 14" stroke="#3a1a0a" stroke-width="3" fill="none"/>`;
  for (let i = 0; i < n; i++) {
    const x = i * fw + 8, fwi = fw - 16, sag = 14 + Math.sin((i + 0.5) / n * Math.PI) * 22, c = PAPER[i % PAPER.length];
    s += `<g class="flag" style="--r:${(i % 2 ? 1 : -1) * 3}deg;animation-delay:${-i * 0.37}s;transform-origin:${x + fwi / 2}px ${sag}px">
      <path d="${flagPath(x, sag, fwi, 86)}" fill="${c}" stroke="#fff6e6" stroke-width="3"/>
      <circle cx="${x + fwi / 2}" cy="${sag + 38}" r="${fwi * 0.13}" fill="var(--bg)"/>
      <path d="M${x + fwi * 0.2} ${sag + 70}l${fwi * 0.08} -10 ${fwi * 0.08} 10 -${fwi * 0.08} 10z M${x + fwi * 0.64} ${sag + 70}l${fwi * 0.08} -10 ${fwi * 0.08} 10 -${fwi * 0.08} 10z" fill="var(--bg)"/>
      <path d="M${x + fwi * 0.3} ${sag + 16}h${fwi * 0.4}" stroke="var(--bg)" stroke-width="6" stroke-dasharray="6 7"/></g>`;
  }
  return s + '</svg>';
}
export const star = (cx, cy, r, c, extra = '') => {
  let p = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    p += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`;
  }
  return `<path d="${p}z" fill="${c}"${extra}/>`;
};
export const sun = (c1, c2) => `<svg class="sun" viewBox="-100 -100 200 200" width="900" height="900">${Array.from({ length: 16 }, (_, i) => `<path d="M0 0L-9 -100L9 -100z" fill="${i % 2 ? c1 : c2}" transform="rotate(${i * 22.5})"/>`).join('')}</svg>`;

const svgWrap = (inner, w, hh, vb, cls = '', style = '') => `<svg class="${cls}" viewBox="${vb}" width="${w}" height="${hh}" style="${style}">${inner}</svg>`;

function mexico(cls, colorOf, pins = []) {
  const paths = Object.entries(STATE_PATHS).map(([id, p], i) =>
    `<path class="edo" d="${p}" fill="${colorOf(id, i)}" stroke="var(--bg)" stroke-width="2.4" style="${d(0.05 + (i % 12) * 0.035)}"/>`).join('');
  const pinSvg = pins.map(([id, delay, c], i) => {
    const [x, y] = STATE_CENTERS[id];
    return `<g class="pin" style="${d(delay)};transform-origin:${x}px ${y}px"><path d="M${x} ${y}c-10-16-22-26-22-40a22 22 0 0 1 44 0c0 14-12 24-22 40z" fill="${c || '#e4007c'}" stroke="#fff6e6" stroke-width="4"/><circle cx="${x}" cy="${y - 40}" r="8" fill="#fff6e6"/></g>`;
  }).join('');
  return svgWrap(paths + pinSvg, 1060, 1060 * MAP_H / MAP_W, `0 0 ${MAP_W} ${MAP_H}`, `pp ${cls}`);
}

function fonda(x, y, s, delay) {
  return `<div class="pc pop" style="left:${x}px;top:${y}px;${d(delay)};transform-origin:50% 100%"><svg viewBox="0 0 200 170" width="${200 * s}" height="${170 * s}">
    <rect x="20" y="60" width="160" height="110" fill="#fff6e6"/>
    <path d="M10 64h180l-14-40H24z" fill="#e4007c"/><path d="M10 64h180" stroke="#f2c14e" stroke-width="8" stroke-dasharray="20 20"/>
    <rect x="80" y="100" width="40" height="70" fill="#1f3c88"/><rect x="34" y="90" width="34" height="30" fill="#1fb5c9"/><rect x="132" y="90" width="34" height="30" fill="#1fb5c9"/>
    <rect x="50" y="2" width="100" height="26" rx="4" fill="#2fa84f"/><text x="100" y="21" text-anchor="middle" font-family="Lilita One" font-size="17" fill="#fff6e6">FONDA</text></svg></div>`;
}

function ticket(x, y, delay, dish) {
  return `<div class="pc ticket slide-r" style="left:${x}px;top:${y}px;${d(delay)}">
    <b>COMANDA #${Math.floor(10 + delay * 7)}</b><span>${dish}</span><i></i><i></i><i style="width:60%"></i></div>`;
}

// ───────── Escenas (lienzo de 1600 × 900) ─────────
function scenes(look) {
  const me = (w) => chefSvg({ ...look }, w);
  const cook = (apron, skin, hair, w) => chefSvg({ outfit: 'chef', apron, skin, hair }, w);
  const shelfIng = ['jitomate', 'cebolla', 'chile_verde', 'aguacate', 'tortilla', 'frijol', 'queso', 'limon'];
  return [
    // 1 · Bienvenida
    { bg: '#1f3c88', html: `${sun('#2a4fa8', '#22469a')}
      <div class="logo">${[...'MEXCLA'].map((c, i) => `<span class="pc drop" style="${d(0.15 + i * 0.09)};--c:${PAPER[i]}">${c}</span>`).join('')}</div>
      <div class="pc rise" style="left:640px;top:430px;${d(0.7)}">${me(400)}</div>
      ${svgWrap(star(60, 60, 56, '#f2c14e'), 120, 120, '0 0 120 120', 'pc spin', 'position:absolute;left:250px;top:520px')}
      ${svgWrap(star(60, 60, 56, '#ff5fae'), 90, 90, '0 0 120 120', 'pc spin', 'position:absolute;left:1260px;top:560px;animation-delay:-1s')}` },
    // 2 · Mapa y primera fonda
    { bg: '#1fb5c9', html: `<div class="map-wrap">${mexico('mapa', (id, i) => ['#2fa84f', '#5fd38a', '#f2c14e', '#b6dd5a'][i % 4], [['JAL', 1.0]])}</div>
      ${fonda(640, 400, 1.0, 1.6)}
      <div class="pc tag-card pop" style="left:880px;top:330px;${d(2.1)};--c:#e4007c">¡Tu primera fonda!</div>` },
    // 3 · Oficina: bodega, carta y precios
    { bg: '#f28c28', html: `<div class="pc shelf"><div class="board"></div><div class="board" style="top:200px"></div>
        ${shelfIng.map((ing, i) => `<span class="crate drop" style="left:${30 + (i % 4) * 150}px;top:${i < 4 ? 40 : 240}px;${d(0.15 + i * 0.12)}">${ingSvg(ing, 96)}</span>`).join('')}</div>
      <div class="pc carta slide-r" style="${d(1.7)}"><h3>Carta</h3>
        ${[['Birria de res', 95], ['Torta ahogada', 70], ['Pozole rojo', 85]].map(([n, p], i) => `<div class="cl"><span>${n}</span><b class="stamp" style="${d(2.4 + i * 0.45)}">$${p}</b></div>`).join('')}</div>` },
    // 4 · Sin jitomate no hay salsa
    { bg: '#9b5de5', html: `<div class="pc pop" style="left:300px;top:220px;${d(0.1)}">${ingSvg('jitomate', 360)}</div>
      <svg class="pc cross" viewBox="0 0 400 400" width="420" height="420" style="left:270px;top:190px"><path class="tape" style="${d(0.9)}" d="M40 40L360 360" stroke="#e4007c" stroke-width="46"/><path class="tape" style="${d(1.15)}" d="M360 40L40 360" stroke="#e4007c" stroke-width="46"/></svg>
      <div class="pc pop" style="left:880px;top:300px;${d(1.6)}"><svg viewBox="0 0 300 200" width="420" height="280"><path d="M20 60h260c0 80-60 130-130 130S20 140 20 60z" fill="#8a5a3a"/><path d="M20 60h260" stroke="#5e3620" stroke-width="14"/><ellipse cx="150" cy="70" rx="120" ry="16" fill="#3a1a0a" opacity=".5"/></svg></div>
      <div class="pc tag-card pop" style="left:900px;top:190px;${d(2.1)};--c:#1f3c88">¿Y la salsa?</div>` },
    // 5 · Comandero: tú recibes cada comanda
    { bg: '#e4007c', html: `<div class="pc comandero"><span class="bell">${svgWrap('<path d="M50 14c-20 0-32 16-32 40v14l-8 10h80l-8-10V54c0-24-12-40-32-40z" fill="#f2c14e"/><circle cx="50" cy="86" r="8" fill="#f2c14e"/><rect x="44" y="4" width="12" height="12" rx="4" fill="#f2c14e"/>', 120, 120, '0 0 100 100')}</span>COMANDERO</div>
      ${ticket(520, 300, 0.4, 'Pozole rojo ×2')}${ticket(800, 300, 1.2, 'Birria de res')}${ticket(1080, 300, 2.0, 'Torta ahogada')}
      <div class="pc stamp-big" style="${d(2.7)}">¡RECIBIDA!</div>
      <div class="pc rise" style="left:200px;top:420px;${d(0.2)}">${me(380)}</div>` },
    // 6 · La cuadrilla te necesita
    { bg: '#2fa84f', html: `<div class="pc rise" style="left:420px;top:330px;${d(0.1)}">${cook('#e4007c', 'canela', 'negro', 420)}</div>
      <div class="pc rise" style="left:860px;top:330px;${d(0.35)}">${cook('#1d6fb8', 'morena', 'castano', 420)}</div>
      <div class="pc bubble pop" style="left:200px;top:170px;${d(1.1)}">¡Jefe, una mano!</div>
      <div class="pc bubble r pop" style="left:1010px;top:150px;${d(1.9)}">¡Se me juntó todo!</div>` },
    // 7 · Sirve rápido, junta propinas
    { bg: '#1f3c88', html: `${sun('#2a4fa8', '#22469a')}
      <div class="pc plate pop" style="${d(0.1)}">${realDishSvg('Birria de res', 560)}</div>
      ${[0, 1, 2].map((i) => `<span class="steam" style="left:${700 + i * 90}px;${d(0.4 + i * 0.3)}"></span>`).join('')}
      ${Array.from({ length: 7 }, (_, i) => `<span class="pc coin" style="left:${380 + i * 140}px;${d(1.0 + i * 0.16)}">$</span>`).join('')}
      <div class="pc tag-card pop" style="left:1080px;top:240px;${d(2.2)};--c:#2fa84f">+ propina</div>` },
    // 8 · Sucursales por todo México → leyenda
    { bg: '#f2c14e', html: `<div class="map-wrap">${mexico('mapa', (id, i) => ['#e4007c', '#f28c28', '#9b5de5', '#1fb5c9'][i % 4],
      ['JAL', 'PUE', 'OAX', 'YUC', 'CHIH', 'VER', 'NL', 'SON', 'CDMX', 'BCS', 'GRO', 'ZAC'].map((id, i) => [id, 0.5 + i * 0.17, '#1f3c88']))}</div>
      <div class="pc banner drop" style="${d(3.2)}">${svgWrap(star(30, 30, 28, '#f2c14e'), 60, 60, '0 0 60 60')}¡LEYENDA!${svgWrap(star(30, 30, 28, '#f2c14e'), 60, 60, '0 0 60 60')}</div>` },
    // 9 · ¡Órale, a cocinar!
    { bg: '#e4007c', html: `${sun('#ec2a8e', '#e4007c')}
      <div class="orale">${['¡Órale,', 'a cocinar!'].map((w, i) => `<span class="pc drop" style="${d(0.05 + i * 0.25)}">${w}</span>`).join('')}</div>
      ${Array.from({ length: 26 }, (_, i) => `<i class="confeti" style="left:${(i * 61) % 1600}px;background:${PAPER[i % 6]};${d((i % 9) * 0.08)};--x:${(i % 5) * 30 - 60}px;--r:${(i * 47) % 360}deg"></i>`).join('')}` },
  ];
}

// ───────── Pantalla ─────────
export function introScreen(app, params = {}) {
  const look = app.state?.look || {};
  const list = scenes(look);
  const stage = h('div.intro-stage', { html: list.map((s, i) => `<section class="sc" data-i="${i}" style="--bg:${s.bg}">${s.html}</section>`).join('') + picado() });
  const sub = h('div.intro-sub', {}, h('span', {}, ''));
  const bar = h('i', {});
  const root = h('div.intro', { role: 'dialog', 'aria-label': 'Video de bienvenida' }, stage, sub, h('div.intro-prog', {}, bar));
  const sections = [...stage.querySelectorAll('.sc')];

  // El escenario de 1600 × 900 cubre toda la pantalla (se recorta lo que sobre, nunca deja bandas).
  const fit = () => {
    const { w: sw, h: sh } = stageSize(); const k = Math.max(sw / 1600, sh / 900);
    stage.style.transform = `translate(-50%, -50%) scale(${k})`;
  };
  fit();
  window.addEventListener('resize', fit);

  const voice = new Audio(VOICE);
  voice.preload = 'auto';
  let t0 = performance.now(), useVoice = false, raf = 0, cur = -1, done = false, curSub = -1;
  duckMusic(true);
  voice.play().then(() => { useVoice = true; }).catch(() => { /* sin audio: el reloj sigue igual */ });
  voice.addEventListener('playing', () => { useVoice = true; });

  const show = (i) => {
    const prev = sections[cur];
    cur = i;
    const sc = sections[i];
    stage.style.setProperty('--bg', list[i].bg);
    sc.style.zIndex = 10 + i;
    sc.classList.add('on');
    if (prev) setTimeout(() => prev.classList.remove('on'), 700);
  };
  const finish = () => {
    if (done) return;
    done = true;
    root.classList.add('out');
    setTimeout(() => (params.next ? params.next() : app.go('map')), 450);
  };
  const tick = () => {
    const t = useVoice && !voice.paused ? voice.currentTime : useVoice && voice.ended ? LENGTH : (performance.now() - t0) / 1000;
    if (!useVoice && voice.currentTime > 0) t0 = performance.now() - voice.currentTime * 1000;
    let si = 0;
    for (let i = 0; i < SCENES.length; i++) if (t >= SCENES[i]) si = i;
    if (si !== cur) show(si);
    const k = SUBS.findIndex(([a, b]) => t >= a && t <= b + 0.25);
    if (k !== curSub) {
      curSub = k;
      sub.firstChild.textContent = k >= 0 ? SUBS[k][2] : '';
      sub.classList.toggle('on', k >= 0);
    }
    bar.style.width = `${Math.min(100, (t / LENGTH) * 100)}%`;
    if (t >= LENGTH || (useVoice && voice.ended && t >= LENGTH - 1)) finish();
    else raf = requestAnimationFrame(tick);
  };
  // Si la voz tarda en cargar, el reloj espera a que empiece (máx. 1.5 s).
  setTimeout(() => { if (!useVoice) t0 = performance.now(); }, 0);
  raf = requestAnimationFrame(tick);

  // Sin saltar: las teclas no hacen nada mientras corre el video.
  const block = (e) => { e.preventDefault(); e.stopPropagation(); };
  window.addEventListener('keydown', block, true);

  return {
    el: root,
    cleanup: () => {
      cancelAnimationFrame(raf);
      voice.pause();
      duckMusic(false);
      window.removeEventListener('resize', fit);
      window.removeEventListener('keydown', block, true);
    },
  };
}
