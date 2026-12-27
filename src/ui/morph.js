// Transición continua entre la fonda 3D y sus secciones: la última imagen del acercamiento no desaparece,
// se encoge hasta el encabezado del panel mientras el panel aparece (y al volver, la foto del encabezado
// crece hasta llenar la fonda y se disuelve en la escena 3D).
import { uiScale } from './stage.js';

let pending = null;
export const setMorph = (m) => { pending = m; };
export const takeMorph = () => { const m = pending; pending = null; return m; };

const box = (r) => { const s = uiScale(); return { left: `${r.left / s}px`, top: `${r.top / s}px`, width: `${r.width / s}px`, height: `${r.height / s}px` }; };

// Vuela una imagen de un rectángulo de pantalla a otro. Al llegar llama onLand y se disuelve.
export function flyImage(url, from, to, { dur = 640, radius = ['22px', '18px'], onLand, fade = 260 } = {}) {
  if (!url || !from || !to) { onLand?.(); return; }
  const img = document.createElement('img');
  img.className = 'morph-img'; img.src = url; img.alt = '';
  Object.assign(img.style, box(from), { borderRadius: radius[0] });
  document.body.append(img);
  const a = img.animate([{ ...box(from), borderRadius: radius[0] }, { ...box(to), borderRadius: radius[1] }],
    { duration: dur, easing: 'cubic-bezier(.6,0,.25,1)', fill: 'forwards' });
  a.onfinish = () => { onLand?.(); img.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fade, easing: 'ease-out', fill: 'forwards' }).onfinish = () => img.remove(); };
  return img;
}
