# Expediente CORE-LEGAL-01 — melonDS (Nintendo DS) en WebAssembly

Fecha: 2026-12-19. Responsable de la decisión: titular de Cartivo. Resultado: **accepted (uso privado)**. El conjunto es GPL-3.0-or-later, admitido por la política de uso privado (ADR-005). Si se publicara Cartivo habría que cumplir las obligaciones del apartado 3. No es asesoramiento jurídico. Integrado después en el [ADR-028](../adr/028-nds-melonds.md); lo medido aquí es la prueba técnica local previa.

## 1. Identificación

- Núcleo: [melonDS-emu/melonDS](https://github.com/melonDS-emu/melonDS) tag **1.1**, commit `b86390e4428bf38ce4c1ce0e9ca446d6d25955e8` (2025-11-18).
- Licencia: [LICENSE](https://github.com/melonDS-emu/melonDS/blob/1.1/LICENSE), GPL-3.0; las cabeceras de los fuentes permiten «cualquier versión posterior».
- Por qué este y no un port libretro: en la 1.1 el núcleo (`src/`) es una biblioteca independiente de la interfaz, con la consola como objeto, las instantáneas en memoria y el sistema anfitrión detrás de `Platform.h`. No hace falta un frontend intermedio.
- Envoltorio propio: `cores/melonds/src/cartivo.cpp`. Es código original de Cartivo, pero el binario enlazado queda bajo GPL-3.0-or-later.
- Sin parches: `patchedFiles: []`. CMake se sustituye por la lista `cores/melonds/sources.txt` y un `version.h` generado.

## 2. Inventario del artefacto

- Fuentes: la biblioteca `core` de melonDS y Teakra, **sin** recompilador (JIT), OpenGL, depurador GDB ni interfaz Qt. Los módulos de DSi se compilan porque la biblioteca los referencia, pero el puente solo crea una DS.
- Toolchain: emsdk 6.0.12 (`35ff8a6`), `-O3 -flto -msimd128`.
- Salida: un único `melonds.wasm` autónomo de 1,52 MB (0,41 MB con gzip).
- SBOM (la genera `tools/build-melonds.mjs`):

| Componente | Licencia | Fuente |
|---|---|---|
| melonDS 1.1 (`core`) | GPL-3.0-or-later | `LICENSE` y cabeceras |
| FreeBIOS (DraStic, Gilead Kutnick) | BSD-2-Clause | `freebios/drastic_bios_readme.txt` |
| Teakra (Weiyi Wang) | MIT | `src/teakra/LICENSE` |
| FatFs (ChaN) | Propia, tipo BSD de una cláusula (`LicenseRef-FatFs`) | `src/fatfs/LICENSE.txt` |
| blip_buf (Shay Green) | LGPL-2.1-or-later | `src/blip-buf/license.txt` |
| xxHash (Yann Collet) | BSD-2-Clause | cabecera |
| tiny-AES-c | Unlicense | `src/tiny-AES-c/unlicense.txt` |
| SHA-1 | Dominio público | cabecera |
| Bibliotecas de sistema de Emscripten 6.0.12 | MIT OR NCSA; musl MIT; libc++ y compiler-rt Apache-2.0 WITH LLVM-exception; dlmalloc CC0-1.0 | Emscripten |

`GPU3D_Texcache` no lleva cabecera de licencia propia; se le aplica la del proyecto. El código de Dolphin (`src/dolphin`, GPL-2.0-or-later) solo lo usa el JIT y no se compila.

## 3. Licencias y política

Todas las licencias están identificadas y la política de uso privado las admite. **Si se publicara Cartivo:**

- **GPL-3.0-or-later:** ofrecer los fuentes correspondientes del binario, envoltorio incluido, y revisar jurídicamente su combinación con PolyForm Noncommercial. Cargarlo en un Worker no lo resuelve por sí solo.
- **LGPL-2.1+ (blip_buf):** queda cubierta por la entrega de fuentes y receta.
- **BSD-2, MIT:** conservar los avisos de FreeBIOS, xxHash y Teakra.

## 4. BIOS y firmware

No hace falta ningún archivo de Nintendo:

- **BIOS:** FreeBIOS, incluida en el núcleo. Su autor declara que no deriva de la de Nintendo. Las dos imágenes de `src/FreeBIOS.cpp` son idénticas byte a byte a las de `freebios/`, que trae su código ensamblador.
- **Firmware:** melonDS genera los ajustes de usuario en memoria. No hay menú de la consola y el cartucho arranca directamente.

Límites que se derivan, comprobados en el código:

- **Volcados cifrados:** el área segura de un cartucho comercial se descifra con una tabla (KEY1) que está en la BIOS de Nintendo. Sin ella, `DecryptSecureArea` rellena esa zona con instrucciones inválidas y el juego no puede funcionar. Los volcados ya descifrados (empiezan por `FF DE FF E7` en el programa del ARM9) sí valen. Cartivo deberá reconocer los cifrados y rechazarlos con un mensaje claro.
- **DSi:** exige BIOS y memoria NAND originales. Queda fuera.
- **Juegos que dependan de detalles de la BIOS real:** límite de compatibilidad sin medir.

## 5. Partidas

La instantánea ocupa 19,2 MB (la mayor parte, 16 MB de memoria reservada para DSi) y tarda unos 25 ms; la de la fixture queda en 91 KB con zlib nivel 1. Una partida real tendrá más datos y comprimirá menos. Está por debajo del límite de 64 MB de `states.ts`. Restaurar y repetir las mismas pulsaciones da una instantánea idéntica, y un estado corrupto se rechaza sin perder la sesión.

El tamaño de la batería sale de la tabla de juegos del núcleo por código de juego (por ejemplo, 512 KB para `ADAE`); si no está en la tabla, 8 KB. Probado con cabeceras comerciales sintéticas, sin ROM comercial.

## 6. Prueba técnica

Build local (contenedor oficial `emscripten/emsdk:6.0.12`), Node 24.22.1 y la fixture original `packages/fixtures/src/nds-control-demo.ts`, un programa propio para las dos CPU:

- Arranca con FreeBIOS y sin firmware; las dos pantallas muestran el color esperado.
- A, B, Start y X (esta la lee el ARM7) cambian la pantalla superior.
- El lápiz en (0,0), (80,160) y (255,191) devuelve su posición con el paso de 8 píxeles de la fixture.
- 59,83 fotogramas por segundo y 48 137 muestras de audio cada 60 fotogramas.

**Velocidad en el equipo del titular** (i5-1235U, 7,7 GB de RAM, conectado a la corriente). Presupuesto: **16,7 ms por fotograma**. Son programas sintéticos propios, no juegos; cada cifra es la media de 600 fotogramas tras calentar, y el intervalo recoge varias vueltas con distinta carga de fondo:

| Carga | ms por fotograma |
|---|---|
| CPU en espera, 1000 cuadriláteros | 5–8 |
| CPU en espera, 1500 cuadriláteros con textura | 12–14 |
| Las dos CPU al 100 %, sin 3D | 16–30 |
| Las dos CPU al 100 %, 1000 cuadriláteros | 20–35 |
| Las dos CPU al 100 %, 1500 cuadriláteros con textura | 22–38 |

Lectura: un juego que duerme las CPU mientras espera cabe en el presupuesto; uno que las tenga ocupadas no mantendrá la velocidad completa en este equipo. El coste dominante es el intérprete de ARM, no el dibujo. En el peor caso la carga de fondo del equipo casi duplicó el tiempo.

### Juego real (2026-12-19)

*Pokémon HeartGold* (USA), copia privada del titular, descifrada; se ejecutó en local y nada suyo entra en el repositorio. Mismo equipo, mismo build y Node, con otros programas abiertos:

| Escena | ms por fotograma (media) | p95 |
|---|---|---|
| Presentación, menús y diálogos 2D | 3–7 | 4–16 |
| Interior de la casa (3D) | 11–13 | 14–20 |
| Pueblo Primavera, exterior (3D) | 14–18 | 18–24 |
| Pueblo, con la pantalla de guardar abierta | 18–23 | 24–31 |

- Arranca, se ve correctamente, genera audio y responde a botones y táctil desde la presentación hasta el exterior.
- El juego guarda en su batería de 512 KB; al abrirlo de cero solo con ella, «Continue» devuelve la partida al mismo sitio.
- La instantánea (19,8 MB; 1,9 MB con zlib nivel 1) se restaura en otra ejecución.
- Perfil del exterior: cerca del 45 % es CPU y memoria emuladas, el 21 % dibujo 3D, el 14 % dibujo 2D, el 2 % audio y el resto sin clasificar.

Estas cifras se tomaron **con el equipo cargado** y exageran el coste; la comparación siguiente las corrige.

### Dibujo 3D en un hilo aparte (2026-12-19)

Variante local con `-pthread` y el hilo de dibujo que trae melonDS, frente al build sin hilos. Mismo recorrido por Pueblo Primavera desde la misma instantánea, 1500 fotogramas por vuelta y vueltas alternadas:

| Situación del equipo | Sin hilo (build actual) | Binario con hilos, hilo apagado | Con hilo |
|---|---|---|---|
| Poca carga de fondo, 5 vueltas (media; p95) | **9,0–9,5 ms**; 11–12 | 9,2–9,4 ms; 11–12 | **7,9–8,0 ms**; 9–10 |
| Con otros programas ocupando la CPU, 2 vueltas (media; p95) | 17,2–17,6 ms; 25 | 17,8–18,1 ms; 25 | 13,9–14,7 ms; 18–20 |

- Ahorro: en torno al 14 % con el equipo libre y al 18 % con él cargado.
- El estado final de la consola es idéntico. La imagen coincide en 1799 de 1800 fotogramas; solo cambia el primero tras restaurar. Según el código, el hilo redibuja entonces el 3D, mientras que sin él se muestra un búfer que la instantánea no guarda.
- Coste: deja de ser un WASM autónomo. Necesita el cargador de Emscripten, un Worker más, memoria compartida y página aislada, y otro camino de carga distinto de `wasm-host.ts`.

**Decisión técnica:** el primer build va **sin hilos**. Con el equipo libre, la escena más pesada medida usa cerca del 55 % del presupuesto, y la ganancia no compensa todavía la complejidad. Se reconsidera si un juego más exigente o la medida en el navegador lo piden. Es un solo juego, y no se ha medido en navegador.

## 7. Trazabilidad

- `tools/build-melonds.mjs` fija commit y toolchain, escribe manifiesto y SBOM, y con `--verify` compara el hash. Dos compilaciones locales seguidas dieron el mismo SHA-256.
- El `dist` local **no se versiona**. Falta el workflow deliberado `core-melonds.yml`, que es el que produce el artefacto del repositorio.
- Imports que `wasm-host.ts` todavía no ofrece: `__syscall_fchmodat2`, `__syscall_unlinkat` y `__syscall_rmdir`, de la tarjeta SD emulada, que el puente nunca activa.
- `tools/verify-core.mjs` debe admitir `LicenseRef-FatFs` al integrar.

## 8. Decisión

**accepted (uso privado).** La licencia y el firmware no bloquean la integración, y la prueba técnica, con un juego real incluido, es viable; el rendimiento queda por confirmar en el navegador y con más juegos. Se integraría como **experimental**. Integrada en el [ADR-028](../adr/028-nds-melonds.md), con los textos en `apps/web/public/licenses/` y la entrada en `LICENSES.md`, autorizada por el titular el 2026-12-19.
