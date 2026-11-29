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
