// Escenario a escala: el juego se diseña para una laptop pequeña (1280 × 720) y en pantallas más grandes todo
// crece en proporción (letras, tarjetas, la fonda 3D…), como un juego de PC. Nunca se rearma para celular.
// Si la ventana es aún más chica, se reduce un poco (hasta 85%) y de ahí en adelante se desplaza.
export const BASE_W = 1280, BASE_H = 720, MIN_S = 0.85;
let S = 1, W = BASE_W, H = BASE_H;
export const uiScale = () => S;
export const stageSize = () => ({ w: W, h: H });
// Densidad de píxeles para un lienzo dentro del escenario: la de la pantalla por la escala (nítido al crecer).
export const uiDpr = (cap = 2) => Math.min(cap, (window.devicePixelRatio || 1) * S);
export function fitStage() {
  const vw = window.innerWidth || BASE_W, vh = window.innerHeight || BASE_H;
  S = Math.max(MIN_S, Math.min(vw / BASE_W, vh / BASE_H));
  W = Math.max(BASE_W, Math.round(vw / S)); H = Math.max(BASE_H, Math.round(vh / S));
  const st = document.documentElement.style;
  st.setProperty('--ui-s', String(S));
  st.setProperty('--vw', `${W / 100}px`);
  st.setProperty('--vh', `${H / 100}px`);
  st.setProperty('--stage-w', `${W}px`);
  st.setProperty('--stage-h', `${H}px`);
  document.documentElement.classList.toggle('stage-short', H <= 820);
  document.documentElement.classList.toggle('stage-scroll', W * S > vw + 1 || H * S > vh + 1);
}
fitStage();
window.addEventListener('resize', fitStage);
