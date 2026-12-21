# Mexcla

Videojuego híbrido de **acción culinaria cooperativa con bots** y **simulación de gestión logística / tycoon** ambientado en la cadena de suministro de México. Aquí los cajones de ingredientes no son infinitos: lo que no compraste en la fase de planeación no existe en la cocina.

Este repositorio contiene un *vertical slice* jugable en el navegador (HTML5 + JavaScript, sin dependencias) que implementa el bucle completo del GDD.

## Cómo jugar

```bash
npm start            # o: python3 -m http.server 8080
```

Abre <http://localhost:8080>. La partida se guarda sola en el navegador.

**Cocina:** `WASD` / flechas para moverte, `E` / `Espacio` para tomar, dejar, cortar y moler, `Esc` para pausar. También puedes hacer clic (o tocar) una estación: el chef camina hasta ella y actúa.

Flujo de un platillo: caja de insumo → estación(es) de proceso → plato con comanda en la isla central → plato completo → 🛎️ ventanilla.

**Arte:** cada uno de los 99 platillos tiene ilustración propia con aspecto real (`src/ui/dishes.js`), y la cocina tiene efectos vivos (`src/kitchen/fx.js`): flamas, aceite que salpica, vapor y burbujas, cuchillo picando, humo al quemarse, el platillo que rebota al completarse, monedas al servir y rachas.

**Mi chef:** en la oficina (Cocina → Mi chef) eliges tono de piel, cabello y atuendo; así sales a la cocina. Hay 13 atuendos (`src/data/outfits.js`): los trajes típicos se ganan abriendo fonda en su estado (charro, china poblana, tehuana, jarocha, jarocho, huipil, rarámuri), la guayabera y el traje de gala se compran, el smoking y el vestido de noche piden 80 de reputación y el chef ejecutivo llega con la primera franquicia.

**Bienvenida:** cada partida nueva abre con un video de 31 s en papel recortado (`src/ui/intro.js`): voz mexicana generada con ElevenLabs (`assets/audio/intro-voz.mp3`), subtítulos sincronizados palabra por palabra y escenas que explican el juego. Cubre toda la pantalla y no se puede saltar. El menú de inicio usa el mismo estilo: papel picado, logo recortado y la fonda con tu chef.

**Mejoras en dos pestañas:** en *Cuadrilla* entrenas a Lupita y Beto por separado en rapidez, destreza, inteligencia y concentración (5 niveles cada una; lo entrenado se queda con ellos en todas tus fondas); en *Fonda* siguen el equipo y el local, más cuatro nuevas: campana extractora (más margen antes de quemarse), baño maría (lo que sobra de una mesa aguanta más), vitroleros de aguas frescas (el vaso se cobra más) y rockola (más propina).

**Primera persona en los niveles:** antes de arrancar cada nivel eliges desde dónde juegas (desde arriba, o desde los ojos del chef o de cualquiera de tus cocineros) y esa vista se queda todo el nivel. En primera persona juegas en la misma fonda y con las estaciones en el mismo orden (`src/kitchen/fp3d.js`). Cada estación lleva su letrero flotante, lo lejano se ve más apagado para leer la profundidad, la mira se vuelve aro amarillo cuando tienes una acción enfrente y los cocineros se vuelven transparentes si te los topas de frente. Con mouse, un clic en la cocina lo captura: el mouse mueve la cámara (también arriba y abajo), `WASD` caminan (A/D de lado), clic es acción y clic derecho te lleva a la estación que apuntas; `Esc` suelta el mouse y pausa, y en la pausa se ajusta la sensibilidad. Con teclado solo, `A`/`D` giran; en pantallas táctiles arrastrar mira alrededor y tocar una estación te lleva a ella. Si eliges a un cocinero, tú cocinas con sus manos y el chef recibe y entrega solo (la ley de la casa no cambia). Por la ventana se ve la calle con los clientes, y un minimapa te ubica en la cocina.

**Ganancia del día:** el marcador del servicio muestra lo que de verdad te queda: ventas (precio de carta × 4 comensales por mesa) + propinas − insumos de lo servido − merma en cocina. Cada comanda dice su precio (p. ej. `4 × $110 = $440`) y al entregar sale el recibo de la mesa; la evaluación repite la misma cuenta.

**Ritmo de la cocina:** máximo 4 comandas en marcha a la vez los primeros tres meses (5 después); si la cocina está llena, el comandero no deja recibir más. El comandero y la ventanilla están separados por dos barras, y la ventanilla tiene dos espacios para entregar.

**Jugadores:** al abrir el juego eliges quién va a cocinar o creas un jugador. Hay dos caminos: *Registrarme o entrar con Google* (la partida y los trofeos se guardan en la nube y sigues desde cualquier compu) o *Jugar sin cuenta* (sólo en este navegador, hasta 4 jugadores). En los dos el nombre se elige de una lista (sin nombres libres, para evitar nombres raros). La partida de antes de las sesiones pasa al primer jugador que se cree.

**Tu cuadrilla:** en *Cuadrilla → Personalizar* se hace en dos pasos: primero el nombre (de una lista) y luego el look y la especialidad: color del mandil, piel, cabello y *Cuchillo veloz* (corta 1.25x), *Mano de metate* (muele 1.25x), *Pies ligeros* (camina 1.12x) o *Manos cuidadosas* (35% menos descuidos). Dos cocineros no pueden compartir nombre ni color.

**Mi perfil y trofeos:** en la oficina (*Tú → Mi perfil*) y en la pausa del servicio (*★ Mi perfil y trofeos*) ves tus servicios jugados, mesas servidas, mejor día y tus trofeos. Son 10 metas muy difíciles de 3 a 5 estrellas (un día de $3,000, un domingo perfecto, reputación 95, toda la cuadrilla de Chef, un año sin números rojos, 10 estados, el millón…). Al lograr una sale una celebración. Son sólo un recuerdo: **no dan ninguna ventaja** en el juego. Se guardan por jugador, no por partida: una partida nueva no los borra.

## Entrar con Google (Supabase)

El proyecto de Supabase **Mexcla** (organización *Mexcla's Game*) ya tiene las tablas y reglas de `supabase/migrations/0001_mexcla_cloud.sql`, y `src/config.js` ya trae su URL y clave publicable. La nube se enciende sólo en los dominios de `CLOUD_HOSTS` (GitHub Pages y localhost); en cualquier otro lugar el botón de Google sale desactivado y todo se guarda en el navegador. Jugadores con cuenta: partida, trofeos y estadísticas en la nube (y copia en el navegador). Sin cuenta: sólo en el navegador.

Pasos para encenderlo:

1. Crea un proyecto en Supabase y aplica `supabase/migrations/0001_mexcla_cloud.sql` (tablas, reglas de seguridad por usuario y nombres permitidos). En resumen:

```sql
create table profiles (id uuid primary key references auth.users on delete cascade, name text not null,
  trophies jsonb not null default '{}', stats jsonb not null default '{}', created_at timestamptz default now());
create table saves (user_id uuid references auth.users on delete cascade, slot text default 'main', data jsonb not null,
  updated_at timestamptz default now(), primary key (user_id, slot));
alter table profiles enable row level security;
alter table saves enable row level security;
create policy "own profile" on profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "own saves" on saves for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
```

2. En Google Cloud Console crea un *OAuth client ID* (aplicación web) con la URI de redirección autorizada `https://<tu-proyecto>.supabase.co/auth/v1/callback`.
3. En Supabase → Authentication → Providers → Google pega el *Client ID* y el *Client secret*.
4. En Supabase → Authentication → URL Configuration pon como *Site URL* y *Redirect URL* el dominio donde vive el juego (con GitHub Pages: `https://christopherargenis.github.io/Mexcla/`).
5. Llena `SUPABASE_URL` y `SUPABASE_ANON_KEY` en `src/config.js` (la anon key es pública por diseño; la seguridad la dan las políticas RLS).

Importante: el inicio de sesión con Google redirige la página, así que el juego tiene que estar en su propio dominio (GitHub Pages, Netlify, Vercel…). Dentro de un artefacto de claude.ai no funciona; ahí se juega sin cuenta.

## Publicar en GitHub Pages

`.github/workflows/pages.yml` corre las pruebas y publica el juego cada vez que se actualiza `main` (también se puede lanzar a mano desde *Actions → GitHub Pages → Run workflow*). Sólo se sube lo que el juego usa: `index.html`, `styles.css`, `src/` y `assets/`.

Para encenderlo una sola vez: en el repo, *Settings → Pages → Build and deployment → Source* elige **GitHub Actions**. El juego queda en `https://christopherargenis.github.io/Mexcla/`.

## Pruebas

```bash
npm test
```

Las pruebas corren en Node sin navegador: economía, préstamos y strikes, techo de demanda, reserva de servicio, flujo completo de cocina, quemado, desabasto, aprendizaje de bots y transición de franquicia.

## Qué cubre del GDD

| Sección del GDD | Implementación |
|---|---|
| §1.2 Abastecimiento finito | Inventario por insumo; cada acción en cocina consume porciones reales. Sin stock la comanda se cancela de inmediato. |
| §1.2 Economía realista | Precios mensuales por región: base, temporada (aguacate, limón, jitomate…), red de proveedores, sobrecosto logístico en cárnicos/cítricos/mariscos, volatilidad e inflación. |
| §2.1 Mapa | Mapa real de México (siluetas de los estados) con 33 regiones (31 estados, CDMX y zona especial insular/fronteriza), 3 platillos regionales cada una, 12 meses = 396 niveles. Selección inicial libre. |
| §2.2 Expediente de viabilidad | Complejidad de recetas, red de proveedores, ritmo de comensales, volatilidad y renta por región. |
| §3.1 Fase macro | Calendario de 30 días (días administrativos, domingos 7, 14 y 21 con servicio jugable más corto, y día 30 festivo; el domingo 28 se descansa para preparar la fiesta), renta el día 1, quincenas los días 15 y 29, compra directa (+15%) vs. central de abasto (−10%, consume el día), cartas y precios, once mejoras marginales (refrigeración, cuchillería, comales, comandero, letrero, convenio con proveedores, campana extractora, baño maría, vitroleros, rockola y capacitación). El tiempo avanza un solo día por clic. |
| §3.2 Fase micro | Turno 8:00 AM–4:00 PM en 5, 8 o 10 minutos reales, ~12–22 comandas (cada una es una mesa de 4), ritmos metropolitano / turístico / mixto. Ley de la casa: cada cliente llega al comandero y sólo el chef le toma la orden (si nadie lo atiende en ~30 s, se va), y sólo el chef entrega en la ventanilla. Los bots cocinan al 70% de ritmo: sin la ayuda del chef sacan cerca del 40% de las mesas. Durante el turno la cuadrilla platica entre sí, bromea y avisa al chef (clientes esperando, platos listos, cocina saturada). |
| §4.1 Tutorial | Niveles 1–4 con insumos bonificados y subsidio contra la quiebra. |
| §4.3 Bancarrota | Préstamo de emergencia a 3 meses, strike por pagaré vencido, refinanciamiento, repetición correctiva de servicios mientras haya deuda, quiebra al tercer strike. |
| §5 Franquicias | Al cerrar 12 meses la sucursal pasa a gerente con ingreso residual; regla 1 + 2 (alertas de desabasto/huelga en las dos últimas, dividendos cada 3 semanas en las automatizadas); cuotas de expansión crecientes. |
| §6 Bots | Cuadrilla fija (Lupita y Beto). Política softmax sobre rasgos lineales; la calificación 1–10 del chef actualiza los pesos (gradiente tipo REINFORCE). Cuatro niveles técnicos: Fácil (errores y distracciones), Medio (rutas que evitan colisiones), Difícil (tareas concurrentes), Super Hard (memoria de tácticas indexadas, recuperación por vecinos más cercanos, sin LLM). |
| §7.1 UI modular | Pestañas de Operación, Abastecimiento, Inventario, Cartas, Mejoras, Cuadrilla, Red y Analítica. |
| §7.2 Analítica progresiva | Números brutos en los estados 1–9; gráficas de BI desde el estado 10. |
| §7.3 Regresión logística | Modelo oculto por sucursal que aprende de cada venta y comanda; se muestra sólo como marcador de color y alertas de margen estrecho o sobrecosto inminente. |
| §7.4 Umbrales de demanda | Línea base por platillo, crecimiento orgánico de hasta +30% con menú balanceado y techo de 2.0x. |

## Balance

`npm run balance` simula un año en las 33 regiones con cuatro perfiles de jugador. Los domingos de servicio y el festivo los juega la simulación real de la cocina con los bots y un chef automático que atiende el comandero y la ventanilla; además, el chef rescata cocinando una fracción de las mesas. Objetivos actuales (medianas de los meses 5 a 12):

| Perfil | Cómo compra | Utilidad/mes | Capital al cerrar el año | Quiebras |
|---|---|---|---|---|
| Experto | Central los días 1, 11 y 21; directa a media semana | ~$22k | ~$350k | 0/33 |
| Promedio | Lo sugerido cada ~10 días y completa el servicio | ~$16k | ~$245k | 0/33 |
| Irregular | Dos veces al mes, sin completar el servicio | ~−$2k | ~$65k | 0/33 |
| Descuidado | Una vez al mes, ignora el desabasto | ~−$16k | quiebra o deuda | 13/33 |

Reglas que lo sostienen: el precio sugerido usa el costo regional (proveedores y sobrecosto logístico); el tamaño del mercado crece con los costos fijos de la plaza; la compra sugerida cubre un horizonte según la perecibilidad; la reserva del servicio sólo se aparta en la última semana; los domingos de servicio son una racha de 4 minutos con 7 a 11 mesas que llegan parejas desde el arranque (jugar bien paga más que un día normal: con sólo los bots un domingo deja ~$1,350 y el festivo ~$1,700, contra ~$1,000 de un día normal), cada mesa toma una ronda de agua fresca ($25 por comensal, $7 de costo); lo ya emplatado de una mesa que se va pasa a la siguiente del mismo platillo si llega en menos de 45 segundos (si no, se enfría y es merma); pesan 15% en la reputación, dan media experiencia y no suben de nivel; la siguiente plaza cuesta $60k + $45k por sucursal abierta. La prueba `balance` de `npm test` vigila que estos objetivos no se rompan.

## Estructura

```
index.html, styles.css
src/data/        insumos, procesos, estaciones y las 33 regiones con sus recetas
src/core/        economía (sin DOM), cuadrilla y aprendizaje, sesión, nube (Supabase), trofeos, aleatoriedad determinista
src/kitchen/     distribución generada por receta, simulación del servicio, bots, dibujo 3/4, vista en primera persona y pláticas de la cuadrilla
src/ui/          pantallas: título, mapa, oficina (sidebar + HUD + tienda animada), servicio, evaluación y cierres; audio.js (música y sonido)
assets/audio/    música de oficina y de servicio, y un bucle por proceso de cocina (cortar, moler, asar, cocer, freír, hornear)
tests/           pruebas con node:test
scripts/         banco de pruebas de balance
```

## Pendiente / siguientes pasos

- Balance de la etapa media y tardía de la red (residuales, alertas, mejoras) con jugadores reales.
- Precios conectados a índices reales (SEDECO, centrales de abasto); hoy son simulados.
- Recetas con más pasos para dificultades altas y estaciones compartidas más complejas.
- Más profundidad en las alertas de sucursales en monitoreo y en la crítica culinaria de la etapa BI.

## Créditos

- Geometría de los estados: paquete npm `datamaps` 0.5.10 (licencia MIT), derivado de Natural Earth (dominio público). Convertida a trazos SVG en `src/data/mexicoMap.js`.
- Cliente `@supabase/supabase-js` 2.120.1 (licencia MIT) en `src/vendor/supabase.js`.
- Música y sonidos de cocina: generados con ElevenLabs (música v2.5 y efectos v3), recortados y normalizados con ffmpeg. Los sonidos de interfaz (comanda, servido, cancelado, clic) se sintetizan con Web Audio.
- Tipografías: Lilita One y Nunito (SIL Open Font License), servidas localmente desde `assets/fonts/`.
