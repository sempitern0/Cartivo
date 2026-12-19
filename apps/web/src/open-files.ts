// What the files opened together are (ADR-024): the game and its console, or
// what is still missing to know it. Asks nothing that the files answer: a
// disc two consoles could read says which one in its SYSTEM.CNF.
import {
  detectGame,
  gameCandidates,
  type GameFiles,
  type SystemInfo,
} from "../../../packages/runtime/src/systems.ts";
import {
  cueFiles,
  resolveDisc,
  sheetText,
  trackName,
} from "../../../packages/storage/src/cue.ts";
import { discConsole } from "../../../packages/storage/src/system-cnf.ts";

export type OpenedFiles =
  | { kind: "game"; game: GameFiles<File> }
  /** A .cue or .m3u opened without files it names. */
  | { kind: "missing"; file: File; missing: string[] }
  /** Files for several consoles, and nothing in them says which. */
  | { kind: "ambiguous"; options: SystemInfo[] }
  | { kind: "unknown" };

/** The files a game's sheet misses and the track its first disc boots (tiny reads). */
async function discLayout({ file, extra }: GameFiles<File>) {
  const text = (f: File) => sheetText(f.name, f);
  try {
    const { parts, boots, missing } = await resolveDisc(file, extra, text);
    const named = (name: string) =>
      parts.find((p) => trackName(p.name) === trackName(name))?.file;
    const boot = boots.length ? named(boots[0]) : undefined;
    if (!boot || !/\.cue$/i.test(boot.name)) return { missing, track: boot };
    const [first] = cueFiles(await text(boot));
    return { missing, track: first ? named(first) : undefined };
  } catch {
    return { missing: [] }; // unreadable or not a sheet: the Worker reports it
  }
}

/**
 * `preferred` (a console's «Añadir», or the choice in the dialog) only
 * settles what the files leave open.
 */
export async function identifyGame(
  files: readonly File[],
  preferred?: SystemInfo,
): Promise<OpenedFiles> {
  const candidates = gameCandidates(files);
  if (!candidates.length) return { kind: "unknown" };
  if (candidates[0].system.disc) {
    const { missing, track } = await discLayout(candidates[0]);
    if (missing.length)
      return { kind: "missing", file: candidates[0].file, missing };
    if (candidates.length > 1 && track) {
      const id = await discConsole(
        async (offset, count) =>
          new Uint8Array(
            await track.slice(offset, offset + count).arrayBuffer(),
          ),
        track.size,
      );
      const game = candidates.find((c) => c.system.id === id);
      if (game) return { kind: "game", game };
    }
  }
  const { found, ambiguous } = detectGame(files, preferred) ?? {};
  if (found) return { kind: "game", game: found };
  return { kind: "ambiguous", options: ambiguous ?? [] };
}
