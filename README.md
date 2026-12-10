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
| §2.1 Mapa | Cartograma con 33 regiones (31 estados, CDMX y zona especial insular/fronteriza), 3 platillos regionales cada una, 12 meses = 396 niveles. Selección inicial libre. |
| §2.2 Expediente de viabilidad | Complejidad de recetas, red de proveedores, ritmo de comensales, volatilidad y renta por región. |
| §3.1 Fase macro | Calendario de 30 días (días 1–29 administrativos, día 30 festivo), renta el día 1, quincenas los días 15 y 29, compra directa (+15%) vs. central de abasto (−10%, consume el día), cartas y precios, mejoras de 1.05x / 1.10x. |
| §3.2 Fase micro | Turno 8:00 AM–4:00 PM en 5, 8 o 10 minutos reales, ~12–22 comandas (cada una es una mesa de 4), ritmos metropolitano / turístico / mixto. |
| §4.1 Tutorial | Niveles 1–4 con insumos bonificados y subsidio contra la quiebra. |
| §4.3 Bancarrota | Préstamo de emergencia a 3 meses, strike por pagaré vencido, refinanciamiento, repetición correctiva de servicios mientras haya deuda, quiebra al tercer strike. |
| §5 Franquicias | Al cerrar 12 meses la sucursal pasa a gerente con ingreso residual; regla 1 + 2 (alertas de desabasto/huelga en las dos últimas, dividendos cada 3 semanas en las automatizadas); cuotas de expansión crecientes. |
| §6 Bots | Cuadrilla fija (Lupita y Beto). Política softmax sobre rasgos lineales; la calificación 1–10 del chef actualiza los pesos (gradiente tipo REINFORCE). Cuatro niveles técnicos: Fácil (errores y distracciones), Medio (rutas que evitan colisiones), Difícil (tareas concurrentes), Super Hard (memoria de tácticas indexadas, recuperación por vecinos más cercanos, sin LLM). |
| §7.1 UI modular | Pestañas de Operación, Abastecimiento, Inventario, Cartas, Mejoras, Cuadrilla, Red y Analítica. |
| §7.2 Analítica progresiva | Números brutos en los estados 1–9; gráficas de BI desde el estado 10. |
| §7.3 Regresión logística | Modelo oculto por sucursal que aprende de cada venta y comanda; se muestra sólo como marcador de color y alertas de margen estrecho o sobrecosto inminente. |
| §7.4 Umbrales de demanda | Línea base por platillo, crecimiento orgánico de hasta +30% con menú balanceado y techo de 2.0x. |

## Estructura

```
index.html, styles.css
src/data/        insumos, procesos, estaciones y las 33 regiones con sus recetas
src/core/        economía (sin DOM), cuadrilla y aprendizaje, aleatoriedad determinista
src/kitchen/     distribución generada por receta, simulación del servicio y bots
src/ui/          pantallas: título, mapa, oficina, servicio, evaluación y cierres
tests/           pruebas con node:test
```

## Pendiente / siguientes pasos

- Balance económico: es una primera pasada; un jugador experto acumula capital rápido en plazas de renta alta.
- Arte y audio propios (hoy la cocina usa formas y emoji).
- Precios conectados a índices reales (SEDECO, centrales de abasto); hoy son simulados.
- Recetas con más pasos para dificultades altas y estaciones compartidas más complejas.
- Más profundidad en las alertas de sucursales en monitoreo y en la crítica culinaria de la etapa BI.
