// Whether a pad is ready, for the load zone and the pause's Controles.
// Browsers only reveal a pad once one of its buttons is pressed (a privacy
// rule), so «none» means «press a button», not «there is no pad».
import { padName } from "../../../packages/input/src/pad-name.ts";
import type { PadPreference } from "../../../packages/input/src/preferences.ts";

class Pads {
  /** The first connected pad's name, or "" when none has shown up yet. */
  name = $state("");
  /** Every connected pad: index, id and mapping (which one plays: inUse). */
  list = $state.raw<{ index: number; id: string; mapping: string }[]>([]);

  constructor() {
    if (typeof window === "undefined") return;
    const scan = () => {
      try {
        this.list = Array.from(navigator.getGamepads?.() ?? [])
          .filter((p) => p?.connected)
          .map((p) => ({ index: p!.index, id: p!.id, mapping: p!.mapping }));
        this.name = this.list[0] ? padName(this.list[0].id) : "";
      } catch {
        // A permissions policy can forbid the Gamepad API: the zone says
        // «press a button» and the keyboard still plays.
        this.name = "";
        this.list = [];
      }
    };
    window.addEventListener("gamepadconnected", scan);
    window.addEventListener("gamepaddisconnected", scan);
    scan();
  }
}

export const pads = new Pads();

/**
 * The pad the game reads, chosen as InputCapture does (capture.ts): the one
 * picked in Controles, else the first with the standard layout.
 */
export function padInUse(preference: PadPreference) {
  if (preference.mode === "keyboard") return undefined;
  return preference.mode === "pad"
    ? pads.list.find(
        (p) => p.index === preference.index && p.id === preference.id,
      )
    : pads.list.find((p) => p.mapping === "standard");
}
