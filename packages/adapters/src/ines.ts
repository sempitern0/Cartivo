// iNES header validation shared by every NES core. Cartivo admits the same
// cartridge subset whatever core runs it (ADR-007 limits, ADR-008).
export const MAX_ROM_BYTES = 16 + 512 * 1024 + 256 * 1024;
export const acceptedMappers = [0, 1, 2, 3, 4] as const;

const isNes2 = (bytes: Uint8Array) => (bytes[7] & 0x0c) === 8;

/**
 * Checks what only an NES 2.0 header says, for the cartridges that iNES can
 * describe too; the rest of the limits are the common ones (validateRom).
 * https://www.nesdev.org/wiki/NES_2.0
 */
function checkNes2(bytes: Uint8Array) {
  const fail = (reason: string): never => {
    throw Error(`Cabecera NES 2.0: ${reason}`);
  };
  if (bytes[7] & 3) fail("es de otra consola (VS System, PlayChoice…).");
  const mapper = (bytes[6] >> 4) | (bytes[7] & 0xf0) | ((bytes[8] & 0x0f) << 8);
  if (mapper > 255) fail(`Mapper ${mapper} todavía no admitido.`);
  if (mapper === 4 && bytes[8] >> 4 === 1)
    fail("el chip MMC6 todavía no está admitido.");
  if (bytes[9]) fail("tamaño fuera de los límites experimentales.");
  if (bytes[12] === 1 || bytes[12] === 3)
    fail("solo se admiten cartuchos NTSC, no PAL ni Dendy.");
  // Sizes are 64 << n bytes, 0 for none: work RAM low, battery RAM high.
  const size = (shift: number) => (shift ? 64 << shift : 0);
  const saved = size(bytes[10] >> 4);
  if (saved + size(bytes[10] & 15) > 8192)
    fail("más de 8 KB de RAM en el cartucho.");
  if (!!(bytes[6] & 2) !== saved > 0)
    fail("no concuerda si el cartucho tiene batería.");
  // iNES means 8 KB of CHR RAM without a CHR ROM, and none with it.
  if (bytes[11] !== (bytes[5] ? 0 : 7))
    fail("RAM de gráficos (CHR) no admitida.");
}

/**
 * The same cartridge with an iNES header, the one every NES core reads: an
 * NES 2.0 file comes back as a copy with its extra fields cleared.
 */
export function inesRom(bytes: Uint8Array): Uint8Array {
  if (!isNes2(bytes)) return bytes;
  const rom = bytes.slice();
  rom[7] &= 0xf0;
  rom.fill(0, 8, 16);
  return rom;
}

export function validateRom(file: Uint8Array): {
  battery: boolean;
  mapper: number;
} {
  let bytes = file;
  if (
    bytes.length < 16 ||
    bytes[0] !== 0x4e ||
    bytes[1] !== 0x45 ||
    bytes[2] !== 0x53 ||
    bytes[3] !== 0x1a
  )
    throw Error("Archivo NES inválido: falta una cabecera iNES válida.");
  if (isNes2(bytes)) {
    checkNes2(bytes);
    bytes = inesRom(bytes);
  }
  const mapper = (bytes[6] >> 4) | (bytes[7] & 0xf0);
  if (!(acceptedMappers as readonly number[]).includes(mapper))
    throw Error(
      `Mapper ${mapper} todavía no admitido. Disponibles experimentalmente: 0 (NROM), 1 (MMC1), 2 (UxROM), 3 (CNROM), 4 (MMC3). NTSC indica la región, no el mapper.`,
    );
  if (
    bytes[6] & 0x0c ||
    bytes[7] & 15 ||
    bytes[9] !== 0 ||
    bytes[10] !== 0 ||
    bytes.slice(11, 16).some((v) => v !== 0) ||
    bytes[8] > 1
  )
    throw Error(
      `Mapper ${mapper}: solo iNES NTSC estándar, sin trainer, VS, extensiones ni SRAM superior a 8 KB.`,
    );
  const prg = bytes[4] * 16384,
    chr = bytes[5] * 8192;
  if (
    !prg ||
    prg > 512 * 1024 ||
    chr > 256 * 1024 ||
    bytes.length > MAX_ROM_BYTES
  )
    throw Error(
      `Mapper ${mapper}: tamaño fuera de los límites experimentales (PRG 512 KB, CHR 256 KB).`,
    );
  if (bytes.length !== 16 + prg + chr)
    throw Error(
      `Mapper ${mapper}: archivo truncado o con datos adicionales; cabecera declara ${16 + prg + chr} bytes y el archivo tiene ${bytes.length}.`,
    );
  if (mapper === 0 && (prg > 32768 || chr > 8192))
    throw Error(
      "Mapper 0 (NROM): su cabecera no admite más de 32 KB PRG y 8 KB CHR.",
    );
  const limits: Record<number, [number, number]> = {
    0: [32768, 8192],
    1: [262144, 131072],
    2: [262144, 8192],
    3: [32768, 262144],
    4: [524288, 262144],
  };
  const [maxPrg, maxChr] = limits[mapper];
  if (prg > maxPrg || chr > maxChr)
    throw Error(
      `Mapper ${mapper}: esta variante excede el límite admitido (PRG ${maxPrg / 1024} KB, CHR ${maxChr / 1024} KB).`,
    );
  return { battery: !!(bytes[6] & 2), mapper };
}
