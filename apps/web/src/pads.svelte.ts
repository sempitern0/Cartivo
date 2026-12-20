// The pads the browser shows: which ones can play, what this player assigned
// to each, and the notice when one comes or goes (PadNotice.svelte).
// Browsers only reveal a pad once one of its buttons is pressed (a privacy
// rule), so «none» means «press a button», not «there is no pad».
import {
  parseProfile,
  type Pad,
  type Profile,
} from "../../../packages/input/src/nes-input.ts";
import {
  choosePad,
  padProfile,
  padSupport,
  type PadSupport,
} from "../../../packages/input/src/pad-choice.ts";
import { padName } from "../../../packages/input/src/pad-name.ts";
import {
  getPadPreference,
  type PadPreference,
} from "../../../packages/input/src/preferences.ts";
import { profiles } from "./profile.svelte.ts";

export type PadNews = {
  /** `off`: it could play, but the player chose the keyboard alone. */
  kind: "gone" | "off" | PadSupport;
  name: string;
};
/** Long enough to read and, when there is something to do, to do it. */
const SHOWN_MS = { ready: 5000, other: 12000 };

const savedKey = (pad: Pad) =>
  profiles.key(
    `cartivo:input:v1:${pad.id}:${pad.buttons.length}:${pad.axes.length}`,
  );

class Pads {
  /** Every connected pad, as it was when it was last looked at. */
  list = $state.raw<Pad[]>([]);
  /** The last pad that came or went, until it is read or closed. */
  news = $state.raw<PadNews>();
  #saved = new Map<string, Profile | undefined>();
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    if (typeof window === "undefined") return;
    window.addEventListener("gamepadconnected", this.scan);
    window.addEventListener("gamepaddisconnected", this.scan);
    this.list = this.#read();
  }

  /** Looks again, and tells what changed since the last time. */
  scan = () => {
    const before = this.list;
    this.list = this.#read();
    const same = (a: Pad) => (b: Pad) => a.index === b.index && a.id === b.id;
    const gone = before.find((p) => !this.list.some(same(p)));
    const come = this.list.find((p) => !before.some(same(p)));
    if (come) this.#tell(this.#kind(come), come);
    else if (gone) this.#tell("gone", gone);
  };

  close = () => {
    clearTimeout(this.#timer);
    this.news = undefined;
  };

  /** This player's assignment for a pad like this one (kept in memory: the
   * game and the menus ask on every frame). */
  saved = (pad: Pad): Profile | undefined => {
    const key = savedKey(pad);
    if (!this.#saved.has(key)) {
      let profile: Profile | undefined;
      try {
        profile = parseProfile(
          JSON.parse(localStorage.getItem(key) ?? "null"),
          pad,
        );
      } catch {
        // No storage, or not ours: the pad keeps its own layout.
      }
      this.#saved.set(key, profile);
    }
    return this.#saved.get(key);
  };

  /** Keeps (or forgets) an assignment; false if only for this visit. */
  save(pad: Pad, profile: Profile | undefined): boolean {
    const key = savedKey(pad);
    this.#saved.set(key, profile);
    this.list = [...this.list];
    try {
      if (profile) localStorage.setItem(key, JSON.stringify(profile));
      else localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }

  support = (pad: Pad) => padSupport(pad, this.saved(pad));

  /** The pad the game reads, and where its buttons are. */
  inUse(preference: PadPreference) {
    const pad = choosePad(this.list, preference, this.saved);
    const profile = pad && padProfile(pad, preference, this.saved);
    return pad && profile ? { pad, profile } : undefined;
  }

  #kind(pad: Pad): PadNews["kind"] {
    const support = this.support(pad);
    return support === "ready" && getPadPreference().mode === "keyboard"
      ? "off"
      : support;
  }

  #tell(kind: PadNews["kind"], pad: Pad) {
    this.news = { kind, name: padName(pad.id) };
    clearTimeout(this.#timer);
    this.#timer = setTimeout(
      this.close,
      kind === "ready" ? SHOWN_MS.ready : SHOWN_MS.other,
    );
  }

  #read(): Pad[] {
    try {
      return Array.from(navigator.getGamepads?.() ?? [])
        .filter((p): p is Gamepad => !!p?.connected)
        .map(({ index, id, connected, mapping, buttons, axes }) => ({
          index,
          id,
          connected,
          mapping,
          buttons: [...buttons],
          axes: [...axes],
        }));
    } catch {
      // A permissions policy can forbid the Gamepad API: the zone says
      // «press a button» and the keyboard still plays.
      return [];
    }
  }
}

export const pads = new Pads();
