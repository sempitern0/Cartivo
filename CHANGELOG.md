# Changelog

## Unreleased

- Shell Svelte/Vite con diagnóstico claramente identificado y NES deshabilitada hasta integración.
- Controlador de sesión tipado, validación de mensajes y pruebas de transiciones y sesiones obsoletas.
- Workspace pnpm, lockfile, comprobación de tipos, build y workflow de CI.
- Guía de validación manual y límites del primer incremento H1-A.

### Segunda iteración H1-A

- Paleta propia coral/azul/turquesa/dorado, tokens compartidos y entrada minimalista.
- Laboratorio plegado y separado del flujo de juego.
- Worker de diagnóstico con correlación, timeout, cancelación y limpieza.
- Pruebas de transporte y test Chromium del Worker real, añadido a CI.

### H1-B: entrada, después de integrar main

- Merge de main conservando la implementación; investigación existente como base para la selección NES aún pendiente.
- Prueba de teclado y mando P1 con estado visible, zona muerta, asignación manual y perfiles locales explícitos.
- Neutralización al perder foco/desconectar; reactivación y liberación obligatoria antes de aceptar nuevas entradas.
- Validación de perfiles y E2E con Gamepad API sintética; guía de prueba Windows y gates de hardware pendientes.

### Corrección de detección y asignación de teclado

- Selección automática del primer mando visible; evento de conexión más sondeo y respeto de Solo teclado elegido manualmente.
- Estados de conexión útiles: permisos/API/contexto seguro o mando no expuesto; instrucciones para la interacción inicial exigida por el navegador.
- Teclas A=X y B=Z visibles, reasignación de las ocho acciones, rechazo de colisiones, persistencia local y restablecimiento.
- Regresiones de conexión tardía, preferencia de teclado y remapeo con recarga.

### Zona de controles del jugador

- Pantalla Controles accesible desde la cabecera y URL #controles, independiente del laboratorio técnico.
- Panel reutilizable para prueba y remapeo; limpieza de entrada al salir sin borrar perfiles guardados.
- Navegación Atrás/Volver con foco en el título y prueba E2E de reapertura neutral y pantalla móvil.

### Primera ruta NES real (experimental)

- JSNES 2.1.0 fijado y verificado contra 51 archivos upstream; Apache-2.0 y avisos incluidos. JavaScript en Worker; WASM pendiente explícito en ADR-007.
- Demo NROM original generada desde fuente, teclado/mando/remapeo aplicados al juego, vídeo 4:3 y audio AudioWorklet tras gesto del usuario.
- Importación local estricta NROM NTSC; pausa/foco/desconexión, cancelación y salida. Otros formatos se rechazan.
- SRAM real con escritor único, dos generaciones SHA-256 en transacción IndexedDB, export/import por identidad y recuperación de corrupción.
- E2E del núcleo y almacenamiento real en dev y preview; integridad del núcleo añadida a CI. Sin declarar PWA offline, compatibilidad general ni hardware probado.

### Carga de cartuchos y movimiento predeterminado

- Ampliación experimental iNES NTSC a MMC1/UxROM/CNROM/MMC3; límites por board y mensajes con mapper/tamaño en lugar del rechazo NROM genérico.
- Fixtures originales de arranque/entrada/SRAM por mapper y carga E2E de MMC1 mayor que el antiguo límite.
- WASD junto a flechas en Controles y juego, respetando asignaciones personalizadas y colisiones.

### Foco y presentación del reproductor

- Captura de teclado/foco y bloqueo de scroll mientras se juega; Escape pausa y libera navegación, con foco en Reanudar.
- Fullscreen API con acciones dentro del reproductor, aspecto 4:3 y pausa al salir; rechazo visible si falla.
- Barra de acciones/estado antes del vídeo y errores destacados que se llevan a la vista.
- E2E de foco, scroll, Escape, pantalla completa y posición del aviso de error.

### PWA instalable y offline

- Manifiesto con iconos originales, `file_handlers` para `.nes` y botón **Instalar app** cuando el navegador lo ofrece.
- Service worker generado en el build sin dependencias nuevas: precache completo, reapertura sin red, limpieza solo de sus cachés y actualización que espera a que no haya juego activo.
- Arrastrar y soltar `.nes`, «Abrir con Cartivo» y cola del archivo si ya hay una partida en curso.
- Persistencia de almacenamiento solicitada solo con la app instalada.
- CI: formato corregido y prioridad de reasignaciones explícitas sobre teclas predeterminadas en colisión.

### Interfaz H1-D

- Inicio «Elige una consola» con tarjeta NES (Jugar, ajustes, demo, arrastrar y soltar) y arte abstracto original.
- «Configurar controles» con dibujos propios de teclado y mando que se iluminan durante la prueba, chips de asignación y opciones avanzadas plegadas.
- Reproductor con barra superior (Gráficos, Cargar ROM, Salir), marco del vídeo y pie con estado de mando y teclado; «Cargar ROM» cierra la sesión con guardado confirmado antes de abrir otra.
- Capturas de interfaz generadas por los E2E y publicadas como artefacto del CI.
- Panel **Gráficos** con opciones visuales de escalado y proporción, suavizado opcional, aviso cuando el escalado no cabe y preferencias recordadas por sistema.
- Tarjeta NES centrada y arte desplazado para no tapar textos ni botones.

### H0-WASM-NES: TetaNES en WebAssembly

- Envoltorio `cores/tetanes` sobre `tetanes-core` 0.17.0 compilado a WASM en CI con toolchain fijada, `cargo deny`, manifiesto de hashes, SBOM y recompilación reproducible; los artefactos se versionan en la rama.
- Adaptador TetaNES con la misma superficie que JSNES, validación iNES compartida, protocolo con campo `core` y preferencia por sistema (TetaNES por defecto, JSNES en Acerca de esta prueba).
- La partida SRAM se comparte entre núcleos; pruebas unitarias del WASM y E2E de cambio de núcleo.
- Expediente CORE-LEGAL-01 y avisos de licencia (TetaNES MIT/Apache-2.0; excepción MPL-2.0 para `option-ext` aprobada por el titular).

### Documentación

- Plan técnico revisión 3: estado real, catálogo con núcleos candidatos, ruta de un núcleo (gate → build en CI → artefactos verificados), roadmap y backlog con estado y próximos incrementos.
- README, DESIGN, AGENTS y compatibilidad compactados al estado actual con comandos clave; se retiran la guía H0/H1, el plan de Focus y el registro H1-A (cubiertos por el plan, DESIGN y el historial).

### Partidas y licencias de uso privado

- «Partidas» para cualquier juego NES: instantáneas de TetaNES y JSNES en tres ranuras y «Al salir», miniaturas, «Continuar donde lo dejaste» al reabrir y F5/F9 (ADR-009). La memoria de batería sigue funcionando aparte.
- Escritor único por juego también sin batería; el protocolo NES añade `state-list/save/load/delete`.
- Política de licencias de uso privado (revisión de ADR-005): se admiten núcleos con cualquier licencia libre identificada; `cargo deny` y `verify-tetanes` la aplican.

### Base multiconsola

- Contrato de núcleo (`EmulatorCore`, `CoreModule`), registro de núcleos en el Worker y registro de sistemas para la UI.
- Protocolo v1 genérico (`system`, `core`, tamaño de imagen), `EmulatorClient` y un único `emulator.worker.ts`; SRAM de tamaño configurable sin romper las partidas NES existentes.
- Inicio, reproductor, Gráficos, Partidas y núcleos salen del registro; archivos asignados por extensión.
- Prueba de conformidad para todo núcleo registrado y guía `docs/ADDING_A_SYSTEM.md`.

### Endurecimiento previo al merge (PR #2)

- Integridad de partidas: E2E de 100 ciclos alternando núcleos, partidas dañadas o de otra versión, cancelación del selector, pestaña oculta y ausencia de Workers huérfanos; prueba de tiendas sin Web Locks.
- Reproductor dividido en `PlayerToolbar`, `GraphicsPanel` (etiquetas desde el vídeo del sistema), `SavePanel` y `SnapshotThumb`, sin cambios visuales.
- Nombres de almacenamiento por sistema (`formats.ts`) con los de NES intactos; mensaje de núcleo incompatible derivado del registro; sin tamaños 256×240 por defecto fuera del núcleo.
- Pruebas de coherencia manifest ↔ `systems.ts` y de ausencia de ids de sistema en la interfaz; mapa de archivos para GB/GBC en `ADDING_A_SYSTEM.md`.
- Medición de carga y precache; carga diferida por núcleo pospuesta al segundo sistema (H1-C-PWA). Matriz de QA en `docs/compatibility/H1-QA.md`.

### CI más ligera

- TetaNES se compila solo bajo petición explícita; la CI cotidiana verifica los artefactos versionados sin Rust.
- Una ejecución por cambio: sin duplicados push/PR, cancelación de ejecuciones superadas, omisión de cambios solo de documentación y límite de 10 min.
- Playwright muestra la duración de cada test.

### H2-GB: Game Boy y Game Boy Color con SameBoy

- Tarjetas «Game Boy» (`.gb`) y «Game Boy Color» (`.gbc`) con SameBoy 1.0.4 en WebAssembly autónomo; el modelo DMG o CGB se elige según la cabecera del cartucho (ADR-010).
- Gate CORE-LEGAL-01 de SameBoy (Expat, boot ROMs libres compiladas desde su código); boytacean descartado por incrustar boot ROMs de Nintendo.
- Build solo bajo petición (`core-sameboy.yml`, emsdk 6.0.12, rgbds v1.0.4), `verify-sameboy` en `verify:core` y aviso de licencia en `NOTICE.txt`.
- Fixture original SM83 (MBC1+batería, variantes DMG y CGB) y validación de cabecera (sin mapper, MBC1/2/3/5).
- Contrato: el tamaño de la SRAM lo da cada núcleo (`saveBytes`) y el reproductor avanza al ritmo de cada sistema (`frameRate`; GB a 59,73 Hz).
- SameBoy se carga solo al jugar a GB/GBC (`import()` en Workers ES); Gráficos oculta las opciones de proporción cuando el píxel es cuadrado.
- Pruebas: conformidad de `gb`/`gbc`, cabecera, sistemas y E2E de demo, SRAM, F5/F9, soltar `.gbc` y archivo dañado.

### H2-GBA: botones L y R

- Acciones L y R para Game Boy Advance: I/O en teclado y LB/RB en mando estándar, con chips en Controles y hombros en el dibujo del mando; NES y Game Boy las ignoran.
- Los perfiles de teclado y mando guardados antes de L/R se completan sin perder asignaciones.

### H2-GBA: Game Boy Advance con mGBA

- Tarjeta «Game Boy Advance» (`.gba`) con mGBA 0.10.5 en WebAssembly autónomo, BIOS HLE y arranque directo; L/R funcionan en el juego (ADR-011).
- Gate CORE-LEGAL-01 de mGBA (MPL-2.0; blip_buf LGPL-2.1+, inih BSD-3-Clause): accepted para uso privado, con las obligaciones si se publicara.
- Build solo bajo petición (`core-mgba.yml`, emsdk 6.0.12) con lista de fuentes versionada en lugar de CMake; `verify-mgba` en `verify:core`; avisos en `LICENSES.md` y `NOTICE.txt`.
- Guardado SRAM, Flash o EEPROM en un búfer fijo de 128 KB (como libretro), así que `saveBytes` no cambia.
- `wasm-host.ts`: carga, imports de sistema y `BridgeCore` comunes para SameBoy y mGBA.
- Fixture original ARM (modo 3) y validación de cabecera GBA; conformidad de `gba/mgba` y E2E de demo, L/R en píxeles, SRAM, F5/F9, soltar `.gba` y archivo dañado.

### Revisión previa al merge de H2 (GB, GBC y GBA)

- Game Boy: pruebas de que la cabecera elige el hardware (DMG en grises, CGB en color) y de que el reloj de MBC3 se guarda con la SRAM y avanza mientras la app está cerrada.
- GBA: variantes propias de la fixture con los protocolos reales de Flash y EEPROM; el juego relee su partida tras reabrir. Prueba sin chip de guardado y coste del búfer fijo medido.
- `wasm-host.ts`: lista explícita de imports permitidos (un import desconocido falla en `prepare()` nombrándolo) y núcleo cerrado que rechaza llamadas.
- Backlog: descriptor de entrada por sistema y precache selectivo de núcleos antes de SNES y de núcleos pesados.

### CI de núcleos

- Los workflows de núcleo ya no se disparan por `.build-request` en `main` (al fusionar una PR); allí se usa `workflow_dispatch`.
- Reproducibilidad confirmada: las compilaciones de SameBoy y mGBA relanzadas en `main` dieron los mismos hashes que los artefactos versionados.

### H1-LIB: biblioteca local y «Continuar»

- Pregunta única al abrir el primer juego desde archivo: «¿Recordar tus juegos en este dispositivo?»; se cambia en «Tus juegos». Las demos no se recuerdan.
- Copia de la ROM en OPFS (`roms/<sha256>`), escrita, releída y verificada en el Worker antes de registrarla en IndexedDB `cartivo-library`; sin espacio, el juego sigue y se avisa.
- Tarjeta **Continuar** en inicio: carga el último juego desde el dispositivo y sigue desde «Al salir» sin aviso. Una copia dañada o desaparecida se rechaza con un mensaje claro.
- **Tus juegos**: lista por fecha con Jugar y Quitar (con confirmación; las Partidas y la SRAM se conservan), espacio ocupado e interruptor.
- Protocolo v1: `load { stored }`, `remember` y `library-add`, con validación. ADR-012 y [H1-LIB](docs/compatibility/H1-LIB.md).

### Ajustes de experiencia (PR #7)

- Anillo de foco más discreto (2 px, translúcido) y sin borde sobre la imagen del juego.
- Pantalla completa separada de Focus: solo el juego, también en pausa, con una capa mínima para reanudar o salir.
- Reiniciar consola reinicia y vuelve a jugar al momento, sin dejar el último fotograma congelado.
- El logo enlaza al inicio.
- En Controles, la barra de prueba va junto a los dibujos que se iluminan.
- Tarjetas de consola alineadas, de igual altura y con títulos más contenidos.

### Base para H2

- `Player.svelte` dividido de 1104 a 773 líneas sin cambiar comportamiento: `PlayerActions`, `DeviceStatus`, `ResumeOffer`, `FullscreenPause`, `BackupPanel`, `AboutCore`, `display.svelte.ts`, `sound.svelte.ts` y `game-capture.ts`.
- Botones declarados por sistema (`buttons` en `systems.ts`): Controles muestra solo los que usa alguna consola y genera sus notas.
- PWA: se instala todo (decisión del titular) y una actualización copia de la caché anterior los archivos sin cambios en lugar de volver a descargarlos. El build informa del tamaño precargado.
- Plan técnico, revisión 4: «Hecho — no reimplementar» y «Pendiente» en orden; Snes9x y Genesis Plus GX elegidos; hito futuro H6 de cuentas online con Supabase.

### H2-SNES: Super Nintendo con Snes9x

- Snes9x 1.63 compilado por CI a WebAssembly una sola vez (`core-snes9x.yml`, solo bajo petición), con un puente C++ propio sobre su frontend libretro: vídeo 256×224, audio a 48 kHz, SRAM e instantáneas.
- Expediente CORE-LEGAL-01: **accepted (uso privado)**, licencia no comercial; snes_spc/snes_ntsc LGPL. Sin BIOS; BS-X, Sufami Turbo, Super Game Boy, ST018 y cartuchos PAL se rechazan con un mensaje claro.
- Botones X (U, norte) e Y (J, oeste) con migración de perfiles; Controles los muestra con su nota y dibuja los botones frontales en rombo.
- `wasm-host.ts` resuelve con ENOSYS dos imports de archivos que Snes9x nunca usa; el registro carga los núcleos con un `onDemand` común.
- Fixture 65816 original y pruebas: cabecera, oráculo completo en WASM, conformidad y E2E. ADR-013 y [H2-SNES](docs/compatibility/H2-SNES.md).

### H2-SEGA: Master System y Mega Drive con Genesis Plus GX

- Genesis Plus GX `a5834b3` compilado por CI a WebAssembly (`core-genesis-plus-gx.yml`, solo bajo petición), con un puente C propio sobre su frontend libretro. Un solo WASM sirve a las dos consolas: vídeo 256×192 o 320×224, audio a 48 kHz, batería e instantáneas.
- Expediente CORE-LEGAL-01: **accepted (uso privado)**. Varios componentes son no comerciales (Genesis Plus GX, Musashi, Z80 de MAME, SVP, Nuked OPLL) y otros LGPL. Sin BIOS. Mega-CD, 32X, Game Gear, volcados SMD y cartuchos de Mega Drive solo PAL se rechazan con un mensaje claro.
- Mega Drive con mando de seis botones y Master System con 1/2/Pause, sin acciones nuevas: cada sistema declara sus etiquetas, que aparecen en las notas de Controles y en la ayuda de pausa de la demo.
- `wasm-host.ts` admite `setjmp`/`longjmp` nativos de WebAssembly (la etiqueta `env.__c_longjmp`), que Musashi necesita para los errores de dirección del 68000.
- `.sms`, `.md`, `.gen` y `.bin` en el selector, al soltar y en «Abrir con».
- Fixtures Z80 y 68000 originales y pruebas: cabeceras, oráculos completos en WASM, conformidad y E2E. ADR-014 y [H2-SEGA](docs/compatibility/H2-SEGA.md).

### Fiabilidad (auditoría del titular)

- **Biblioteca:** una copia verificada ya no se reescribe, así que un fallo al recordar otra vez un juego no puede borrarla. Al quitar un juego se borra antes la entrada que la copia, y las copias huérfanas con más de 24 h se podan en segundo plano (ADR-012).
- **Durante la partida** funcionan todos los controles de la página, como «Ajustes» o el logo. Un clic en una zona vacía sigue devolviendo el foco al juego.
- **Guardar en una ranura** avisa si la instantánea se guardó pero falló la memoria del cartucho.
- **Núcleos C:** si el servidor no entrega `application/wasm`, se compilan desde los bytes; una descarga fallida tiene su propio mensaje.
- **Tiempos de espera:** 60 s para abrir un juego (compilar el núcleo y calcular el hash) y 10 s para el resto.
- **PWA:** se instala con 6 descargas a la vez, y «sin conexión» solo se indica cuando la caché está completa, con su manifiesto y todos sus archivos.
- **Plan técnico:** nuevo punto «Fiabilidad y portabilidad» con lo pendiente (Firefox/WebKit, pruebas de fallo en navegador, modo sin persistencia, subruta) y reglas de sincronización para H6.

### Cerrar H1: exportar e importar Partidas

- Cada ranura de **Partidas** se puede exportar como archivo (`cartivo-state-v1`: JSON con la instantánea en base64, su SHA-256 y la miniatura) e importar después, también en otro navegador o dispositivo con el mismo juego.
- Importar devuelve la partida a su ranura de origen y pide confirmación si está ocupada. Rechaza con un mensaje claro una partida de otro juego, de otra versión del núcleo o dañada; acepta la de otro núcleo del mismo sistema.
- La descarga de archivos es común a Partidas y Copias de partida. ADR-009 revisado.

### Cerrar H1: E2E en Firefox

- Playwright tiene los proyectos `chromium` y `firefox`. La CI ejecuta la suite completa en Firefox, en dev y en preview, en un job paralelo; los scripts nuevos son `pnpm test:e2e:firefox` y `pnpm test:e2e:preview:firefox`.
- Firefox necesita un servidor de sonido en Linux: la CI usa PulseAudio con un sumidero nulo, así que el audio también se comprueba en Firefox.
- La prueba de pantalla completa compara con la altura real de la ventana en ese modo, en lugar de con el viewport configurado. Ninguna prueba se omite por ser Firefox.

### CI más rápida y sin duplicados

- Las cuatro tandas E2E (Chromium y Firefox, en dev y en preview) corren en paralelo en una matriz. La CI completa baja de unos 8 minutos a unos 4.
- La preparación (pnpm, Node, instalación) vive en una acción común, `.github/actions/setup`, en lugar de copiarse en cada job.
- El build se hace solo donde se usa (preview).
- En la CI, una prueba que falla una vez se reintenta y se marca como «flaky», con traza. Los resultados de cada tanda, capturas incluidas, se suben como artefacto.

### La memoria de batería se guarda sin frenar la imagen

- El guardado automático de la memoria del cartucho (cada 120 frames) ya no retiene el siguiente frame mientras IndexedDB escribe. Antes, una escritura lenta podía pausar el juego con «La ejecución se ha retrasado».
- Las operaciones que dependen del guardado (pausa, Partidas, reinicio, importar, salir) siguen esperando a que termine. Nunca hay dos escrituras a la vez y el éxito solo se informa tras confirmarse. ADR-007 revisado.

### Portabilidad: E2E en WebKit (motor de Safari)

- La CI ejecuta la suite E2E también en WebKit, en dev y en preview, en la misma matriz paralela. Usa una pantalla virtual porque, sin ella, WebKit en Linux anima unas 2 veces por segundo. Scripts nuevos: `pnpm test:e2e:webkit` y `pnpm test:e2e:preview:webkit`.
- **Arreglado (afectaba a Safari):** en la build de producción, al cargar el núcleo de Game Boy, GBA, SNES o Sega, WebKit volvía a evaluar el Worker y la partida se cortaba con «Sesión obsoleta o no cargada». El Worker de emulación es ahora un solo archivo; el WebAssembly de cada núcleo se sigue descargando solo al empezar un juego de ese sistema.
- **Arreglado:** una parada puntual (el primer fotograma mientras el navegador compila el núcleo, el recolector de basura) ya no pausa el juego con «La ejecución se ha retrasado». Se descarta el retraso, sin acelerar nunca, y solo tres paradas en cinco segundos pausan con un aviso (`FramePacer`).
- La biblioteca no se prueba en WebKit, porque el perfil efímero de Playwright no tiene OPFS, como una ventana privada de Safari. Queda en la QA manual.

### Portabilidad: publicar bajo una subruta

- Cartivo funciona publicado en una subcarpeta del dominio: `pnpm build --base /cartivo/`. El manifest (`id`, `start_url`, `scope`, iconos, «Abrir con») usa rutas relativas a sí mismo, y en la raíz se resuelven igual que antes. Las licencias y el logo usan la base de la app.
- Prueba E2E de la build bajo `/cartivo/` en la matriz de CI: demo, manifest, licencias, logo, service worker con su ámbito, juego sin conexión y ninguna petición fuera de la subruta. Una prueba unitaria comprueba que cada licencia es relativa y existe.
- Plan técnico: Safari, macOS e iOS pasan a prioridad baja por decisión del titular.

### Fiabilidad: aviso cuando el navegador guarda menos

- En una ventana privada sin OPFS, el inicio explica que no se guardan copias de los juegos y recomienda exportar las partidas. Cartivo ya no pregunta por recordar juegos que no podría guardar.
- Sin Web Locks o IndexedDB, el juego arranca igual y avisa de que no se guardará el progreso: Partidas se desactiva, F5 explica por qué y salir no pide confirmación. Las tiendas siguen negándose a abrir sin escritor único, y un juego abierto en otra pestaña se sigue rechazando.
- `idb.ts` reúne la comprobación de Web Locks y la apertura de IndexedDB que repetían las dos tiendas. ADR-003 revisado.

### Fiabilidad: fallos inyectados en navegador real

- Nuevas E2E (`tests/e2e/faults.spec.ts`) con fallos provocados a propósito:
  - un núcleo servido con el MIME incorrecto arranca igual;
  - sin espacio al recordar un juego, se sigue jugando, se explica y no queda nada a medias;
  - al cerrar la pestaña a mitad de partida, la memoria de batería se reabre sin errores.
- Con esto, el punto «Fiabilidad y portabilidad» del plan técnico pasa a hecho. Lo que no se puede forzar en un navegador automático (actualizar la app con otra pestaña jugando, suspensión larga en móvil) queda en la QA manual de H1.

### Limpieza: fuera el laboratorio de H0

- Se retira de Ajustes el «Laboratorio · Diagnóstico sin emulación», una prueba de sesión de H0 sin utilidad para el jugador, con su Worker, `worker-client.ts`, `session.ts` y sus pruebas. El juego usa el protocolo real (`client.ts`, `protocol.ts`, `emulator.worker.ts`), que no cambia.
- La prueba de Controles mantiene lo que comprobaba (URL directa, salir y volver, prueba de entrada); el inicio a 360 px ya lo cubre `ui.spec.ts`.

### H1.5: la interfaz se maneja con el mando

- La cruceta o el stick mueven el foco al control más cercano, A pulsa y B cierra el panel abierto o vuelve (de Controles al inicio). Izquierda y derecha cambian deslizadores y selectores. El anillo de foco se ve con mando y desaparece al usar el ratón.
- **Select+Start** pausa la partida (la pausa enfoca Reanudar juego) y detiene la prueba de Controles. El juego y la prueba se reservan el mando mientras lo leen; al devolverlo, los botones aún pulsados no cuentan.
- Lógica pura y probada en `packages/input/src/ui-navigation.ts`; integración en `apps/web/src/pad-navigation.svelte.ts`; E2E con mando sintético en `pad-navigation.spec.ts`. El mando real queda en la QA manual.
- El despliegue en Cloudflare se aplaza por decisión del titular.

### Instrucciones para agentes con menos contexto

- `AGENTS.md` se reduce a las reglas transversales y a un método de lectura progresiva; las reglas de núcleos, artefactos WASM y licencias pasan a `cores/AGENTS.md` (con `cores/CLAUDE.md` para que Claude Code las cargue en esa carpeta).
- Nuevo `docs/ai/CONTEXT.md`: tabla área → archivos y pruebas por donde empezar, para no leer el árbol entero. `CLAUDE.md` solo enlaza ambos.

### Tus juegos, sin preguntas

- Abrir un archivo lo recuerda en el dispositivo sin preguntar; el interruptor de «Tus juegos» lo desactiva. La respuesta antigua a la pregunta deja de contar (`cartivo:library:remember:v2`) y se retiran `RememberPrompt.svelte` y la petición `library-add`.
- El inicio muestra los tres juegos más recientes (la tarjeta grande Continuar y dos compactos) y enlaza a la nueva página `#juegos`: búsqueda sin acentos, filtro por consola, orden reciente o por nombre, Continuar y Quitar. Lógica pura en `viewGames`.

### Modo consola: una interfaz para el mando

- La interfaz es automática: al usar el mando pasa al modo consola y vuelve a la de escritorio con el ratón o el teclado. En **Ajustes → Interfaz** se puede fijar «Teclado y ratón» o «Mando».
- Modo consola: leyenda de botones abajo, consolas en carrusel y la pausa como menú vertical modal (Reanudar juego, Partidas, Gráficos, Controles, Reiniciar consola, Salir del juego), con B para reanudar. Solo cambia la presentación: núcleos y protocolo intactos.

### Fiabilidad, entrada y diagnóstico (2026-11-06)

- Activación de actualizaciones limitada a una única pestaña (la que la pide, que se recarga) y bloqueo de inicio durante la actualización; las cachés de versiones anteriores se borran al activar.
- Verificación offline ligada al Worker activo; manifiestos vacíos o inválidos no acreditan disponibilidad. Fallos de persistencia opcional quedan manejados.
- Cambio de dispositivo durante la partida sin interferir con la reserva del mando (configurar el mando en Controles no cambia la interfaz); navegación limitada a controles visibles del diálogo actual.
- Diagnóstico local en pausa: cadencia emulada y media/p95 de ida y vuelta del Worker, con muestras acotadas y sin cambiar temporización.

### pnpm 12

- pnpm 12.16.1 fijado en `packageManager` (el lockfile registra su versión). La CI toma la versión de ahí, sin un segundo pin en `.github/actions/setup`.

### Cadencia por juego: cartuchos PAL en SNES y Mega Drive

- Los puentes de Snes9x y Genesis Plus GX exportan `cartivo_frame_rate` (la frecuencia que el núcleo elige por la cabecera) y el reproductor avanza a esa cadencia: un cartucho PAL va a 50 Hz. Sin ese dato se usa la nominal del sistema (`EmulatorCore.frameRate`, opcional).
- Se admiten los cartuchos PAL de SNES y Mega Drive, antes rechazados. «Acerca de esta prueba» muestra la cadencia del juego.
- Las fixtures de SNES y Mega Drive tienen una variante PAL (región Europa) para las pruebas; la versión por defecto conserva su hash.

### CI: navegadores de Playwright en caché

- El espejo apt del runner se atascaba minutos con frecuencia. La CI guarda en caché, por versión de Playwright y navegador, los navegadores y los paquetes .deb de las librerías que falten; omite las fuentes opcionales de Playwright (ninguna prueba lee texto renderizado). La instalación tiene su propio límite para fallar pronto.

### Un solo mapa de contexto para agentes

- `tools/context-areas.mjs` es el único mapa de áreas (archivos y pruebas por tema). `pnpm context <área>` lo consulta y `pnpm context --write-doc` genera la tabla de `docs/ai/CONTEXT.md`; `tests/context.test.ts` falla si la tabla y el mapa no coinciden o si un patrón deja de encontrar archivos. Áreas: `ui`, `input`, `load`, `runtime`, `cores`, `storage`, `media`, `pwa`, `ci`.

### PlayStation con PCSX-ReARMed y discos bajo demanda

- PlayStation jugable con PCSX-ReARMed `7b0e8f8` en WebAssembly y su BIOS HLE: nunca se busca la BIOS de Sony (ADR-015, expediente CORE-LEGAL-01 `accepted (uso privado)`, GPL-2.0-or-later).
- Los discos no se copian a memoria: el núcleo lee por la VFS de libretro solo los sectores que necesita, desde los archivos que abre el jugador (`FileReaderSync` en el Worker). Su identidad son resúmenes WebCrypto por bloques de 16 MiB.
- Se pueden abrir o arrastrar varios archivos a la vez: un `.cue` arranca con sus pistas `.bin`; también `.iso`, `.bin` de una pista y `.exe`. Un `.bin` suelto de hasta 10 MiB sigue siendo de Mega Drive.
- Imagen fija de 640×480 a 4:3 para todos los modos; cadencia del juego (PAL 50 Hz); tarjeta de memoria 1 guardada como la batería de un cartucho; Partidas de unos 4,4 MB.
- Nuevas acciones L2/R2 (gatillos del mando estándar, Y y P en el teclado), con migración de perfiles guardados. Cruz/Círculo/Cuadrado/Triángulo y L1/R1 se nombran en Controles.
- Demo: un PS-EXE original que la BIOS HLE arranca como un disco de un archivo.
- Límites: sin `.pbp` ni mando analógico. N64 queda aplazado: necesita WebGL2 o hilos.

### Perfiles de jugador

- «¿Quién juega?» al abrir Cartivo: varios perfiles en el mismo dispositivo, cada uno con sus Partidas, su batería o tarjeta de memoria, sus juegos recordados y sus controles (ADR-016). Sin contraseña; crear, renombrar y borrar (con sus datos) desde «Gestionar perfiles». El primer perfil conserva todo lo guardado antes, sin migrar nada.
- Las copias de los juegos se comparten entre perfiles: quitar un juego solo borra la copia si ningún otro perfil lo recuerda.
- En Controles, la asignación guardada de un mando ya no se llama «perfil».
- Documentación: retirados la investigación preliminar de núcleos NES (H0) y el informe puntual de rendimiento de carga, ya completados; el plan técnico solo lista lo pendiente.
- Selector de perfiles rediseñado: fichas con avatar de iniciales y color, empieza en quien jugó por última vez, «Añadir perfil» como ficha, edición de nombre y color y borrado con confirmación dentro de la propia ficha; chip de perfil con avatar en la cabecera.
- Mando: al salir de un juego, el foco vuelve al control que lo inició; mientras se juega, el mando solo recorre el reproductor.
- PlayStation: un `.cue` abierto sin sus pistas ya no falla al arrancar; la tarjeta indica qué pistas faltan y permite elegirlas. Se aceptan una pista renombrada y hojas guardadas con BOM. Nueva imagen de CD de prueba original (ISO 9660 + `.cue`).

### Preparado para los siguientes incrementos

- El plan técnico (revisión 8) convierte lo pendiente en una cola para agentes: cada entrada indica por dónde empezar, cuándo está terminada y qué queda fuera. La QA del titular va aparte. El siguiente paso es recordar discos de PlayStation en la biblioteca, y después el vídeo WebGL2 que necesitan N64, PSP y PS2.
- `docs/ai/CONTEXT.md` añade «Recetas» (patrones ya resueltos: datos por perfil, sistemas de disco, foco con `data-launch` y `data-pad-scope`, botones nuevos, fixtures) y «Trampas conocidas» (Prettier 3.6 frente a uno global, entorno sin `node_modules`, `FileList`, opciones de Playwright, builds de núcleo).

### N64 en laboratorio (experimental, sin integrar)

- `experiments/n64` arranca una sesión real: Mupen64Plus-Next con GLideN64 dibuja por WebGL2 en un Worker. No usa hilos (libco sobre fibers/Asyncify) ni lee el framebuffer en cada fotograma.
- Demo original de 1 MiB sin código de Nintendo: dibuja con el RDP y lee el mando por el PIF. Comprobada en Chromium headless: 60 Hz, oráculo de colores y botones.
- Receta de build local `build-core.mjs` con un parche mínimo documentado e inventario de licencias en `docs/research/N64_CORE_GATE.md`.
- Sesión 3: audio, con una onda propia de 500 Hz en la demo que el oráculo mide a 500,09 Hz, y una cola de Web Audio acotada. Una pérdida del contexto WebGL detiene la sesión con aviso. Primeras medidas: unos 6 ms por fotograma en SwiftShader y 256 MiB de memoria, tras evitar la reserva de 512 MiB del núcleo. Se confirma que Emscripten 6.0.12 necesita su LLVM 24.
- Sesión 4:
  - estados explícitos, pausa y segundo plano;
  - ritmo de emulación guiado por la cola de audio (1,00× con la demo, sin descartes);
  - métricas de fase 3 (velocidad, percentiles, arranque, underruns);
  - un registro copiable para diagnosticar la pantalla negra que vio el titular con el build fijado en su equipo.
- N64 sigue sin estar disponible en la app. Quedan pendientes el gate y la medición con juegos reales.

### Inicio más limpio y con movimiento

- Cada consola tiene una insignia propia de la marca Cartivo (marco turquesa a coral, sello «C» y una silueta genérica de hardware, sin logotipos de terceros) en lugar del campo de píxeles.
- La tarjeta entera es «Jugar»: sin botón azul ni «Probar demo». Los formatos pasan a chips compactos; al pasar el ratón o enfocar, la tarjeta se eleva y despliega «Jugar». Un archivo soltado sobre una tarjeta se abre con esa consola («Suelta para jugar»).
- Las demos originales solo se abren con la entrada oculta `#demo/<consola>`, que usan las pruebas.
- El chip del perfil tiene aire alrededor del avatar y del nombre.
- Entradas de vista y de tarjetas y fichas escalonadas, respuesta al pulsar y realce al arrastrar. Todo se desactiva con «reducir movimiento».
- Repaso de diseño: el acento de cada tarjeta indica el soporte (coral cartucho de sobremesa, oro portátil, violeta disco); el inicio pierde el lema en mayúsculas y las etiquetas van en minúsculas normales; la entrada escalonada de las tarjetas ocurre una sola vez por visita.
- Segunda ronda tras la QA del titular: el inicio va directo a las consolas, sin título visible. Sin icono de controles en cada tarjeta (están en Ajustes). Al pasar el ratón solo se ilumina el botón de reproducción. Se ven todos los formatos (sin «+N»). Un clic en cualquier punto de la tarjeta abre el selector: antes solo respondía el botón, porque el hundimiento al pulsar encogía la zona de clic.
- «Continuar» y los recientes forman una franja compacta en el acento de su consola. «Ver todos tus juegos» es una estantería de cartuchos con el número de juegos que se abre en abanico.
- `systems.ts` declara `handheld`. El acento por soporte (`accent.ts`) ya no depende de identificadores de consola en la UI.

### Sticks analógicos y núcleo N64 en CI

- **Sticks analógicos:**
  - el mando estándar envía sus dos sticks, normalizados y con zona muerta radial;
  - en PS1 el mando es un DualShock: digital como antes hasta que el juego lo pasa a analógico o se pulsa L1+R1+Select;
  - el stick izquierdo sigue moviendo la cruceta.
- **N64:**
  - Mupen64Plus-Next se compila en CI (`cores/mupen64plus-next`) y CORE-LEGAL-01 queda aceptado para uso privado. El build con emsdk 6.0.12 coincidía con el del titular, pero se cuelga en el primer fotograma, así que el núcleo fija emsdk 4.0.10, el que arranca la demo; la causa sigue en investigación;
  - el laboratorio usa ese núcleo, sin compilar nada en local;
  - la app aún no ofrece N64.

### Nintendo 64 en la app (experimental)

- **N64 jugable en Cartivo** con Mupen64Plus-Next y GLideN64 ([ADR-017](docs/adr/017-n64-gpu-surface.md), [H4-N64](docs/compatibility/H4-N64.md)). Admite `.z64`, `.n64` y `.v64`, tiene demo propia, y la tarjeta lo marca como experimental.
- **Superficie WebGL2:** un nuevo tipo de módulo, `SurfaceModule`. La página entrega el lienzo del juego al Worker, el núcleo dibuja en él y no viaja RGBA. Antes de descargar nada se comprueba que el navegador tiene WebGL2 y OffscreenCanvas.
- **Entrada:**
  - el stick izquierdo del mando no se repite en la cruceta;
  - con teclado, las teclas de dirección inclinan el stick por completo;
  - los botones C están en X/A/L/R y en el stick derecho.
- **Guardado:** batería de 296 960 bytes (EEPROM, controller paks, SRAM y FlashRAM). Partidas con el estado del núcleo comprimido con zlib. Las copias de batería admiten hasta 2 MiB.
- **Partidas:** se cargan bien (antes las pilas de fibra iban alineadas a 8 bytes y el núcleo rechazaba el estado) y tienen miniatura leída de la GPU al guardar.
- **Límites:** sin Transfer Pak, Rumble Pak ni 64DD; cortes de audio ocasionales.

### Discos de PlayStation en «Tus juegos»

- **Recordar un disco:** al abrirlo desde archivos se copian a `roms/<identidad>/` el `.cue` y sus pistas, o el `.iso`/`.bin`/`.exe`. La copia se hace en trozos mientras se juega y avisa del tamaño («Guardando el disco… (N MB)») y de cuándo termina.
- **Espacio:** si el navegador no tiene sitio suficiente, no se copia nada y se dice cuánto ocupa el disco y cuánto queda libre.
- **«Continuar»** abre la copia sin pedir los archivos y recalcula la identidad: una copia dañada se rechaza con un mensaje.
- **Perfiles:** comparten la copia, y olvidarla en un perfil no la borra para otro. La tarjeta de memoria y las Partidas se conservan. Las carpetas huérfanas se limpian como los cartuchos.

### Biblioteca común, pausa unificada y Ajustes por categorías (PR #38)

- **Biblioteca común:** los títulos se comparten entre los perfiles del dispositivo, y cada perfil conserva sus partidas, recientes y capturas ([ADR-018](docs/adr/018-shared-library-ux.md)). La tarjeta dice «Jugar», «Continuar» o «Cargar partida» según los guardados compatibles. Los discos de PlayStation también entran en el catálogo común.
- **Opciones de cada juego:** «Ocultar para mí» (reversible desde «Ocultos para ti»), «Borrar mi progreso» (Partidas y batería de este perfil) y «Eliminar del dispositivo» (para todos, liberando la copia). Las dos últimas piden confirmación.
- **Pausa unificada:** Reanudar juego · Guardar ahora · Partidas · Ajustes del juego · Guardar y salir, con teclado, ratón o mando. «Gráficos» pasa a «Ajustes del juego».
- **Ajustes:** Pantalla, Sonido (volumen y silencio recordados), Controles, Interfaz, Almacenamiento y Avanzado.
- El inicio vuelve a no mostrar el título «Elige una consola», como se pidió antes.
- Segunda ronda tras la QA visual del titular:
  - **Ajustes en pestañas** (`#ajustes/<pestaña>`, que recargar conserva; `#controles` sigue abriendo Controles).
  - **Antes y después** en Pantalla y «Ajustes del juego»: lo predeterminado junto a tu elección, para esta ventana y con zum a tamaño real.
  - **Tarjeta de juego compacta:** botón principal con icono y «⋯»; las opciones y sus confirmaciones cubren la tarjeta.
  - El avatar del selector de perfil queda centrado al pasar el ratón.
  - Sin avisos de `svelte-check` (tarjeta de consola y stick propio del reproductor).
- Tercera ronda:
  - **Botones de cada consola:** tarjeta visible bajo las asignaciones, con una píldora por botón («Cruz → B»), en lugar de notas en letra pequeña.
  - **Almacenamiento:** ya no se muestra la cuota del navegador (Brave dice 2 GB), que se leía como un límite de ROMs; se explica que solo cuenta las copias recordadas.
  - **Avanzado:** cada núcleo como tarjeta con «Recomendado», a favor, en contra y cuándo cambiar (NES: TetaNES o JSNES).
- **Bits UI** ([ADR-019](docs/adr/019-ui-components-bits-ui.md)): las pestañas de Ajustes, el menú «⋯» de cada juego y el diálogo que confirma borrar progreso o eliminar un juego. Animaciones con las transiciones de Svelte (menú, diálogo y paneles), sin movimiento si el sistema pide reducirlo.
- **El logotipo es la tarjeta del inicio** (aportados por el titular, uso privado): cuadrada, con la imagen de fondo; el nombre queda para lectores de pantalla, y los formatos y el botón de reproducción van sobre una franja oscura. Al pasar el ratón, el logotipo se acerca y la tarjeta se ilumina con su acento.
- **Animaciones:** nueva preferencia en Ajustes → Interfaz (Automáticas, Activadas, Reducidas). Antes se apagaban siempre que el sistema pedía reducir movimiento, como Windows con «Efectos de animación» desactivado.
- **Carga con el toque de Cartivo:** el logotipo de la consola y la barra de progreso propia mientras se prepara un juego; la misma barra en «Cargando tus juegos». Los juegos de «Tus juegos» se elevan al pasar el ratón.
- **Selectores** con el estilo de la página (antes, grises del sistema).

### CI más rápida, dependencias y arte de terceros

- **CI:** las E2E corren en seis jobs paralelos (Chromium, Firefox y WebKit × dev y preview; Chromium también la subruta), con la misma cobertura y alrededor de la mitad de tiempo total. Los cambios solo de documentación tampoco lanzan la CI en `main`. `checkout` y `setup-node` pasan a v5 (Node 24).
- **Dependencias:** nuevo workflow `Dependencies`. Si `package.json` cambia sin el lockfile al día, la CI de ese commit resuelve igualmente (con aviso) y el workflow sube `pnpm-lock.yaml` y vuelve a lanzar la CI con la instalación bloqueada.
- **Política (ADR-005, revisión 2026-11-08):** se admiten librerías de terceros estables y logotipos o arte de terceros, originales o alterados, para uso privado. ROMs comerciales, BIOS y datos de usuario siguen fuera del repositorio.
- **ADR-019:** Bits UI para los componentes de interfaz y las animaciones de Svelte.

### PS1: multidisco y CHD

- **Multidisco (`.m3u`):** la tarjeta pide todos los archivos del juego antes de arrancar; el núcleo arranca el primero y el puente añade los demás con su interfaz de control de discos.
  - **Cambiar de disco:** menú «Disco N de M» en la barra del reproductor y «Poner el disco N» en el menú de pausa. La tapa se cierra sola en unos dos segundos.
  - **Reinicio y batería:** un núcleo nuevo arranca con el disco que estaba en la bandeja.
  - **Identidad:** la del `.m3u` con todos sus discos; la tarjeta de memoria es una por juego.
  - **Partidas:** cargar una guardada con otro disco lo repone, y la barra lo muestra.
- **CHD (v5):** compilado con `HAVE_CHD` (libchdr BSD-3-Clause, LZMA SDK dominio público, Zstandard BSD-3-Clause o GPL-2.0, dr_flac Unlicense o MIT-0). Los 14 archivos y decodificadores están en el SBOM.
- **Fixtures:** `ps1TwoDiscDemo` (dos cue/bin propios, el segundo disco pinta en verde) y `ps1DiscChd` (CHD v5 sin comprimir). Tests unitarios y E2E de cambio de disco y arranque CHD.

### PS2: build de Play! y aislamiento de origen cruzado

- **Núcleo Play! en CI:** receta `tools/build-play.mjs` + `cores/play/CMakeLists.txt` (frontend libretro y puente `cartivo.cpp`, WebGL2 sobre `#cartivo-canvas`, disco con WORKERFS). Primer build `a56f8b2`: `play.js` 188 KiB y `play.wasm` 2,4 MiB, 16 dependencias con licencia identificada; `verify:core` lo comprueba. Aún sin integrar en la app: el gate sigue en `investigation`.
- **COOP/COEP en toda la PWA ([ADR-020](docs/adr/020-cross-origin-isolation.md)):** Vite dev y preview envían las cabeceras y el service worker las añade a todo lo que sirve, también a copias en caché guardadas sin ellas. E2E de `crossOriginIsolated` en dev, preview y sin red.
- **Content Security Policy e instalación verificada ([ADR-021](docs/adr/021-content-security-policy.md)):** la app construida y sus workers solo cargan y contactan su propio origen (`connect-src 'self'`, sin `eval`), y el service worker comprueba el SHA-256 de cada archivo que instala.
- **Discos:** cargar una Partida guardada con otro disco actualiza la bandeja; el menú de discos es un grupo de radio accesible; un `.cue` o `.m3u` demasiado grande o sin discos se rechaza con un mensaje claro.

### PlayStation 2 jugable (experimental)

- **PS2 en Cartivo con Play!** ([ADR-022](docs/adr/022-ps2-play.md), [H4-PS2](docs/compatibility/H4-PS2.md)): imágenes de un archivo (`.iso`, `.chd`, `.cso`, `.isz`) leídas bajo demanda y ejecutables `.elf`, sin BIOS; la consola corre en su hilo y el GS dibuja con WebGL2 en el lienzo del juego; DualShock 2 con sticks; Partidas con el estado de Play!. Sin memory card todavía.
- **Frontend propio** (`cores/play/src/cartivo.cpp`): el de libretro no funciona con el JIT de WebAssembly. Arranque y estados en el hilo de la consola, un fotograma por paso, y un juego que deja de responder se avisa en vez de bloquear.
- **Contrato:** `SurfaceDiscModule` (disco + superficie) y `threads` en los sistemas; lo común de N64 y PS2 con la GPU, en `packages/adapters/src/surface.ts`.
- **`.iso` y `.chd`** sirven a PlayStation y a PS2: sin elegir consola, más de 900 MiB es un DVD de PS2.
- **PS2 a cámara lenta en vez de pausa:** si el equipo no alcanza la velocidad del juego, este sigue más despacio y la cabecera muestra «Velocidad N %» (`slowMotion`, `FramePacer`).
- **PS2, primera QA con juegos reales:** las Partidas admiten hasta 64 MiB (la de un juego comercial no cabía en 8 y «Guardar y salir» fallaba), el fallo al salir dice su causa, y el sonido se reparte por fotograma (`AudioPace`) en vez de llegar a bloques.
- **Build de Play! tras la primera QA** (`9bb3810`): sonido en bloques de 4 ms (antes 100 ms por un ajuste que no se aplicaba), plazos de 30 s al arrancar, guardar, cargar y cerrar, fotograma perdido a los 20 s y el `GameConfig.xml` de Play! (arreglos para 47 juegos) dentro del módulo.
- **Resolución 3D automática** (ADR-023): N64 y PS2 se dibujan al múltiplo de su resolución que mejor llena la pantalla del equipo (hasta ×4), así que la pantalla completa no cambia nada; Cartivo la baja si el equipo no mantiene la velocidad y se puede fijar en «Ajustes del juego». Las consolas 3D se amplían con suavizado (antes, con píxel duro).
- **Fixtures:** `ps2ControlDemo` (ELF) y `ps2DiscDemo` (ISO 9660), con un ensamblador MIPS compartido (`mips.ts`) que también usa la de PlayStation (mismo ejecutable, byte a byte).
- **Límites:** probado solo con la demo propia; la compatibilidad y el rendimiento con juegos comerciales quedan para la QA del titular. Sin multidisco, `.cue`/`.bin`, vibración ni mejoras de resolución.

### Interfaz «el juego primero» (ADR-024)

- **Inicio de juegos:** el último juego destacado (Continuar y Partidas) y filas «Seguir jugando» y una por consola; desaparece la rejilla de consolas. «Añadir juego» abre el selector y un diálogo solo pregunta cuando hace falta (imagen que vale para PlayStation o PS2, pistas que faltan, archivo en espera). «Tus juegos» pasa a ser «Juegos».
- **Jugando, solo el juego:** el reproductor ocupa la ventana sobre negro, con un aviso breve de cómo pausar y avisos en las esquinas; el botón de pausa aparece al mover el ratón. F alterna la pantalla completa. Desaparecen las barras del reproductor, el pie de estado, el modo Focus y «Cargar ROM».
- **Una sola pausa** para ratón, teclado y mando (Reanudar, Guardar partida, Cargar partida, Opciones, Salir); Opciones reúne todo lo que estaba en las barras. El aviso de continuar gana Partidas y Salir.
- **Una sola interfaz:** las flechas del teclado recorren la pantalla como la cruceta, Y abre las Partidas del juego enfocado y la leyenda del mando depende de la pantalla.
- **Color:** degradados casi imperceptibles y el acento de cada consola; «¿Quién juega?» sin texto de apoyo y con avatares grandes. Menos texto en Juegos y Ajustes; «Recordar juegos nuevos» pasa a Ajustes › Almacenamiento.
- **Vista previa de Pantalla vectorial:** en lugar de la imagen de antes y después, dos diagramas: dónde queda la imagen en esta ventana y una lupa de unos píxeles, cada uno tan ancho como lo dibuja el navegador, que muestra si miden igual y el suavizado.
- **Sonidos de interfaz** con «Interface Sounds» de Kenney (CC0), nunca mientras se juega ni para el ratón; se apagan en Ajustes › Sonido.
- **Pruebas:** `home-view`, `ui-sound-gate`, `gameCandidates` e intent Y; E2E reescritas para el inicio, la pausa y Opciones, y un volcado del árbol accesible cuando una E2E falla en la CI.

### Carátulas, nombre oficial y ficha (ADR-025)

- **Reconocimiento local:** al volver al inicio, cada juego de la biblioteca se busca en un índice propio por consola, generado desde libretro-database (`ede7f0e`, No-Intro y Redump, 1,22 MB gzip y precacheado). Cartuchos por CRC32 sin cabeceras; discos por la pista de arranque o el serial de `SYSTEM.CNF`. Nada del juego sale del dispositivo; los discos comprimidos aún no se reconocen.
- **Nombre oficial** con región, disco y serial en el inicio, Juegos, la pausa y la búsqueda.
- **Carátula, pantalla de título y captura** de libretro-thumbnails, solo con conexión y con «Descargar carátulas» activado; se guardan en el dispositivo (OPFS `art/`), con reintentos espaciados (máximo 5) y motivo visible si faltan. La CSP amplía `connect-src` solo a esa ruta.
- **Información:** ficha de cada juego con Jugar, Partidas, datos, cómo se reconoció y atribución; la **Y** del mando la abre.
- **Pruebas:** `game-index`, `game-index-files`, `checksum`, `match-bytes`, `system-cnf`, `recognize`, `art-queue`, `art-store`; E2E `covers.spec.ts` y la excepción de la CSP en `pwa.spec.ts`.
- **«Añadir» siempre detecta la consola:** el «Añadir» de una fila ya no limita a esa consola; cualquier juego va a su fila, y la fila solo decide un archivo que dos consolas podrían leer (`detectGame`).
- **Pulido visual:** tipografía Onest (OFL-1.1, local), logotipos de Cartivo en las filas, el destacado y las tarjetas sin imagen; «Añadir juego» con texto en la cabecera; avisos flotantes; cabeceras de Juegos y Ajustes alineadas; botones y filtros más sobrios.

### Pantalla encendida mientras juegas (ADR-026)

- Mientras un juego corre, la pantalla no se oscurece ni se bloquea (Screen Wake Lock), en cualquier consola; en pausa o al salir se suelta. Se desactiva en Ajustes › Pantalla.

### Proporción de píxel original

- NES, SNES, Master System y Mega Drive se ven con píxeles de 8:7, como en un televisor NTSC, en lugar de estirar la imagen a 4:3: una línea mide 256 × 8/7 píxeles cuadrados en todos sus modos (8:7 a 5,37 MHz; Mega Drive H40, 32:35 a 6,71 MHz). Fuentes: [nesdev «Overscan»](https://nesdev.org/wiki/Overscan) y [libretro «Correct geometry»](https://forums.libretro.com/t/correct-geometry-aspect-ratio-for-different-systems/1502). Los juegos PAL se muestran con el ancho NTSC.
- «Entero corregido» usa la cuadrícula entera más cercana a la forma del píxel en cualquier consola (NES a ×4: 5 columnas por píxel).

### Escalado «Automático» (ADR-026)

- Nuevo modo por defecto en Pantalla: calcula en píxeles físicos (también con Windows al 125 % o 150 %), conserva líneas enteras si casi llenan el alto y, si no, llena el alto con una imagen nítida sin columnas desiguales. Se adapta solo al entrar en pantalla completa o cambiar la ventana.
- El lienzo vuelve a dibujarse al cambiar de tamaño, también en pausa. «Ajustar», «Píxel entero» y el entero corregido siguen disponibles.

### Resolución nativa por consola

- Mega Drive, Master System, SNES y PS1 envían cada modo de vídeo a su tamaño real, en lugar de estirarlo o recortarlo: H32 a 256 de ancho, PAL V30 y overscan PAL completos, alta resolución de SNES a 512 y los modos de PS1 sin estirar a 640×480. Se siguen viendo a 4:3.
- Los fotogramas llevan su tamaño (`EmulatorCore.video`, `cartivo_width`/`cartivo_height`); el lienzo y las miniaturas lo siguen.

### PS2: memory card (ADR-022)

- Lo que un juego guarda en su memory card ya no se pierde al salir: se guarda como la batería de las demás consolas, una tarjeta por juego.
- «Copias de partida» exporta e importa la tarjeta (base64, `cartivo-ps2-card-v1`).

### PS2: medir y acelerar en equipos modestos (ADR-022, ADR-026)

- Play! compilado con `-O3`, LTO y SIMD de WebAssembly, y con 768 MiB de memoria fija.
- Contadores del núcleo (GS frente a espera de la consola) en «Rendimiento de la sesión».
- «Copiar informe»: la sesión en texto, con GPU, hilos y navegador, para comparar equipos y builds.
- PS2 empieza a ×1 en GPU integradas; se cambia en Opciones.

### Documentación para agentes y mejoras por defecto (ADR-026)

- **ADR-026:** las mejoras que hacen el juego más jugable vienen activadas y se pueden desactivar; lo que cambia el juego sigue siendo opcional. Actualiza AGENTS.md, el plan técnico (§1.5) y ADR-023.
- **AGENTS.md:** nueva sección «Ciclo de CI» (PR en borrador temprana, `cancel-in-progress`, log del job fallido, Prettier del repo).
- **docs/ai/CONTEXT.md:** recetas de `detectGame`, `game-name.ts`, reconocimiento y logotipos; trampas nuevas (OPFS en WebKit de Playwright, red de Workers en E2E, `style` tras `{...props}` en Bits UI, `svelte-ignore`, assets incrustados frente a la CSP, `node_modules` traídos de un equipo enlazado).
- **Plan técnico (revisión 12):** cola reordenada con «PS2 · rendimiento en equipos modestos» primero; tareas hechas fuera de la cola; deuda actualizada.

### PS1: opciones de imagen y prueba de resistencia (ADR-026)

- «Resolución interna ×2» (gpu_neon dibuja el 3D al doble) y «Tramado original» en Opciones y Ajustes › Pantalla; se aplican desde el siguiente fotograma, se recuerdan por consola y sobreviven a un reinicio. Por defecto, la imagen original.
- `pnpm test:soak`: 10 minutos de la demo de PS1 en el núcleo WASM con memoria estable y audio al ritmo del juego (opcional por su duración; `CARTIVO_SOAK_MINUTES` la acorta o alarga).

### Estilos: prefijos automáticos y tokens (ADR-027, PR E1)

- Lightning CSS añade los prefijos para Chrome/Edge 111+, Firefox 113+ y Safari 16.4+. El difuminado de la pausa y los avisos ya se ve en Safari 16.4–17.
- `theme.css` legible y por secciones, con tokens de color, forma, movimiento y capas que usan los componentes. La imagen es la misma: las capturas de cada pantalla, en escritorio y móvil, coinciden píxel a píxel.

### Estilos: piezas comunes (ADR-027, PR E2)

- Interruptores (`Switch.svelte`), tarjetas de elección (`.choice-card`) y grupos de opciones iguales en la pausa y en Ajustes. En Ajustes › Pantalla desaparecen los marcos nativos de los grupos y cada explicación va bajo su nombre.
- Todos los ajustes de activar o desactivar son interruptores con su explicación dentro; el lector de pantalla lee el nombre y después la explicación.

### Interfaz: móvil y Ajustes (ADR-027, PR E3)

- En el móvil la cabecera ya no se desborda: el logotipo en su fila y debajo, en una sola fila, Inicio, Juegos, Buscar, Añadir juego (solo el icono; su nombre se mantiene para el lector de pantalla), Ajustes y el perfil. En los móviles más estrechos (340 px o menos) Inicio se oculta, porque el logotipo ya vuelve al inicio.
- Márgenes que respetan la muesca y las esquinas redondeadas del móvil (`env(safe-area-inset-*)`).
- Ajustes se lee a un ancho cómodo, con el título alineado con sus pestañas. Las acciones de cada panel tienen aire respecto a los interruptores.

### Inicio: zona de carga y cabecera mínima

- Zona de carga en Inicio con la biblioteca vacía: un clic abre el selector de archivos y la zona muestra si hay un mando listo. En pantallas táctiles dice «Toca para elegir tu juego». Con juegos no aparece, porque «Añadir juego» de la cabecera y soltar en cualquier pantalla hacen lo mismo.
- Una ROM arrastrada sobre cualquier pantalla fuera de una partida cubre la ventana con «Suelta para jugar» y se juega al soltarla.
- Cabecera con solo logotipo (va a Inicio), Juegos, Añadir juego con icono de cartucho, Ajustes con una rueda dentada clásica y el perfil. Fuera Inicio y Buscar; la búsqueda sigue en Juegos.
- Fuera las tarjetas «Añadir» de cada fila de consola: la consola se detecta sola.

### Pausa: Controles

- Nueva entrada «Controles» en la pausa: los botones de esa consola con su tecla y su botón en el mando conectado, rotulado como ese mando (Xbox, PlayStation o Nintendo). «Cambiar controles» abre la página completa; el enlace sale de Opciones.
- En el móvil, el panel abierto en la pausa ocupa todo el ancho y ya no se corta.
- El mando estándar va por posición (ADR-006): el botón inferior es B (Cruz en PlayStation, A en N64) y el derecho A (Círculo). Antes, con un mando de PlayStation, ✕ daba Círculo. La interfaz sigue confirmando con el botón inferior.
- En N64, el panel muestra el stick como stick (teclas de dirección o stick izquierdo) y la cruceta solo en el mando. «Controles» no aparece si el juego no pudo arrancar, y se rotula el mando que juega de verdad, no el primero conectado.

### Acerca de

- Nueva página «Acerca de» (`#acerca`) desde el icono de información de la cabecera, también antes de elegir perfil: consolas compatibles con su logo de Cartivo y una frase sencilla (las experimentales, «En pruebas»), qué se queda en el dispositivo y licencias de Cartivo, de cada núcleo con las consolas que mueve y de los componentes de la app, con enlace a cada texto.
- La cabecera de Juegos, Ajustes y Acerca de es un solo componente (`PageHead.svelte`).

### Primer arranque con un comando

- `tools/setup/setup.sh` (Linux, macOS, WSL, Git Bash), `tools/setup/setup.ps1` (PowerShell 5.1 y 7) y `setup.cmd` (cmd.exe): instalan fnm, el Node de `.node-version`, el pnpm de `packageManager` y las dependencias, y verifican los núcleos; opciones para Chromium de E2E y comprobaciones.
- `.gitattributes`: LF en todos los checkouts (Prettier lo exige; Git para Windows convertía a CRLF), CRLF en los scripts de Windows y los avisos de terceros byte a byte.
- `setup.sh` sin terminal (CI, tubería) ya no sale en silencio: explica qué instalar. `setup.ps1` no se detiene si corepack avisa en Windows PowerShell 5.1; sigue con npm.

### Robustez tras las fusiones

- Las licencias y avisos se abren como texto también con la app instalada: el service worker servía la app en cualquier navegación. Se sirven en UTF-8 (antes, «—» salía como «â€”»).
- El núcleo de PS1 vuelve a la build deliberada de la #54 (`8e94887…`); la #50 había traído una recompilación no pedida.
- Los workflows de núcleos ya no recompilan cuando una rama trae `main` con un `.build-request` ya atendido (job `gate`).

### Aviso de rendimiento y consola de build limpia

- Si «Automático» baja la resolución de N64 o PS2 por falta de velocidad, ya no sale como error ni pausa la partida: un aviso dorado avisa de que la próxima vez se verá a una resolución menor y el juego sigue (ADR-026).
- La build y `vite preview` ya no imprimen el informe de tiempos de Rolldown ni el aviso de `svelte.config.js` (`apps/web/svelte.config.js` deja explícita la configuración por defecto).

### PS2: discos `.cue`/`.bin` y consola detectada por el disco

- Los juegos de PS2 en CD volcados como `.cue` con sus `.bin` (MODE1 o MODE2) se abren, sin cambiar el núcleo (ADR-022 §3 bis).
- Una `.iso` o un `.cue` que puede ser de PlayStation o de PS2 ya no pregunta la consola: se lee de su `SYSTEM.CNF`. Solo se pregunta si el disco no lo dice.
- El flujo de abrir archivos sale de `App.svelte` a `open-files.ts`, con pruebas.

### Nintendo DS (melonDS)

- Nueva consola, experimental: cartuchos `.nds` descifrados de hasta 256 MB, sin BIOS ni firmware de Nintendo, con batería, Partidas y reconocimiento No-Intro (ADR-028).
- Dos pantallas en tres disposiciones (una sobre otra, lado a lado o una grande que se intercambia) y pantalla táctil con ratón, dedo o mando (stick derecho y R2).
- Las copias cifradas, los exclusivos de DSi y los archivos incompletos se rechazan explicando el motivo.
- La cámara lenta de DS y PS2 ya no se queda activada en navegadores que repintan a menos de 60 Hz si el equipo va sobrado.
- Del reproductor salen `GameOverlay.svelte` y `game-notices.svelte.ts`, sin cambios a la vista.

### Fallos vistos con juegos reales

- SNES: los juegos con chip Super FX ya no se quedan en negro (el puente no decía al núcleo a qué velocidad iba el chip).
- NES: se abren los archivos con cabecera NES 2.0 de los cartuchos ya admitidos.
- N64: unos tirones al empezar ya no bajan la resolución de las siguientes partidas si el equipo va sobrado.
- Logo de Nintendo DS en «Acerca de», el inicio y la carga; preparados los de Dreamcast, GameCube, Game Gear y PSP, que no se muestran hasta que exista su consola.

### Game Gear

- Nueva consola, experimental: cartuchos `.gg` de hasta 4 MB con el núcleo de Master System y Mega Drive, sin BIOS. Imagen a 4:3 como su pantalla, batería, Partidas, reconocimiento No-Intro y su logo (ADR-014).
- También se abren los cartuchos de Game Gear que llevan dentro un juego de Master System.

### Más juegos que se abren y menos interrupciones

- Se abren juegos dentro de un `.zip`, y varios a la vez (o una carpeta arrastrada): Cartivo pregunta cuál jugar. Los `.7z` y `.rar` se rechazan explicando qué hacer.
- La consola se reconoce por el contenido si la extensión está equivocada. Un disco de Sega Saturn, Mega-CD o Dreamcast se dice, en vez de preguntar entre PlayStation y PS2.
- NES: unos 40 mappers con TetaNES en lugar de cinco, PAL (a velocidad NTSC) y cabeceras sucias. Game Boy: MMM01, HuC1, HuC3 y Game Boy Camera. Mega Drive: `.smd` y cartuchos sin el texto «SEGA». PlayStation: `.img` con sus `.sbi`/`.sub`/`.ccd` y varios discos sin `.m3u`.
- Un equipo que no llega a la velocidad ya no pausa la partida: un aviso, una vez, y el juego sigue más lento (ADR-026).
- Los errores y preguntas al abrir un juego se ven en cualquier página (antes, solo en Inicio), y hay un aviso mientras se abre.
- Los archivos con nombre de catálogo se muestran sin etiquetas ni extensión («Golden Sun», no «Golden Sun (Spain).gba»).
- De `App.svelte` salen `game-opener.svelte.ts` y `Notices.svelte`.

### Mandos

- Un aviso al conectar o desconectar un mando, con su nombre y si es compatible, le falta asignar sus botones o no sirve. También durante la partida y a pantalla completa.
- Un mando conectado a mitad de partida se puede usar al momento. Si se desconecta, la pausa dice por qué, y al volver sigue funcionando aunque cambie de puerto.
- Controles: el dibujo lleva los nombres del mando (✕, ○, LB…) y se ilumina al pulsar, sin activar la prueba. Se puede cambiar un solo botón.
- Las asignaciones guardadas se aplican solas. Un mando asignado también mueve los menús.
- Se pueden asignar mandos genéricos con la cruceta en un solo eje, gatillos que descansan en un extremo o menos botones.
- La leyenda, la pausa y el aviso de inicio usan los nombres y colores de los botones de cada mando.
