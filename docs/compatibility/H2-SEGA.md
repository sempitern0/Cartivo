# H2-SEGA — Master System y Mega Drive (Genesis Plus GX)

Estado: **experimental.** Master System y Mega Drive funcionan de extremo a extremo con Genesis Plus GX en WebAssembly ([ADR-014](../adr/014-sms-md-genesis-plus-gx.md)): archivo local o demo → Worker → vídeo, audio, batería del cartucho y Partidas. Mega Drive usa el mando de seis botones.

## Expediente

| Campo     | Evidencia                                                                                                                                                                                                                                                                     |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Núcleo    | Genesis Plus GX `a5834b3`, licencia no comercial propia; expediente [GENESIS_PLUS_GX_CORE_GATE](../research/GENESIS_PLUS_GX_CORE_GATE.md)                                                                                                                                     |
| Build     | `core-genesis-plus-gx.yml` (run 47278755394), commit del bot `62965f4`; `dist/genesis-plus-gx.wasm` SHA-256 `d0cfe0341834…` (2 348 664 bytes). Primer build: sobre `8cc09ce`, bot `7d354d6`                                                                                   |
| Vídeo     | Cada modo a su tamaño real (revisión 2026-12-04): Mega Drive H32 a 256 y H40 a 320 de ancho, 224 líneas o 240 en PAL V30; Master System 192, 224 o 240 líneas. Antes H32 se estiraba a 320 y PAL se recortaba a 224. Se muestra a 4:3 (`sega.test.ts`, E2E «Mega Drive H32…») |
| Firmware  | Ninguno: arranque directo; TMSS y BIOS de Master System nunca se cargan                                                                                                                                                                                                       |
| Cartuchos | Mega Drive NTSC, PAL (≈ 49,70 Hz) o multirregión ≤ 10 MB (Mega-CD, 32X y SMD intercalado, rechazados); Master System ≤ 4 MB (Game Gear rechazado)                                                                                                                             |
| Entrada   | Mega Drive: A/B/C en J/K/L, X/Y/Z en I/U/O, Mode en Select. Master System: 1/2 en K/L, Pause en Start                                                                                                                                                                         |

## Fixtures originales

Las dos son programas propios de Cartivo, de 64 KB y con RAM de batería.

**`md-control-demo.ts`** (emisor 68000; SRAM en `$200001`). SHA-256 `75ec14cc462057075c8352afee2806b201c15ea86049d7cad9c3564a17c7ef2b`.

- La cruceta mueve un sprite.
- C incrementa la SRAM; su paridad decide el fondo, azul (par) o verde (impar).
- B pone el fondo rojo.
- A, X, Y y Z pintan el sprite amarillo, cian, magenta y naranja.

**`sms-control-demo.ts`** (emisor Z80; mapper de Sega y RAM del cartucho en `$8000`). SHA-256 `e8d347fefc7a7cb5a725195981609e0320233a849b3d4ce1bf15d3221a3f2370`.

- La cruceta mueve un sprite.
- El botón 2 cuenta en la RAM y cambia el fondo entre azul y verde.
- El botón 1 pinta el sprite amarillo.

## Evidencia

| Prueba                                                | Resultado                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Arnés C nativo (gcc, mismas fuentes y opciones)       | Ver el expediente, apartado 6: Mega Drive 0,43 ms/frame, Master System 0,23                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `tests/sega.test.ts` (WASM del bot)                   | Cabeceras (Mega-CD, 32X, SMD, Game Gear, archivos dañados; PAL admitido); orden de bits libretro; oráculos completos de las dos consolas; ≈ 48 000 muestras/s; la batería se relee al reabrir; 0,57 (MD) y 0,27 (SMS) ms/frame en el runner de CI                                                                                                                                                                                                                                                                                                       |
| `tests/core-conformance.test.ts`, `wasm-host.test.ts` | Contrato completo en los dos sistemas; solo imports permitidos (incluida la etiqueta `__c_longjmp`); estados de tamaño erróneo rechazados; `dispose` seguro                                                                                                                                                                                                                                                                                                                                                                                             |
| E2E `tests/e2e/sega.spec.ts`                          | Demo de Mega Drive 320×224 con A/B/C/X/Y/Z comprobados en el canvas y ayuda de pausa con las etiquetas propias; demo de Master System 256×192; SRAM exportada (`cartivo-md-sram-v1`, `cartivo-sms-sram-v1`, 65 536 bytes) y conservada al reabrir; F5/F9; `.gen` soltado; `.md` dañado; notas en Controles. **CI sobre `56f61fb`** (Foundation CI, run 41426542801): 5/5 Sega en dev y en preview; suite completa 71 superadas en dev y 71 en preview (2 omitidas por diseño), `svelte-check` sin errores ni avisos; precarga total 36 archivos, 6,7 MB |

## QA manual pendiente

1. Demos con mando: en Mega Drive, A/B/C en oeste/sur/este y X/Y/Z en LB/norte/RB; Pause de Master System en Start.
2. Juegos propios (solo en local):
   - Mega Drive de 3 y de 6 botones, uno con batería y uno con SVP (Virtua Racing);
   - Master System con y sin batería;
   - Partidas y F5/F9.
3. Rendimiento en móvil.

**PAL (2026-11-06):** `tests/wasm-host.test.ts` comprueba que el núcleo informa ≈ 59,92 Hz (NTSC) y ≈ 49,70 Hz (fixture con región Europa); `tests/e2e/pal.spec.ts` comprueba que juega a menos de 55 fotogramas/s y muestra «49,7 Hz (PAL)». Falta la QA con un cartucho PAL real.
