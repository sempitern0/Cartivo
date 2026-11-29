# ADR-024 — Interfaz «el juego primero» y sonidos de interfaz

Estado: aceptado. Fecha: 2026-11-28. Decisión del titular: orientar Cartivo a la sencillez de Netflix, con menos botones y menos texto; perfiles primero; paleta actual con degradados sutiles y el color de cada consola; sonidos de interfaz con assets gratuitos. Diseño: [spec](../superpowers/specs/2026-11-28-interfaz-juego-primero-design.md).

## Contexto

Cartivo se presentaba como un panel técnico: rejilla de consolas como inicio, dos barras de botones en el reproductor (Gráficos, Partidas, Cargar ROM, Salir; Pausar, Select, Start, Reiniciar, sonido, Focus, pantalla completa), un pie de estado del mando, una pausa distinta para teclado y para mando (ADR-006) y bastante texto de apoyo. Para jugar había que pensar en la consola antes que en el juego.

## Decisión

1. **El inicio son los juegos.** Un destacado con el último juego jugado (Continuar y Partidas) y filas: «Seguir jugando» y una por consola (`home-view.ts`). La rejilla de consolas desaparece; la consola es una propiedad del juego. Revisa la presentación de ADR-012 y ADR-018; sus reglas de biblioteca y reanudación (`chooseResume`) no cambian.
2. **Añadir no añade pasos.** «Añadir» abre el selector del sistema; un diálogo solo aparece si hace falta algo más: elegir consola cuando el archivo vale para dos (`gameCandidates`: `.iso`/`.chd` de hasta 900 MiB, PlayStation o PS2), pistas que faltan o un archivo en espera.
3. **Jugando, solo el juego.** El reproductor ocupa la ventana, sobre negro. El único control sobre el juego es «Pausar juego», que aparece al mover el ratón. F alterna la pantalla completa; desaparecen el modo Focus y «Cargar ROM» (se sale y se elige otro juego).
4. **Una sola pausa** para ratón, teclado y mando: Reanudar, Guardar partida, Cargar partida, Opciones y Salir, en un diálogo modal al lado del juego. Opciones reúne lo que estaba en las barras (sonido, pantalla y resolución, disco, controles, pantalla completa, Select y Start en pantalla, reinicio, copias de batería, núcleo y rendimiento). Sustituye a la pausa de mando de ADR-006.
5. **Una sola interfaz**, pensada primero para el mando. El modo mando (ADR-006) solo cambia la presentación: foco siempre visible, leyenda según la pantalla y sin Añadir ni Buscar. Las flechas del teclado recorren la pantalla como la cruceta; Y abre las Partidas del juego enfocado.
6. **Color:** la paleta de Cartivo, fondo casi plano y un único brillo del acento al 8–10 %; acento por consola (`accent.ts`) en tarjetas, destacado y pausa.
7. **Sonidos de interfaz:** siete clics CC0 de «Interface Sounds» de Kenney (`apps/web/public/sounds/`, precacheados) con Web Audio. Nunca mientras el juego corre ni para el ratón (salvo error y arranque); se apagan en Ajustes › Sonido. Reglas en `packages/media/src/ui-sound-gate.ts`.

## Alternativas descartadas

- **Dos interfaces (ratón y mando):** dos sitios donde mantener cada cambio y saltos al alternar.
- **Una interfaz nueva en paralelo con un interruptor:** lógica duplicada durante semanas y andamiaje sin consumidor.
- **Carátulas descargadas:** nada sale del dispositivo; sería otra decisión y otro ADR.
- **Color de ambiente sacado de la captura:** descartado por el titular por ahora.
- **Sonidos importados con `?url`:** Vite incrusta los menores de 4 KB como `data:`, que la CSP de ADR-021 no deja leer.

## Límites

- **El mando no es un gesto del usuario para el navegador:** no abre el selector de archivos, no pide pantalla completa y no arranca el audio. Con solo el mando, los sonidos esperan a la primera tecla o clic de la visita.
- Sin carátulas: un juego sin jugar se muestra con el tinte de su consola y su nombre.
- La QA real del titular (mando físico, sonidos al oído, pantalla completa, PWA instalada) sigue pendiente; la CI usa un mando sintético y navegadores sin sonido.

## Evidencia

- Unitarias: `tests/home-view.test.ts`, `tests/ui-sound.test.ts`, `tests/systems.test.ts` (`gameCandidates`), `tests/ui-navigation.test.ts` (Y).
- E2E reescritas para el inicio, la pausa única y Opciones en las seis tandas (Chromium, Firefox y WebKit, dev y preview), PR #42.
