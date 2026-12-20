// «Añadir juego»: from the files the player opens to the game that starts,
// with the one question that may be needed in between (AddGameDialog).
import {
  acceptFor,
  availableSystems,
  type GameFiles,
  type SystemInfo,
} from "../../../packages/runtime/src/systems.ts";
import { identifyGame, type GameChoice } from "./open-files.ts";

/** What is left to know before playing. */
export type Question =
  | { kind: "ambiguous"; files: File[]; options: SystemInfo[] }
  | { kind: "several"; games: GameChoice[] }
  | {
      kind: "missing";
      file: File;
      missing: string[];
      files: readonly File[];
      /** The console «Añadir» was for, kept for the next attempt. */
      preferred?: SystemInfo;
    }
  /** Opened from the system while another game was running. */
  | { kind: "pending"; game: GameFiles<File> };

export class GameOpener {
  question = $state.raw<Question>();
  /** Why the last files could not be opened. */
  error = $state("");
  /** Reading or unpacking files (a disc in a .zip takes seconds). */
  working = $state(false);
  #request = 0;
  readonly #play: (game: GameFiles<File>) => void;
  readonly #canPlay: () => boolean;

  /** `canPlay` is false during a game or before choosing who plays. */
  constructor(play: (game: GameFiles<File>) => void, canPlay: () => boolean) {
    this.#play = play;
    this.#canPlay = canPlay;
  }

  /**
   * Opens files as one game. The console comes from the files, always; a
   * console's «Añadir» (or a choice) only settles what they leave open.
   */
  open(
    files: readonly File[] | Promise<readonly File[]>,
    preferred?: SystemInfo,
  ) {
    return this.#run(async () => ({ files: await files, preferred }));
  }

  /** One of the games of a «several» question. */
  choose(game: GameChoice) {
    return this.#run(async () => ({
      files: await Promise.all(game.files.map((f) => f.open())),
    }));
  }

  close() {
    this.question = undefined;
  }

  async #run(
    read: () => Promise<{ files: readonly File[]; preferred?: SystemInfo }>,
  ) {
    // Only the last files opened count: an earlier reading is abandoned.
    const request = ++this.#request;
    this.question = undefined;
    this.error = "";
    this.working = true;
    try {
      const { files, preferred } = await read();
      if (!files.length) return;
      const opened = await identifyGame(files, preferred);
      if (request !== this.#request) return;
      if (opened.kind === "unknown")
        this.error = `No se reconoce «${files.map((f) => f.name).join("», «")}». Formatos admitidos: ${acceptFor(availableSystems()).replaceAll(",", ", ")}.`;
      else if (opened.kind === "missing")
        this.question = { ...opened, files, preferred };
      else if (opened.kind !== "game") this.question = opened;
      // One game at a time: a running one is never replaced (its save is
      // confirmed when it closes), so these files wait.
      else if (this.#canPlay()) this.#play(opened.game);
      else this.question = { kind: "pending", game: opened.game };
    } catch (error) {
      if (request !== this.#request) return;
      this.error =
        error instanceof Error && !(error instanceof DOMException)
          ? error.message
          : "No se pudo leer el archivo. Comprueba que sigue en su sitio y vuelve a abrirlo.";
    } finally {
      if (request === this.#request) this.working = false;
    }
  }
}
