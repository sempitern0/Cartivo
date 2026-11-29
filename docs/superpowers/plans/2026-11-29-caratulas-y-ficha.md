# Carátulas, nombre oficial y ficha — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reconocer cada juego añadido sin conexión (No-Intro/Redump vía libretro-database), mostrarlo con su nombre oficial y serial, y descargar su carátula, pantalla de título y captura de libretro-thumbnails solo con conexión, explicando siempre por qué falta una imagen.

**Architecture:**
- **Lógica pura en `packages/storage/src/`:** índice, títulos, sumas de comprobación, serial de disco, política de reintentos. Todo con pruebas unitarias.
- **Un Worker propio, `apps/web/src/recognizer.worker.ts`:**
  - lee las copias de la biblioteca en OPFS, reconoce, descarga las imágenes y las escribe en OPFS (`art/<hash>/`);
  - el Worker del emulador no cambia;
  - la página solo encola trabajos, recibe resultados y pinta.
- **Datos:** el índice se genera a mano con `tools/build-game-index.mjs` y se sirve desde `apps/web/public/game-index/`, precacheado por el SW igual que el resto de `public/`.

**Tech Stack:** Svelte 5, TypeScript estricto, `hash-wasm` (CRC32 en streaming, MIT), OPFS, Web Locks, `node:test`, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-29-caratulas-y-ficha-design.md` (aprobado por el titular el 2026-11-29; discos comprimidos fuera).

## Global Constraints

- **Fuentes de datos:**
  - libretro-database en el commit fijado `ede7f0e` (CC-BY-SA 4.0);
  - imágenes de `https://raw.githubusercontent.com/libretro-thumbnails/<repo>/master/{Named_Boxarts,Named_Titles,Named_Snaps}/<nombre>.png`;
  - en `<nombre>` se sustituyen `&*/:\`<>?\|` por `_`.
- **Repos de miniaturas y DAT por sistema** (el nombre del DAT es el del repo con ` - ` en lugar de `_-_` y espacios en lugar de `_`):

  | Sistema | Repo de miniaturas |
  |---|---|
  | `nes` | `Nintendo_-_Nintendo_Entertainment_System` |
  | `snes` | `Nintendo_-_Super_Nintendo_Entertainment_System` |
  | `gb` | `Nintendo_-_Game_Boy` |
  | `gbc` | `Nintendo_-_Game_Boy_Color` |
  | `gba` | `Nintendo_-_Game_Boy_Advance` |
  | `sms` | `Sega_-_Master_System_-_Mark_III` |
  | `md` | `Sega_-_Mega_Drive_-_Genesis` |
  | `n64` | `Nintendo_-_Nintendo_64` |
  | `ps1` | `Sony_-_PlayStation` (Redump) |
  | `ps2` | `Sony_-_PlayStation_2` (Redump) |

- **Presupuesto del índice:** ≤ 3 MB en total tras gzip (lo mide la tarea 2).
- **CSP:** `connect-src 'self' blob: https://raw.githubusercontent.com/libretro-thumbnails/`. Nada más cambia (ADR-025). Las peticiones usan `fetch` en modo CORS, compatible con COEP (ADR-020).
- **Red:**
  - nunca se pide nada si `navigator.onLine` es falso o «Descargar carátulas» está apagado;
  - máximo 2 descargas a la vez, tiempo límite de 15 s;
  - máximo 5 intentos por imagen, con espera de 1, 5, 30 y 120 minutos;
  - un solo aviso general por sesión.
- **Mensajes** (textos exactos de la spec):
  - `offline`: «Sin conexión: la carátula se descargará cuando vuelva.»
  - `server`: «El servidor de carátulas no responde. Se reintentará.»
  - `unknown`: «Juego no reconocido: no hay carátula ni ficha.»
  - `missing`: «No existe carátula para este juego.»
  - `storage`: «No hay espacio para guardar la carátula.»
  - `compressed`: «Formato comprimido: aún no se puede reconocer.»
- **Claves:** las de la biblioteca, Partidas y batería no cambian. `info` es opcional y viaja en el catálogo compartido (`publicEntry`).
- **Dependencia nueva:** solo `hash-wasm` `4.12.0`, en `dependencies`.
  - Sin registro npm: se edita `package.json` y el workflow `Dependencies` sincroniza `pnpm-lock.yaml` en la rama; tras su commit, `git pull` antes de seguir.
  - Sus pruebas unitarias corren en la CI, porque en local no hay `node_modules`.
- **Verificación local:**
  - `node --experimental-strip-types --test tests/<archivo>.test.ts` (las que no importan `hash-wasm`);
  - Prettier 3.6.2, el del repo; la versión global da otro formato.
  - `svelte-check`, `build` y E2E solo en Foundation CI: cada tarea termina con push y CI en verde.
- **Textos y UI:** español de España, `docs/DESIGN.md`, foco visible y manejo con mando. Las imágenes se muestran como `blob:` con `alt` igual al nombre oficial.
- **`LICENSES.md`:** se modifica solo en las tareas 2 y 6. Lo autoriza el diseño aprobado.

## Review Focus

1. **Cartucho con cabecera** (NES iNES, SNES `.smc` de copiador de 512 bytes, N64 `.v64`/`.n64`): debe reconocerse igual que el volcado limpio. Unitarias de `matchBytes` en la tarea 3.
2. **Nombre con `&`, `/` o `:`**, por ejemplo «Ren & Stimpy» o «Disney's Aladdin: …»: la URL de la miniatura debe sustituirlos por `_` y codificar el resto. Unitaria de `thumbUrl` en la tarea 1.
3. **Sin conexión al añadir y vuelta de la conexión:** ninguna petición mientras no hay conexión; al volver, una sola tanda; el aviso no se repite. Unitaria de `nextAttempt` en la tarea 6 y E2E con `context.setOffline` en la tarea 6.
4. **Serial compartido por juegos distintos:** el juego queda sin reconocer, nunca con una carátula ajena. Unitaria de `recognizeDisc` en la tarea 5.
5. **Eliminar un juego mientras se descarga su carátula:** no deben quedar huérfanos en `art/` ni errores visibles. Unitaria de poda en la tarea 6 y comprobación en E2E.

---

### Task 1: Índice de juegos — tipos, búsquedas y nombres

**Files:**
- Create: `packages/storage/src/game-index.ts`
- Test: `tests/game-index.test.ts`

**Interfaces — Produces:**
```ts
export const GAME_INDEX_VERSION = 1;
export type IndexGame = {
  name: string;            // nombre DAT exacto, p. ej. "Final Fantasy VII (USA) (Disc 1)"
  region?: string; serial?: string;
  developer?: string; publisher?: string; genre?: string;
  year?: number; players?: number;
};
export type GameIndex = {
  version: 1; system: string; source: string;          // commit de libretro-database
  games: IndexGame[];
  crc: Record<string, number>;                         // "<crc8hex>:<size>" → índice en games
  serial: Record<string, number[]>;                    // "SCUS-94163" → índices
};
export function parseGameIndex(value: unknown, system: string): GameIndex | undefined;
export function byCrc(index: GameIndex, crc: number, size: number): IndexGame | undefined;
export function bySerial(index: GameIndex, serial: string): IndexGame[];
export function officialTitle(name: string): { title: string; detail: string[]; disc?: number };
export function thumbUrl(system: string, kind: "boxart" | "title" | "snap", name: string): string | undefined;
export const THUMB_REPOS: Record<string, string>;
```

- [ ] **Step 1: Write the failing tests** in `tests/game-index.test.ts`:
  - `parseGameIndex` acepta un índice válido y rechaza cualquiera de estos casos: otra versión, otro sistema, `crc` apuntando fuera de `games` o `games` que no sea un array.
  - `byCrc(index, 0x3577ab04, 40976)` devuelve la entrada; con otro tamaño, `undefined`. La clave es `crc.toString(16).padStart(8, "0") + ":" + size`.
  - `bySerial` normaliza la entrada: `"scus_941.63"` y `"SCUS-94163"` encuentran lo mismo.
  - `officialTitle("Final Fantasy VII (USA) (Disc 1)")` → `{ title: "Final Fantasy VII", detail: ["USA", "Disco 1"], disc: 1 }`.
  - `officialTitle("Super Mario Bros. (World)")` → `{ title: "Super Mario Bros.", detail: ["World"] }`.
  - `officialTitle("Tetris (Japan) (Rev 1)")` → `detail: ["Japan", "Rev 1"]`.
  - `thumbUrl("snes", "boxart", "Ren & Stimpy Show, The - Veediots! (USA)")` → `https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Super_Nintendo_Entertainment_System/master/Named_Boxarts/Ren%20_%20Stimpy%20Show%2C%20The%20-%20Veediots!%20(USA).png`.
  - `thumbUrl("nes", "title", "A: B/C")` sustituye `:` y `/` por `_` → `.../Named_Titles/A_%20B_C.png`.
  - `thumbUrl("desconocido", …)` → `undefined`.
- [ ] **Step 2:** Run `node --experimental-strip-types --test tests/game-index.test.ts`. Expected: FAIL (módulo inexistente).
- [ ] **Step 3:** Implement `game-index.ts` with those signatures:
  - URL: `encodeURIComponent` sobre el nombre ya saneado;
  - serial normalizado: mayúsculas, `_` → `-`, sin puntos;
  - `detail` traduce `Disc N` → `Disco N`; el resto de etiquetas tal cual, en orden.
- [ ] **Step 4:** Same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(storage): índice de juegos, nombres oficiales y URLs de miniaturas`.

### Task 2: Generador del índice e índices de los diez sistemas

**Files:**
- Create: `tools/build-game-index.mjs`
- Create: `apps/web/public/game-index/{nes,snes,gb,gbc,gba,sms,md,n64,ps1,ps2}.json`
- Test: `tests/game-index-files.test.ts`
- Modify: `LICENSES.md`
- Create: `apps/web/public/licenses/libretro-database-CC-BY-SA-4.0.txt`

**Interfaces:**
- Consumes: `GameIndex`, `parseGameIndex` (tarea 1).
- Produces: un JSON por sistema que `parseGameIndex` acepta.

- [ ] **Step 1: Write the failing test** `tests/game-index-files.test.ts`. For each system:
  - el archivo existe y `parseGameIndex(json, id)` no es `undefined`;
  - `source === "ede7f0e"`;
  - `games.length > 500`;
  - la suma de `gzipSync(file).length` de los diez es ≤ 3 × 1024 × 1024;
  - `ps1` y `ps2` tienen `serial` no vacío.
- [ ] **Step 2:** Run it. Expected: FAIL (no existen).
- [ ] **Step 3:** Implement `node tools/build-game-index.mjs <ruta-libretro-database>`:
  - **Lectura:** parsea los DAT clrmamepro (`game ( … rom ( … ) )`):
    - No-Intro de los sistemas de cartucho y Redump de `ps1` y `ps2`, de donde salen el nombre, la región, el serial y el CRC/tamaño de la ROM;
    - en NES, la ROM `.unh` (sin cabecera) en lugar de la `.nes`;
    - en Redump, la clave es el CRC/tamaño del **primer** `rom` de cada `game` (la pista de arranque);
    - los metadatos se unen por CRC desde `metadat/{developer,publisher,genre,releaseyear,maxusers}`.
  - **Escritura:** campos vacíos omitidos, JSON sin espacios. Un comentario en la cabecera documenta el uso y el commit.
  - **Ejecución:** sin red ni CI. El agente clona en el scratchpad con `git clone --depth 1 --filter=blob:none --sparse https://github.com/libretro/libretro-database.git` y `git sparse-checkout set --no-cone` con las rutas necesarias.
- [ ] **Step 4:** Run the generator and then the test. Expected: PASS.
  - Si supera el presupuesto, en este orden: quitar `players` y `genre`, y después las entradas `(Beta|Proto|Demo|Sample)`. Cada recorte se registra como `Ruling:` en el ledger.
- [ ] **Step 5:** Licences and context:
  - `LICENSES.md`, entrada «libretro-database (No-Intro, Redump), CC-BY-SA 4.0, commit ede7f0e, uso: índice de reconocimiento»;
  - copia de la licencia en `public/licenses/`;
  - `tools/context-areas.mjs`: área `library` con los archivos nuevos y `node tools/context.mjs --write-doc`.
- [ ] **Step 6:** Commit `feat(storage): índices de reconocimiento desde libretro-database (ede7f0e)`.

### Task 3: Sumas de comprobación y normalización de cartuchos

**Files:**
- Modify: `package.json` (`"hash-wasm": "4.12.0"`)
- Create: `packages/storage/src/checksum.ts`
- Test: `tests/checksum.test.ts`

**Interfaces — Produces:**
```ts
export function crc32(bytes: Uint8Array): Promise<number>;
export function crc32Blob(blob: Blob, signal?: AbortSignal, chunk?: number): Promise<number>; // por bloques de 8 MiB
/** Bytes as No-Intro lists them: no iNES header (NES), no 512-byte copier header (SNES, size % 1024 === 512), N64 in big-endian (.z64). */
export function matchBytes(system: string, rom: Uint8Array): Uint8Array;
```

- [ ] **Step 1: Write the failing tests:**
  - `crc32(utf8("123456789")) === 0xcbf43926`;
  - `crc32Blob` de un Blob de 20 MiB troceado coincide con `crc32` del mismo contenido, y un `AbortSignal` abortado rechaza con `AbortError`;
  - `matchBytes("nes", "NES\x1a" + 16 bytes de cabecera + PRG)` devuelve solo el PRG; sin firma `NES\x1a`, los bytes tal cual;
  - `matchBytes("snes", 512 + 1024·k bytes)` quita los 512 primeros, y no toca 1024·k;
  - `matchBytes("n64", v64)` intercambia los bytes de cada par; `.n64` (little-endian, firma `40 12 37 80`) invierte cada palabra; `.z64` no cambia.
  - Las firmas son las de `packages/adapters/src/n64-header.ts`: reutilizar su detección de orden de bytes, no duplicarla.
- [ ] **Step 2:** Run `node --experimental-strip-types --test tests/checksum.test.ts`.
  - Expected local: FAIL por módulo inexistente; si falla por `hash-wasm`, se toma como RED.
  - Edit `package.json`, push, wait for `Dependencies` to commit the lockfile, `git pull`.
- [ ] **Step 3:** Implement with `createCRC32()` from `hash-wasm` (`init`, `update` por bloques, `digest("binary")` → número).
- [ ] **Step 4:** Push. Expected: CI `verify` en verde, con las unitarias de `checksum` pasando.
- [ ] **Step 5:** Commit `feat(storage): CRC32 en streaming y bytes normalizados de cartucho`.

### Task 4: Serial de un disco de PlayStation

**Files:**
- Create: `packages/storage/src/system-cnf.ts`
- Modify: `packages/fixtures/src/ps1-disc-demo.ts` (parámetro opcional `boot` para la línea `BOOT` de `SYSTEM.CNF`)
- Test: `tests/system-cnf.test.ts`

**Interfaces — Produces:**
```ts
/** Reads `count` bytes at byte `offset` of the boot file. */
export type ReadAt = (offset: number, count: number) => Promise<Uint8Array>;
/** Serial from SYSTEM.CNF (BOOT2 first, then BOOT) of an ISO 9660 image, raw 2352-byte sectors (MODE2/2352, sync 00 FF×10 00) or 2048-byte; undefined if absent or not a serial. */
export function discSerial(read: ReadAt, size: number): Promise<string | undefined>;
```

- [ ] **Step 1: Write the failing tests:**
  - `ps1DiscIso({ boot: "cdrom:\\SCUS_941.63;1" })`, en bruto (2352), → `"SCUS-94163"`;
  - la misma imagen convertida a 2048 por sector → mismo resultado;
  - `BOOT2 = cdrom0:\SLUS_200.62;1` → `"SLUS-20062"`;
  - la fixture por defecto (`PSX.EXE`) → `undefined`;
  - bytes aleatorios → `undefined`, sin lanzar error;
  - nunca se lee más de 64 KiB en total: contar las llamadas a `read`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement:
  - descriptor primario en el sector 16;
  - registro del directorio raíz;
  - buscar `SYSTEM.CNF;1`;
  - expresión `/BOOT2?\s*=\s*cdrom0?:\\?([A-Z]{4})[_-](\d{3})\.(\d{2})/i`.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(storage): serial de disco desde SYSTEM.CNF`.

### Task 5: Reconocimiento y modelo `info` en la biblioteca

**Files:**
- Create: `packages/storage/src/recognize.ts`
- Modify: `packages/storage/src/library.ts`:
  - tipo `GameInfo`;
  - `LibraryEntry.info?`;
  - `parseEntry` lo valida;
  - `setGameInfo(hash, info)`.
- Modify: `packages/storage/src/catalogue.ts` (`publicEntry` copia `info`; `overlayCatalogue` lo conserva)
- Test: `tests/recognize.test.ts`, `tests/library.test.ts`, `tests/shared-library.test.ts`

**Interfaces:**
- Consumes: tareas 1, 3 y 4.
- Produces:
```ts
export type ArtKind = "boxart" | "title" | "snap";
export type ArtState = "ok" | "pending" | "missing" | "offline" | "server" | "storage";
export type GameInfo = {
  status: "recognized" | "unknown" | "compressed";
  method?: "crc" | "serial"; key?: string;      // "crc:3577ab04:40976" | "serial:SCUS-94163"
  name?: string;                                 // nombre DAT exacto
  fileName: string;                              // nombre del archivo original
  index: string;                                 // source del índice usado
  facts?: Omit<IndexGame, "name">;
  discs?: number;
  art: Partial<Record<ArtKind, { state: ArtState; attempts: number; next?: number }>>;
};
export function recognizeCartridge(index: GameIndex, system: string, rom: Uint8Array): Promise<Pick<GameInfo, "status" | "method" | "key" | "name" | "facts">>;
export function recognizeDisc(index: GameIndex, boot: { crc?: number; size: number; serial?: string }): Pick<GameInfo, "status" | "method" | "key" | "name" | "facts">;
export function setGameInfo(hash: string, info: GameInfo): Promise<void>;   // library.ts, bajo el lock "cartivo:catalogue"
```

- [ ] **Step 1: Write the failing tests:**
  - **`recognizeCartridge`:**
    - un índice de prueba con el CRC de los bytes normalizados → `recognized`, método `crc`;
    - otra ROM → `unknown`;
    - una NES con cabecera se reconoce igual que la `.unh`.
  - **`recognizeDisc`:**
    - CRC que coincide → `crc`;
    - sin CRC y con un serial único → `serial`;
    - un serial con dos juegos cuyo título base es igual (`(Rev 1)`) → `recognized`;
    - un serial con dos títulos base distintos → `unknown`.
  - **Biblioteca:**
    - `parseEntry` conserva un `info` válido y descarta uno inválido sin descartar la entrada;
    - `publicEntry` incluye `info`;
    - `overlayCatalogue` lo mantiene;
    - una entrada sin `info` sigue siendo válida.
- [ ] **Step 2:** Run the three files. Expected: FAIL. `recognize.test` falla en local porque importa `checksum`; CI.
- [ ] **Step 3:** Implement.
  - La validación de `info` limita las cadenas a 255 caracteres y los números a valores finitos.
  - `setGameInfo` actualiza el catálogo compartido.
- [ ] **Step 4:** Run. Expected: PASS, en local `library` y `shared-library`; push y CI para el resto.
- [ ] **Step 5:** Commit `feat(storage): reconocimiento de juegos e info en el catálogo compartido`.

### Task 6: Worker de reconocimiento, descarga de imágenes y CSP

**Files:**
- Create: `packages/storage/src/art-queue.ts` (política pura)
- Create: `packages/storage/src/art-store.ts` (OPFS `art/<hash>/<kind>.png`: escribir, leer `File` y podar)
- Create: `apps/web/src/recognizer.worker.ts`
- Create: `apps/web/src/recognizer.ts` (cliente en la página)
- Modify: `tools/pwa-plugin.mjs` (`connect-src`)
- Modify: `packages/storage/src/library.ts`:
  - `deleteTitle` borra `art/<hash>`;
  - `pruneSharedRoms` poda `art/` huérfano.
- Modify: `apps/web/src/SettingsPage.svelte` (Almacenamiento: «Descargar carátulas» y «Borrar carátulas descargadas»)
- Create: `docs/adr/025-reconocimiento-y-caratulas.md`
- Modify: `docs/adr/021-content-security-policy.md` (fila `connect-src`), `docs/adr/README.md`, `LICENSES.md` (libretro-thumbnails, arte de terceros para uso privado)
- Test: `tests/art-queue.test.ts`, `tests/pwa.test.ts`, `tests/e2e/covers.spec.ts`, `tests/e2e/pwa.spec.ts`

**Interfaces:**
- Consumes: tareas 1 a 5.
- Produces:
```ts
// art-queue.ts
export const RETRY_DELAYS_MS = [60_000, 300_000, 1_800_000, 7_200_000];
export const MAX_ATTEMPTS = 5;
export function classify(outcome: { status?: number; error?: "network" | "timeout" | "quota" }): ArtState; // 200→ok, 404→missing, 5xx/network/timeout→server, quota→storage
export function nextAttempt(art: { state: ArtState; attempts: number }, now: number): number | undefined; // undefined: no retry
export function due(info: GameInfo, now: number, online: boolean, enabled: boolean): ArtKind[];
export function readArtSetting(storage?: Pick<Storage, "getItem">): boolean;  // "cartivo:art:v1", default true
export function writeArtSetting(on: boolean, storage?: Pick<Storage, "setItem">): void;
// recognizer.ts (página)
export function recognize(hash: string, system: string): void;                 // encola
export function catchUp(entries: readonly LibraryEntry[]): void;              // juegos sin info o con índice antiguo
export function hold(on: boolean): void;                                      // true mientras hay partida
export function onRecognized(listener: (hash: string, info: GameInfo) => void): () => void;
export function onArtProblem(listener: (state: "offline" | "server" | "storage") => void): () => void;
export function artUrl(hash: string, kind: ArtKind): Promise<string | undefined>; // blob: URL, cacheada
```

- [ ] **Step 1: Write the failing unit tests** `tests/art-queue.test.ts`:
  - `classify` cubre 200, 404, 500, `network`, `timeout` y `quota`;
  - `nextAttempt` respeta `RETRY_DELAYS_MS` y deja de reintentar al quinto intento;
  - `missing` y `ok` nunca se reintentan;
  - `due` devuelve `[]` si `online` es falso o `enabled` es falso;
  - `due` incluye `offline` en cuanto hay conexión, sin esperar a `next`.
- [ ] **Step 1b:** In `tests/pwa.test.ts`, assert that `CONTENT_SECURITY_POLICY` contains exactly `connect-src 'self' blob: https://raw.githubusercontent.com/libretro-thumbnails/`.
- [ ] **Step 2:** Run both. Expected: FAIL.
- [ ] **Step 3:** Implement `art-queue.ts`, `art-store.ts` and the CSP. Run both. Expected: PASS.
- [ ] **Step 4:** `recognizer.worker.ts`:
  - **Trabajos:** cola FIFO de `{ hash, system }`, de uno en uno.
  - **Índice:** se carga por sistema con `fetch(\`${import.meta.env.BASE_URL}game-index/${system}.json\`)` y se cachea en memoria.
  - **Cartuchos:** `storedRom` → `recognizeCartridge`.
  - **Discos:** `storedDisc` →
    - un `.chd`, `.cso` o `.isz` da `compressed`;
    - en otro caso, `crc32Blob` de la pista de arranque con señal de cancelación y, si no coincide, `discSerial`.
    - Un `.m3u` usa su disco 1.
  - **Imágenes:** con `due(...)` verdadero, `fetch(thumbUrl, { signal: AbortSignal.timeout(15_000) })` a 2 en paralelo → `classify` → `art-store`.
  - **Resultado:** `setGameInfo` y aviso a la página.
  - **`hold(true)`:** aborta el disco en curso y pausa la cola.
  - **Red:** escucha `online` en el propio Worker para reintentar.
- [ ] **Step 5:** `recognizer.ts`:
  - lanza el Worker la primera vez que se necesita;
  - `App.svelte` llama a `recognize` cuando la carga devuelve `remembered: true` (cartucho) o llega `remembered` tras `remembering` (disco), y a `catchUp` tras `refreshLibrary`;
  - `hold` sigue a `game !== undefined`.
- [ ] **Step 6:** `SettingsPage.svelte`, en Almacenamiento:
  - casilla «Descargar carátulas» (`readArtSetting` / `writeArtSetting`);
  - botón «Borrar carátulas descargadas», que poda `art/` entero y marca las imágenes como `pending`.
- [ ] **Step 7: Write E2E** `tests/e2e/covers.spec.ts`. Use `page.route` for `**/game-index/nes.json` (índice de prueba con el CRC de la ROM de demo de NES, abierta como archivo `juego.nes`) and for `https://raw.githubusercontent.com/libretro-thumbnails/**`:
  - **(a)** respuesta PNG de 1×1 → al salir del juego, la tarjeta en Inicio muestra una `img` con `alt` = título oficial;
  - **(b)** `route.abort()` → la ficha dice «El servidor de carátulas no responde. Se reintentará.»;
  - **(c)** `context.setOffline(true)` antes de añadir → cero peticiones a `raw.githubusercontent.com` (contarlas) y el mensaje `offline`; `setOffline(false)` → una petición por imagen;
  - **(d)** con «Descargar carátulas» apagado → cero peticiones;
  - **(e)** eliminar el juego desde Juegos → la ficha deja de existir y no aparecen errores en la página.
- [ ] **Step 8:** `tests/e2e/pwa.spec.ts`: the existing blocked-request check now uses an origin outside the list. Add that a request to `raw.githubusercontent.com/libretro-thumbnails/` produces no violation.
- [ ] **Step 9:** Push. Expected: CI en verde (verify y las seis E2E).
- [ ] **Step 10:** Commit `feat: reconocimiento en segundo plano y descarga de carátulas (ADR-025)`.

### Task 7: Interfaz — carátulas, nombre oficial y ficha

**Files:**
- Modify: `apps/web/src/GameTile.svelte` (prop `art?: string`; `img` con `object-fit: cover` en `portrait` y `contain` en `landscape`)
- Modify: `apps/web/src/HomePage.svelte`, `apps/web/src/LibraryPage.svelte`, `apps/web/src/home-view.ts` (título y detalle desde `info`)
- Create: `apps/web/src/GameInfo.svelte` (diálogo «Información»)
- Modify: `apps/web/src/App.svelte` (aviso general único por sesión, abrir la ficha)
- Modify: `apps/web/src/Player.svelte` (título de la pausa con el nombre oficial)
- Test: `tests/home-view.test.ts`, `tests/e2e/covers.spec.ts`, `tests/e2e/pad-navigation.spec.ts`

**Interfaces:**
- Consumes: `artUrl`, `onRecognized` y `onArtProblem` (tarea 6); `officialTitle` (tarea 1); `GameInfo` (tarea 5).
- Produces: `export function displayName(entry: LibraryEntry): { title: string; detail: string }` en `home-view.ts`:
  - el título es `officialTitle(info.name).title`;
  - el detalle es región · disco · serial unidos por « · »;
  - sin `info` reconocido, el nombre del archivo y un detalle vacío.

- [ ] **Step 1: Write the failing tests** in `tests/home-view.test.ts`:
  - `displayName` con `info` de FF7 → `{ title: "Final Fantasy VII", detail: "USA · Disco 1 · SCUS-94163" }`;
  - sin `info` → `{ title: "ff7.bin", detail: "" }`;
  - con `status: "unknown"` → el nombre del archivo.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement `displayName`. Run. Expected: PASS.
- [ ] **Step 4:** UI:
  - **Tarjetas, destacado, Juegos y título de la pausa:** usan `displayName`.
  - **`GameTile`:** muestra la carátula con `artUrl(hash, "boxart")`. Si no hay, el comportamiento actual.
  - **`GameInfo.svelte`** (Bits UI `Dialog`, título = nombre oficial):
    - carátula grande, título y captura;
    - línea de detalle;
    - ficha (año, desarrolladora, editora, género, jugadores; solo las que existan);
    - «Cómo se reconoció» con el método y la clave;
    - nombre del archivo original;
    - atribución «Datos: No-Intro y Redump vía libretro-database (CC-BY-SA 4.0). Imágenes: libretro-thumbnails.»;
    - por cada imagen que falte, su mensaje y «Reintentar», que reinicia `attempts` y encola;
    - botones «Jugar»/«Continuar» y «Partidas».
  - **Abrir la ficha:**
    - opción «Información» en el «⋯» de Juegos;
    - botón «Información» en el destacado;
    - la **Y** del mando sobre una tarjeta abre la ficha en lugar de Partidas, y Partidas queda dentro de la ficha (ruling en el ledger).
  - **Aviso al reconocer:** al volver al inicio, «Reconocido: {título}» o «No reconocido: {archivo}», con `role="status"`, una vez por juego añadido.
  - **Aviso general** de `onArtProblem`: una vez por sesión, con el texto de la tabla.
- [ ] **Step 5: E2E:**
  - en `covers.spec.ts`, el título oficial en la tarjeta y en la pausa, la ficha con sus datos y atribución, y «Reintentar» lanza una petición;
  - en `pad-navigation.spec.ts`, Y sobre una tarjeta abre «Información» y B la cierra devolviendo el foco a la tarjeta.
- [ ] **Step 6:** Push. Expected: CI en verde.
- [ ] **Step 7:** Commit `feat(ui): carátulas, nombre oficial y ficha del juego`.

### Task 8: Documentación

**Files:**
- Modify: `docs/DESIGN.md` (ficha, carátulas, avisos), `docs/adr/004-game-identity.md` (estado: concretado por ADR-025 para esta fuente), `CHANGELOG.md`, `README.md`, `docs/PLAN_TECNICO_CARTIVO.md` (§2 hecho y §3.2: «discos comprimidos» y «carátulas del jugador» como siguientes), `tools/context-areas.mjs` y `docs/ai/CONTEXT.md`.

- [ ] **Step 1:** Write the documentation. Check relative links with `rg -o "\]\(([^)]+)\)" docs README.md`, and check that every path exists.
- [ ] **Step 2:** Run `node --experimental-strip-types --test tests/context.test.ts`. Expected: PASS.
- [ ] **Step 3:** Commit `docs: reconocimiento de juegos y carátulas (ADR-025)`, push, CI en verde.
- [ ] **Step 4:** Sync the project copy of the technical plan (`claude/cartivo-plan-tecnico.md`).
