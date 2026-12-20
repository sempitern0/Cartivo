// NES cartridge headers (iNES and NES 2.0), shared by every NES core. The file
// is checked for what makes a game fail (missing data, a board no core has);
// odd but harmless headers are cleaned up, never refused (ADR-007).

/** Room for the largest commercial cartridges and the dumps that pad them. */
export const MAX_ROM_BYTES = 8 * 1024 * 1024;

/** The boards TetaNES 0.17 has (`boards!` in its mapper.rs). */
const tetanesMappers: readonly number[] = [
  0, 1, 2, 3, 4, 5, 7, 9, 10, 11, 16, 18, 19, 21, 22, 23, 24, 25, 26, 33, 34,
  48, 66, 69, 71, 76, 79, 88, 95, 105, 113, 144, 146, 153, 154, 155, 157, 159,
  176, 206,
];
/** The ones Cartivo has tested on JSNES. */
const jsnesMappers: readonly number[] = [0, 1, 2, 3, 4];

const SRAM_BYTES = 8192;

export type NesCartridge = {
  battery: boolean;
  mapper: number;
  /** Battery RAM an NES 2.0 header declares beyond the usual 8 KB, or 0. */
  largeSave: number;
};

const isNes2 = (bytes: Uint8Array) => (bytes[7] & 0x0c) === 8;

/**
 * Old tools signed the unused bytes of the header («DiskDude!»): only the
 * first seven say something then, and the mapper's high half is noise.
 */
const isSigned = (bytes: Uint8Array) =>
  !isNes2(bytes) &&
  ((bytes[7] & 0x0c) !== 0 || bytes.subarray(12, 16).some((b) => b !== 0));

/** The cartridge with a header every core reads: a copy if it changes. */
export function cleanHeader(bytes: Uint8Array): Uint8Array {
  if (!isSigned(bytes)) return bytes;
  const rom = bytes.slice();
  rom.fill(0, 7, 16);
  return rom;
}

/** The same for cores that only know iNES: no NES 2.0 fields either. */
export function inesRom(bytes: Uint8Array): Uint8Array {
  if (!isNes2(bytes)) return cleanHeader(bytes);
  const rom = bytes.slice();
  rom[7] &= 0xf0;
  rom.fill(0, 8, 16);
  return rom;
}

/** Throws a user-readable error for files TetaNES cannot run. */
export function validateRom(file: Uint8Array): NesCartridge {
  if (
    file.length < 16 ||
    file[0] !== 0x4e ||
    file[1] !== 0x45 ||
    file[2] !== 0x53 ||
    file[3] !== 0x1a
  )
    throw Error("Archivo NES inválido: falta una cabecera iNES válida.");
  // Only the 16 header bytes matter here: never copy the cartridge.
  const header = cleanHeader(file.subarray(0, 16));
  const nes2 = isNes2(header);
  if (header[7] & 1 || (nes2 && (header[7] & 3) === 3))
    throw Error("Es un juego de recreativa (VS System), no de NES.");
  if (header[6] & 4)
    throw Error(
      "Este volcado lleva un «trainer» añadido y no se puede abrir. Busca una copia limpia del juego.",
    );
  const mapper =
    (header[6] >> 4) |
    (header[7] & 0xf0) |
    (nes2 ? (header[8] & 0x0f) << 8 : 0);
  if (!tetanesMappers.includes(mapper))
    throw Error(
      `Este cartucho usa un chip que todavía no se admite (mapper ${mapper}).`,
    );
  // NES 2.0 keeps the high bits of both sizes in byte 9; a nibble of 15
  // means another notation, which no game of these boards needs.
  const high = nes2 ? header[9] : 0;
  if ((high & 0x0f) === 0x0f || high >> 4 === 0x0f)
    throw Error("La cabecera del cartucho declara un tamaño no admitido.");
  const prg = (header[4] | ((high & 0x0f) << 8)) * 16384;
  const chr = (header[5] | ((high >> 4) << 8)) * 8192;
  if (!prg) throw Error("La cabecera del cartucho no declara ningún programa.");
  // Data after the declared sizes (padding, PlayChoice hints) is ignored.
  if (file.length < 16 + prg + chr)
    throw Error(
      `El archivo está incompleto: su cabecera declara ${16 + prg + chr} bytes y tiene ${file.length}.`,
    );
  const declared = nes2 && header[10] >> 4 ? 64 << (header[10] >> 4) : 0;
  return {
    battery: !!(header[6] & 2),
    mapper,
    largeSave: declared > SRAM_BYTES ? declared : 0,
  };
}

/** The cartridges of JSNES, the alternative core: the simplest boards. */
export function validateJsnesRom(file: Uint8Array): NesCartridge {
  const cartridge = validateRom(file);
  if (!jsnesMappers.includes(cartridge.mapper) || cartridge.largeSave)
    throw Error(
      `JSNES no admite este cartucho (mapper ${cartridge.mapper}). Cámbialo a TetaNES en la pausa: Opciones, «Acerca de esta prueba».`,
    );
  return cartridge;
}
