# ADR-006 — Entrada NES P1 y laboratorio de controles

Estado: aceptado para el incremento de entrada, 2026-10-31. No selecciona núcleo NES ni cierra H1.

## Decisión

Normalizar teclado/mando en `packages/input` sin conocer la ABI del futuro núcleo. El consumidor actual es un laboratorio plegable; se monta solo al abrirlo y elimina sondeo/listeners al cerrarlo. Las ocho acciones NES, el layout standard y los bindings manuales son datos tipados y validados.

El foco delimita la entrada de juego: los controles de la interfaz conservan su navegación normal. Pérdida de foco, visibilidad o mando neutraliza la entrada; reactivar exige soltar controles. Un índice de mando no es identidad. Leer explícitamente las propiedades de Gamepad, que pueden ser getters heredados y no enumerables.

Perfiles pequeños y versionados en localStorage, con validación al recuperar, aplicación explícita y borrado. Se guarda únicamente la asignación, sin telemetría. Esto no es almacenamiento de partidas y no modifica ADR-003. El ID del mando se usa localmente como pista del perfil, nunca como identidad fiable. Zona muerta ajustable solo durante la sesión; persistirla queda pendiente.

## Alternativas y límites

Aplicación automática de perfiles descartada por reutilización de índices y variación de layouts. Capturar el teclado globalmente descartado porque interferiría con la UI. No añadir un proveedor de almacenamiento ni librería de input sin necesidad de este consumidor.

La sesión de emulación incorporará neutralización, pausa y limpieza al integrar el núcleo aceptado. Este laboratorio no demuestra input del emulador, navegación general con mando ni compatibilidad física. Solo P1; no rumble.

## Evidencia

[H1-B entrada](../compatibility/H1-B-INPUT.md), tests unitarios de input y E2E de foco, hot-plug simulado, remapeo/perfil y denegación de Gamepad API. Hardware real pendiente según [plan QA](../research/GAMEPAD_BROWSER_QA.md).

## Revisión: descubrimiento y teclado

El primer mando expuesto se selecciona automáticamente, respetando la elección explícita de Solo teclado. Se escucha conexión y se mantiene sondeo. La exposición depende del navegador; no se promete detección USB anterior al gesto requerido por Firefox.

Se añade perfil local versionado de teclado con las ocho acciones, captura por tecla física, validación de colisiones, etiquetas visibles y restauración. Tab/Escape quedan reservados para navegación/cancelación. No cambia la política de perfiles de mando: su aplicación sigue siendo explícita.

## Revisión: utilidad del jugador

El panel de entrada pasa a `ControlsPanel.svelte` y a una pantalla propia `#controles`, accesible antes de jugar. El laboratorio plegable conserva únicamente diagnóstico técnico. El panel se monta al entrar y se desmonta al salir; navegación y foco pertenecen al shell, normalización a `packages/input`. No añadir un router externo para dos destinos locales. La integración durante una partida requiere pausa/neutralización del runtime cuando exista el núcleo.

## Revisión: L y R (2026-11-01, H2-GBA)

Las acciones pasan a ser diez: se añaden `l` y `r` para Game Boy Advance, con I/O en teclado y LB/RB (botones estándar 4 y 5) en mando. Es una lista común: cada adaptador mapea solo las que existen en su consola, así que NES y Game Boy las ignoran. No se crean perfiles por sistema mientras no haya consolas con botones incompatibles. Los perfiles guardados sin L/R se migran sin perder asignaciones: se usa la tecla o el botón por defecto si está libre, y si no, el primero libre. Si un mando no tiene botones libres, su perfil manual pide asignarse de nuevo.

## Revisión: la interfaz con mando (2026-11-03, H1.5)

El mando también maneja las pantallas de Cartivo. La lógica pura (`packages/input/src/ui-navigation.ts`) convierte cada fotograma en intenciones (direcciones con repetición, A y B solo al pulsar) y elige el control más cercano por centros, penalizando la deriva lateral y sin dar la vuelta. La integración (`apps/web/src/pad-navigation.svelte.ts`) mueve el foco real, pulsa con A y traduce B a Escape, de modo que cada panel conserva un único camino de cierre; si nadie atiende Escape, pulsa el control marcado `data-pad-back`. Quien lee el mando para otra cosa lo reserva (`claimPadWhile`, que lo devuelve solo al terminar o desmontarse): el reproductor mientras corre y Controles durante la prueba o la asignación. Al devolverlo se absorben los botones aún pulsados.

La pausa con mando es **Select+Start** a la vez (`isPauseGesture`), leída a través del perfil del jugador (respeta remapeos y vale también con teclado). Un juego que use esa combinación la verá como pausa: es el gesto habitual de los frontends y Home no siempre llega al navegador. El mismo gesto sale de la prueba de Controles, para que el mando solo no quede atrapado. Solo se navega con mandos `standard`; uno sin distribución conocida sigue funcionando en el juego tras asignarlo.

El laboratorio de diagnóstico de H0 citado en la revisión «utilidad del jugador» se retiró: no quedaba diagnóstico que conservar.

## Revisión: modo consola (2026-11-03)

Tras la QA del titular con un mando real, la interfaz se separa en dos presentaciones sin tocar núcleos ni protocolo. `apps/web/src/input-mode.svelte.ts` guarda la preferencia (`cartivo:ui:mode:v1`: `auto`, `pointer` o `pad`; desconocida o sin almacenamiento, `auto`) y el último dispositivo usado; la resolución es pura (`parseUiPreference`, `resolveUiMode` en `ui-navigation.ts`). La raíz recibe `data-ui` (presentación) y `data-input` (anillo de foco del dispositivo real), que son cosas distintas: con «Teclado y ratón» fijado, el mando sigue navegando con su anillo. Pausar con Select+Start teniendo un mando conectado cuenta como usarlo, así que abre directamente el menú de pausa; sin mando conectado, la interfaz automática vuelve a «Teclado y ratón».

El menú de pausa (`PauseMenu.svelte`) es un `<dialog>` modal: el resto queda inerte, la navegación con mando busca solo dentro de `dialog:modal` y Escape o B (Escape sintético, que no dispara `cancel`) reanudan. Se descartó un shell separado tipo «Big Picture»: duplicaría pantallas y estado.

## Revisión: actividad durante la partida (2026-11-06)

La observación de actividad (`PadActivity`) sigue funcionando aunque el juego reserve la navegación. Una pulsación nueva o un eje que supera la zona muerta cambia el último dispositivo; mantenerlo pulsado no recupera el modo tras usar teclado o ratón. La reserva sigue impidiendo que el juego pulse menús. Controles reserva el mando con `switchesInterface: false`: mientras se prueba o se asigna, usarlo no cambia la presentación (la pantalla que se configura no cambia bajo el jugador; en WebKit, el cambio interfería con la asignación de teclas). Al desconectar el mando estándar se recupera la presentación de teclado, respetando cualquier preferencia fija. Aceptar y ajustar controles comprueba que pertenezcan a los candidatos visibles del diálogo actual.

## Revisión: sticks analógicos (2026-11-07)

- **Modelo:** `packages/input/src/analog.ts` añade `Analog` (stick izquierdo y derecho) junto al `InputState` digital. Cada eje va de −1 a 1, con x a la derecha e y hacia abajo, como la Gamepad API y libretro.
- **Lectura:** solo en mandos con mapeo estándar (ejes 0–1 izquierdo, 2–3 derecho), con zona muerta radial de 0,18 que reescala desde su borde y recorta al círculo unidad. Con mapeo desconocido, sin mando, antes de soltar los controles o con el mando perdido, los sticks van centrados. El teclado no tiene sticks.
- **Viaje:**
  - `advance` lleva `analog` opcional y validado (falta = centrado, para clientes anteriores);
  - el contrato añade `analog?()`;
  - el Worker centra los sticks fuera de `advance`;
  - `wasm-host` los pasa a 16 bits solo si el puente exporta `cartivo_set_analog`.
- **El stick izquierdo sigue moviendo también la cruceta**, como antes: los juegos digitales lo necesitan y los analógicos lo ignoran o lo tratan igual.
- **Primer consumidor:** el DualShock de PS1 (ADR-015). El laboratorio N64 reutiliza la misma normalización.

## Revisión: botones frontales por posición (2026-12-04)

- **Problema:** el perfil estándar ponía la acción A en el botón inferior (0) y B en el derecho (1), como los nombres de Xbox. Pero las etiquetas de cada consola (`systems.ts`) suponen la disposición por posición del RetroPad: abajo B (Cruz, N64 A, Mega Drive B), a la derecha A (Círculo, Mega Drive C), a la izquierda Y y arriba X. Con un mando de PlayStation, ✕ daba Círculo. El panel «Controles» de la pausa lo hizo visible.
- **Decisión (titular):** `standard` pasa a sur = B y este = A; oeste = Y y norte = X no cambian. La interfaz sigue confirmando con el botón inferior (`ui-navigation.ts` lee índices propios). Los perfiles personalizados guardados no cambian. El teclado tampoco (L = A, K = B).
- **Consecuencia:** en NES, Game Boy y GBA, A queda en el botón derecho y B en el inferior, como en el mando original y en RetroArch. Pruebas: `tests/input.test.ts` («the standard pad goes by position»), `tests/capture.test.ts` y las E2E de `pause-controls.spec.ts` y `input.spec.ts`.

## Revisión: conexión, compatibilidad y asignación (2026-12-20)

- **Compatibilidad:** `padSupport` (`packages/input/src/pad-choice.ts`) da tres estados: listo (distribución estándar o asignada), falta asignar, y no compatible (menos controles que los seis imprescindibles: cruceta, A y B). `choosePad` es la única regla de qué mando juega, para la partida, los menús y Controles.
- **Avisos:** `pads.svelte.ts` compara la lista al conectar y desconectar; `PadNotice.svelte` lo cuenta en la página, sobre el juego (también a pantalla completa) o en la pausa.
- **En plena partida:** un mando nuevo entra sin parar el juego; la pulsación que lo revela no llega al juego. Si el que juega se va, la partida se pausa y dice por qué. Al volver se le reconoce por su identificador aunque cambie de posición; si no vuelve, Reanudar usa otro mando o el teclado.
- **Se sustituye la aplicación explícita:** una asignación guardada se aplica sola al mando con el mismo identificador y número de botones y ejes. Pedirla en cada visita hacía parecer roto un mando ya configurado.
- **Mandos genéricos:** la asignación compara con el mando en reposo (gatillos que descansan en un extremo) y admite la cruceta en un solo eje (`kind: "hat"`). Los botones que el mando no tiene se saltan (`null`), salvo los seis imprescindibles. Límite: una cruceta de un eje que marque 0 hasta que se toca no se reconoce como tal hasta moverla y empezar de nuevo.
- **Cambiar un solo botón** intercambia los dos si estaba ocupado. El stick izquierdo sigue haciendo de cruceta salvo que se asigne a otra cosa.
- **Límites:** los sticks analógicos solo se leen en mandos estándar. QA con mandos físicos pendiente: las pruebas usan mandos sintéticos.
