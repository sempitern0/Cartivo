# Interfaz «el juego primero» y sonidos de interfaz — diseño

Fecha: 2026-11-28 · Estado: propuesta, pendiente de aprobación del titular · Maqueta: lienzo «Cartivo · Rediseño UX» (seis pantallas, privado del titular: https://claude.ai/artifact/BBDmkDPDTnYKcPr8iL2fs4). Es la referencia visual de tamaños, cabecera, pausa y leyenda; lo marcado *(decisión de Claude)* son llamadas del implementador que el titular puede corregir.

## Intención

Cartivo funciona, pero se presenta como un panel técnico: rejilla de consolas, barras con cuatro y cinco botones, pies de estado, paneles plegados y mucho texto explicativo. El titular quiere que se sienta como una app para jugar, con la sencillez de Netflix: abrir, elegir quién juega, elegir juego y jugar, con el mínimo de pasos y nada que distraiga. El color y el fondo deben ayudar a concentrarse y meter en el ambiente de la consola.

## Objetivos

- **Perfiles primero:** lo primero al abrir la PWA es «¿Quién juega?», como ahora.
- **El juego es el contenido:** el inicio muestra juegos (el último en grande, luego filas), no consolas.
- **Jugando, solo el juego:** sin barras ni botones visibles; todo lo demás vive en una pausa única.
- **Una sola interfaz** para ratón, teclado y mando, diseñada primero para el mando; con el mando solo cambian detalles de presentación.
- **Paleta actual de Cartivo** (evoca la PS1), degradados casi imperceptibles, color por consola.
- **Sonidos de interfaz** breves al moverse, elegir, volver y pausar.

## No objetivos

- Carátulas descargadas de internet o metadatos de juegos (nada sale del dispositivo; sería otra decisión y otro ADR).
- Color de ambiente sacado de la captura de la partida (descartado por el titular: «de momento nada complicado»).
- Cambios en núcleos, Worker, protocolo, formato de partidas o almacenamiento.
- Controles táctiles en móvil e inglés (siguen pendientes).
- Interfaz distinta según el dispositivo de entrada.

## Anti-objetivos (fracaso aunque «funcione»)

- Perder una capacidad existente (Partidas, exportar/importar, batería, cambio de disco, núcleo alternativo, controles, resolución, ocultar/borrar juegos) por esconderla sin camino para llegar a ella.
- Un paso más para jugar que hoy.
- Una pantalla que no se pueda manejar entera con mando (salvo lo que el navegador impide, ver Restricciones).
- Romper accesibilidad: foco visible, contraste AA, objetivos de 44 px, nombres accesibles, `prefers-reduced-motion`.
- Sonidos molestos: durante el juego, al pasar el ratón o sin forma de apagarlos.

## Restricciones

- **El mando no es un gesto del usuario para el navegador** (la especificación HTML solo cuenta teclado, ratón y táctil): desde el mando no se puede abrir el selector de archivos, pedir pantalla completa ni arrancar audio. Ya documentado para el selector en `docs/DESIGN.md`.
- Reglas de `AGENTS.md`: Bits UI para componentes accesibles (ADR-019), animaciones de Svelte, `claimPadWhile` para quien lea el mando, sin dependencias sin consumidor, CSP de ADR-021 (todo del mismo origen), partidas con escritor único y «Guardar y salir» confirmado.
- **E2E:** unas 60 aserciones buscan botones por su texto actual («Gráficos», «Guardar y salir», «Reanudar juego»…). Cada fase reescribe las suyas; la CI debe acabar cada fase en verde.
- `ControlsPanel.svelte` (1004 líneas) y `Player.svelte` (982) ya rozan el límite de cohesión: el rediseño debe reducirlos, no ampliarlos.

## Enfoques considerados

1. **Rehacer las pantallas actuales por fases en una sola PR (elegido).** Se conserva la lógica que funciona (perfiles, biblioteca, Partidas, `pad-navigation`, pantalla completa, Worker) y se cambia la presentación pantalla a pantalla; cada fase deja la app usable y la CI verde. Coste: reescribir E2E por fases.
2. **Interfaz nueva en paralelo con interruptor:** nunca rompe la actual, pero duplica lógica durante semanas y crea andamiaje sin consumidor (contra `AGENTS.md`).
3. **Reescritura de golpe:** la más rápida de empezar y la más arriesgada; rompe todas las E2E a la vez, sin punto estable intermedio.

El titular dejó la forma de construirlo en manos de Claude («Haz esta integración en una PR»); se eligió la 1.

## Decisiones del titular

- Perfiles como primera pantalla.
- Le encantan las pantallas de la maqueta.
- Degradados más sutiles; paleta actual de Cartivo.
- Color de ambiente: **siempre el de la consola**.
- Una PR para la integración.
- Sonidos de interfaz: pensar la integración y proponer assets gratuitos.

## Diseño

### Color y fondo
- Fondo `--bg` (#111218) casi plano. El único degradado es un brillo radial del acento al 8–10 % de opacidad: azul en «¿Quién juega?», el acento de la consola del juego destacado en el inicio y en la pausa.
- **Acento por consola** (ya existe en `accent.ts`): coral para cartuchos de sobremesa, oro para portátiles, violeta (`--profile-4`, #a98be8) para discos.
- Tarjetas sin captura: superficie (`--surface`) con un degradado del acento de su consola al 20 %, y el nombre del juego.
- Jugando: negro puro alrededor del juego, sin marco ni brillo (sustituye al marco con brillo azul actual).

### 1 · ¿Quién juega?
Como ahora (ADR-016) con el estilo de la maqueta: avatares grandes centrados, el último jugador enfocado, «Añadir» y «Gestionar perfiles» debajo, leyenda de mando. Se reutiliza `ProfilePicker.svelte`; cambia la presentación, no el flujo de crear, editar y borrar.

### 2 · Inicio (sustituye a «Elige una consola»)
- **Cabecera:** logo (vuelve al inicio), Inicio, Juegos, Buscar, Añadir, Ajustes y el avatar del perfil (vuelve a «¿Quién juega?»). Sin «Tus juegos» como botón aparte (es «Juegos»). **Instalar app** sigue apareciendo en la cabecera solo cuando el navegador lo ofrece, y «Actualizar ahora» solo en el inicio, como hoy *(decisión de Claude)*.
- **Destacado:** el último juego jugado a toda anchura: su captura de «Al salir» (o la tarjeta de relleno), consola y fecha, título grande y dos botones: **Continuar** (o **Jugar** si no hay partida) y **Partidas** (abre el panel de Partidas de ese juego antes de arrancarlo; si no es posible sin núcleo, arranca y abre Partidas en pausa: decisión del implementador, ver «Abierto»).
- **Qué hace cada botón** *(decisión de Claude)*: el botón principal de una tarjeta sigue la regla actual de ADR-018 (`chooseResume`): **Continuar** si el perfil tiene la partida «Al salir» compatible, y la carga directamente, sin volver a preguntar; **Jugar** si no la tiene (las ranuras numeradas y la batería no cuentan para esa etiqueta; la batería se carga siempre). El aviso «Continuar o Empezar de nuevo» (`ResumeOffer`) solo aparece cuando el juego se abre desde un archivo del disco (soltar o elegir) y ya tenía «Al salir».
- **Filas** que se recorren con la cruceta: «Seguir jugando» (los recientes con captura, apaisadas) y una fila por consola con juegos (retrato), cada una terminada en «Añadir». La fila se desplaza siguiendo al foco.
- **Biblioteca vacía:** solo un gran «Añade tu primer juego» (con mando: «Añade tu primer juego con el teclado o el ratón»).
- Desaparecen la rejilla de consolas, `ConsoleCard`, la franja «Continuar» actual y la estantería «Ver todos tus juegos». Soltar un archivo en cualquier parte del inicio sigue abriéndolo (detección por extensión, ya existe).
- La entrada oculta `#demo/<consola>` se mantiene para pruebas.

### 3 · Añadir juego
*(decisión de Claude para no añadir pasos)*: **«Añadir» abre directamente el selector de archivos del sistema**, en un clic como hoy «Jugar» en la tarjeta de consola. El «Añadir» del final de la fila de una consola fija esa consola (filtro de extensiones y sin pregunta de ambigüedad); el «Añadir» de la cabecera o de la biblioteca vacía deduce la consola del archivo (`systemForFile`, reglas de tamaño existentes).

El **diálogo** de la maqueta (Bits UI) solo aparece cuando hace falta algo más que el archivo:
- **ambigüedad:** botones grandes por consola (hoy: `.iso`/`.chd` de hasta 900 MiB, PlayStation o PS2);
- **faltan pistas** de un disco de varios archivos (`.cue`/`.m3u`): la lista de las que faltan y **Elegir archivos**, lo que hoy hace `ConsoleCard`;
- **archivo en espera** abierto desde el sistema durante una partida: «Jugar {archivo}» o descartarlo, lo que hoy hace la tarjeta;
- **soltar** un archivo sobre el inicio: lo abre directamente si la consola es clara; si no, el diálogo pregunta.

Tras elegir, se juega directamente, como ahora. La opción «Recordar juegos nuevos» y la nota de privacidad pasan a Ajustes › Almacenamiento.

### 4 · Juegos (`#juegos`, hoy «Tus juegos»)
Se conserva la página y sus capacidades (buscar, chips de consola, orden, menú «⋯» con Ocultar, Borrar mi progreso y Eliminar del dispositivo, Ocultos para ti) con el nuevo estilo de tarjetas. Es el sitio de la gestión; el inicio no lleva menús.

### 5 · Jugando
- Solo la imagen del juego sobre negro.
- Al arrancar, un aviso breve («Esc o Select + Start para pausar», según el dispositivo) que se desvanece.
- Avisos discretos en una esquina («Partida guardada», «Partida cargada», «Velocidad N %» en PS2 lenta). Los errores siguen en un aviso destacado (`role="alert"`).
- Desaparecen: barra superior (`PlayerToolbar`), acciones bajo el vídeo (`PlayerActions`), pie de estado del mando (`DeviceStatus`), modo Focus. «Activar sonido» se mantiene cuando el navegador bloquea el audio.
- **F** pasa a alternar pantalla completa (el teclado sí es gesto del usuario); F5/F9 siguen igual.
- El aviso «Continuar o Empezar de nuevo» al reabrir un juego (`ResumeOffer`) se mantiene con el estilo nuevo.

### 6 · Pausa (única para todas las entradas)
Menú lateral sobre el juego difuminado y oscurecido, con halo del acento de la consola:
1. **Reanudar**
2. **Guardar partida** (ranura 1, como F5)
3. **Cargar partida** (panel de Partidas actual, restilado)
4. **Opciones** → subpanel con: Pantalla y resolución (`DisplayOptions`), Sonido (silenciar y volumen, lo que hoy hace el botón de la barra), Cambiar disco (si hay varios), Controles (lleva a Ajustes › Controles con el juego en pausa, como hoy), Pantalla completa, Botones Select y Start en pantalla (`tapControl`, para quien juega solo con ratón), Reiniciar consola, Copias de partida (batería) y Acerca del núcleo. *(decisión de Claude: nada de lo que hoy está en la barra o bajo el vídeo se pierde; todo cae aquí)*
5. **Salir** (guarda y sale; confirma el guardado antes de cerrar, igual que hoy «Guardar y salir»).

Se abre con Esc, Select + Start o un botón discreto que aparece al mover el ratón sobre el juego (único control visible con ratón; se oculta a los 2 s). B o Esc reanudan. Sustituye a `PauseMenu` (hoy solo con mando) y a `FullscreenPause`. «Cargar ROM» desaparece: se sale y se elige otro juego.

### 7 · Ajustes
Se mantienen las pestañas con menos texto: Pantalla, Sonido (añade «Sonidos de la interfaz»), Controles, Interfaz, Almacenamiento (añade «Recordar juegos nuevos»), Avanzado. Recortar textos explicativos a una línea; lo técnico sigue en Avanzado.

### Mando (una sola interfaz)
- Con el mando como entrada (`input-mode`, automático): foco siempre visible (la tarjeta enfocada crece un 6–8 % con borde blanco; sin crecer si `prefers-reduced-motion`), leyenda abajo con los botones de la pantalla, sin «Añadir» ni «Buscar».
- Con ratón: resaltado al pasar, sin leyenda.
- Atajos de mando en el inicio: A jugar o continuar, Y Partidas del juego enfocado, B «¿Quién juega?» (desde el inicio) o volver.

### Sonidos de interfaz
- **Momentos:** mover el foco (entre tarjetas, opciones, pestañas), elegir (A, Enter o Espacio sobre un control), volver o cerrar (B, Esc), abrir la pausa, y error. Al arrancar un juego, un sonido de confirmación antes de que el núcleo tome el audio.
- **Cuándo no:** nunca mientras el juego corre; nunca al pasar el ratón; con ratón, no al hacer clic (solo navegación con teclado o mando), para no ensuciar el uso con ratón. Sin sonido en arranques sucesivos rápidos (limitar a uno cada ~40 ms para «mover» al mantener la cruceta).
- **Volumen:** interruptor «Sonidos de la interfaz» en Ajustes › Sonido, activado por defecto, por dispositivo (como el volumen actual). Nivel fijo bajo multiplicado por el volumen general; respeta el silencio general.
- **Técnica:** un módulo pequeño (`apps/web/src/ui-sound.ts`) con un `AudioContext` propio, búferes decodificados una vez y reproducidos con `AudioBufferSourceNode`; sin dependencias. Se engancha en `pad-navigation` (movimiento y elección con mando), en el manejo de flechas/Enter/Esc del teclado y en la apertura de la pausa. El contexto se reanuda en el primer gesto de teclado o ratón; **con solo el mando, la interfaz suena desde la primera pulsación de teclado o ratón de la visita** (restricción del navegador; si la app ya desbloqueó el audio del juego, también vale).
- **Assets:** «Interface Sounds» 1.0 de Kenney, **CC0** (100 sonidos WAV, 44,1 kHz, la mayoría de 2 a 30 KB), espejo en GitHub `Calinou/kenney-interface-sounds` (commit `4596a49`). Selección propuesta (afinable al oído): mover `tick_002` (23 ms), elegir `select_001` (62 ms), volver `back_001` (68 ms), pausa `open_001` (148 ms), salir de la pausa `close_001`, error `error_004`, arrancar juego `confirmation_001`. Unos 80 KB en total, WAV tal cual (compatibilidad universal), precacheados por el service worker como el resto de assets. Procedencia y licencia en `LICENSES.md` y `apps/web/public/licenses/`.

## Fases (cada una con la CI en verde)

1. **Base visual:** tokens de color y brillo sutil en `theme.css`, estilo de foco/tarjeta compartido; «¿Quién juega?» restilado.
2. **Inicio y añadir juego:** destacado, filas, diálogo de añadir, biblioteca vacía; retirar rejilla de consolas y franja actual; E2E del inicio.
3. **Jugando y pausa única:** quitar barras, acciones y pie; pausa nueva con Opciones; F a pantalla completa; E2E del reproductor (la parte más grande).
4. **Juegos y Ajustes:** estilo de tarjetas en Juegos, recorte de textos en Ajustes, opciones movidas.
5. **Sonidos de interfaz:** módulo, assets, ajuste, enganches; pruebas.
6. **Documentación:** `docs/DESIGN.md` reescrito, ADR del rediseño (sustituye lo que contradiga ADR-012/018 en la presentación), CHANGELOG, plan técnico, licencias.

## Validación

- Unitarias de lo nuevo con lógica (selección del destacado y de las filas, deducción de consola ambigua, limitador y reglas de `ui-sound`).
- E2E reescritas: perfiles → inicio → jugar demo → pausa → guardar → salir, con teclado, ratón y mando sintético; Partidas, Opciones (resolución, disco, controles), Juegos (ocultar, borrar, eliminar).
- `pnpm verify:core`, `check`, `lint`, `test`, `build`; E2E en dev y preview (cambian assets y SW).
- Revisión thermo-nuclear final antes de pedir la fusión.
- **QA real del titular:** mando físico, sonidos al oído, pantalla completa, PWA instalada.

## Abierto (para el implementador, salvo que el titular diga otra cosa)

- «Partidas» desde el destacado del inicio: abrir el panel sin arrancar el núcleo si las miniaturas y metadatos ya están en `states` (probable), si no, arrancar en pausa con el panel abierto.
- Número de juegos por fila antes de desplazar y tamaño exacto de tarjetas en móvil (las filas pasan a deslizar con el dedo; el destacado se apila).
- Si `ConsoleCard`, `RecentGames`, `ContinueCard`, `PlayerToolbar`, `PlayerActions`, `DeviceStatus`, `FullscreenPause` y `PauseMenu` se borran o se reconvierten: borrar lo que quede sin consumidor.
