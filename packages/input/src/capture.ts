// Player 1 input for a running game: held keys, the chosen gamepad and
// on-screen taps merged into one InputState per frame. DOM listeners, Tab,
// Escape and the accessible toolbar stay in the UI; this class keeps the
// state and the decisions, so it runs (and is tested) without a browser.
import {
  keyboardAction,
  neutral,
  sameDevice,
  sample,
  type Action,
  type InputState,
  type KeyboardProfile,
  type Pad,
} from "./nes-input.ts";
import { choosePad, padProfile, type SavedProfile } from "./pad-choice.ts";
import type { PadPreference } from "./preferences.ts";
import { analogOf, centered, digitalStick, type Analog } from "./analog.ts";

export type InputReading = {
  input: InputState;
  /** The chosen pad's sticks; centred until ready and without a pad. */
  analog: Analog;
  /** False until every control has been released once (no stuck input). */
  ready: boolean;
  /** The chosen pad disappeared or changed: the game must pause. */
  lost: boolean;
  connected: boolean;
  status: string;
};

const TAP_MS = 180;

export class InputCapture {
  status = "Sin mando";
  #keyboard: KeyboardProfile;
  #pads: () => Iterable<Pad | null>;
  #preference: () => PadPreference;
  #held = new Set<string>();
  #virtual = new Set<Action>();
  #release: ReturnType<typeof setTimeout> | undefined;
  #ready = false;
  #lastPad: Pad | undefined;
  #chosen: number | undefined;
  #selected = false;
  #analogStick: boolean;
  #saved: SavedProfile;
  /** A pad that showed up in mid-game: the press that revealed it is not
   * for the game. */
  #arriving = false;

  /**
   * `analogStick`: the system's main control is its own stick (systems.ts),
   * so a pad's left stick is not also the D-pad, and the keyboard's
   * direction keys, having no stick, tilt it fully instead of the D-pad.
   */
  constructor(
    keyboard: KeyboardProfile,
    pads: () => Iterable<Pad | null>,
    preference: () => PadPreference,
    analogStick = false,
    saved: SavedProfile = () => undefined,
  ) {
    this.#keyboard = keyboard;
    this.#pads = pads;
    this.#preference = preference;
    this.#analogStick = analogStick;
    this.#saved = saved;
  }

  /** New play session: fresh profile, pad chosen again, release required. */
  start(keyboard: KeyboardProfile) {
    this.#keyboard = keyboard;
    this.#lastPad = undefined;
    this.#selected = false;
    this.#chosen = undefined;
    this.clear();
  }

  /** Neutral input (pause, reset, teardown); controls must be released. */
  clear() {
    this.#held.clear();
    this.#virtual.clear();
    clearTimeout(this.#release);
    this.#ready = false;
  }

  /** Records a game key; returns false for keys that are not bound. */
  keyDown(code: string, repeat = false) {
    if (!keyboardAction(code, this.#keyboard)) return false;
    if (!repeat) this.#held.add(code);
    return true;
  }

  keyUp(code: string) {
    this.#held.delete(code);
  }

  /** Presses an on-screen control (Start/Select) for a short moment. */
  tap(action: Action) {
    clearTimeout(this.#release);
    this.#virtual.clear();
    this.#virtual.add(action);
    this.#release = setTimeout(() => this.#virtual.clear(), TAP_MS);
  }

  read(): InputReading {
    const pref = this.#preference();
    let pads: Pad[] = [];
    try {
      pads = [...this.#pads()].filter((p): p is Pad => !!p && p.connected);
    } catch {
      this.status = "Mando bloqueado por el navegador; teclado disponible.";
    }
    // Hot-plug without switching away from an already chosen controller.
    if (this.#chosen === undefined) {
      this.#chosen = choosePad(pads, pref, this.#saved)?.index;
      this.#arriving = this.#selected && this.#chosen !== undefined;
      this.#selected = true;
    }
    const pad = pads.find((p) => p.index === this.#chosen);
    if (this.#lastPad && !sameDevice(this.#lastPad, pad)) {
      this.status =
        "Mando desconectado o sustituido. Compruébalo en Controles.";
      return this.#lost();
    }
    if (pad) {
      this.#lastPad = {
        index: pad.index,
        id: pad.id,
        mapping: pad.mapping,
        connected: pad.connected,
        buttons: [...pad.buttons],
        axes: [...pad.axes],
      };
      this.status = "Mando conectado";
    }
    if (!pad && this.status === "Mando conectado") this.status = "Sin mando";
    const profile = pad && padProfile(pad, pref, this.#saved);
    if (pad && !profile)
      this.status = "Configura este mando en Controles; teclado disponible.";
    const deadzone = pref.mode === "pad" ? pref.deadzone : 0.25;
    if (this.#arriving) {
      const own = sample(pad, profile, new Set(), deadzone, this.#keyboard);
      this.#arriving = Object.values(own).some(Boolean);
    }
    const playing = this.#arriving ? undefined : pad;
    const keys = this.#analogStick ? this.#keyStick() : undefined;
    const input = sample(
      playing,
      profile,
      keys ? keys.others : this.#held,
      deadzone,
      this.#keyboard,
      !this.#analogStick,
    );
    for (const action of this.#virtual) input[action] = true;
    const tilted = !!keys && (keys.stick.x !== 0 || keys.stick.y !== 0);
    if (!this.#ready && !tilted && !Object.values(input).some(Boolean)) {
      this.#ready = true;
      return this.#reading(input, false, !!pad);
    }
    const sticks = this.#ready ? analogOf(playing) : centered();
    if (this.#ready && keys && tilted) sticks.left = keys.stick;
    return this.#reading(input, this.#ready, !!pad, false, sticks);
  }

  /** The keyboard's direction keys as a stick, and the other held keys. */
  #keyStick() {
    const direction = (action: "up" | "down" | "left" | "right") =>
      this.#held.has(this.#keyboard[action]);
    const stick = digitalStick(
      direction("up"),
      direction("down"),
      direction("left"),
      direction("right"),
    );
    const moves = new Set(
      (["up", "down", "left", "right"] as const).map((a) => this.#keyboard[a]),
    );
    const others = new Set([...this.#held].filter((code) => !moves.has(code)));
    return { stick, others };
  }

  #lost(): InputReading {
    return this.#reading(neutral(), false, false, true);
  }

  #reading(
    input: InputState,
    ready: boolean,
    connected: boolean,
    lost = false,
    analog = centered(),
  ): InputReading {
    return { input, analog, ready, lost, connected, status: this.status };
  }
}
