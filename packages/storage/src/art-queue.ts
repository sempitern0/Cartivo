// When to fetch a game's images (ADR-025): only online, only if the player
// keeps downloads on, never in a loop. Pure rules; the recognition Worker
// applies them.
import {
  ART_KINDS,
  type ArtKind,
  type ArtState,
  type ArtStatus,
  type GameInfo,
} from "./game-info.ts";

/** Waits after the 1st, 2nd, 3rd and 4th failed attempt; the 5th is the last. */
export const RETRY_DELAYS_MS = [60_000, 300_000, 1_800_000, 7_200_000];
export const MAX_ATTEMPTS = 5;
export const ART_SETTING_KEY = "cartivo:art:v1";

export type Outcome = {
  status?: number;
  error?: "network" | "timeout" | "quota" | "offline" | "write";
};

/** 200 → ok, 404 → missing, any other answer or a network failure → server;
 * a full disk → storage; another write failure → pending (tried again later). */
export function classify(outcome: Outcome): ArtState {
  if (outcome.error === "quota") return "storage";
  if (outcome.error === "write") return "pending";
  if (outcome.error === "offline") return "offline";
  if (outcome.error) return "server";
  if (outcome.status === 200) return "ok";
  if (outcome.status === 404) return "missing";
  return "server";
}

/** When to try again after a failure; undefined: never (done, or attempts spent). */
export function nextAttempt(
  art: Pick<ArtStatus, "state" | "attempts">,
  now: number,
): number | undefined {
  if (art.state !== "server" && art.state !== "storage") return undefined;
  if (art.attempts >= MAX_ATTEMPTS) return undefined;
  const delay = RETRY_DELAYS_MS[Math.min(Math.max(art.attempts, 1), 4) - 1];
  return now + delay;
}

/** The images of a recognised game worth fetching now. */
export function due(
  info: GameInfo,
  now: number,
  online: boolean,
  enabled: boolean,
): ArtKind[] {
  if (!online || !enabled || info.status !== "recognized" || !info.name)
    return [];
  return ART_KINDS.filter((kind) => {
    const art = info.art[kind];
    if (!art || art.state === "pending" || art.state === "offline") return true;
    if (art.state === "ok" || art.state === "missing") return false;
    if (art.attempts >= MAX_ATTEMPTS) return false;
    return art.next === undefined || art.next <= now;
  });
}

/** «Descargar carátulas»: on unless the player turned it off. */
export function readArtSetting(
  storage: Pick<Storage, "getItem"> | undefined = globalThis.localStorage,
): boolean {
  try {
    return storage?.getItem(ART_SETTING_KEY) !== "off";
  } catch {
    return true;
  }
}

export function writeArtSetting(
  on: boolean,
  storage: Pick<Storage, "setItem"> | undefined = globalThis.localStorage,
) {
  try {
    storage?.setItem(ART_SETTING_KEY, on ? "on" : "off");
  } catch {
    // Without storage the choice is not kept.
  }
}
