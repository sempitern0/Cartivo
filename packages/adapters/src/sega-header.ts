// Master System, Game Gear and Mega Drive cartridge validation, shared by
// every core for these systems. Refuses what this build cannot run (CD
// images, 32X) with a reason.

/** Genesis Plus GX's cartridge area (MAXROMSIZE, 10 MiB). */
export const MAX_MD_ROM_BYTES = 10 * 1024 * 1024;
export const MAX_SMS_ROM_BYTES = 4 * 1024 * 1024;

export type SegaCartridge = {
  /** Any cartridge may carry battery RAM; the core sizes it. */
  battery: boolean;
  title: string;
};

const ascii = (rom: Uint8Array, at: number, length: number) =>
  String.fromCharCode(...rom.subarray(at, at + length));

const SMD_HEADER = 512;
const SMD_BLOCK = 0x4000;

/**
 * A Super Magic Drive dump (.smd: a 512-byte header and 16 KB blocks with
 * the odd bytes first) as the plain cartridge; anything else, as it is. The
 * core does the same by itself: this is to read the header and the CRC32.
 */
export function plainMdRom(file: Uint8Array): Uint8Array {
  if (
    file.length % SMD_BLOCK !== SMD_HEADER ||
    file.length < SMD_HEADER + SMD_BLOCK ||
    ascii(file, 0x100, 4) === "SEGA"
  )
    return file;
  const rom = new Uint8Array(file.length - SMD_HEADER);
  const half = SMD_BLOCK / 2;
  for (let block = 0; block < rom.length; block += SMD_BLOCK)
    for (let i = 0; i < half; i++) {
      rom[block + i * 2] = file[SMD_HEADER + block + half + i];
      rom[block + i * 2 + 1] = file[SMD_HEADER + block + i];
    }
  return rom;
}

/**
 * A 68000 program without «SEGA» in its header (a few early and unlicensed
 * cartridges): its stack is in work RAM or unset, and it starts inside the ROM.
 */
function boots68000(rom: Uint8Array) {
  const start = ((rom[5] << 16) | (rom[6] << 8) | rom[7]) >>> 0;
  return (
    (rom[0] === 0 || rom[0] === 0xff) &&
    rom[4] === 0 &&
    start % 2 === 0 &&
    start >= 0x200 &&
    start < rom.length
  );
}

/** Throws a user-readable error for files this build cannot run. */
export function validateMdRom(file: Uint8Array): SegaCartridge {
  if (file.length > MAX_MD_ROM_BYTES + SMD_HEADER)
    throw Error("El cartucho supera los 10 MB admitidos.");
  const rom = plainMdRom(file);
  if (rom.length < 0x200)
    throw Error(
      "El archivo no es un cartucho de Mega Drive (demasiado pequeño).",
    );
  if (rom.length > MAX_MD_ROM_BYTES)
    throw Error("El cartucho supera los 10 MB admitidos.");
  if (
    ascii(rom, 0, 14) === "SEGADISCSYSTEM" ||
    ascii(rom, 0x10, 14) === "SEGADISCSYSTEM"
  )
    throw Error("Es un disco de Mega-CD, que todavía no se admite.");
  const system = ascii(rom, 0x100, 16);
  if (!system.includes("SEGA") && !boots68000(rom))
    throw Error(
      "La cabecera del cartucho está dañada o no es un juego de Mega Drive.",
    );
  if (system.includes("32X"))
    throw Error("Es un cartucho de 32X, que todavía no se admite.");
  // PAL cartridges are accepted: Genesis Plus GX picks 50 Hz from the
  // region field and the bridge reports it (cartivo_frame_rate).
  return {
    battery: ascii(rom, 0x1b0, 2) === "RA",
    title: ascii(rom, 0x150, 48).trim(),
  };
}

/** What the two 8-bit consoles share: sizes and stray Mega Drive files. */
function validate8Bit(rom: Uint8Array, console: string) {
  if (rom.length < 0x2000)
    throw Error(
      `El archivo no es un cartucho de ${console} (demasiado pequeño).`,
    );
  if (rom.length > MAX_SMS_ROM_BYTES)
    throw Error("El cartucho supera los 4 MB admitidos.");
  if (rom.length >= 0x110 && ascii(rom, 0x100, 16).includes("SEGA"))
    throw Error("Es un cartucho de Mega Drive.");
}

/**
 * The region code of an 8-bit cartridge (5, 6 and 7 are Game Gear's), or
 * undefined: Japanese ones often lack the «TMR SEGA» header.
 */
export function smsHeaderRegion(rom: Uint8Array): number | undefined {
  const header = [0x7ff0, 0x3ff0, 0x1ff0].find(
    (at) => rom.length >= at + 16 && ascii(rom, at, 8) === "TMR SEGA",
  );
  return header === undefined ? undefined : rom[header + 15] >> 4;
}

/** Throws a user-readable error for files this build cannot run. */
export function validateSmsRom(rom: Uint8Array): SegaCartridge {
  validate8Bit(rom, "Master System");
  if ((smsHeaderRegion(rom) ?? 0) >= 5)
    throw Error(
      "Es un cartucho de Game Gear: cambia su extensión a .gg para abrirlo.",
    );
  return { battery: true, title: "" };
}

/**
 * Throws a user-readable error for files this build cannot run. A Master
 * System region is fine: some Game Gear cartridges run in that mode.
 */
export function validateGgRom(rom: Uint8Array): SegaCartridge {
  validate8Bit(rom, "Game Gear");
  return { battery: true, title: "" };
}
