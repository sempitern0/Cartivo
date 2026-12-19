# H4-PS2 — PlayStation 2 (Play!)

Estado: **experimental.** PlayStation 2 funciona en la app con Play!: la consola corre en su propio hilo y su GS dibuja con WebGL2 sobre el lienzo del juego dentro del Worker ([ADR-022](../adr/022-ps2-play.md)). El flujo es: imagen de disco local o demo → Worker → vídeo en la GPU, audio, memory card y Partidas. Solo se han medido tres juegos comerciales: dos van lentos y uno no arranca ([rendimiento](#rendimiento-con-juegos-reales-2026-12-19)). **Rendimiento: requiere una CPU potente.** En un portátil de 15 W (i5-1235U, Iris Xe, 8 GB, Brave en Windows 11) Silent Hill 2 (Europa) corre al 25–41 % de su velocidad: la consola emulada tarda 40–63 ms por fotograma frente a los 20 ms de PAL, y el GS solo 0,2–4 ms, así que bajar la resolución no ayuda (informes «Copiar informe» del titular, 2026-11-29 y 2026-11-30, build `8271baf`). Play! `1f27232` es la última versión de upstream y no tiene ajustes de velocidad.

## Expediente

| Campo      | Evidencia                                                                                                                                                                                                                                                                         |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Núcleo     | Play! `1f27232` (BSD-2-Clause; dependencias BSD, MIT, Zlib y dominio público); expediente [PLAY_CORE_GATE](../research/PLAY_CORE_GATE.md), **accepted (uso privado)**                                                                                                             |
| Build      | `core-play.yml` (run 43295621238) sobre `363edf7`, emsdk 6.0.12; commit del bot `d07ffee`; `dist/play.wasm` SHA-256 `5394f26248e7…` (2 495 983 bytes) y `dist/play.js` `5e71231ed45a…` (136 267 bytes). Builds anteriores: runs 43278203709 (`9bb3810`) y 43109997432 (`2bbb8f7`) |
| Firmware   | BIOS por HLE del núcleo (kernel del EE y módulos del IOP). Sin BIOS de Sony                                                                                                                                                                                                       |
| Requisitos | Página aislada (COOP/COEP, [ADR-020](../adr/020-cross-origin-isolation.md)), WebGL2 y `OffscreenCanvas` en Workers; se comprueban antes de descargar el núcleo y, si faltan, se explica el motivo                                                                                 |
| Formatos   | `.iso`, `.chd`, `.cso`, `.isz` y `.cue` con sus `.bin` (MODE1 o MODE2/2352), leídas bajo demanda; ejecutables `.elf`. Fuera: multidisco y música de pistas de CD                                                                                                                  |
| Vídeo      | 640×448 a 4:3; un juego PAL (512 líneas) se ajusta a esa superficie. Dibujado de ×1 a ×4: automático para la pantalla del equipo y ajustable (ADR-023)                                                                                                                            |
| Cadencia   | 59,94 Hz; 50 Hz para discos europeos (`SLES`, `SCES`, `SLED`, `SCED`)                                                                                                                                                                                                             |
| Entrada    | DualShock 2 por posición, como PlayStation: Cruz/Círculo en B/A, Cuadrado/Triángulo en Y/X, L1/R1, L2/R2 y los dos sticks. Sin L3/R3 ni vibración                                                                                                                                 |
| Guardado   | Memory card de cada juego guardada como la batería de las demás consolas (bloque de 8 MiB, exportable en «Copias de partida», ADR-022 §6) y Partidas con el estado de Play! (zip comprimido: 18 833 bytes en la demo)                                                             |

## Pruebas

- **Unitarias** (`tests/ps2.test.ts`, `tests/systems.test.ts`): contrato en UI y Worker, la fixture (ELF e imagen ISO 9660), el ensamblador MIPS, la forma de zip de una Partida y el reparto de `.iso`/`.chd` entre PlayStation y PS2 por tamaño.
- **Adaptador de producción en Chromium headless (SwiftShader)**, con un banco que lo carga sin la UI desde un servidor con COOP/COEP:
  - la demo `.elf` arranca en 0,5 s; menos de 1 ms por fotograma;
  - colores del oráculo con Cruz, Círculo y Start;
  - Partida guardada y restaurada; una que no es un zip se rechaza y el juego sigue;
  - la demo como imagen `.iso` arranca con 9 lecturas del archivo y a 50 Hz (región PAL);
  - un segundo juego sobre el mismo lienzo cierra el primero;
  - un archivo que no es un disco de PS2 se rechaza con un mensaje.
- **`.cue`/`.bin` (2026-12-19, mismo build del núcleo):**
  - unitarias `tests/ps2-disc.test.ts` (sectores MODE1 y MODE2, varias pistas, lectura acotada) y `tests/open-files.test.ts` (consola por `SYSTEM.CNF`, pistas que faltan);
  - con Play! real en el navegador integrado (Chromium, `pnpm dev`, i5-1235U): la fixture arranca en MODE1, MODE2, con la pista renombrada y desde la biblioteca tras recargar, con el color del oráculo (33, 33, 99);
  - E2E nuevas en `ps2.spec.ts`, pendientes de su primera ronda de CI.
- **E2E** (`tests/e2e/ps2.spec.ts`): demo, colores por captura de pantalla, F5/F9 con miniatura y la imagen `.iso` abierta desde el selector de archivos. En un motor sin WebGL2 en Workers se salta con el motivo.
  - CI: Foundation CI 43115390468 sobre `7f72d57`, en verde: `verify` y las seis tandas E2E. Las tres pruebas de PS2 pasan en Chromium, en dev y en preview (bajo la CSP de ADR-021); Firefox y WebKit las saltan por no ofrecer WebGL2 en Workers. El run anterior (`6faade5`) ya las pasaba y falló por tipos del adaptador, la tarjeta sin portada y dos textos de otras E2E.

## Rendimiento con juegos reales (2026-12-19)

Dos discos del titular leídos en local, con el i5-1235U (Iris Xe, 7,7 GB), el navegador integrado (Chromium, GPU real), resolución ×1 y el núcleo versionado (`608a8b7`, `play.wasm` SHA-256 `e91f4e9d03f3…`). Es el adaptador de la app en un banco sin la interfaz, con pulsaciones automáticas. **Medición detenida por el titular:** este equipo no sirve para pruebas reales de PS2.

| Juego | Resultado |
|---|---|
| The Simpsons: Hit & Run (USA) | Se ve bien y se controla al personaje en el primer nivel, al 18 % de la velocidad: 94 ms por fotograma (p95 123 ms) frente a 16,7. De ellos, 36 ms ejecutando el GS y 58 esperando a la consola. En menús y escenas, entre el 14 y el 39 % |
| Shadow of the Colossus (USA) | **No arranca:** se para siempre en los primeros fotogramas (el tercero, al avanzar de uno en uno): dos veces con el núcleo versionado y dos con la copia instrumentada |

**Reparto del tiempo** (Hit & Run, 100 fotogramas de la misma escena, con una copia local instrumentada que no se versiona). Los contadores añaden coste (137 ms por fotograma en vez de 94): vale la proporción, no el valor absoluto.

| Parte del hilo de la consola | ms por fotograma |
|---|---|
| EE | 62,6 |
| VU1 | 46,8 |
| VIF1 y GIF | 21,9 |
| IOP, VU0, SPU y resto | 5,0 |
| Compilación de bloques, ya en régimen | 1,3 |
| Espera al GS | 0 |

- **Coste a atacar:** unos 1,3 millones de bloques por fotograma (555 000 del EE y 758 000 de las VU), muchos de dos instrucciones de VU. Bajo Emscripten, Play! no enlaza los bloques entre sí (`BasicBlock.cpp`, `LinkBlock`) y cada uno vuelve al despachador. Enlazarlos o agruparlos es la vía candidata; **la ganancia no está medida**.
- El EE no tuvo ciclos de espera en esa escena y ningún bloque del EE destacó: añadir el juego a los `IdleLoopBlock` de `GameConfig.xml` no parece la solución.
- El GS no frena ahora, pero con 36 ms por fotograma sería el siguiente límite.
- **Shadow of the Colossus:** el hilo de la consola se queda sin avanzar y sin error visible, con el EE en `0x102128`, un bloque que aún no se había ejecutado. Apunta a un bloqueo al prepararlo, no a lentitud; causa sin determinar. La imagen es válida y las lecturas por encima de 2 GiB se calculan bien en el código.

## Pendiente (QA del titular)

- Un equipo que no alcanza la velocidad del juego lo ejecuta a cámara lenta y muestra «Velocidad N %» en la cabecera, sin pausarlo (unitarias de `FramePacer`; pendiente de QA con un juego real).
- Más juegos comerciales propios, en un equipo más potente: qué arranca, a qué velocidad y con qué fallos gráficos.
- Audio en un juego real (la demo no suena).
- Salir y volver con una Partida de un juego real.
- Un juego propio en CD (`.cue`/`.bin`): solo se ha probado la fixture.
