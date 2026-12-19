// Game recognition index (ADR-025): one file per console, generated from
// libretro-database (No-Intro for cartridges, Redump for discs) by
// tools/build-game-index.mjs and served from the app's own origin, so a
// game is recognised on the device, offline, and nothing about it leaves.

export const GAME_INDEX_VERSION = 1;

export type IndexGame = {
  /** The DAT's exact name, e.g. "Final Fantasy VII (USA) (Disc 1)". */
  name: string;
  region?: string;
  serial?: string;
  developer?: string;
  publisher?: string;
  genre?: string;
  year?: number;
  players?: number;
};

export type GameIndex = {
  version: 1;
  system: string;
  /** The libretro-database commit it was built from. */
  source: string;
  games: IndexGame[];
  /** "<crc32, 8 hex digits>:<size>" → position in `games`. */
  crc: Record<string, number>;
  /** Normalised serial ("SCUS-94163") → positions in `games`. */
  serial: Record<string, number[]>;
};

const MAX_TEXT = 255;
const text = (value: unknown) =>
  typeof value === "string" && value.length > 0 && value.length <= MAX_TEXT;
const optionalText = (value: unknown) => value === undefined || text(value);
const optionalCount = (value: unknown) =>
  value === undefined ||
  (typeof value === "number" && Number.isInteger(value) && value > 0);

function isGame(value: unknown): value is IndexGame {
  if (!value || typeof value !== "object") return false;
  const g = value as Record<string, unknown>;
  return (
    text(g.name) &&
    optionalText(g.region) &&
    optionalText(g.serial) &&
    optionalText(g.developer) &&
    optionalText(g.publisher) &&
    optionalText(g.genre) &&
    optionalCount(g.year) &&
    optionalCount(g.players)
  );
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

/** The index for `system`, or undefined if it is not one (treated as «no reconocido»). */
export function parseGameIndex(
  value: unknown,
  system: string,
): GameIndex | undefined {
  if (!isRecord(value)) return undefined;
  const { version, games, crc, serial, source } = value;
  if (version !== GAME_INDEX_VERSION || value.system !== system) return;
  if (!text(source) || !Array.isArray(games) || !games.every(isGame)) return;
  if (!isRecord(crc) || !isRecord(serial)) return;
  const at = (i: unknown) =>
    typeof i === "number" && Number.isInteger(i) && i >= 0 && i < games.length;
  if (!Object.values(crc).every(at)) return;
  if (
    !Object.values(serial).every(
      (list) => Array.isArray(list) && list.length > 0 && list.every(at),
    )
  )
    return;
  return value as GameIndex;
}

const crcKey = (crc: number, size: number) =>
  `${(crc >>> 0).toString(16).padStart(8, "0")}:${size}`;

export function byCrc(
  index: GameIndex,
  crc: number,
  size: number,
): IndexGame | undefined {
  const at = index.crc[crcKey(crc, size)];
  return at === undefined ? undefined : index.games[at];
}

/** "scus_941.63", "SCUS-941.63" and "SCUS-94163" are the same serial. */
export const normalSerial = (serial: string) =>
  serial.toUpperCase().replace(/_/g, "-").replace(/\./g, "");

export function bySerial(index: GameIndex, serial: string): IndexGame[] {
  return (index.serial[normalSerial(serial)] ?? []).map((i) => index.games[i]);
}

/**
 * "Final Fantasy VII (USA) (Disc 1)" → title "Final Fantasy VII", detail
 * ["USA", "Disco 1"], disc 1. Tags keep their order; only discs are translated.
 */
export function officialTitle(name: string): {
  title: string;
  detail: string[];
  disc?: number;
} {
  const tags: string[] = [];
  let title = name.trim();
  for (let m; (m = /\s*\(([^()]*)\)$/.exec(title)); ) {
    tags.unshift(m[1].trim());
    title = title.slice(0, m.index).trim();
  }
  let disc: number | undefined;
  const detail = tags.map((tag) => {
    const d = /^Disc (\d+)$/i.exec(tag);
    if (!d) return tag;
    disc = Number(d[1]);
    return `Disco ${disc}`;
  });
  const result: { title: string; detail: string[]; disc?: number } = {
    title: title || name,
    detail,
  };
  if (disc !== undefined) result.disc = disc;
  return result;
}

/** libretro-thumbnails repository of each console (systems.ts ids). */
export const THUMB_REPOS: Record<string, string> = {
  nes: "Nintendo_-_Nintendo_Entertainment_System",
  snes: "Nintendo_-_Super_Nintendo_Entertainment_System",
  gb: "Nintendo_-_Game_Boy",
  gbc: "Nintendo_-_Game_Boy_Color",
  gba: "Nintendo_-_Game_Boy_Advance",
  nds: "Nintendo_-_Nintendo_DS",
  sms: "Sega_-_Master_System_-_Mark_III",
  gg: "Sega_-_Game_Gear",
  md: "Sega_-_Mega_Drive_-_Genesis",
  n64: "Nintendo_-_Nintendo_64",
  ps1: "Sony_-_PlayStation",
  ps2: "Sony_-_PlayStation_2",
};

const FOLDERS = {
  boxart: "Named_Boxarts",
  title: "Named_Titles",
  snap: "Named_Snaps",
} as const;

export const THUMB_ORIGIN =
  "https://raw.githubusercontent.com/libretro-thumbnails/";

// Where libretro-thumbnails keeps this image: & * / : ` < > ? \ | become _.
export function thumbUrl(
  system: string,
  kind: keyof typeof FOLDERS,
  name: string,
): string | undefined {
  const repo = THUMB_REPOS[system];
  if (!repo) return undefined;
  const file = name.replace(/[&*/:`<>?\\|]/g, "_");
  return `${THUMB_ORIGIN}${repo}/master/${FOLDERS[kind]}/${encodeURIComponent(file)}.png`;
}
