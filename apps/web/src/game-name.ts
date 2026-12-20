// How a game is named and why its images are missing (ADR-025): one owner
// for the official name and for every cover message the interface shows.
import { officialTitle } from "../../../packages/storage/src/game-index.ts";
import type { LibraryEntry } from "../../../packages/storage/src/library.ts";
import type {
  ArtKind,
  GameInfo,
} from "../../../packages/storage/src/game-info.ts";

/**
 * A file named like the catalogues do, «Juego (Spain) (Rev 1).gba», as its
 * title and tags; any other name, as it is.
 */
function fileTitle(name: string) {
  const base = /^(.+\))\.[^.]+$/.exec(name)?.[1];
  const { title, detail } = officialTitle(base ?? "");
  return base && title !== base
    ? { title, detail: detail.join(" · ") }
    : { title: name, detail: "" };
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
  if (info?.status !== "recognized" || !info.name) return fileTitle(entry.name);
  const { title, detail } = officialTitle(info.name);
  const serial = info.facts?.serial;
  return {
    title,
    detail: [...detail, ...(serial ? [serial] : [])].join(" · "),
  };
}

/** Why images are missing: one game's (`one`) or every cover's (`all`). */
const ART_TEXT = {
  offline: {
    one: "Sin conexión: la carátula se descargará cuando vuelva.",
    all: "Sin conexión: las carátulas se descargarán cuando vuelva.",
  },
  server: {
    one: "El servidor de carátulas no responde. Se reintentará.",
    all: "El servidor de carátulas no responde. Se reintentará.",
  },
  storage: {
    one: "No hay espacio para guardar la carátula.",
    all: "No hay espacio para guardar las carátulas.",
  },
} as const;

/** The one notice per visit when covers cannot be fetched. */
export function artNotice(problem: keyof typeof ART_TEXT): string {
  return ART_TEXT[problem].all;
}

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
  if (state === "missing") return "No existe carátula para este juego.";
  if (!enabled) return "La descarga de carátulas está desactivada en Ajustes.";
  return state === "pending"
    ? "La carátula se descargará en breve."
    : ART_TEXT[state].one;
}
