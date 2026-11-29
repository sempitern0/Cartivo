// The serial a PlayStation disc carries (ADR-025): the program SYSTEM.CNF
// boots, "cdrom:\SCUS_941.63;1" → "SCUS-94163". Read from the ISO 9660
// volume of the boot track, a few sectors only, never the whole disc.

/** Reads `count` bytes at byte `offset` of the boot file. */
export type ReadAt = (offset: number, count: number) => Promise<Uint8Array>;

const SECTOR = 2048;
const RAW = 2352;
const MAX_DIRECTORY = 4 * SECTOR;
const SYNC = [0, ...Array(10).fill(0xff), 0];
const SERIAL = (key: string) =>
  new RegExp(
    `^\\s*${key}\\s*=\\s*cdrom0?:\\\\?([A-Z]{4})[_-](\\d{3})\\.(\\d{2})`,
    "im",
  );

const le32 = (b: Uint8Array, at: number) =>
  (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)) >>> 0;

/**
 * Serial from SYSTEM.CNF (BOOT2 first, then BOOT) of an ISO 9660 image in
 * raw 2352-byte sectors (MODE1 or MODE2 form 1) or 2048-byte ones;
 * undefined if there is none or it is not a serial. Never throws for a
 * malformed image.
 */
export async function discSerial(
  read: ReadAt,
  size: number,
): Promise<string | undefined> {
  try {
    // Raw sectors start with the sync pattern; the user data follows the
    // header (MODE1) or the header and subheader (MODE2).
    const probe = await read(16 * RAW, 16);
    const raw =
      probe.length === 16 && SYNC.every((byte, i) => probe[i] === byte);
    const stride = raw ? RAW : SECTOR;
    const data = raw ? (probe[15] === 1 ? 16 : 24) : 0;
    const sector = async (lba: number, count = SECTOR) => {
      if (lba * stride + data + count > size) throw Error("fuera del disco");
      return read(lba * stride + data, count);
    };
    const pvd = await sector(16);
    if (pvd[0] !== 1 || String.fromCharCode(...pvd.subarray(1, 6)) !== "CD001")
      return undefined;
    const rootLba = le32(pvd, 156 + 2);
    const rootSize = Math.min(le32(pvd, 156 + 10), MAX_DIRECTORY);
    for (let offset = 0; offset < rootSize; offset += SECTOR) {
      const dir = await sector(rootLba + offset / SECTOR);
      for (let at = 0; at < SECTOR && dir[at] > 0; at += dir[at]) {
        const nameLength = dir[at + 32];
        const name = String.fromCharCode(
          ...dir.subarray(at + 33, at + 33 + nameLength),
        ).toUpperCase();
        if (name !== "SYSTEM.CNF;1" && name !== "SYSTEM.CNF") continue;
        const length = Math.min(le32(dir, at + 10), SECTOR);
        const text = new TextDecoder("latin1").decode(
          await sector(le32(dir, at + 2), length),
        );
        const m = SERIAL("BOOT2").exec(text) ?? SERIAL("BOOT").exec(text);
        return m ? `${m[1]}-${m[2]}${m[3]}`.toUpperCase() : undefined;
      }
    }
  } catch {
    // A truncated or foreign image simply has no serial.
  }
  return undefined;
}
