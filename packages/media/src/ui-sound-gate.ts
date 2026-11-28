// When Cartivo's own screens make a sound (ADR-024): moving, choosing,
// going back, the pause, an error and a game starting. Pure, so the rules
// are tested apart from Web Audio.

export type UiCue =
  | "move"
  | "select"
  | "back"
  | "open"
  | "close"
  | "error"
  | "start";

export type UiSoundState = {
  /** «Sonidos de la interfaz» in Ajustes › Sonido. */
  enabled: boolean;
  /** The game's own sound has the speakers. */
  gameRunning: boolean;
  /** What is being used: the mouse is never answered with sound. */
  device: "pad" | "keyboard" | "pointer";
};

/** Cues a mouse user still hears: not answers to clicks, but news. */
const POINTER_CUES: ReadonlySet<UiCue> = new Set(["start", "error"]);

export class UiSoundGate {
  #gap: number;
  #lastMove = -Infinity;

  /** @param moveGapMs a held D-pad repeats moves: one sound per gap at most. */
  constructor({ moveGapMs = 40 }: { moveGapMs?: number } = {}) {
    this.#gap = moveGapMs;
  }

  /** Whether `cue` sounds now (`now` in ms); a move that sounds is noted. */
  allow(cue: UiCue, now: number, state: UiSoundState): boolean {
    if (!state.enabled || state.gameRunning) return false;
    if (state.device === "pointer" && !POINTER_CUES.has(cue)) return false;
    if (cue === "move") {
      if (now - this.#lastMove < this.#gap) return false;
      this.#lastMove = now;
    }
    return true;
  }
}

export const UI_SOUND_KEY = "cartivo:sound:ui:v1";
type Store = Pick<Storage, "getItem" | "setItem">;

/** On unless the player switched them off on this device. */
export function readUiSound(store?: Store): boolean {
  try {
    return (store ?? localStorage).getItem(UI_SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

/** False when the browser does not let it be stored. */
export function writeUiSound(on: boolean, store?: Store): boolean {
  try {
    (store ?? localStorage).setItem(UI_SOUND_KEY, on ? "on" : "off");
    return true;
  } catch {
    return false;
  }
}
