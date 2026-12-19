// Storage identifiers per system. NES keeps the names it shipped with, so
// existing battery saves and exported copies keep loading.

/** IndexedDB key of a game's battery RAM. */
export const sramKey = (system: string, romHash: string) =>
  system === "nes" ? `nrom-sram-v1:${romHash}` : `${system}-sram-v1:${romHash}`;

/** `format` field of an exported battery-save copy. */
export const backupFormat = (system: string) =>
  system === "nes"
    ? "cartivo-nrom-sram-v1"
    : system === "ps2"
      ? "cartivo-ps2-card-v1"
      : `cartivo-${system}-sram-v1`;

/**
 * PS2's battery RAM is its 8 MiB memory card (cores/play/src/card.h): a copy
 * carries it as base64 without the zeros that pad it, instead of a byte
 * array of millions of numbers. DS cartridges keep up to 8 MiB too.
 */
const packed = (system: string) => system === "ps2" || system === "nds";

function toBase64(bytes: Uint8Array): string {
  let text = "";
  for (let at = 0; at < bytes.length; at += 0x8000)
    text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(text);
}

/** The bytes part of an exported copy: `{ bytes }` or, for PS2 and DS, `{ data }`. */
export function backupBody(
  system: string,
  bytes: Uint8Array,
): { bytes: number[] } | { data: string } {
  if (!packed(system)) return { bytes: Array.from(bytes) };
  let end = bytes.length;
  while (end > 0 && bytes[end - 1] === 0) end--;
  return { data: toBase64(bytes.subarray(0, end)) };
}

/** The battery RAM in a parsed copy, exactly `size` bytes, or undefined. */
export function backupBytes(
  system: string,
  body: unknown,
  size: number,
): Uint8Array | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  if (packed(system)) {
    const data = (body as { data?: unknown }).data;
    if (typeof data !== "string") return undefined;
    let text: string;
    try {
      text = atob(data);
    } catch {
      return undefined;
    }
    if (text.length > size) return undefined;
    const bytes = new Uint8Array(size);
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
    return bytes;
  }
  const list = (body as { bytes?: unknown }).bytes;
  if (
    !Array.isArray(list) ||
    list.length !== size ||
    list.some((v) => !Number.isInteger(v) || v < 0 || v > 255)
  )
    return undefined;
  return Uint8Array.from(list as number[]);
}

/**
 * Upper bound for an exported copy file before parsing it. Copies are JSON
 * byte arrays (≤4 characters per byte): 2 MiB covers N64's 290 KiB battery
 * block (EEPROM, four controller paks, SRAM and FlashRAM), the largest save.
 * The worker then checks the exact size.
 */
export const MAX_BACKUP_FILE = 2 << 20;

/** The cap for one system's copies: a full PS2 card is ~11 MiB of base64. */
export const maxBackupFile = (system: string) =>
  packed(system) ? 12 << 20 : MAX_BACKUP_FILE;
