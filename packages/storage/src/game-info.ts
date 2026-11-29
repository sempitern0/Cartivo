// What Cartivo knows about a library game beyond its file (ADR-025): how it
// was recognised, its official name and facts, and the state of each image.
// Shared by every profile in the catalogue (ADR-018); validated at runtime.
import type { IndexGame } from "./game-index.ts";

export type ArtKind = "boxart" | "title" | "snap";
export const ART_KINDS: readonly ArtKind[] = ["boxart", "title", "snap"];
/** ok: stored; pending: not tried yet; missing: libretro-thumbnails has none;
 * offline, server, storage: why the last try failed. */
export type ArtState =
  | "ok"
  | "pending"
  | "missing"
  | "offline"
  | "server"
  | "storage";
export type ArtStatus = { state: ArtState; attempts: number; next?: number };

export type GameInfo = {
  status: "recognized" | "unknown" | "compressed";
  method?: "crc" | "serial";
  /** "crc:3577ab04:40976" or "serial:SCUS-94163". */
  key?: string;
  /** The DAT's exact name. */
  name?: string;
  /** The file the player opened. */
  fileName: string;
  /** The index it was looked up in (its libretro-database commit). */
  index: string;
  facts?: Omit<IndexGame, "name">;
  discs?: number;
  art: Partial<Record<ArtKind, ArtStatus>>;
};

const MAX_TEXT = 255;
const STATES = ["ok", "pending", "missing", "offline", "server", "storage"];
const text = (v: unknown) =>
  typeof v === "string" && v.length > 0 && v.length <= MAX_TEXT;
const count = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0;
const optional = (v: unknown, check: (v: unknown) => boolean) =>
  v === undefined || check(v);
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

function validFacts(v: unknown) {
  if (!record(v)) return false;
  return (
    ["region", "serial", "developer", "publisher", "genre"].every((k) =>
      optional(v[k], text),
    ) &&
    optional(v.year, count) &&
    optional(v.players, count)
  );
}

function validArt(v: unknown) {
  if (!record(v)) return false;
  return Object.entries(v).every(
    ([kind, status]) =>
      (ART_KINDS as readonly string[]).includes(kind) &&
      record(status) &&
      STATES.includes(status.state as string) &&
      count(status.attempts) &&
      optional(status.next, count),
  );
}

/** The info if it is well formed; anything else is dropped (the entry stays). */
export function parseInfo(value: unknown): GameInfo | undefined {
  if (!record(value)) return undefined;
  const v = value;
  if (
    !["recognized", "unknown", "compressed"].includes(v.status as string) ||
    !optional(v.method, (m) => m === "crc" || m === "serial") ||
    !optional(v.key, text) ||
    !optional(v.name, text) ||
    !text(v.fileName) ||
    !text(v.index) ||
    !optional(v.facts, validFacts) ||
    !optional(v.discs, count) ||
    !validArt(v.art)
  )
    return undefined;
  return structuredClone(value) as GameInfo;
}
