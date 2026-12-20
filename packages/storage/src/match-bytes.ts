// The bytes of a cartridge as No-Intro lists them (ADR-025), so a dump with a
// header or in another byte order is recognised like the clean one. Only
// for recognition: the library, Partidas and battery keep the file's hash.
import {
  inspectN64Header,
  type ByteOrder,
} from "../../adapters/src/n64-header.ts";
import { plainMdRom } from "../../adapters/src/sega-header.ts";

const INES = [0x4e, 0x45, 0x53, 0x1a];
const SNES_COPIER = 512;

function n64Order(rom: Uint8Array): ByteOrder | undefined {
  try {
    return inspectN64Header(rom.subarray(0, 64), rom.length).byteOrder;
  } catch {
    return undefined;
  }
}

/**
 * NES without its 16-byte iNES header; SNES without a 512-byte copier
 * header (size % 1024 === 512); Mega Drive without the .smd interleave; N64
 * in big-endian (.z64). Everything else, and anything not recognised, as it
 * is (the same array).
 */
export function matchBytes(system: string, rom: Uint8Array): Uint8Array {
  if (system === "nes" && rom.length > 16 && INES.every((b, i) => rom[i] === b))
    return rom.subarray(16);
  if (system === "snes" && rom.length % 1024 === SNES_COPIER)
    return rom.subarray(SNES_COPIER);
  if (system === "md") return plainMdRom(rom);
  if (system === "n64") {
    const order = n64Order(rom);
    if (order === "v64" || order === "n64") {
      const xor = order === "v64" ? 1 : 3;
      return rom.map((_, i) => rom[i ^ xor]);
    }
  }
  return rom;
}
