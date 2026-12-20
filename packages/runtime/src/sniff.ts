// Which console a cartridge is for by its own bytes, when its name does not
// say it or says another one («Sonic.sms» that is a Game Gear game, a .bin of
// any console, a file without an extension). Only marks that no other console
// shares count: when in doubt, the name decides.
import { hasGbLogo } from "../../adapters/src/gb-header.ts";
import { isGbaHeader } from "../../adapters/src/gba-header.ts";
import { ndsHeaderChecksum } from "../../adapters/src/nds-header.ts";
import { inspectN64Header } from "../../adapters/src/n64-header.ts";
import { plainMdRom, smsHeaderRegion } from "../../adapters/src/sega-header.ts";
import { isSnesHeader } from "../../adapters/src/snes-header.ts";

/** What `sniffSystem` needs: a HiROM header behind a 512-byte copier one. */
export const SNIFF_BYTES = 0x10200;

const ascii = (bytes: Uint8Array, at: number, length: number) =>
  String.fromCharCode(...bytes.subarray(at, at + length));

const is = (test: () => unknown) => {
  try {
    return !!test();
  } catch {
    return false;
  }
};

/** The console of a cartridge from its first SNIFF_BYTES and its size. */
export function sniffSystem(
  head: Uint8Array,
  size: number,
): string | undefined {
  if (ascii(head, 0, 4) === "NES\x1a") return "nes";
  if (is(() => inspectN64Header(head, size))) return "n64";
  if (isGbaHeader(head)) return "gba";
  if (
    head.length >= 0x200 &&
    head[0x12] <= 3 && // unit code
    ndsHeaderChecksum(head) === (head[0x15e] | (head[0x15f] << 8))
  )
    return "nds";
  // The first block is enough to undo a .smd and read its header.
  const first =
    size % 0x4000 === 512 ? plainMdRom(head.subarray(0, 512 + 0x4000)) : head;
  if (ascii(first, 0x100, 5).includes("SEGA")) return "md";
  const region = smsHeaderRegion(head);
  if (region !== undefined) return region >= 5 ? "gg" : "sms";
  if (isSnesHeader(head, size)) return "snes";
  if (hasGbLogo(head)) return head[0x143] & 0x80 ? "gbc" : "gb";
  return undefined;
}

/** Consoles whose cartridges run on each other: the name is as good a guide. */
const interchangeable = [
  ["gb", "gbc"],
  ["gg", "sms"],
];

/** Whether the content contradicts the console the name says. */
export function contradicts(named: string, sniffed: string): boolean {
  if (named === sniffed) return false;
  // A Game Gear cartridge needs its own console; the reverse works.
  if (named === "sms" && sniffed === "gg") return true;
  return !interchangeable.some((g) => g.includes(named) && g.includes(sniffed));
}
