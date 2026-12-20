// What a PlayStation disc says of itself in SYSTEM.CNF: the serial of the
// program it boots (ADR-025), "cdrom:\SCUS_941.63;1" → "SCUS-94163", and its
// console (BOOT2 is PlayStation 2, ADR-024). Read from the ISO 9660 volume of
// the boot track, a few sectors only, never the whole disc.
import { rawMode, RAW_SECTOR } from "./cd-sector.ts";

/** Reads `count` bytes at byte `offset` of the boot file. */
export type ReadAt = (offset: number, count: number) => Promise<Uint8Array>;

const SECTOR = 2048;
const MAX_DIRECTORY = 4 * SECTOR;
const SERIAL = (key: string) =>
  new RegExp(
    `^\\s*${key}\\s*=\\s*cdrom0?:\\\\?([A-Z]{4})[_-](\\d{3})\\.(\\d{2})`,
    "im",
  );

const le32 = (b: Uint8Array, at: number) =>
  (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)) >>> 0;

/**
 * The root directory of an ISO 9660 image in raw 2352-byte sectors (MODE1 or
 * MODE2 form 1) or 2048-byte ones; undefined if it is not one. Throws for a
 * truncated image.
 */
async function openVolume(read: ReadAt, size: number) {
  const mode = rawMode(await read(16 * RAW_SECTOR, 16));
  const stride = mode === undefined ? SECTOR : RAW_SECTOR;
  const data = mode === undefined ? 0 : mode === 1 ? 16 : 24;
  const sector = async (lba: number, count = SECTOR) => {
    if (lba * stride + data + count > size) throw Error("fuera del disco");
    return read(lba * stride + data, count);
  };
  const pvd = await sector(16);
  if (pvd[0] !== 1 || String.fromCharCode(...pvd.subarray(1, 6)) !== "CD001")
    return undefined;
  const rootLba = le32(pvd, 156 + 2);
  const rootSize = Math.min(le32(pvd, 156 + 10), MAX_DIRECTORY);
  /** A root file's start, by name without its version («;1»). */
  const find = async (wanted: string) => {
    for (let offset = 0; offset < rootSize; offset += SECTOR) {
      const dir = await sector(rootLba + offset / SECTOR);
      for (let at = 0; at < SECTOR && dir[at] > 0; at += dir[at]) {
        const nameLength = dir[at + 32];
        const name = String.fromCharCode(
          ...dir.subarray(at + 33, at + 33 + nameLength),
        ).toUpperCase();
        if (name === wanted || name === `${wanted};1`)
          return { lba: le32(dir, at + 2), size: le32(dir, at + 10) };
      }
    }
    return undefined;
  };
  return {
    has: async (name: string) => !!(await find(name)),
    /** SYSTEM.CNF's text; undefined without one. */
    async systemCnf() {
      const file = await find("SYSTEM.CNF");
      return (
        file &&
        new TextDecoder("latin1").decode(
          await sector(file.lba, Math.min(file.size, SECTOR)),
        )
      );
    },
  };
}

/**
 * Serial from SYSTEM.CNF (BOOT2 first, then BOOT); undefined if there is
 * none or it is not a serial. Never throws for a malformed image.
 */
export async function discSerial(
  read: ReadAt,
  size: number,
): Promise<string | undefined> {
  try {
    const text = await (await openVolume(read, size))?.systemCnf();
    if (!text) return undefined;
    const m = SERIAL("BOOT2").exec(text) ?? SERIAL("BOOT").exec(text);
    return m ? `${m[1]}-${m[2]}${m[3]}`.toUpperCase() : undefined;
  } catch {
    // A truncated or foreign image simply has no serial.
    return undefined;
  }
}

/**
 * The console, by name, of a disc Cartivo has no core for: Sega's say it in
 * their first sector. Undefined for any other disc.
 */
export async function foreignDisc(read: ReadAt): Promise<string | undefined> {
  const text = String.fromCharCode(...(await read(0, 48)));
  if (text.includes("SEGA SEGASATURN")) return "Sega Saturn";
  if (text.includes("SEGA SEGAKATANA")) return "Dreamcast";
  return text.includes("SEGADISCSYSTEM") ? "Mega-CD" : undefined;
}

/**
 * The console a disc boots in: PlayStation 2 with a BOOT2 line, PlayStation
 * with BOOT or, without SYSTEM.CNF, PSX.EXE. Undefined for anything else (a
 * compressed or foreign image). Never throws for a malformed image.
 */
export async function discConsole(
  read: ReadAt,
  size: number,
): Promise<"ps1" | "ps2" | undefined> {
  try {
    const volume = await openVolume(read, size);
    const text = await volume?.systemCnf();
    if (text === undefined)
      return (await volume?.has("PSX.EXE")) ? "ps1" : undefined;
    if (/^\s*BOOT2\s*=/im.test(text)) return "ps2";
    return /^\s*BOOT\s*=/im.test(text) ? "ps1" : undefined;
  } catch {
    return undefined;
  }
}
