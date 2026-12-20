# Diseño y UX de Cartivo

## Identidad

Paleta propia evocadora de la época PSX. Tokens (color, forma, movimiento y capas) en `apps/web/src/theme.css`; el CSS se escribe sin prefijos y Lightning CSS los añade para los navegadores de [ADR-027](adr/027-css-navegadores-y-tokens.md).

| Token              | Color                 | Uso                                            |
| ------------------ | --------------------- | ---------------------------------------------- |
| Coral              | `#ED5871`             | Acento; error siempre acompañado de texto      |
| Azul               | `#619DE5`             | Acción principal, enlaces, brillo de selección |
| Turquesa           | `#40C2AE`             | Acento secundario, estados activos             |
| Dorado             | `#E9C45E`             | Acento (capturas de tecla, paleta)             |
| Fondo              | `#111218`             | Base, con degradado azul tenue arriba          |
| Superficie         | `#1B1D26`             | Tarjetas y paneles                             |
| Texto / Secundario | `#F3F1ED` / `#B3B5C2` | Lectura / explicaciones                        |

**Arte de terceros permitido para uso privado** (ADR-005, revisión 2026-11-08): logotipos de consolas, originales o alterados, y otro arte se pueden usar mientras Cartivo no se distribuya, anotando su procedencia en `LICENSES.md`. Cada consola se identifica con su logotipo dentro del marco de Cartivo (borde turquesa a coral y sello «C»; `apps/web/src/assets/consoles/`, cargados por `console-art.ts`). Una consola sin logotipo conserva la insignia dibujada (`ConsoleIcon.svelte`): el mismo marco alrededor de una silueta genérica de hardware (cartucho, portátil, mando o disco). Iconos propios en `apps/web/src/icons.ts`, decorativos (`aria-hidden`); el nombre accesible lo lleva el control.

## Principios

- **El juego primero** ([ADR-024](adr/024-interfaz-juego-primero.md)): el inicio muestra juegos, no consolas; jugando solo se ve el juego, y todo lo demás vive en una pausa única. Menos botones y menos texto: una línea de ayuda como mucho.
- **Una acción principal por pantalla.** Lo técnico (núcleo, diagnóstico, laboratorio) vive plegado en opciones avanzadas.
- **Automático primero, corrección manual accesible.** Mando y teclado se detectan; pantalla con valores fieles al original.
- **Color y fondo:** el negro azulado de Cartivo casi plano; el único degradado es un brillo del acento al 8–10 % (azul en «¿Quién juega?», el de la consola en el destacado y en la pausa, clase `.glow`). Las tarjetas sin captura llevan el acento de su consola al 20 %. Jugando, negro puro.
- **Accesible:** contraste AA, objetivos de 44 px, anillo de foco discreto (2 px, blanco cálido translúcido) y nunca sobre la imagen del juego, estados con texto además de color, `prefers-reduced-motion`.
- **Piezas comunes** (`theme.css`): interruptor (`Switch.svelte`) para todo lo que se activa o desactiva, con su explicación debajo del nombre; tarjeta de elección (`.choice-card`) cuando se elige una opción entre varias, con el control invisible cubriendo la tarjeta para que ratón, teclado y mando acierten igual; grupos (`fieldset`) sin marco, con el título en gris.
- **Movimiento sobrio:** un único momento orquestado por pantalla (las fichas de perfil entran escalonadas), entradas de vista breves y respuestas a lo que hace el usuario: elevación al pasar o enfocar, leve hundimiento al pulsar y realce al arrastrar un archivo. Todo se apaga con `prefers-reduced-motion` (regla global en `theme.css`).

## Pantallas

### ¿Quién juega? (perfiles, ADR-016)

Aparece en cada visita, antes del inicio, y empieza enfocado en quien jugó por última vez: Enter o A juegan al momento. Solo el título, sin texto de apoyo. Avatares de iniciales de 168 px sobre un color de la paleta, con el nombre debajo; al enfocar o pasar el ratón, el avatar se eleva y lo rodea un anillo blanco. La última ficha es **Añadir**; debajo, **Gestionar perfiles** (pastilla). Crear, editar y borrar ocurren dentro de la propia ficha; Escape o B los cierran. Sin contraseña.

**Foco al jugar:** mientras hay un juego abierto, el mando solo recorre la pausa. Al salir, el foco vuelve al control que lo inició (el juego en el inicio), y no al principio de la página.

### Inicio

Menos es más: cargar, conectar el mando, jugar. Cabecera: logo (vuelve al inicio), **Juegos**, **Añadir juego** (pastilla blanca con el icono de cartucho; abre el selector de archivos del sistema), **Acerca de** (icono de información: consolas, privacidad y licencias; también en «¿Quién juega?»), **Ajustes** (rueda dentada clásica) y el avatar del perfil, que vuelve a «¿Quién juega?» (B con mando). **Instalar app** aparece solo cuando el navegador lo ofrece; «Actualizar ahora», solo aquí. En el móvil, el logotipo va en su fila y los demás controles en una sola fila debajo; **Añadir juego** se queda en su icono y conserva el nombre para el lector de pantalla.

- **Destacado:** el último juego jugado a lo ancho: su captura de «Al salir» fundida con el fondo, el brillo de su consola, «consola · región · disco · serial · fecha», el título grande y tres botones: **Continuar** (o **Jugar** / **Cargar partida**, según `playLabel`), **Partidas**, que abre el juego en pausa con Partidas abierto, e **Información**.
- **Nombre oficial y carátula (ADR-025):** un juego reconocido se llama por su título oficial (`displayName`) en todas partes; las tarjetas en retrato muestran su carátula y, sin ella, el tinte de su consola.
- **Filas** que se recorren con la cruceta o las flechas: «Seguir jugando» (los jugados, sin el destacado, apaisados, hasta diez) y una por consola con juegos (retrato, «experimental» en oro donde toca). La consola se detecta sola al cargar; si un archivo es ambiguo, se pregunta. La fila se desplaza siguiendo al foco. `home-view.ts` decide qué se ve.
- **Información** (ficha del juego, Bits UI): carátula grande, consola, región, disco y serial, título, **Jugar**/**Continuar** y **Partidas**, la ficha (año, desarrolladora, editora, género, jugadores, discos), pantalla de título y captura, «Reconocido: por la suma CRC32 / por el serial», el archivo original y la atribución de los datos. Si falta una imagen, su motivo en palabras simples (`artMessage`) y **Reintentar**. Se abre con **Información** del destacado, con «⋯» en Juegos y con **Y** sobre un juego.
- **Biblioteca vacía:** la zona de carga (`LoadZone.svelte`) en grande, en el centro: borde discontinuo, el cartucho y «Arrastra tu juego aquí · o haz clic para elegirlo» («Toca para elegir tu juego» en pantallas táctiles); debajo, el estado del mando: «Mando conectado: {nombre}. Listo para jugar.» o «Pulsa un botón del mando para usarlo, o juega con el teclado.» (el navegador solo muestra un mando tras pulsar un botón). Con mando: «Añade tu primer juego con el teclado o el ratón». Con juegos, la zona no aparece: **Añadir juego** en la cabecera y soltar en cualquier pantalla hacen lo mismo.
- **Arrastrar una ROM** sobre cualquier pantalla fuera de una partida (Inicio, Juegos, Ajustes) cubre la ventana con un marco azul y «Suelta para jugar»; al soltarla se juega y, si falla, el motivo se dice en el inicio. En «¿Quién juega?» no se acepta hasta elegir perfil. Un archivo abierto desde el sistema durante una partida queda en espera.
- **Diálogo de añadir** (Bits UI), solo cuando el archivo no basta: «¿Para qué consola es?» con botones grandes (una `.iso`, `.chd` o `.cue` de hasta 900 MiB puede ser PlayStation o PS2; solo si su `SYSTEM.CNF` no lo aclara, `identifyGame`), «Faltan archivos de…» con **Elegir archivos** para un `.cue` o `.m3u` incompleto, o «Jugar {archivo}» / **Descartar** para el archivo en espera.
- Las demos originales solo se abren con la entrada oculta `#demo/<consola>`, para pruebas y diagnóstico. Si el navegador guarda menos, una línea en dorado lo explica; nunca un modal que impida jugar.

### Juegos (`#juegos`)

Página propia con volver al inicio y sin texto de apoyo. Búsqueda por nombre, chips de consola (si hay más de una) y orden **Recientes** o **Nombre**. Tarjetas con la carátula o la miniatura (o el tinte de su consola), nombre oficial, consola, fecha y tamaño; al pie, el botón principal (**Jugar**, **Continuar** o **Cargar partida**, ADR-018) y «⋯» (**Opciones de {juego}**), un menú flotante (Bits UI, ADR-019) con **Información** y tres alcances:

- **Ocultar para mí:** solo lo quita de la lista de este perfil, sin confirmación. Se recupera desde **Ocultos para ti** o al abrir otra vez el archivo.
- **Borrar mi progreso:** las Partidas y la batería de este perfil. Pide confirmación.
- **Eliminar del dispositivo:** para todos los perfiles, liberando su copia. Pide confirmación, en rojo; las partidas se conservan.

Las acciones irreversibles se confirman en un diálogo de alerta con el foco en la acción en rojo; Cancelar o Escape lo cierran y devuelven el foco a «⋯». Al pie, el espacio que ocupan las copias.

### Ajustes (`#ajustes`)

Seis pestañas estables (`Tabs` de Bits UI), con una línea de ayuda como mucho. La dirección nombra la pestaña (`#ajustes/sonido`); `#controles` sigue abriendo Controles.

- **Pantalla:** se elige una consola y se ven las mismas opciones que en la pausa (`DisplayOptions.svelte`). Por defecto, **Automático**: píxeles iguales y nítidos en píxeles físicos, todo el alto o líneas enteras si casi lo llenan (ADR-026). «Original» muestra cada consola con la forma de píxel de su pantalla: NES, SNES, Master System y Mega Drive con píxeles de 8:7 de un televisor NTSC (una línea mide 256 × 8/7 píxeles cuadrados en todos sus modos), las portátiles con píxeles cuadrados y PS1, N64 y PS2 a 4:3.
- **Sonido:** volumen y silencio de los juegos, y **Sonidos de la interfaz** (activados por defecto).
- **Controles:** dibujos de teclado y mando. El del mando lleva los nombres que ese mando imprime y se ilumina siempre al pulsarlo; una etiqueta dice si es **Compatible**, **Falta asignar** o **No compatible**. Debajo, dónde está cada botón: pulsar uno cambia solo ese; **Asignar controles** los pide todos, resaltando cada uno en el dibujo. Además, **Botones de cada consola**, selector y zona muerta.
- **Aviso del mando** (`PadNotice.svelte`): al conectar o desconectar, una tarjeta con el nombre del mando y qué hacer: turquesa si está listo, dorado si falta asignarlo, coral si se ha ido o no es compatible.
- **Interfaz:** modo automático, teclado y ratón, o mando; animaciones.
- **Almacenamiento:** que todo se queda en el navegador, lo que ocupa, **Recordar juegos nuevos en este dispositivo** (activado por defecto), **Descargar carátulas** (activado; solo con conexión y enviando solo el nombre oficial), **Borrar carátulas descargadas** y el acceso a Juegos. No se muestra la cuota del navegador (algunos la enmascaran).
- **Avanzado:** el núcleo de cada consola que tiene más de uno, con «Recomendado», a favor y en contra.

### Jugando

- **Solo el juego**, a toda la ventana, sobre negro y sin marco; la cabecera de la página se oculta. Al empezar, un aviso breve: «Esc para pausar» o, con mando, «Select + Start para pausar».
- Avisos discretos en las esquinas: «Partida guardada», «Velocidad N %» (PS2 a cámara lenta), la falta de almacenamiento y **Activar sonido** si el navegador lo bloquea. Los errores, en un aviso destacado arriba.
- El único control sobre el juego es **Pausar juego**, que aparece al mover el ratón y se va a los 2 s. **F** alterna la pantalla completa; F5 guarda en la ranura 1 y F9 la carga.
- Mientras carga, **Cancelar carga** en una esquina.
- Al reabrir un juego con partida «Al salir» desde un archivo, el aviso **Continuar** / **Empezar de nuevo** / **Partidas** / **Salir**.

### Pausa

La misma con ratón, teclado o mando: un menú a un lado del juego, que queda detrás difuminado y oscurecido con el halo de su consola. **Reanudar** · **Guardar partida** (ranura 1, como F5) · **Cargar partida** · **Controles** · **Opciones** · **Salir** (guarda y sale; si el guardado falla, la sesión sigue abierta y se dice por qué). Es un diálogo modal: el foco empieza en Reanudar, Esc o B reanudan, y una sección abierta se cierra con Esc o B devolviendo el foco a su entrada. Si el juego falla, la pausa explica el error y ofrece Opciones y Salir.

- **Cargar partida:** el panel Partidas, al lado del menú. Tarjeta «Al salir» y tres ranuras con miniatura, fecha y núcleo: **Guardar aquí**, **Cargar** (pide confirmar), **Exportar** y **Borrar**; al pie, **Importar partida…**.
- **Controles** (`PauseControls.svelte`): un vistazo y a seguir jugando. Una tabla solo con los botones de esa consola, con sus nombres propios (Cruz, C, Z…), la tecla de cada uno y, si hay mando, el botón como lo rotula ese mando (A/B de Xbox, ✕/○ de PlayStation, B/A de Nintendo; `pad-labels.ts`). Muestra el mando que juega (el elegido en Controles o el primero con distribución estándar). En N64, el stick como stick y la cruceta solo en el mando. Sin mando detectado, pide pulsar uno de sus botones. No aparece si el juego no pudo arrancar. **Cambiar controles** abre la página completa.
- **Opciones:** silenciar, pantalla completa, **Botones Select y Start en pantalla** (para quien juega solo con ratón), Reiniciar consola, el disco en la bandeja (juegos de varios discos), **Pantalla** (las opciones de `DisplayOptions` y **Restablecer pantalla**), Copias de partida (batería), Acerca de esta prueba (núcleo y licencias) y Rendimiento de la sesión.

## Comportamiento

- **Audio:** el arranque nunca espera a que el navegador desbloquee el audio; si no puede activarse solo, aparece **Activar sonido**.
- **Sonidos de la interfaz:** clics breves al moverse, elegir, volver, abrir y cerrar la pausa, ante un error y al arrancar un juego (`ui-sound.ts`, reglas en `packages/media/src/ui-sound-gate.ts`). Nunca mientras el juego corre y nunca para el ratón (salvo error y arranque). Con solo el mando suenan desde la primera tecla o clic de la visita: el navegador no deja arrancar el audio desde el mando.
- **Teclas por defecto:** WASD/flechas, L = A, K = B, Q = Select, Enter = Start; F alterna la pantalla completa.
- **Mando y flechas en la interfaz:** la cruceta, el stick o las flechas del teclado llevan el foco al control más cercano en esa dirección (sin dar la vuelta); las flechas no se usan donde el control ya las usa (pestañas, radios, menús, campos y deslizadores). A pulsa, B equivale a Escape e **Y** abre la Información del juego enfocado en el inicio (con Partidas dentro). **Select+Start** pausa la partida. Mientras el juego corre o la prueba de Controles está activa, el mando es suyo y no mueve la interfaz. Solo mandos con distribución estándar.
- **Modo mando** (Ajustes → Interfaz: **Automática**, **Teclado y ratón** o **Mando**): una sola interfaz; con el mando cambian solo detalles: foco siempre visible (el juego enfocado crece un poco con borde blanco), leyenda abajo según la pantalla («A Jugar · Y Información · B Perfiles» en el inicio) y sin **Añadir juego** ni la zona de carga, porque el navegador no abre el selector de archivos desde un mando.
- **Pantalla completa:** con F o desde Opciones; el mando no puede pedirla (no es gesto para el navegador). Instalada como app, Cartivo se abre en su propia ventana.
- **Carátulas (ADR-025):** el reconocimiento y las descargas van en segundo plano y se paran mientras se juega; nunca retrasan añadir ni jugar. Si no hay carátula, la ficha dice por qué (sin conexión, servidor que no responde, sin espacio, juego no reconocido, formato comprimido o carátula inexistente) y, si es un fallo general, un único aviso por visita en el inicio.
- **Instalación:** **Instalar app** en la cabecera cuando el navegador ofrece el prompt; en iOS se instala desde Compartir.

## Pendiente

Controles táctiles en móvil e inglés. Los perfiles de pantalla por sistema ya están implementados.

## Movimiento y respuesta

- **Animaciones:** entradas de vista, tarjetas que se elevan, menús y diálogos con transiciones de Svelte. En **Ajustes → Interfaz → Animaciones**: «Automáticas» (por defecto, siguen la preferencia del sistema; en Windows, «Efectos de animación»), «Activadas» o «Reducidas». La raíz lleva `data-motion` (`motion.svelte.ts`) y `theme.css` apaga el movimiento con «reduce»; las transiciones de Svelte toman su duración de `motion.ms()`.
- **Carga de un juego:** mientras se prepara (Worker, núcleo y archivo), el logotipo de la consola respira sobre el escenario con el título y la barra de progreso de Cartivo (`LoadingSplash.svelte`), y se desvanece al aparecer el juego.
- **Progreso:** `CartivoProgress.svelte`, degradado turquesa → azul → coral sobre pista oscura; con valor se llena y sin él recorre la pista. Se usa en la carga del juego y en «Cargando tus juegos».
- **Selectores:** nativos (teclado y mando los cambian), con la superficie, el borde y la flecha de Cartivo desde `theme.css`.
