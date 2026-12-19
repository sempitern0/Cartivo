// Nintendo DS cartridge validation. Reads the header and the first words of
// the ARM9 program only; the save chip comes from melonDS's own game list.

/**
 * The core's memory ends at 1 GB and holds the cartridge twice while it
 * starts, so the few 512 MB cartridges do not fit.
 */
export const MAX_NDS_ROM_BYTES = 256 * 1024 * 1024;

const HEADER_BYTES = 0x200;
/** Where a commercial cartridge keeps its KEY1-encrypted «secure area». */
const SECURE_START = 0x4000;
const SECURE_END = 0x8000;
/** What the console writes over the area's first words once decrypted. */
const DECRYPTED = 0xe7ffdeff;

/** Throws a user-readable error for files this build cannot run. */
export function validateNdsRom(rom: Uint8Array): { battery: boolean } {
  if (rom.length < HEADER_BYTES)
    throw Error(
      "El archivo no es un cartucho de Nintendo DS (demasiado pequeño).",
    );
  if (rom.length > MAX_NDS_ROM_BYTES)
    throw Error("El cartucho supera los 256 MB admitidos.");
  const view = new DataView(rom.buffer, rom.byteOffset, rom.byteLength);
  if (ndsHeaderChecksum(rom) !== view.getUint16(0x15e, true))
    throw Error(
      "La cabecera del cartucho está dañada o no es un juego de Nintendo DS.",
    );
  if (rom[0x12] === 3)
    throw Error(
      "Es un juego exclusivo de Nintendo DSi, que Cartivo no admite.",
    );
  for (const at of [0x20, 0x30]) {
    const start = view.getUint32(at, true);
    const length = view.getUint32(at + 0xc, true);
    if (start + length > rom.length)
      throw Error("El archivo del juego está incompleto.");
  }
  // Decrypting it needs a table that only Nintendo's BIOS has.
  const nine = view.getUint32(0x20, true);
  if (
    nine >= SECURE_START &&
    nine < SECURE_END &&
    view.getUint32(nine, true) !== DECRYPTED
  )
    throw Error(
      "Esta copia está cifrada y Cartivo no puede abrirla. Hace falta una copia descifrada del mismo cartucho.",
    );
  return { battery: true };
}

/** CRC-16 (reflected 0x8005, initial 0xFFFF) over $000–$15D. */
export function ndsHeaderChecksum(rom: Uint8Array): number {
  let crc = 0xffff;
  for (let i = 0; i < 0x15e; i++) {
    crc ^= rom[i];
    for (let bit = 0; bit < 8; bit++)
      crc = crc & 1 ? (crc >> 1) ^ 0xa001 : crc >> 1;
  }
  return crc;
}
