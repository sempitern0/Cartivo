# Interfaz «el juego primero» — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sustituir la presentación de Cartivo (rejilla de consolas, barras del reproductor, pausa doble) por una interfaz centrada en el juego, de estilo Netflix, válida para ratón, teclado y mando, con sonidos de interfaz.

**Architecture:** Se conserva toda la lógica (perfiles, biblioteca, Partidas, Worker, `pad-navigation`, pantalla completa) y se cambian los componentes de presentación por fases. La lógica nueva con decisiones (destacado y filas, consola ambigua, reglas de sonido) va en módulos TS puros con pruebas unitarias; los componentes Svelte solo pintan y llaman.

**Tech Stack:** Svelte 5 (runas), TypeScript estricto, Bits UI (ADR-019), transiciones de Svelte, Web Audio API, `node:test`, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-28-interfaz-juego-primero-design.md` (aprobado por el titular el 2026-11-28). Maqueta: https://claude.ai/artifact/BBDmkDPDTnYKcPr8iL2fs4.

## Global Constraints

- Paleta de `apps/web/src/theme.css`: `--bg #111218`, `--surface #1b1d26`, `--blue #619de5`, `--teal #40c2ae`, `--coral #ed5871`, `--gold #e9c45e`, violeta de discos `--profile-4 #a98be8`. Acento por consola: `accentOf()` de `apps/web/src/accent.ts`.
- Degradados: solo un brillo radial del acento al 8–10 % de opacidad; tarjetas sin captura: acento al 20 % sobre `--surface`. Jugando: negro puro, sin marco ni brillo.
- Accesibilidad: foco visible (anillo `--focus` 2 px), contraste AA, objetivos ≥ 44 px, nombre accesible en cada control de icono, `prefers-reduced-motion` apaga crecimientos y transiciones.
- Una sola interfaz; el modo mando (`ui.current === "pad"`) solo cambia: foco siempre visible con la tarjeta enfocada al 106–108 %, leyenda inferior, sin «Añadir» ni «Buscar».
- Ninguna capacidad actual se pierde (lista en spec §6, «Opciones»).
- Sin dependencias nuevas. Sin cambios en `packages/runtime/src/protocol.ts`, Worker, núcleos ni formatos de almacenamiento.
- Textos en español de España, sin mayúsculas decorativas ni espaciado de letras.
- Verificación local disponible: `node --experimental-strip-types --test tests/*.test.ts` y `prettier --check "packages/*/src/*.ts" "tests/*.ts"`. `svelte-check`, `build` y E2E solo en la CI (Foundation CI): cada tarea termina con push y CI en verde.
- `LICENSES.md` se modifica solo en la tarea 6, para los sonidos CC0 (incluido en el diseño aprobado).

## Review Focus

1. **Biblioteca vacía con mando:** el inicio debe mostrar «Añade tu primer juego con el teclado o el ratón» sin ningún control inalcanzable → E2E en la tarea 3.
2. **`.iso` de 600 MB soltada en el inicio:** debe preguntar PlayStation o PS2, no abrirse como PlayStation en silencio → unitaria de `gameCandidates` y E2E de soltar archivo en la tarea 3.
3. **Pausa abierta mientras falla el guardado de salida:** «Salir» no puede cerrar la sesión si el guardado no se confirmó (hoy «Guardar y salir») → E2E en `faults.spec.ts` reescrita en la tarea 4.
4. **Mantener la cruceta pulsada en una fila larga:** un sonido de «mover» como mucho cada 40 ms y el foco nunca se sale de la fila por el lado → unitaria de `UiSoundGate` en la tarea 6 y E2E de navegación en la tarea 3.
5. **Juego que arranca con «Continuar» pero su partida es de otro núcleo:** la etiqueta debe ser «Jugar» (regla de `chooseResume`) y no fallar al cargar → unitaria de `featuredGame` en la tarea 3.

---

### Task 1: Base visual y «¿Quién juega?»

**Files:**
- Modify: `apps/web/src/theme.css` (fondo de `body`, tokens nuevos), `apps/web/src/ProfilePicker.svelte` (presentación)
- Create: `apps/web/src/GameTile.svelte`
- Modify: `tests/e2e/profiles.spec.ts` (solo si cambian nombres accesibles)

**Interfaces:**
- Produces: tokens CSS `--disc: var(--profile-4)`, `--glow-opacity: .09`, clase global `.glow` (brillo radial del acento en `var(--accent)` con `color-mix(in srgb, var(--accent) 9%, transparent)`).
- Produces: `GameTile.svelte` con props `{ name: string; system: SystemInfo; preview?: Uint8ClampedArray; shape: "landscape" | "portrait"; label: string; launch: string; onplay: () => void }`. Renderiza un único `<button>` con `aria-label={label}`, `data-launch={launch}`, miniatura (`SnapshotThumb fill`) o relleno con el acento al 20 %, y el nombre. Al enfocar o pasar: borde blanco 3 px y escala 1.07 (sin escala con `prefers-reduced-motion`).

- [ ] **Step 1:** En `theme.css`, sustituir el degradado de `body` (`#1d2d4a`/`#14192a`) por `radial-gradient(ellipse 70% 45% at 50% -12%, color-mix(in srgb, var(--blue) 9%, transparent), transparent 70%), var(--bg)` y añadir los tokens y `.glow`.
- [ ] **Step 2:** `ProfilePicker.svelte`: avatares de 168 px con radio 24 px, nombre debajo, el último perfil enfocado con anillo doble (fondo + `--text`), «Añadir» discontinuo y «Gestionar perfiles» como botón pastilla debajo; mismos nombres accesibles y mismo flujo de crear, editar y borrar.
- [ ] **Step 3:** Crear `GameTile.svelte` (sin consumidor aún: la tarea 3 lo usa en el mismo push).
- [ ] **Step 4:** `prettier --check "packages/*/src/*.ts" "tests/*.ts"` → sin avisos nuevos; unitarias → todas pasan.
- [ ] **Step 5:** Commit `feat(ui): base visual sutil y «¿Quién juega?» renovado` (sin push: se sube con la tarea 3, que da consumidor a `GameTile`).

### Task 2: Consolas candidatas para un archivo

**Files:**
- Modify: `packages/runtime/src/systems.ts`
- Test: `tests/systems.test.ts`

**Interfaces:**
- Produces: `export function gameCandidates<F extends { name: string; size: number }>(files: readonly F[]): GameFiles<F>[]` — todas las consolas que aceptarían los archivos con las reglas de `gameForFiles` sin preferencia (`.bin` de cartucho, `maxDiscBytes`), en el orden en que `gameForFiles` las probaría. `gameForFiles(files)` sin preferencia pasa a ser `gameCandidates(files)[0]` (mismo resultado que hoy).

- [ ] **Step 1: Write the failing tests** en `tests/systems.test.ts`:

```ts
test("an .iso up to 900 MiB may be PlayStation or PS2", () => {
  const iso = { name: "juego.iso", size: 600 * 1024 * 1024 };
  assert.deepEqual(gameCandidates([iso]).map((g) => g.system.id), ["ps1", "ps2"]);
});
test("a DVD-sized .iso is only PS2", () => {
  const iso = { name: "juego.iso", size: 4 * 1024 ** 3 };
  assert.deepEqual(gameCandidates([iso]).map((g) => g.system.id), ["ps2"]);
});
test("a cartridge-sized .bin is only Mega Drive; a .cue only PlayStation", () => {
  assert.deepEqual(gameCandidates([{ name: "s.bin", size: 2 << 20 }]).map((g) => g.system.id), ["md"]);
  assert.deepEqual(gameCandidates([{ name: "d.cue", size: 200 }, { name: "d.bin", size: 300 << 20 }]).map((g) => g.system.id), ["ps1"]);
});
test("gameForFiles without a preference is the first candidate", () => {
  const iso = { name: "juego.iso", size: 600 * 1024 * 1024 };
  assert.equal(gameForFiles([iso])?.system.id, gameCandidates([iso])[0].system.id);
});
test("an unknown file has no candidates", () => {
  assert.deepEqual(gameCandidates([{ name: "notas.txt", size: 10 }]), []);
});
```

(Usar los ids reales de `systems.ts` si difieren de `ps1`/`ps2`/`md`.)
- [ ] **Step 2:** `node --experimental-strip-types --test tests/systems.test.ts` → FAIL (`gameCandidates` no existe).
- [ ] **Step 3:** Implementar `gameCandidates` (una entrada por consola, la primera extensión que encaje) y reescribir la rama sin preferencia de `gameForFiles` sobre ella.
- [ ] **Step 4:** Mismas pruebas → PASS; suite completa → PASS.
- [ ] **Step 5:** Commit `feat(runtime): consolas candidatas para un archivo ambiguo`.

### Task 3: Inicio con destacado y filas, añadir juego

**Files:**
- Create: `apps/web/src/home-view.ts`, `apps/web/src/HomePage.svelte`, `apps/web/src/AddGameDialog.svelte`
- Modify: `apps/web/src/App.svelte` (cabecera, rama de inicio, apertura de archivos), `apps/web/src/Player.svelte` (prop `openSaves`), `apps/web/src/PadHints.svelte` (leyenda por pantalla), `apps/web/src/pad-navigation.svelte.ts` (flechas del teclado)
- Delete: `apps/web/src/ConsoleCard.svelte`, `apps/web/src/RecentGames.svelte`, `apps/web/src/ContinueCard.svelte`, `apps/web/src/ConsoleIcon.svelte` y `console-art.ts` si quedan sin consumidor
- Test: `tests/home-view.test.ts`; E2E: `tests/e2e/play.ts` (`startDemo`), `library.spec.ts`, `ui.spec.ts`, `pad-navigation.spec.ts`, más los specs que buscan tarjetas de consola (`getByRole("article", …)`)

**Interfaces:**
- Consumes: `gameCandidates` (tarea 2), `GameTile` y `.glow` (tarea 1), `chooseResume`/`playLabel` de `library-view.ts`.
- Produces (`home-view.ts`):
  - `featuredGame(games: GameCard[]): { entry: GameCard; system: SystemInfo } | undefined` — el visible (`!hidden`) con mayor `lastPlayedAt > 0` cuya consola existe.
  - `homeRows(games: GameCard[]): { id: string; title: string; experimental: boolean; shape: "landscape" | "portrait"; items: { entry: GameCard; system: SystemInfo }[] }[]` — primero `"recent"` («Seguir jugando», jugados, sin el destacado, máx. 10, apaisada), luego una fila por consola con juegos visibles en el orden de `availableSystems()` (título `system.name`, `experimental` de `system.experimental`, retrato, orden por `lastPlayedAt` desc y después nombre).
- Produces (`Player.svelte`): prop opcional `openSaves?: boolean` — tras arrancar, pausa y abre Partidas.
- Produces (`pad-navigation.svelte.ts`): las flechas del teclado mueven el foco con la misma regla espacial que la cruceta cuando el foco no está en `input`, `select`, `textarea`, `[role=slider]`, `[role=tablist] *` ni `[role=radiogroup] *`, y no hay juego corriendo; export `onPadMove(listener: (kind: "move" | "accept" | "back") => void): () => void` para la tarea 6.

- [ ] **Step 1: Write the failing tests** `tests/home-view.test.ts`:

```ts
test("the featured game is the most recently played visible one", …) // hidden y lastPlayedAt 0 se saltan
test("no featured game when nothing was played", …)               // → undefined
test("rows: recent without the featured game, then one per console in system order", …)
test("a console row lists its games by last played, then by name", …)
test("PS2's row is marked experimental", …)
test("a game whose resume state is from another core is labelled Jugar", () => {
  // GameCard con resume undefined y stateUnavailable true → playLabel(entry) === "Jugar"
});
```
- [ ] **Step 2:** Ejecutar → FAIL (módulo inexistente).
- [ ] **Step 3:** Implementar `home-view.ts` con esas firmas.
- [ ] **Step 4:** Ejecutar → PASS.
- [ ] **Step 5:** `HomePage.svelte`, con props `{ games: GameCard[]; loading: boolean; padMode: boolean; oncontinue(entry, system): void; onsaves(entry, system): void; onadd(system?: SystemInfo): void }`:
  - destacado según la maqueta: `SnapshotThumb` a la derecha con degradado hacia `--bg`, `.glow` del acento, consola · `when()`, título y botones **Continuar/Jugar** (`playLabel`, `data-launch="continue-<hash>"`) y **Partidas**;
  - filas con `GameTile` y un «Añadir» final (oculto en modo mando);
  - con biblioteca vacía, solo «Añade tu primer juego» (en modo mando, el texto con teclado o ratón).
- [ ] **Step 6:** `AddGameDialog.svelte` (Bits UI `Dialog`), con props `{ state: { kind: "ambiguous"; files: File[]; options: SystemInfo[] } | { kind: "missing"; file: string; tracks: string[] } | { kind: "pending"; file: string }; onchoose(system: SystemInfo): void; onpicktracks(): void; onplay(): void; onclose(): void }`. Textos: «¿Para qué consola es?» con el nombre y tamaño (`megabytes()`), «Faltan archivos de {disco}» + **Elegir archivos**, «Jugar {archivo}» + «Descartar».
- [ ] **Step 7:** `App.svelte`:
  - cabecera: logo, «Inicio», «Juegos», Buscar (lleva a `#juegos` y enfoca su búsqueda), Añadir (abre el selector con todas las extensiones), Ajustes, avatar del perfil (`switchProfile`) e «Instalar app» condicional;
  - `openFiles`: si no hay preferencia y `gameCandidates` da más de una, abre el diálogo en estado `ambiguous`;
  - `incomplete` y `pending` se muestran en el diálogo en lugar de en la tarjeta;
  - «Partidas» del destacado arranca con `openSaves`;
  - el título accesible del inicio pasa a «Inicio»;
  - se retiran la rejilla, `RecentGames` y los componentes que queden sin consumidor.
- [ ] **Step 8:** Leyenda de `PadHints` por pantalla. En el inicio: «A Jugar · Y Partidas · B Perfiles»; Y sobre una tarjeta llama a `onsaves`. Mientras se juega, no hay leyenda.
- [ ] **Step 9:** E2E:
  - `startDemo(page, console)` pasa a fijar `location.hash = "#demo/<id>"` con un mapa nombre → id, sin buscar tarjetas;
  - reescribir las aserciones de tarjetas de consola y añadir: destacado tras jugar una demo; filas por consola; soltar una `.iso` pequeña sintética abre «¿Para qué consola es?»; biblioteca vacía con mando sintético; flechas del teclado recorren una fila.
- [ ] **Step 10:** Unitarias y Prettier → PASS. Commit `feat(ui): inicio con el juego primero y añadir juego`, push y Foundation CI → verde (repetir hasta verde corrigiendo solo lo de esta tarea).

### Task 4: Jugando y pausa única

**Files:**
- Create: `apps/web/src/GamePause.svelte`, `apps/web/src/PauseOptions.svelte`, `apps/web/src/GameHint.svelte`
- Modify: `apps/web/src/Player.svelte`, `apps/web/src/GameStage.svelte` (fondo negro, sin marco), `apps/web/src/SavePanel.svelte` y `GraphicsPanel.svelte` (estilo de subpanel de la pausa)
- Delete: `PlayerToolbar.svelte`, `PlayerActions.svelte`, `DeviceStatus.svelte`, `PauseMenu.svelte`, `FullscreenPause.svelte` (lo que quede sin consumidor)
- Test: E2E `nes.spec.ts`, `saves.spec.ts`, `faults.spec.ts`, `pad-navigation.spec.ts`, `gb.spec.ts`, `gba.spec.ts`, `snes.spec.ts`, `sega.spec.ts`, `ps1.spec.ts`, `n64.spec.ts`, `ps2.spec.ts`, `storage.spec.ts`, `subpath.spec.ts`, `ui.spec.ts`

**Interfaces:**
- `GamePause.svelte`: `<dialog>` modal con props `{ title: string; system: SystemInfo; busy: boolean; savesAvailable: boolean; exitLabel: "Salir"; onresume; onsave; onloadsaves; onoptions; onexit }`. Botones en este orden y con estos nombres accesibles: «Reanudar», «Guardar partida», «Cargar partida», «Opciones», «Salir». Foco inicial en «Reanudar» en cuanto `!busy`; Esc/B reanudan; halo `.glow` con `accentOf(system)`.
- `PauseOptions.svelte`: subpanel con «Volver», más:
  - Pantalla y resolución (`DisplayOptions` embebido);
  - Sonido (silenciar y volumen, de `GameSound`);
  - Cambiar disco (si `discs`);
  - Controles (`location.hash = "#controles"`);
  - Pantalla completa (si `fullscreenAvailable`);
  - Botones Select y Start (`tapControl`);
  - Reiniciar consola;
  - Copias de partida (`BackupPanel`, si `battery`);
  - Acerca del núcleo (`AboutCore`, `PerformanceDetails`).
- `GameHint.svelte`: aviso inicial, «Esc para pausar» o, en modo mando, «Select + Start para pausar»; desaparece a los 4 s o al primer pause.
- `Player.svelte`:
  - una sola pausa para todas las entradas (`pauseMenu` deja de depender de `ui.current`);
  - F alterna la pantalla completa y se elimina `focusMode`;
  - el botón «Pausa» flotante aparece con `pointermove` sobre el juego y se oculta a los 2 s;
  - los avisos («Partida guardada», «Velocidad N %») van a una esquina;
  - se mantienen `ResumeOffer`, `LoadingSplash`, «Activar sonido» cuando el audio está bloqueado y el botón «Cerrar descartando los cambios sin guardar»;
  - «Cargar ROM» desaparece y con él `onreplace`, salvo para el archivo abierto desde el sistema operativo (`launchQueue`), que pasa al diálogo de archivo en espera de la tarea 3.

- [ ] **Step 1:** Montar `GamePause` y `PauseOptions` en `Player.svelte` y retirar barra, acciones, pie de estado y modo Focus.
- [ ] **Step 2:** Reescribir las E2E del reproductor con los nombres nuevos. Comprobar en `faults.spec.ts` que «Salir» con el guardado fallido deja la sesión abierta y muestra el motivo (Review Focus 3).
- [ ] **Step 3:** Unitarias y Prettier → PASS. Commit `feat(ui): jugando sin interfaz y una sola pausa`, push y CI → verde.

### Task 5: Juegos y Ajustes

**Files:**
- Modify: `apps/web/src/LibraryPage.svelte` (tarjetas con `GameTile` apaisado más el menú «⋯» existente; retirar el interruptor «Recordar juegos nuevos» y la nota de privacidad), `apps/web/src/SettingsPage.svelte` (textos de una línea; en Almacenamiento: el interruptor «Recordar juegos nuevos en este dispositivo», con la misma clave de almacenamiento, y la nota de privacidad)
- Test: E2E `library.spec.ts`, `storage.spec.ts`, `ui.spec.ts`

- [ ] **Step 1:** Restilar «Juegos» con `GameTile` sin perder ninguna capacidad: búsqueda, chips, orden, «⋯» con sus tres acciones, «Ocultos para ti» y el espacio ocupado.
- [ ] **Step 2:** Recortar los textos de Ajustes a una línea por bloque y mover el interruptor.
- [ ] **Step 3:** E2E, unitarias y Prettier → PASS. Commit `feat(ui): Juegos y Ajustes con menos texto`, push y CI → verde.

### Task 6: Sonidos de interfaz

**Files:**
- Create: `apps/web/src/ui-sound.ts`, `apps/web/src/assets/sounds/{move,select,back,open,close,error,start}.wav`, `apps/web/public/licenses/kenney-interface-sounds-CC0.txt`
- Modify: `apps/web/src/sound.svelte.ts` (preferencia `ui`), `apps/web/src/SettingsPage.svelte` (Sonido: interruptor), `apps/web/src/App.svelte` (arranque), `apps/web/src/GamePause.svelte` (abrir y cerrar), `apps/web/src/Player.svelte` (sonido «start» al cargar, silencio al correr), `LICENSES.md`
- Test: `tests/ui-sound.test.ts`

**Interfaces:**
- Consumes: `onPadMove` (tarea 3), `ui` de `input-mode.svelte.ts`, volumen general `readSound()`.
- Produces (`ui-sound.ts`):
  - `type UiCue = "move" | "select" | "back" | "open" | "close" | "error" | "start"`;
  - `class UiSoundGate { constructor(options?: { moveGapMs?: number /* 40 */ }); allow(cue: UiCue, now: number, state: { enabled: boolean; gameRunning: boolean; device: "pad" | "keyboard" | "pointer" }): boolean }`. Regla: nunca si `!enabled` o `gameRunning`; nunca con `device === "pointer"`, salvo `"start"` y `"error"`; `"move"` como mucho uno cada `moveGapMs`;
  - `playUiCue(cue: UiCue): void`, que decodifica una vez y reproduce con `AudioBufferSourceNode` a ganancia 0,35 × volumen general (0 si está silenciado), en un `AudioContext` propio que se reanuda en el primer `keydown` o `pointerdown` de confianza;
  - `startUiSound(): () => void`, que se llama una vez desde `App.svelte`.
- Preferencia: `cartivo:sound:ui:v1` = `"on"` (por defecto) u `"off"`.

- [ ] **Step 1: Write the failing tests** `tests/ui-sound.test.ts`:

```ts
const on = { enabled: true, gameRunning: false, device: "pad" as const };
test("no cue while a game runs or when switched off", () => {
  const gate = new UiSoundGate();
  assert.equal(gate.allow("select", 0, { ...on, gameRunning: true }), false);
  assert.equal(gate.allow("select", 0, { ...on, enabled: false }), false);
});
test("pointer use is silent except start and error", () => {
  const gate = new UiSoundGate();
  const pointer = { ...on, device: "pointer" as const };
  assert.equal(gate.allow("select", 0, pointer), false);
  assert.equal(gate.allow("start", 0, pointer), true);
  assert.equal(gate.allow("error", 0, pointer), true);
});
test("a held D-pad moves sound at most every 40 ms", () => {
  const gate = new UiSoundGate();
  assert.equal(gate.allow("move", 0, on), true);
  assert.equal(gate.allow("move", 20, on), false);
  assert.equal(gate.allow("move", 40, on), true);
  assert.equal(gate.allow("select", 41, on), true, "other cues are not throttled");
});
```
- [ ] **Step 2:** Ejecutar → FAIL.
- [ ] **Step 3:** Implementar `UiSoundGate`, `playUiCue` y `startUiSound`. Copiar los WAV desde el clon de `Calinou/kenney-interface-sounds` (commit `4596a49`, carpeta `addons/kenney_interface_sounds/`), sin modificarlos, como `move` ← `tick_002.wav`, `select` ← `select_001.wav`, `back` ← `back_001.wav`, `open` ← `open_001.wav`, `close` ← `close_001.wav`, `error` ← `error_004.wav`, `start` ← `confirmation_001.wav`. Importarlos con `?url` para que el service worker los precachee.
- [ ] **Step 4:** Enganches:
  - `onPadMove` → «move», «select», «back»;
  - `GamePause` al abrirse → «open», y al reanudar → «close»;
  - cada aviso `role="alert"` nuevo → «error»;
  - arranque del juego desde el inicio → «start».
  
  Añadir el interruptor «Sonidos de la interfaz» en Ajustes › Sonido.
- [ ] **Step 5:** `LICENSES.md`: fila de Kenney «Interface Sounds» 1.0, CC0, con su procedencia (kenney.nl, espejo y commit) y la lista de archivos. Copiar su `LICENSE.txt` a `apps/web/public/licenses/`.
- [ ] **Step 6:** Unitarias y Prettier → PASS. Añadir una E2E que compruebe que el interruptor se recuerda tras recargar. Commit `feat(ui): sonidos de interfaz (Kenney, CC0)`, push y CI → verde.

### Task 7: Documentación, revisión y PR

**Files:**
- Modify: `docs/DESIGN.md` (pantallas, comportamiento y sonido reescritos según el resultado), `CHANGELOG.md`, `docs/PLAN_TECNICO_CARTIVO.md` (§2), `docs/ai/CONTEXT.md` y `tools/context-areas.mjs` si cambian rutas del área `ui`, `docs/adr/README.md`
- Create: `docs/adr/024-interfaz-juego-primero.md` (la decisión, qué revisa de ADR-006/012/018 en la presentación y los límites del mando: selector de archivos, pantalla completa y audio)

- [ ] **Step 1:** Escribir la documentación; comprobar rutas relativas y formato.
- [ ] **Step 2:** Sincronizar `docs/PLAN_TECNICO_CARTIVO.md` con el proyecto (`claude/cartivo-plan-tecnico.md`).
- [ ] **Step 3:** Abrir la PR (borrador) `feat/interfaz-juego-primero` → `main` con el estado por fase, la evidencia de la CI y la QA pendiente del titular (mando físico, sonidos al oído, pantalla completa, PWA instalada).
- [ ] **Step 4:** Revisión thermo-nuclear final en modo corrección; arreglos, push y CI → verde. No fusionar sin la confirmación del titular.
