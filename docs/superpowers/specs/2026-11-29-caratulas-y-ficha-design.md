# Carátulas, nombre oficial y ficha de cada juego — diseño

Estado: aprobado por el titular (discos comprimidos fuera de esta iteración). Fecha: 2026-11-29.

## Intención

Al añadir una ROM o un disco, Cartivo reconoce el juego exacto sin que el jugador haga nada. A partir de ahí muestra su **nombre oficial con su serial**, su **carátula** y una **ficha** precisa. Es el siguiente paso de la interfaz «el juego primero» (ADR-024): las filas del inicio pasan de miniaturas de partida a portadas reconocibles.

## Objetivos

- **Reconocimiento exacto, local y sin conexión:**
  - cartuchos por hash, comparado con No-Intro;
  - discos por hash de pista y, como alternativa, por el serial que trae el disco, comparado con Redump.
  - Ni el archivo ni su hash salen del dispositivo.
- **Nombre oficial:**
  - título limpio, por ejemplo «Final Fantasy VII»;
  - una línea de detalle con región, disco y serial, por ejemplo «USA · Disco 1 · SCUS-94163».
  - Sustituye al nombre de archivo en toda la interfaz. Lo que se renombra es lo que se muestra; el archivo original del jugador no se toca.
- **Imágenes (carátula, pantalla de título y captura):**
  - se descargan de libretro-thumbnails **solo si hay conexión**;
  - se guardan en el dispositivo, así que después funcionan sin conexión.
- **Ficha del juego:**
  - imágenes, nombre, región, serial, año, desarrolladora, editora, género y jugadores;
  - cómo se reconoció (método y hash) y la atribución de las fuentes.
- **Feedback siempre** (decisión del titular): si cualquier paso se interrumpe, el jugador sabe que no hay carátula y por qué, en palabras simples:

  | Situación | Mensaje |
  |---|---|
  | Sin conexión | «Sin conexión: la carátula se descargará cuando vuelva.» |
  | Servidor no responde o error | «El servidor de carátulas no responde. Se reintentará.» |
  | El juego no está en la lista | «Juego no reconocido: no hay carátula ni ficha.» Ocurre con hacks, homebrew o volcados alterados. |
  | La lista no tiene imagen de ese juego | «No existe carátula para este juego.» |
  | El dispositivo no deja guardar | «No hay espacio para guardar la carátula.» |

- **Reintento automático:** al volver la conexión (evento `online`) y en el siguiente arranque, con un límite. También hay un «Reintentar» manual en la ficha.

## No objetivos

- Renombrar el archivo original del jugador.
- Sinopsis y textos en español: las listas no los traen. Quedan para otra fuente y otro ADR.
- Carátulas puestas por el jugador: el ADR-004 las prevé, pero van en una iteración posterior. Este diseño deja hueco para ellas.
- ScreenScraper, IGDB o cualquier fuente que necesite cuenta o claves.
- Sincronizar carátulas entre dispositivos.
- Reconocer discos comprimidos (`.chd`, `.cso`, `.isz`): requieren un descompresor en el Worker.

## Anti-objetivos (sería un fracaso aunque funcionara)

- Mostrar una carátula de **otro** juego o de otra región: un nombre aproximado nunca es una coincidencia (ADR-004).
- Que añadir o arrancar un juego **espere** a la red. El reconocimiento y la descarga van en segundo plano, y el juego se puede jugar desde el primer momento.
- Fallos silenciosos: un juego sin carátula sin decir por qué.
- Hacer peticiones a la red sin conexión o en bucle.
- Enviar a terceros el archivo, su hash o su ruta.

## Restricciones

- **AGENTS.md:**
  - archivos, partidas y rutas del usuario permanecen locales;
  - parsing, hashing e IO pesados fuera del hilo de UI;
  - fidelidad original;
  - registrar la procedencia de los datos y arte de terceros en `LICENSES.md` (uso privado, ADR-005, revisión 2026-11-08);
  - nunca subir ROMs, BIOS ni datos de usuario.
- **CSP (ADR-021):**
  - hoy no sale ninguna petición del origen;
  - se amplía **solo** `connect-src` a `https://raw.githubusercontent.com/libretro-thumbnails/` (las CSP admiten rutas), en un ADR nuevo;
  - las imágenes se muestran desde `blob:`, que ya está permitido.
- **Datos:**
  - libretro-database (CC-BY-SA 4.0), fijado a un commit concreto;
  - `metadat/no-intro`, `metadat/redump` y `metadat/{developer,publisher,genre,releaseyear,maxusers}`.
- **Imágenes:**
  - repositorios `libretro-thumbnails/<Sistema>`;
  - carpetas `Named_Boxarts`, `Named_Titles` y `Named_Snaps`;
  - el nombre del archivo es el nombre oficial con `&*/:\`<>?\|` sustituidos por `_`.
  - `raw.githubusercontent.com` responde con `Access-Control-Allow-Origin: *` (comprobado el 2026-11-29). `thumbnails.libretro.com` no se pudo verificar.
- **Identificación de partidas:** la biblioteca, las Partidas y la RAM de batería siguen usando el SHA-256 o la identidad de disco actuales (ADR-012 y ADR-015). El reconocimiento añade datos y nunca cambia esas claves.

## Enfoques considerados

1. **Índice incluido en la app (elegido por el titular).**
   - Una herramienta genera, por consola, un índice compacto desde libretro-database: clave de hash o serial → nombre, región, serial y ficha.
   - Se sirve desde el propio origen, el service worker lo precachea y se carga en el Worker solo cuando hace falta.
   - Reconoce sin conexión. A cambio, la app crece (presupuesto: ≤ 3 MB comprimidos en total) y el índice hay que regenerarlo de forma deliberada.
2. **Descargar el índice de cada consola la primera vez:** app más pequeña y datos al día. A cambio, la primera vez hace falta conexión incluso para reconocer, y se suma un segundo origen externo. Descartado.
3. **Buscar por nombre de archivo:** impreciso y contrario al ADR-004. Descartado.

## Diseño

### Índice de juegos

- **Herramienta** `tools/build-game-index.mjs`:
  - se ejecuta a mano, nunca en la CI normal;
  - lee una copia de libretro-database en el commit fijado y escribe `apps/web/public/game-index/<sistema>.json`, versionado y con el commit de origen dentro.
- **Sistemas:** NES, SNES, GB, GBC, GBA, Master System, Mega Drive, N64, PlayStation y PS2. Es decir, los que ofrece `systems.ts`.
- **Clave:**
  - cartuchos: CRC32 y tamaño de la ROM tal como la lista No-Intro la define. En NES, sin la cabecera iNES de 16 bytes, porque No-Intro trae la entrada `.unh`;
  - discos: CRC32 de cada pista o imagen (`.bin`, `.iso`), tal como Redump la define, más un índice secundario por serial.
- **Valor:** nombre oficial, región, serial, nombre de la miniatura y ficha.
- **Validación:** el índice pasa la validación en tiempo de ejecución, y un índice corrupto se trata como «no reconocido».
- **Tamaño:** se mide al generarlo. Si supera el presupuesto, se quitan campos o entradas duplicadas (por ejemplo, las versiones con cabecera) antes de aumentarlo.

### Reconocimiento (en el Worker)

- **Cuándo:** al añadir un juego y, en segundo plano, para los juegos ya guardados en la biblioteca que aún no estén reconocidos.
- **Cartuchos:** el CRC32 se calcula sobre los bytes que el Worker ya tiene.
- **Discos:**
  - el CRC32 se calcula en streaming junto con la identidad de disco que ya se calcula (`discIdentity`), por bloques, sin leer el disco entero a memoria;
  - si no hay coincidencia, el serial se lee de `SYSTEM.CNF` (`BOOT`/`BOOT2`) del ISO9660 y se busca en el índice secundario.
  - **Discos comprimidos (`.chd`, `.cso`, `.isz`): fuera de esta iteración** (decisión del titular). Se juegan igual, y su ficha dice «Formato comprimido: aún no se puede reconocer». Tendrán su propio incremento.
- **Método:** se prefiere una librería mantenida y segura (por ejemplo `hash-wasm`, MIT) antes que código propio. El CRC32 trivial solo es propio si ninguna encaja.
- **Resultado:** `{ método: "crc" | "serial", clave, entrada }`, o «no reconocido».
- **Qué identifica un disco:** la pista o imagen de arranque (la primera del `.cue`, o el `.iso`). Las pistas de audio no deciden la coincidencia, porque una variación inocua no lo convierte en otro juego. Las demás pistas se comparan solo para informar en la ficha.
- **Multidisco (`.m3u`):** identifica el disco 1. El nombre que se muestra no lleva la marca de disco, y la carátula es la del disco 1. La ficha indica cuántos discos tiene.
- **Ambigüedad:** un serial compartido por varias entradas cuenta como reconocido solo si todas tienen el mismo título base (es decir, son revisiones del mismo juego y región). Si no, el juego queda sin reconocer y la ficha lo explica. Nunca se elige al azar, y la región no se deduce del prefijo del serial (ADR-004).
- **Demos y ejecutables:** las demos propias de Cartivo no se reconocen y no avisan de nada. Un `.exe` o `.elf` del jugador queda «No reconocido», y eso solo se ve en la ficha.
- **Juegos ya guardados:** se reconocen en segundo plano una vez por versión del índice. Primero los cartuchos, que son baratos. Después los discos, uno a uno y solo en reposo; se cancela en cuanto empieza una partida.

### Modelo de datos

- `LibraryEntry` añade un campo opcional `info`:
  - método, clave, nombre oficial, región, serial, disco, ficha y versión del índice;
  - el estado de cada imagen: `ok` (guardada), `pending`, `missing` (la lista no la tiene) o `error` con su motivo (`offline`, `server`, `storage`).
- La validación en tiempo de ejecución de la biblioteca acepta entradas sin `info`: compatibilidad hacia atrás.
- Las imágenes se guardan en OPFS como `art/<hash>/{boxart,title,snap}.png`. «Eliminar del dispositivo» las borra, igual que la copia de la ROM.
- `info` vive en el catálogo compartido del dispositivo (ADR-018): `publicEntry` y su validación lo incluyen. Así un juego se reconoce y descarga una sola vez para todos los perfiles. Las imágenes también son compartidas.
- No hay renombrado manual: el nombre oficial sustituye al del archivo, y la ficha conserva el nombre del archivo original.

### Descarga de imágenes

- **Dónde:** desde la página, como cola en segundo plano, con un máximo de 2 descargas a la vez. Solo hay red si `navigator.onLine` es verdadero.
- **Cómo:**
  - `fetch` a `raw.githubusercontent.com/libretro-thumbnails/<repo>/master/<carpeta>/<nombre>.png`, con tiempo límite;
  - 404 → `missing`; error de red o 5xx → `server`; sin conexión → `offline`; fallo al escribir → `storage`.
- **Reintentos:** los casos `offline` y `server` se reintentan con el evento `online` y en el siguiente arranque, con espera creciente y un máximo de 5 intentos por juego.
- **Interruptor:** «Descargar carátulas», activado por defecto, en Ajustes › Almacenamiento, junto con «Borrar carátulas descargadas».
- **Peticiones:** solo llevan el sistema y el nombre oficial.

### Interfaz

- **Inicio y Juegos:** `GameTile` muestra la carátula si existe. Si no, la miniatura de la última partida o el color de la consola, como hoy.
- **Ficha («Información»):** se abre desde el «⋯» de la tarjeta y desde la Y del mando en el juego enfocado, junto a Partidas.
  - Muestra la carátula grande, la pantalla de título y la captura, el nombre, la línea de detalle y la ficha.
  - Debajo, «Cómo se reconoció» (método y hash) y la atribución de No-Intro, Redump, libretro-database y libretro-thumbnails.
  - Si falta una imagen, su motivo y el botón «Reintentar».
- **Feedback:**
  - al añadir, el aviso actual incluye el resultado, por ejemplo «Reconocido: Super Mario Bros. (World)» o «No reconocido»;
  - el estado de cada imagen se ve en la ficha;
  - un aviso breve y no intrusivo cuando falla la descarga por una causa general, como estar sin conexión. Un solo aviso por sesión, nunca uno por juego.
- **Accesibilidad:** las imágenes llevan un texto alternativo con el nombre oficial y la ficha se maneja con mando y teclado.

### Documentación y licencias

- **ADR-025:** reconocimiento y carátulas. Concreta el ADR-004 para esta fuente y amplía el ADR-021 en `connect-src`.
- `LICENSES.md` y `apps/web/public/licenses/`:
  - libretro-database (CC-BY-SA 4.0), con atribución a No-Intro y Redump;
  - libretro-thumbnails: arte de terceros para uso privado, con su procedencia.
- `DESIGN.md`, la ficha de compatibilidad si aplica, CHANGELOG, plan técnico y README.

## Lo que decide quien lo construya

- El formato exacto del índice (JSON compacto o tablas por campos) y cómo se reparte, dentro del presupuesto.
- La librería de hash, si la recomendada no encaja.
- El orden y la animación de las imágenes en la ficha, con las reglas de `DESIGN.md`.
- Los textos exactos de los mensajes, con el criterio de la tabla de arriba.

## Decisiones mías (a revisar por el titular)

- Fuente de imágenes: `raw.githubusercontent.com`, porque su CORS está verificado. Alternativa: `thumbnails.libretro.com`.
- El interruptor «Descargar carátulas», activado por defecto.
- Máximo de 5 reintentos con espera creciente, y un solo aviso general por sesión.
- La ficha se abre desde «⋯» y desde la Y del mando.
- Un serial ambiguo deja el juego sin reconocer en lugar de elegir una entrada.
- Un disco se identifica por su pista de arranque, y un multidisco por su disco 1.
- La información y las imágenes son compartidas por todos los perfiles del dispositivo.
- Los juegos ya guardados se reconocen una vez por versión del índice, y los discos solo en reposo.
- Presupuesto del índice: ≤ 3 MB comprimidos.
