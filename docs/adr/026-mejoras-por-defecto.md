# ADR-026 — Mejoras activadas por defecto

Estado: aceptado. Fecha: 2026-11-29. Decisión del titular: «Prefiero que las mejoras estén activadas por defecto si esto mejora la experiencia de juego respecto al original, sobre todo en ordenadores de gama baja.» Sustituye la regla anterior de AGENTS.md y del plan técnico (§1.5), «fidelidad original por defecto; mejoras opcionales y desactivadas inicialmente», y generaliza la excepción de [ADR-023](023-render-resolution.md).

## Decisión

1. Una mejora que hace el juego **más jugable** que el original en el equipo del jugador viene **activada**. Ejemplos: resolución automática (ADR-023), suavizado en consolas 3D ampliadas y salto de fotogramas cuando el equipo no llega a la velocidad del juego (PS2, en curso).
2. Toda mejora se puede **desactivar** en las opciones de la pausa o en Ajustes, y la imagen y el tiempo originales siguen a un toque.
3. Lo que **cambia el juego** sigue siendo opcional y desactivado: trucos, velocidad por encima de la original, filtros que alteran el arte o la paleta.
4. Una mejora nueva solo se activa por defecto con evidencia de que no empeora a nadie. Su prueba lo demuestra y la QA del titular lo confirma en un equipo modesto.

## Consecuencias

- Las mejoras se diseñan pensando primero en equipos de gama baja (el de referencia del titular: i5-1235U, Iris Xe, 8 GB).
- Cada mejora documenta en su ADR cómo se desactiva y qué la deja activada.

## Mejoras activadas

- **Pantalla encendida mientras se juega** (2026-12-04, `packages/media/src/screen-wake.ts`). Con la Screen Wake Lock API la pantalla no se oscurece ni se bloquea mientras un juego corre, en cualquier consola; en pausa, en un menú o al salir se suelta, y al volver a la pestaña se retoma. Donde el navegador no la tiene o la niega (ahorro de batería), la pantalla se comporta como siempre. Se desactiva en Ajustes › Pantalla («Mantener la pantalla encendida mientras juegas»).
- **Escalado «Automático»** (2026-12-04, `presentation()` en `packages/media/src/display-scaler.ts`). Se calcula en píxeles físicos (`devicePixelRatio`), así que un portátil al 125 % o 150 % también tiene píxeles iguales. Conserva líneas enteras cuando llenan al menos el 92 % del alto; si no, ocupa todo el alto con el lienzo a un múltiplo entero del tamaño real de la imagen y un único paso suave del navegador («sharp bilinear»), sin columnas desiguales ni emborronado. Se recalcula al cambiar la ventana, el zoom o al entrar en pantalla completa. Solo afecta a las consolas de píxel; las que dibujan con la GPU siguen con ADR-023. Se desactiva eligiendo «Ajustar», «Píxel entero» o el entero corregido en Pantalla; las preferencias ya guardadas se respetan.
- **PS1: resolución interna ×2 y tramado** (2026-12-04, `cartivo_set_option` en `cores/pcsx-rearmed/src/cartivo.c`, `configure` en `packages/adapters/src/pcsx-rearmed.ts`). Dos interruptores en Opciones › Pantalla y en Ajustes › Pantalla, recordados por consola y aplicados desde el siguiente fotograma, también tras reiniciar. **Por defecto, la imagen original:** la resolución ×2 sale apagada hasta tener evidencia de un equipo modesto (punto 4) y el tramado sale encendido porque quitarlo altera el arte (punto 3). Pendiente: activar el ×2 automáticamente cuando el informe del titular («Copiar informe») demuestre margen, y el salto de fotogramas automático, que necesita que el audio informe del nivel de su búfer al núcleo.
- **Aviso de rendimiento, no error** (2026-12-05, `packages/runtime/src/slowness.ts`). Cuando «Automático» baja la resolución de N64 o PS2 por falta de velocidad, el jugador ve un aviso dorado arriba, sin sonido de error, y la partida sigue. La resolución nueva se aplica en la siguiente sesión, porque el núcleo la fija al arrancar. El aviso se da una vez por sesión. **Revisión 2026-12-20:** la falta de velocidad ya no pausa ninguna consola. Si no hay nada que bajar, el aviso lo dice y el juego sigue en cámara lenta (`FramePacer.slowDown`): la pausa obligaba a pulsar «Reanudar» cada pocos segundos en un equipo justo.

