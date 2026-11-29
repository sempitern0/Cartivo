// Recognition against the game index (ADR-025): exact matches only. A name
// that only looks similar is never a match, and a serial shared by different
// games recognises none of them.
import type { GameInfo } from "./game-info.ts";
import { cueFiles, m3uFiles, MAX_SHEET_BYTES, trackName } from "./cue.ts";
import {
  byCrc,
  bySerial,
  normalSerial,
  officialTitle,
  type GameIndex,
  type IndexGame,
} from "./game-index.ts";

export type Recognition = Pick<
  GameInfo,
  "status" | "method" | "key" | "name" | "facts"
>;

const UNKNOWN: Recognition = { status: "unknown" };

function found(
  game: IndexGame,
  method: "crc" | "serial",
  key: string,
): Recognition {
  const { name, ...facts } = game;
  const out: Recognition = { status: "recognized", method, key, name };
  if (Object.keys(facts).length) out.facts = facts;
  return out;
}

const crcKey = (crc: number, size: number) =>
  `crc:${(crc >>> 0).toString(16).padStart(8, "0")}:${size}`;

/** By the CRC32 and size of the bytes as No-Intro lists them (matchBytes). */
export function recognizeCartridge(
  index: GameIndex,
  rom: { crc: number; size: number },
): Recognition {
  const game = byCrc(index, rom.crc, rom.size);
  return game ? found(game, "crc", crcKey(rom.crc, rom.size)) : UNKNOWN;
}

/** Title and region, without disc or revision: what discs of one game share. */
function baseOf(name: string) {
  const { title, detail } = officialTitle(name);
  const kept = detail.filter((tag) => !/^(Disco \d+|Rev \w+)$/i.test(tag));
  return [title, ...kept].join("|");
}
const discOf = (name: string) => officialTitle(name).disc ?? 0;

/** By the boot track's CRC32 and size, then by the serial SYSTEM.CNF names. */
export function recognizeDisc(
  index: GameIndex,
  boot: { crc?: number; size: number; serial?: string },
): Recognition {
  if (boot.crc !== undefined) {
    const game = byCrc(index, boot.crc, boot.size);
    if (game) return found(game, "crc", crcKey(boot.crc, boot.size));
  }
  if (!boot.serial) return UNKNOWN;
  const candidates = bySerial(index, boot.serial);
  if (!candidates.length) return UNKNOWN;
  if (new Set(candidates.map((g) => baseOf(g.name))).size > 1) return UNKNOWN;
  // Discs of one game: the first disc (its cover); revisions: the original.
  const [game] = [...candidates].sort(
    (a, b) =>
      discOf(a.name) - discOf(b.name) ||
      index.games.indexOf(a) - index.games.indexOf(b),
  );
  return found(game, "serial", `serial:${normalSerial(boot.serial)}`);
}

const COMPRESSED = /\.(chd|cso|isz)$/i;

/**
 * The file that identifies a remembered disc: an .m3u's first disc, a .cue's
 * first track, or the image itself. Compressed images are not read (they
 * would need a decompressor; ADR-025 leaves them for later).
 */
export async function bootTrack<
  F extends { name: string; text(): Promise<string>; size: number },
>(
  files: readonly F[],
): Promise<{ file?: F; discs: number; compressed?: true }> {
  const find = (name: string) =>
    files.find((f) => trackName(f.name) === trackName(name));
  let first: F | undefined = files[0];
  let discs = 1;
  if (first?.name.toLowerCase().endsWith(".m3u")) {
    if (first.size > MAX_SHEET_BYTES) return { discs };
    const listed = m3uFiles(await first.text());
    discs = Math.max(listed.length, 1);
    first = listed.length ? find(listed[0]) : undefined;
  }
  if (!first) return { discs };
  if (COMPRESSED.test(first.name)) return { compressed: true, discs };
  if (first.name.toLowerCase().endsWith(".cue")) {
    if (first.size > MAX_SHEET_BYTES) return { discs };
    const [track] = cueFiles(await first.text());
    const file = track ? find(track) : undefined;
    return file ? { file, discs } : { discs };
  }
  return { file: first, discs };
}

/**
 * Whether to look a library game up: never looked up, or found unknown in
 * an older index than `source` (the commit of the index known this visit).
 */
export function needsLookup(
  info: GameInfo | undefined,
  source: string | undefined,
): boolean {
  if (!info) return true;
  return info.status === "unknown" && !!source && info.index !== source;
}
