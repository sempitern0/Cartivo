# Pruebas con juegos reales (2026-12-19)

Juegos aportados por el titular, leídos solo en local. Equipo: i5-1235U, 7,7 GB de RAM, Windows 11. Pulsaciones automáticas, no una persona jugando.

## Cartuchos y PlayStation

Adaptadores y núcleos de `main` (`2dc9467`) en Node 24, sin la interfaz, fotograma a fotograma. Segundos emulados: 90 en GBA y Master System, 110 en PlayStation y 150 en el resto. «Peor segundo» es la media más alta en 60 fotogramas seguidos.

| Consola · juego | Presupuesto | Media | p95 | Peor segundo | Resultado |
|---|---|---|---|---|---|
| NES · Kirby's Adventure (USA, Rev 1) | 16,6 ms | 4,3 ms | 7,7 ms | 6,6 ms | **Cartivo lo rechaza** por su cabecera NES 2.0; medido cambiando la cabecera a iNES solo en el banco |
| Game Boy · Link's Awakening (Francia) | 16,6 ms | 2,0 ms | 3,2 ms | 2,9 ms | Entra en partida |
| Game Boy Color · Pokémon Cristal (USA, Europa, Rev 1) | 16,6 ms | 1,9 ms | 3,5 ms | 2,8 ms | Entra en partida |
| GBA · Golden Sun (España) | 16,6 ms | 1,0 ms | 1,9 ms | 2,7 ms | Entra en partida |
| SNES · Yoshi's Island (Japón, Rev 2) | 16,6 ms | 2,1 ms | 3,5 ms | 3,2 ms | **Pantalla negra con el núcleo actual**; medido con una copia corregida |
| Master System · Phantasy Star (USA, Europa, Rev A) | 16,7 ms | 0,4 ms | 0,6 ms | 0,8 ms | Entra en partida |
| Game Gear · Sonic Triple Trouble (USA, Europa, Brasil) | 16,7 ms | 0,4 ms | 0,5 ms | 0,6 ms | Se juega el primer nivel; medido después, con `7262ed4` y 150 s |
| Mega Drive · Virtua Racing (Europa) | 20,1 ms | 2,2 ms | 4,1 ms | 3,5 ms | Carrera en marcha con el chip SVP, a 49,7 Hz |
| PlayStation · Gran Turismo (Europa), ×1 | 20 ms | 9,3–9,5 ms | 13,1–13,3 ms | 11,9–12,5 ms | Carrera en marcha desde el `.cue` |
| PlayStation · Gran Turismo (Europa), ×2 | 20 ms | 8,9–10,6 ms | 15,6–16,6 ms | 16,5–20,0 ms | Llega al límite |

En todos, la Partida se restaura con la misma imagen dos segundos después, y un núcleo nuevo acepta la memoria del cartucho sin cambiarla. No se ha guardado desde el menú de ningún juego.

## Game Gear en la app

Sonic Triple Trouble (Vite dev, panel Chromium integrado, reloj de 60 Hz), con el núcleo del bot `410828a`: 59,7 fotogramas por segundo, 160×144 mostrado a 4:3, reconocido por su nombre y con carátula. F5, F9 y «Continuar» vuelven a la misma escena. El juego no escribió en la memoria del cartucho durante la prueba, así que el guardado propio de un juego de Game Gear sigue sin comprobar.

## Nintendo 64

En la app (Vite dev, panel Chromium integrado, GPU real), a 1280×960 y con un reloj de 60 Hz, porque el panel oculto repinta más despacio. Tiempo de ida y vuelta al Worker por fotograma.

| Juego | Fotogramas por segundo | Media | p95 |
|---|---|---|---|
| Super Mario 64 (USA) | 57,8–59,8 | 6,8–7,0 ms | 14,7–15,1 ms |
| Ocarina of Time (USA, Rev 2) | 59,5 | 7,6 ms | 14,6 ms |
| Majora's Mask (USA) | 59,4 | 8,0 ms | 13,5 ms |

F5, F9 y «Continuar» funcionan en Super Mario 64; «Continuar», también en Ocarina of Time.

## PlayStation 2

Medición detenida por el titular: este equipo no sirve para pruebas reales de PS2. _The Simpsons: Hit & Run_ (USA) se juega al 18 % de su velocidad y _Shadow of the Colossus_ (USA) no arranca. Cifras, reparto del tiempo y causas en [H4-PS2](H4-PS2.md#rendimiento-con-juegos-reales-2026-12-19).

## Fallos encontrados y corregidos

1. **SNES: ningún juego con Super FX funciona.** El frontend de Snes9x pone sus ajustes a cero y solo fija la velocidad del chip con la opción `snes9x_overclock_superfx`, que `cores/snes9x/src/cartivo.cpp` no contesta: queda al 0 %. Con `"100%"`, compilado en local, Yoshi's Island se juega. Corregido en el puente, con una fixture propia que espera al chip (`snesControlDemo({ superFx: true })`) y el build de `core-snes9x.yml` (commit del bot `4485954`, SHA-256 `e61150bf5705…`).
2. **NES: se rechazan los volcados con cabecera NES 2.0** (`packages/adapters/src/ines.ts`), aunque el cartucho sea de un mapper admitido. Corregido: se admiten con los mismos límites que iNES (ADR-007) y Kirby's Adventure se abre en la app desde su archivo original.
3. **N64: la resolución automática puede bajar sin motivo.** En una de las sesiones con Super Mario 64 pasó a ×1 para las siguientes, con el núcleo en 7 ms de media. La causa probable son tres parones de 200 ms al empezar, que `FramePacer` cuenta sin mirar lo que tarda el núcleo. Corregido: con un núcleo rápido hacen falta el doble de parones, y las bajadas ya anotadas se olvidan una vez (ADR-023). Tres sesiones seguidas de Super Mario 64 mantienen el ×2.

## Sin probar

Sonido escuchado por una persona, mando físico, móvil y guardado desde el menú de cada juego.
