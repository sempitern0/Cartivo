# ADR-025 — Reconocimiento de juegos y carátulas

Estado: aceptado. Fecha: 2026-11-29. Decisión del titular: al añadir un juego, Cartivo lo reconoce solo, lo muestra con su nombre oficial y su serial, y descarga su carátula; solo se conecta a un servidor externo si hay conexión, y siempre dice por qué falta una carátula. Concreta [ADR-004](004-game-identity.md) para esta fuente y amplía [ADR-021](021-content-security-policy.md). Diseño: [spec](../superpowers/specs/2026-11-29-caratulas-y-ficha-design.md).

## Decisión

1. **Reconocimiento local y exacto.** Cada consola tiene un índice en `apps/web/public/game-index/<sistema>.json`, generado a mano con `tools/build-game-index.mjs` desde libretro-database (commit `ede7f0e`, CC-BY-SA 4.0: No-Intro para cartuchos, Redump para discos). El service worker lo precachea con el resto de la app, así que reconocer funciona sin conexión. Un juego se reconoce por:
   - **Cartuchos:** CRC32 y tamaño de la ROM tal como la lista No-Intro (`matchBytes`: NES sin cabecera iNES, SNES sin cabecera de copiador, N64 en big-endian).
   - **Discos:** CRC32 de la pista de arranque y, si no coincide, el serial de `SYSTEM.CNF` (`discSerial`). Un serial que comparten juegos distintos no reconoce ninguno. Un `.m3u` se identifica por su disco 1.
   - **No se reconocen:** las demos propias, los ejecutables sueltos y los discos comprimidos (`.chd`, `.cso`, `.isz`), que quedan para otro incremento.
   - Un nombre parecido nunca es una coincidencia. La región no se deduce del serial.
2. **Las claves no cambian.** La biblioteca, las Partidas y la batería siguen usando el SHA-256 o la identidad de disco (ADR-012, ADR-015). El reconocimiento se guarda como `info` en el catálogo compartido (ADR-018), igual para todos los perfiles.
3. **Reparto del trabajo:**
   - El Worker `recognizer.worker.ts` calcula el CRC (con `hash-wasm`, MIT), lee el serial y guarda las imágenes en OPFS (`art/<hash>/`).
   - La página (`recognizer.ts`) decide qué reconocer y cuándo descargar, hace las peticiones y escribe en el catálogo.
   - Nada de esto se ejecuta mientras hay una partida, y añadir o jugar nunca espera a la red.
4. **Imágenes de libretro-thumbnails:**
   - Carátula, pantalla de título y captura, pedidas por nombre oficial a `raw.githubusercontent.com/libretro-thumbnails/`, que responde con CORS.
   - Solo si `navigator.onLine` es verdadero y «Descargar carátulas» (Ajustes › Almacenamiento) está activado.
   - Las peticiones llevan solo el sistema y el nombre oficial: nunca el archivo, su hash ni rutas.
   - Máximo 2 a la vez, 15 s por petición, y 5 intentos por imagen con esperas de 1, 5, 30 y 120 minutos. Las reglas están en `art-queue.ts`.
5. **CSP:** `connect-src` añade solo `https://raw.githubusercontent.com/libretro-thumbnails/`, con su ruta. Las imágenes se muestran desde `blob:`, que ya estaba permitido.
6. **Feedback:** cada imagen guarda su estado:
   - `ok`;
   - `missing`, cuando la lista no la tiene;
   - `offline`, `server` o `storage`, con el motivo del último fallo.

   La interfaz convierte cada estado en un mensaje, y un fallo general se avisa una sola vez por sesión.

## Alternativas descartadas

- **Descargar el índice de cada consola la primera vez:** reconocer necesitaría conexión, y habría un segundo origen externo.
- **Buscar por nombre de archivo:** impreciso; contrario a ADR-004.
- **ScreenScraper o IGDB:** necesitan cuentas o claves, que acabarían en el navegador, y Cartivo no tiene servidor propio.
- **`thumbnails.libretro.com`:** no se pudo verificar que responda con CORS. Bajo COEP (ADR-020) esa comprobación es imprescindible.

## Límites

- libretro-database no trae ficha (desarrolladora, género…) de PS1 ni PS2: su ficha muestra solo región y serial.
- Los discos comprimidos se juegan, pero no se reconocen.
- Las imágenes son arte de terceros, admitido para uso privado (ADR-005, revisión 2026-11-08). Su procedencia está en `LICENSES.md`.

## Validación

- **Unitarias:** `game-index`, `game-index-files` (presupuesto ≤ 3 MB gzip), `checksum`, `match-bytes`, `system-cnf`, `recognize`, `art-queue`, `art-store` y `pwa` (CSP).
- **E2E:** `covers.spec.ts` (descarga, sin conexión, servidor caído, descargas desactivadas) y `pwa.spec.ts` (la excepción de `connect-src`).
