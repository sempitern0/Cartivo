import {
  availableSystems,
  system as findSystem,
  type SystemInfo,
} from "../../../packages/runtime/src/systems.ts";
import type { GameCard } from "./library-view.ts";

// What the start screen shows (ADR-024): the last game played in large, then
// rows of games. Pure, so the choice is tested apart from the page.

export type HomeItem = { entry: GameCard; system: SystemInfo };
export type HomeRow = {
  /** "recent" or the console's id. */
  id: string;
  title: string;
  experimental: boolean;
  shape: "landscape" | "portrait";
  items: HomeItem[];
};

/** Games in «Seguir jugando» before the row scrolls on (and stops). */
const MAX_RECENT = 10;

/** Visible games of a known console, most recently played first. */
function playable(games: readonly GameCard[]): HomeItem[] {
  return games
    .filter((entry) => !entry.hidden)
    .flatMap((entry) => {
      const system = findSystem(entry.system);
      return system ? [{ entry, system }] : [];
    })
    .sort(
      (a, b) =>
        b.entry.lastPlayedAt - a.entry.lastPlayedAt ||
        a.entry.name.localeCompare(b.entry.name, "es"),
    );
}

/** The visible game played last, if any game was ever played. */
export function featuredGame(games: readonly GameCard[]): HomeItem | undefined {
  const [first] = playable(games);
  return first && first.entry.lastPlayedAt > 0 ? first : undefined;
}

/**
 * «Seguir jugando» (played games other than the featured one, landscape),
 * then one portrait row per console with games, in the systems' order.
 */
export function homeRows(games: readonly GameCard[]): HomeRow[] {
  const items = playable(games);
  const featured = featuredGame(games);
  const rows: HomeRow[] = [];
  const recent = items
    .filter(
      (i) => i.entry.lastPlayedAt > 0 && i.entry.hash !== featured?.entry.hash,
    )
    .slice(0, MAX_RECENT);
  if (recent.length)
    rows.push({
      id: "recent",
      title: "Seguir jugando",
      experimental: false,
      shape: "landscape",
      items: recent,
    });
  for (const system of availableSystems()) {
    const own = items.filter((i) => i.system.id === system.id);
    if (own.length)
      rows.push({
        id: system.id,
        title: system.name,
        experimental: !!system.experimental,
        shape: "portrait",
        items: own,
      });
  }
  return rows;
}
