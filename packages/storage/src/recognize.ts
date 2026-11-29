// Recognition against the game index (ADR-025): exact matches only. A name
// that only looks similar is never a match, and a serial shared by different
// games recognises none of them.
import type { GameInfo } from "./game-info.ts";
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
