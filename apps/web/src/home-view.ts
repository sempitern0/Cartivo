import {
  availableSystems,
  system as findSystem,
  type SystemInfo,
} from "../../../packages/runtime/src/systems.ts";
import type { GameCard } from "./library-view.ts";
import { officialTitle } from "../../../packages/storage/src/game-index.ts";
import type { LibraryEntry } from "../../../packages/storage/src/library.ts";
import type {
  ArtKind,
  GameInfo,
} from "../../../packages/storage/src/game-info.ts";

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

/**
 * How a game is named everywhere (ADR-025): a recognised game by its
 * official title, with its region, disc and serial; any other by its file.
 */
export function displayName(entry: Pick<LibraryEntry, "name" | "info">): {
  title: string;
  detail: string;
} {
  const info = entry.info;
  if (info?.status !== "recognized" || !info.name)
    return { title: entry.name, detail: "" };
  const { title, detail } = officialTitle(info.name);
  const serial = info.facts?.serial;
  return {
    title,
    detail: [...detail, ...(serial ? [serial] : [])].join(" · "),
  };
}

const ART_TEXT = {
  offline: "Sin conexión: la carátula se descargará cuando vuelva.",
  server: "El servidor de carátulas no responde. Se reintentará.",
  storage: "No hay espacio para guardar la carátula.",
  missing: "No existe carátula para este juego.",
} as const;

/** Why an image is not shown (ADR-025); undefined when it is there. */
export function artMessage(
  info: GameInfo | undefined,
  kind: ArtKind = "boxart",
  enabled = true,
): string | undefined {
  if (!info) return "Buscando el juego…";
  if (info.status === "unknown")
    return "Juego no reconocido: no hay carátula ni ficha.";
  if (info.status === "compressed")
    return "Formato comprimido: aún no se puede reconocer.";
  const state = info.art[kind]?.state ?? "pending";
  if (state === "ok") return undefined;
  if (state === "missing") return ART_TEXT.missing;
  if (!enabled) return "La descarga de carátulas está desactivada en Ajustes.";
  return state === "pending"
    ? "La carátula se descargará en breve."
    : ART_TEXT[state];
}
