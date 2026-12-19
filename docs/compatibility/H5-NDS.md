# H5-NDS — Nintendo DS (melonDS)

Estado: **experimental, pendiente del build versionado.** La DS funciona de extremo a extremo en local ([ADR-028](../adr/028-nds-melonds.md)), con el núcleo compilado por la receta del repositorio. Falta el artefacto del workflow `core-melonds.yml`.

## Expediente

| Campo | Evidencia |
|---|---|
| Núcleo | melonDS 1.1 (`b86390e`), GPL-3.0-or-later; expediente [MELONDS_CORE_GATE](../research/MELONDS_CORE_GATE.md) |
| Build | Local con `tools/build-melonds.mjs` y emsdk 6.0.12 (Docker), SHA-256 `09f8d4b56c13…`, idéntico en dos compilaciones. **Run y commit del bot: pendientes** |
| Firmware | FreeBIOS (BSD-2-Clause) y ajustes generados; sin BIOS ni firmware de Nintendo |
| Cartuchos | Descifrados, ≤ 256 MB, con CRC de cabecera (`packages/adapters/src/nds-header.ts`) |
| Fixture | `packages/fixtures/src/nds-control-demo.ts`, SHA-256 `d409b2062fb4075c0499000089df379c903bacb2c5f01ba9c15221c944cdbb4a` (131072 bytes) |

## Evidencia (2026-12-19, equipo del titular: i5-1235U, Windows 11)

| Prueba | Resultado |
|---|---|
| `tests/nds.test.ts`, `tests/dual-screen.test.ts` y conformidad | Cabecera, copia cifrada, DSi, toque exacto en el juego, disposiciones, cursor y protocolo: superadas con el WASM local |
| Demo en el panel Chromium de la app (Vite dev) | Toque en (160, 80) leído por el juego como (20, 10) de 8 en 8 píxeles; cursor de un mando **sintético** con R2; cambio con botón y con L2; foco de vuelta al juego |
| _Pokémon HeartGold_ (USA, copia del titular) en el mismo panel | Arranca en 2 s; reconocido por No-Intro, con carátula; F5 y F9; batería de 512 KB importada y partida continuada en Pueblo Primavera |
| Rendimiento de ese juego | Presentación: 4,2 ms por fotograma y 60 por segundo. Pueblo: unos 11 ms por fotograma y 60 por segundo, tras 10–15 s más lentos al entrar (52–72 %). Medido con un reloj de repintado sustituido, porque el panel oculto repinta a 2–26 Hz |
| E2E `tests/e2e/nds.spec.ts` | Escrita; **sin ejecutar** (las E2E solo corren en CI) |

## Límites

- No se abren: copias cifradas, exclusivos de DSi ni cartuchos de 512 MB.
- Sin micrófono, cámara ni juego en red.
- Los juegos que no están en la tabla de melonDS usan una batería de 8 KB.

## QA manual pendiente

1. Audio: nadie lo ha escuchado todavía.
2. Velocidad en un navegador normal, con más juegos y con el portátil a batería.
3. Pantalla táctil y mando reales; móvil en vertical y apaisado.
4. Partida guardada dentro del juego, cerrar y reabrir.
