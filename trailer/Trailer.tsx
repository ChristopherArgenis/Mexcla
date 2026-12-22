import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  OffthreadVideo,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Audio } from "@remotion/media";
import { loadFont } from "@remotion/fonts";
import { Sfx } from "../../kit/kit";
import { ZONA } from "../../kit/zona";

// Trailer vertical de Mexcla (1080×1920, 30 fps). Voz: la misma narración del intro del juego
// (assets/audio/intro-voz.mp3); música y sonidos del juego; tomas grabadas del juego real.

const LILITA = "Lilita One";
const NUNITO = "Nunito";
loadFont({ family: LILITA, url: staticFile("fonts/LilitaOne-400.woff2"), weight: "400" });
loadFont({ family: NUNITO, url: staticFile("mexcla/nunito-latin.woff2"), weight: "200 1000" });

const FPS = 30;
export const TOTAL_MEXCLA = Math.round(32.6 * FPS);
const f = (s: number) => Math.round(s * FPS);

const AZUL = "#1f3c88";
const TINTA = "#0d1a40";
const PAPEL = "#fff6e6";
const ROSA = "#e4007c";
const AMARILLO = "#f2c14e";
const PAPER = ["#e4007c", "#f2c14e", "#2fa84f", "#f28c28", "#9b5de5", "#1fb5c9"];

// Frases de la narración (segundos) — los mismos tiempos que usa el intro del juego.
const SUBS: [number, number, string, string[]][] = [
  [0.1, 2.6, "¡Qué onda, chef! Bienvenido a Mexcla.", ["Mexcla."]],
  [2.68, 5.76, "Escoge un estado en el mapa y abre tu primera fonda.", ["primera", "fonda."]],
  [5.8, 10.48, "En la oficina surte la bodega, arma tu carta y ponle precio a cada platillo.", ["bodega,", "carta", "precio"]],
  [10.56, 13.76, "Ojo: si no compraste jitomate, no hay salsa.", ["jitomate,", "salsa."]],
  [13.8, 18.32, "Ya en la cocina, tú recibes cada comanda: sin ti no entra ningún pedido.", ["tú", "comanda:"]],
  [18.36, 21.6, "Tu cuadrilla te echa la mano, pero a veces te va a necesitar.", ["cuadrilla", "necesitar."]],
  [21.68, 24.72, "Sirve rápido, que nada se queme, y junta propinas.", ["rápido,", "propinas."]],
  [24.77, 29.68, "Gana reputación, abre sucursales por todo México… ¡y conviértete en leyenda!", ["sucursales", "leyenda!"]],
  [29.7, 31.5, "¡Órale, a cocinar!", []],
];

// ───────── Fondo: rayos que giran + papel picado ─────────
const Fondo: React.FC = () => {
  const frame = useCurrentFrame();
  const rot = frame * 0.12;
  return (
    <AbsoluteFill style={{ background: AZUL, overflow: "hidden" }}>
      <div
        style={{
          position: "absolute", left: 540 - 1600, top: 900 - 1600, width: 3200, height: 3200,
          transform: `rotate(${rot}deg)`,
          background: `repeating-conic-gradient(from 0deg, rgba(255,255,255,0.07) 0deg 9deg, transparent 9deg 22.5deg)`,
          borderRadius: "50%",
        }}
      />
      <Picado y={0} />
      <div style={{ position: "absolute", left: 0, top: 1700, transform: "scaleY(-1)" }}><Picado y={0} /></div>
    </AbsoluteFill>
  );
};

const Picado: React.FC<{ y: number }> = ({ y }) => {
  const frame = useCurrentFrame();
  const n = 7;
  const w = 1080 / n;
  return (
    <svg width={1080} height={230} style={{ position: "absolute", top: y, left: 0 }}>
      <path d="M0 18 Q540 54 1080 18" stroke="#3a1a0a" strokeWidth={4} fill="none" />
      {Array.from({ length: n }, (_, i) => {
        const sag = 18 + Math.sin(((i + 0.5) / n) * Math.PI) * 30;
        const sway = Math.sin(frame / 14 + i) * 3;
        const x = i * w + 10;
        const fw = w - 20;
        const h = 150;
        let d = `M${x} ${sag}h${fw}v${h}`;
        const teeth = 6;
        for (let k = 0; k < teeth; k++) d += `l${-fw / teeth / 2} 16l${-fw / teeth / 2} -16`;
        d += "z";
        return (
          <g key={i} transform={`rotate(${sway} ${x + fw / 2} ${sag})`}>
            <path d={d} fill={PAPER[i % 6]} />
            <circle cx={x + fw / 2} cy={sag + 62} r={20} fill={AZUL} opacity={0.9} />
            <path d={`M${x + 24} ${sag + 112}l14 -14l14 14l-14 14z M${x + fw - 52} ${sag + 112}l14 -14l14 14l-14 14z`} fill={AZUL} opacity={0.9} />
          </g>
        );
      })}
    </svg>
  );
};

// ───────── Subtítulo karaoke (palabras repartidas por largo dentro de la frase) ─────────
const Subtitulo: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  let k = -1;
  SUBS.forEach(([a0], i) => { if (t >= a0 - 0.05) k = i; });
  if (k < 0 || k === SUBS.length - 1) return null;
  const [a, b, text, keys] = SUBS[k];
  const words = text.split(" ");
  const total = words.reduce((s, w) => s + w.length + 1, 0);
  let acc = 0;
  const starts = words.map((w) => { const s = a + ((b - a) * acc) / total; acc += w.length + 1; return s; });
  const enter = spring({ frame: frame - f(a), fps: FPS, config: { damping: 14, stiffness: 200, mass: 0.5 } });
  const size = text.length > 60 ? 58 : text.length > 40 ? 66 : 76;
  return (
    <div
      style={{
        position: "absolute", left: ZONA.izq, width: ZONA.der - ZONA.izq, top: 300, height: 200,
        display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center",
        transform: `scale(${0.9 + 0.1 * enter})`,
      }}
    >
      <div style={{ fontFamily: LILITA, fontSize: size, lineHeight: 1.08, color: "#fff", textShadow: `0 6px 0 ${TINTA}` }}>
        {words.map((w, i) => {
          const on = t >= starts[i];
          const key = keys.includes(w);
          return (
            <span key={i} style={{ color: !on ? "rgba(255,255,255,0.35)" : key ? AMARILLO : "#fff", marginRight: "0.25em", display: "inline-block" }}>
              {w}
            </span>
          );
        })}
      </div>
    </div>
  );
};

// ───────── Tarjeta con la toma del juego (recorte con acercamiento) ─────────
const CARD = { x: 40, y: 520, w: 1000, h: 740 };
type Crop = { cx: number; cy: number; w: number }; // en px de pantalla de 1600×900

const Toma: React.FC<{
  src: string; video?: boolean; from: Crop; to: Crop; dur: number; startFrom?: number; tilt?: number;
}> = ({ src, video, from, to, dur, startFrom = 0, tilt = 0 }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, dur], [0, 1], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  const cx = from.cx + (to.cx - from.cx) * p;
  const cy = from.cy + (to.cy - from.cy) * p;
  const w = from.w + (to.w - from.w) * p;
  const s = CARD.w / w; // px de tarjeta por px de pantalla
  const inS = spring({ frame, fps: FPS, config: { damping: 15, stiffness: 220, mass: 0.6 } });
  const style: React.CSSProperties = {
    position: "absolute", width: 1600 * s, height: 900 * s,
    left: CARD.w / 2 - cx * s, top: CARD.h / 2 - cy * s,
  };
  return (
    <div
      style={{
        position: "absolute", left: CARD.x, top: CARD.y, width: CARD.w, height: CARD.h,
        transform: `rotate(${tilt}deg) scale(${0.92 + 0.08 * inS})`,
      }}
    >
      <div style={{ position: "absolute", inset: 0, transform: "translate(12px, 16px)", background: TINTA, borderRadius: 34 }} />
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: 34, border: `8px solid ${TINTA}`, background: PAPEL }}>
        {video ? (
          <OffthreadVideo src={staticFile(src)} startFrom={startFrom} muted style={style} />
        ) : (
          <Img src={staticFile(src)} style={style} />
        )}
      </div>
    </div>
  );
};

// ───────── Calcomanías ─────────
const Sticker: React.FC<{ text: string; x: number; y: number; color?: string; rot?: number; at?: number; size?: number }> = ({
  text, x, y, color = ROSA, rot = -6, at = 0, size = 54,
}) => {
  const frame = useCurrentFrame();
  const s = spring({ frame: frame - at, fps: FPS, config: { damping: 9, stiffness: 180, mass: 0.6 } });
  return (
    <div
      style={{
        position: "absolute", left: x, top: y, transform: `rotate(${rot}deg) scale(${s})`, transformOrigin: "50% 50%",
        background: color, color: "#fff", fontFamily: LILITA, fontSize: size, padding: "10px 26px",
        borderRadius: 18, border: `6px solid ${TINTA}`, boxShadow: `0 8px 0 ${TINTA}`, whiteSpace: "nowrap",
      }}
    >
      {text}
    </div>
  );
};

const Burbuja: React.FC<{ text: string; x: number; y: number; at?: number }> = ({ text, x, y, at = 0 }) => {
  const frame = useCurrentFrame();
  const s = spring({ frame: frame - at, fps: FPS, config: { damping: 10, stiffness: 200, mass: 0.5 } });
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `scale(${s})`, transformOrigin: "20% 100%" }}>
      <div style={{ background: "#fff", color: TINTA, fontFamily: LILITA, fontSize: 56, padding: "14px 30px", borderRadius: 30, border: `6px solid ${TINTA}`, boxShadow: `0 8px 0 ${TINTA}`, whiteSpace: "nowrap" }}>
        {text}
      </div>
      <div style={{ position: "absolute", left: 60, bottom: -30, width: 0, height: 0, borderLeft: "22px solid transparent", borderRight: "22px solid transparent", borderTop: `34px solid ${TINTA}` }} />
    </div>
  );
};

// Tache de cinta rosa sobre el jitomate.
const Tache: React.FC<{ x: number; y: number; at: number }> = ({ x, y, at }) => {
  const frame = useCurrentFrame();
  const a = interpolate(frame, [at, at + 7], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const b = interpolate(frame, [at + 6, at + 13], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const L = 380;
  return (
    <svg width={L} height={L} style={{ position: "absolute", left: x - L / 2, top: y - L / 2 }}>
      <line x1={40} y1={40} x2={40 + (L - 80) * a} y2={40 + (L - 80) * a} stroke={ROSA} strokeWidth={44} strokeLinecap="round" />
      <line x1={L - 40} y1={40} x2={L - 40 - (L - 80) * b} y2={40 + (L - 80) * b} stroke={ROSA} strokeWidth={44} strokeLinecap="round" />
    </svg>
  );
};

const Monedas: React.FC<{ at: number }> = ({ at }) => {
  const frame = useCurrentFrame();
  return (
    <>
      {Array.from({ length: 7 }, (_, i) => {
        const t = frame - at - i * 4;
        if (t < 0) return null;
        const y = 1120 - t * 9 + t * t * 0.18;
        const x = 140 + i * 120;
        const o = interpolate(t, [0, 4, 30, 40], [0, 1, 1, 0], { extrapolateRight: "clamp" });
        return (
          <div key={i} style={{ position: "absolute", left: x, top: y, width: 86, height: 86, borderRadius: "50%", background: AMARILLO, border: `6px solid ${TINTA}`, color: TINTA, fontFamily: LILITA, fontSize: 56, display: "flex", alignItems: "center", justifyContent: "center", opacity: o }}>
            $
          </div>
        );
      })}
    </>
  );
};

// ───────── Cierre: logo, fecha y QR ─────────
const Cierre: React.FC = () => {
  const frame = useCurrentFrame();
  const letters = "MEXCLA".split("");
  const tag = spring({ frame: frame - 14, fps: FPS, config: { damping: 11, stiffness: 170 } });
  const qr = spring({ frame: frame - 24, fps: FPS, config: { damping: 13, stiffness: 160 } });
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", top: 300, left: ZONA.izq, width: ZONA.der - ZONA.izq, textAlign: "center" }}>
        {letters.map((ch, i) => {
          const s = spring({ frame: frame - i * 2, fps: FPS, config: { damping: 8, stiffness: 200, mass: 0.6 } });
          return (
            <span key={i} style={{ display: "inline-block", fontFamily: LILITA, fontSize: 196, color: PAPER[i], textShadow: `0 10px 0 ${TINTA}`, transform: `translateY(${(1 - s) * -160}px) rotate(${(i % 2 ? 4 : -4) * (1 - s)}deg)` }}>
              {ch}
            </span>
          );
        })}
      </div>
      <div style={{ position: "absolute", top: 540, left: ZONA.izq, width: ZONA.der - ZONA.izq, display: "flex", justifyContent: "center", transform: `scale(${tag})` }}>
        <div style={{ background: AMARILLO, color: TINTA, fontFamily: LILITA, fontSize: 58, padding: "10px 28px", borderRadius: 18, border: `6px solid ${TINTA}`, boxShadow: `0 8px 0 ${TINTA}`, transform: "rotate(-3deg)", whiteSpace: "nowrap" }}>
          Llega el 25 de diciembre
        </div>
      </div>
      <div style={{ position: "absolute", top: 700, left: ZONA.izq, width: ZONA.der - ZONA.izq, display: "flex", flexDirection: "column", alignItems: "center", gap: 16, transform: `scale(${qr})` }}>
        <div style={{ background: "#fff", padding: 18, borderRadius: 26, border: `8px solid ${TINTA}`, boxShadow: `0 10px 0 ${TINTA}` }}>
          <Img src={staticFile("mexcla/qr.png")} style={{ width: 330, height: 330, display: "block", imageRendering: "pixelated" }} />
        </div>
        <div style={{ fontFamily: NUNITO, fontWeight: 900, fontSize: 38, color: "#fff", textShadow: `0 3px 0 ${TINTA}` }}>
          christopherargenis.github.io/Mexcla
        </div>
        <div style={{ fontFamily: NUNITO, fontWeight: 800, fontSize: 32, color: AMARILLO }}>
          Gratis, en el navegador de tu PC o laptop
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ───────── Guion de tomas ─────────
type Shot = { a: number; b: number; src: string; video?: boolean; from: Crop; to: Crop; startFrom?: number; tilt?: number };
const SHOTS: Shot[] = [
  { a: 0, b: 2.68, src: "mexcla/title.png", from: { cx: 380, cy: 300, w: 640 }, to: { cx: 760, cy: 440, w: 1450 }, tilt: -1.5 },
  { a: 2.68, b: 5.8, src: "mexcla/map1.png", from: { cx: 520, cy: 470, w: 1000 }, to: { cx: 620, cy: 590, w: 520 }, tilt: 1.5 },
  { a: 5.8, b: 7.1, src: "mexcla/office.png", from: { cx: 1040, cy: 300, w: 860 }, to: { cx: 1000, cy: 290, w: 720 }, tilt: -1.5 },
  { a: 7.1, b: 8.7, src: "mexcla/abasto.png", from: { cx: 560, cy: 380, w: 760 }, to: { cx: 760, cy: 420, w: 820 }, tilt: 1.5 },
  { a: 8.7, b: 10.56, src: "mexcla/cartas.png", from: { cx: 720, cy: 450, w: 820 }, to: { cx: 650, cy: 470, w: 520 }, tilt: -1.5 },
  { a: 10.56, b: 13.8, src: "mexcla/inventario.png", from: { cx: 620, cy: 520, w: 760 }, to: { cx: 510, cy: 585, w: 420 }, tilt: 1.5 },
  { a: 13.8, b: 18.36, src: "mexcla/k-fp.mp4", video: true, startFrom: 0, from: { cx: 800, cy: 420, w: 1400 }, to: { cx: 800, cy: 380, w: 1000 }, tilt: -1.5 },
  { a: 18.36, b: 21.68, src: "mexcla/k-cook.mp4", video: true, startFrom: 0, from: { cx: 800, cy: 450, w: 1400 }, to: { cx: 800, cy: 430, w: 1150 }, tilt: 1.5 },
  { a: 21.68, b: 24.77, src: "mexcla/k-top.mp4", video: true, startFrom: 30, from: { cx: 790, cy: 470, w: 1150 }, to: { cx: 760, cy: 520, w: 820 }, tilt: -1.5 },
  { a: 24.77, b: 26.5, src: "mexcla/map-net.png", from: { cx: 400, cy: 460, w: 900 }, to: { cx: 420, cy: 470, w: 760 }, tilt: 1.5 },
  { a: 26.5, b: 28.1, src: "mexcla/red-net.png", from: { cx: 1100, cy: 520, w: 1050 }, to: { cx: 1180, cy: 470, w: 860 }, tilt: -1.5 },
  { a: 28.1, b: 29.7, src: "mexcla/trofeo-pop.png", from: { cx: 820, cy: 470, w: 1000 }, to: { cx: 800, cy: 450, w: 600 }, tilt: 1.5 },
];

export const MexclaTrailer: React.FC = () => {
  const { durationInFrames } = useVideoConfig();
  const frame = useCurrentFrame();
  const end = f(29.7);
  // Música del servicio bajo la voz; al final sube para el cierre.
  const music = (fr: number) => interpolate(fr, [0, 10, end - 10, end + 6, durationInFrames - 20, durationInFrames], [0, 0.16, 0.16, 0.42, 0.42, 0], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ fontFamily: NUNITO }}>
      <Fondo />
      {SHOTS.map((s, i) => (
        <Sequence key={i} from={f(s.a)} durationInFrames={f(s.b) - f(s.a)} layout="none">
          <Toma src={s.src} video={s.video} from={s.from} to={s.to} dur={f(s.b) - f(s.a)} startFrom={s.startFrom} tilt={s.tilt} />
        </Sequence>
      ))}
      {/* Calcomanías por escena */}
      <Sequence from={0} durationInFrames={f(2.68)} layout="none"><Sticker text="¡Llega el 25 de diciembre!" x={300} y={1200} color={ROSA} rot={-5} at={4} size={48} /></Sequence>
      <Sequence from={f(2.68)} durationInFrames={f(3.1)} layout="none"><Sticker text="33 estados" x={90} y={1200} color="#2fa84f" rot={4} at={20} /></Sequence>
      <Sequence from={f(8.7)} durationInFrames={f(1.86)} layout="none"><Sticker text="99 platillos" x={560} y={1200} color="#f28c28" rot={-4} at={8} /></Sequence>
      <Sequence from={f(10.56)} durationInFrames={f(3.24)} layout="none"><Tache x={CARD.x + CARD.w / 2} y={CARD.y + CARD.h / 2 + 10} at={f(1.6)} /><Sticker text="¿Y la salsa?" x={560} y={1190} color={AZUL} rot={5} at={f(2.2)} /></Sequence>
      <Sequence from={f(13.8)} durationInFrames={f(4.56)} layout="none"><Sticker text="Tú tomas las comandas" x={180} y={1200} color={ROSA} rot={-3} at={f(1.4)} size={48} /></Sequence>
      <Sequence from={f(18.36)} durationInFrames={f(3.32)} layout="none"><Burbuja text="¡Jefe, una mano!" x={110} y={560} at={f(1.2)} /></Sequence>
      <Sequence from={f(21.68)} durationInFrames={f(3.09)} layout="none"><Monedas at={f(1.6)} /><Sticker text="+ propina" x={600} y={1200} color="#2fa84f" rot={-5} at={f(1.9)} /></Sequence>
      <Sequence from={f(24.77)} durationInFrames={f(3.33)} layout="none"><Sticker text="Tu red por todo México" x={150} y={1200} color={ROSA} rot={3} at={10} size={48} /></Sequence>
      <Sequence from={f(28.1)} durationInFrames={f(1.6)} layout="none"><Sticker text="Trofeos de leyenda" x={250} y={1200} color={AMARILLO} rot={-4} at={6} size={48} /></Sequence>
      <Sequence from={end} layout="none"><Cierre /></Sequence>
      <Subtitulo />
      {/* Destello en cada corte */}
      {SHOTS.slice(1).map((s, i) => {
        const o = interpolate(frame, [f(s.a), f(s.a) + 5], [0.5, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        return frame >= f(s.a) && frame < f(s.a) + 6 ? <AbsoluteFill key={i} style={{ background: "#fff", opacity: o }} /> : null;
      })}

      {/* Audio: voz del intro (sin cambios), música y efectos */}
      <Audio src={staticFile("mexcla/intro-voz.mp3")} volume={1} />
      <Audio src={staticFile("mexcla/musica-servicio.mp3")} volume={music} />
      <Sequence from={f(29.9)} layout="none">
        <Audio src={staticFile("mexcla/musica-servicio.mp3")} volume={(fr) => interpolate(fr, [0, 6, 60, 80], [0, 0.42, 0.42, 0], { extrapolateRight: "clamp" })} />
      </Sequence>
      {SHOTS.slice(1).map((s, i) => <Sfx key={i} src="whoosh.wav" at={f(s.a) - 3} volume={0.22} />)}
      <Sfx src="pop.wav" at={4} volume={0.35} />
      <Sfx src="pop.wav" at={f(2.68) + 20} volume={0.3} />
      <Sfx src="pop.wav" at={f(8.7) + 8} volume={0.3} />
      <Sfx src="tick.wav" at={f(10.56) + f(1.6)} volume={0.4} />
      <Sfx src="tick.wav" at={f(10.56) + f(1.6) + 6} volume={0.4} />
      <Sequence from={f(13.8)} durationInFrames={f(4.5)} layout="none"><Audio src={staticFile("mexcla/cortar.mp3")} volume={0.12} /></Sequence>
      <Sequence from={f(18.36)} durationInFrames={f(3.3)} layout="none"><Audio src={staticFile("mexcla/freir.mp3")} volume={0.12} /></Sequence>
      <Sequence from={f(21.68)} durationInFrames={f(3.0)} layout="none"><Audio src={staticFile("mexcla/asar.mp3")} volume={0.1} /></Sequence>
      <Sfx src="pop.wav" at={f(18.36) + f(1.2)} volume={0.35} />
      {Array.from({ length: 4 }, (_, i) => <Sfx key={i} src="tick.wav" at={f(21.68) + f(1.6) + i * 6} volume={0.3} />)}
      <Sfx src="ding.wav" at={f(28.1) + 2} volume={0.45} />
      <Sfx src="boom.wav" at={end} volume={0.4} />
      <Sfx src="pop.wav" at={end + 14} volume={0.35} />
    </AbsoluteFill>
  );
};
