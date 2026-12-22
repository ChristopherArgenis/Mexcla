# Trailer de Mexcla (9:16)

Trailer vertical de ~32 s para redes. Se arma con Remotion usando el kit del repo `shorts-ciencia-datos`.

- **Voz:** la misma narración del intro del juego (`assets/audio/intro-voz.mp3`), sin cambios.
- **Música y sonidos:** `musica-servicio.mp3`, `cortar`, `freir`, `asar` del juego; `whoosh`, `pop`, `tick`, `ding`, `boom` del repo de shorts.
- **Tomas:** grabadas del juego real con Playwright (reloj fijo a 30 fps, chef automático `autoChef`).

## Rehacerlo

1. Servir el juego: `npm start` (puerto 8080).
2. Grabar: `node grabar-cocina.cjs top`, `node grabar-cocina.cjs fp`, `node grabar-cocina.cjs cook`, `node tomas-fijas.cjs`, `node tomas-red.cjs`.
3. Pasar las tomas a video (`ffmpeg -framerate 30 -i cap/k-top/%04d.jpg -crf 15 -pix_fmt yuv420p k-top.mp4`) y copiar todo a `public/mexcla/` del repo de shorts, junto con la voz, la música, la fuente Nunito y el QR.
4. Copiar `Trailer.tsx` a `src/shorts/mexcla/`, registrar `Mexcla-Trailer` en `Root.tsx` y renderizar: `bash scripts/render_corto.sh Mexcla-Trailer`.
