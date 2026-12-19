# ADR-028 — Nintendo DS con melonDS: dos pantallas y lápiz táctil

Estado: aceptado (experimental). Fecha: 2026-12-19. Decisión del titular: integrar la DS en la fase 2 y empezar sin hilos.

## Contexto

melonDS 1.1 pasó el gate CORE-LEGAL-01 para uso privado y la prueba técnica ([expediente](../research/MELONDS_CORE_GATE.md)). La DS trae tres cosas que ninguna otra consola de Cartivo tenía: dos pantallas, un panel táctil y cartuchos con una zona cifrada.

## Decisión

1. **Núcleo sin hilos.** El dibujo 3D en otro hilo ahorraba un 14–18 %, a cambio de memoria compartida y aislamiento. El puente es el común (`cartivo_*` y `BridgeCore`), más `cartivo_set_touch`.
2. **Una sola imagen del núcleo:** 256 × 384, la pantalla superior sobre la inferior. La página la reparte (`packages/media/src/dual-screen.ts`), así que Partidas, miniaturas y protocolo no cambian.
3. **Tres disposiciones** por consola, en Opciones y Ajustes: una sobre otra (por defecto, como la original), lado a lado y una grande. En esta última la otra queda al lado y se intercambian. Los píxeles se repiten enteros, nunca se mezclan.
4. **Lápiz táctil** (`packages/input/src/stylus.ts`): ratón o dedo sobre la pantalla inferior; con mando, el stick derecho mueve un cursor y R2 toca. L2 intercambia las pantallas. L2 y R2 no existen en la DS, así que son acciones normales, reasignables en Controles. Un clic muy breve dura tres fotogramas para que el juego lo vea.
5. **Contrato:** `EmulatorCore.touch?(punto)` con posiciones de 0 a 1 y `touch` opcional en `advance` del protocolo v1. El sistema se declara con `dualScreen` en `systems.ts`.
6. **Cartuchos:** se comprueban el CRC de la cabecera, el tamaño (hasta 256 MB) y que no sea exclusivo de DSi. Una copia cifrada se rechaza con su motivo: descifrarla exige una tabla que solo está en la BIOS de Nintendo.
7. **Cámara lenta en vez de pausa**, como en PS2, si el equipo no llega. Solo se activa si el que va lento es el núcleo: una pantalla a 30 Hz (ahorro de energía) ya no frena el juego, tampoco en PS2.
8. **Copias de batería en base64**, como las de PS2: con 512 KB, el formato de lista podía superar el límite al importar.

## Consecuencias

- Los cartuchos de 512 MB no se abren: la memoria del núcleo termina en 1 GB y al arrancar guarda el cartucho dos veces.
- Sin teclado para el lápiz: quien juega con teclado usa también el ratón.
- Quedan fuera el micrófono, la cámara, la red local y la DSi.
- Los hilos se reconsideran si la QA muestra equipos que no llegan.
