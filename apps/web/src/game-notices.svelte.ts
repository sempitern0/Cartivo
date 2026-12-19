// The short-lived things the player draws over a running game
// (GameOverlay.svelte): each one shows and leaves by itself.
export class GameNotices {
  /** What just happened («Partida guardada en ranura 1»). */
  toast = $state("");
  /**
   * A performance notice (ADR-026): not an error, no error sound, the game
   * goes on; it stays long enough to read.
   */
  advice = $state("");
  /** «Esc (or Select + Start) para pausar», only at the start of a game. */
  hint = $state(false);
  /** The mouse moved over the game: show the controls for a moment. */
  near = $state(false);
  #timers = new Map<string, number>();

  #later(name: string, ms: number, hide: () => void) {
    clearTimeout(this.#timers.get(name));
    this.#timers.set(name, window.setTimeout(hide, ms));
  }

  notify = (message: string) => {
    this.toast = message;
    this.#later("toast", 2600, () => (this.toast = ""));
  };

  advise(message: string) {
    this.advice = message;
    this.#later("advice", 9000, () => (this.advice = ""));
  }

  /** Once per game: a later resume does not show it again. */
  hintOnce() {
    if (this.#timers.has("hint")) return;
    this.hint = true;
    this.#later("hint", 4000, () => (this.hint = false));
  }

  reveal = () => {
    this.near = true;
    this.#later("near", 2000, () => (this.near = false));
  };
}
