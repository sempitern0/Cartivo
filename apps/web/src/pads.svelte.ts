// Whether a pad is ready, for the load zone and the pause's Controles. Browsers only reveal a pad once
// one of its buttons is pressed (a privacy rule), so «none» means «press a
// button», not «there is no pad».
import { padName } from "../../../packages/input/src/pad-name.ts";

class Pads {
  /** The first connected pad's name, or "" when none has shown up yet. */
  name = $state("");
  /** Its browser id (padFamily reads how it prints its buttons). */
  id = $state("");

  constructor() {
    if (typeof window === "undefined") return;
    const scan = () => {
      try {
        const pad = Array.from(navigator.getGamepads?.() ?? []).find(
          (p) => p?.connected,
        );
        this.name = pad ? padName(pad.id) : "";
        this.id = pad?.id ?? "";
      } catch {
        // A permissions policy can forbid the Gamepad API: the zone says
        // «press a button» and the keyboard still plays.
        this.name = "";
        this.id = "";
      }
    };
    window.addEventListener("gamepadconnected", scan);
    window.addEventListener("gamepaddisconnected", scan);
    scan();
  }
}

export const pads = new Pads();
