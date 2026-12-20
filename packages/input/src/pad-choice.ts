// Which pad plays and whether it can: one rule for the game (capture.ts),
// the menus, the notices and Controles.
import {
  bindingPressed,
  essential,
  standard,
  type Action,
  type Pad,
  type Profile,
} from "./nes-input.ts";
import type { PadPreference } from "./preferences.ts";

/** The assignment this player saved for a pad like this one. */
export type SavedProfile = (pad: Pad) => Profile | undefined;

/** The pad's parts that tell whether it can play. */
type Shape = Pick<Pad, "mapping" | "buttons" | "axes">;

/**
 * - ready: its layout is known, or the player assigned it.
 * - assign: usable once its buttons are assigned in Controles.
 * - unsupported: fewer controls than the simplest console needs (a remote,
 *   pedals, a headset that calls itself a pad).
 */
export type PadSupport = "ready" | "assign" | "unsupported";

export function padSupport(pad: Shape, profile?: Profile): PadSupport {
  if (profile || pad.mapping === "standard") return "ready";
  return pad.buttons.length + pad.axes.length * 2 >= essential.length
    ? "assign"
    : "unsupported";
}

/** The saved assignment, else this session's, else the standard layout. */
export function padProfile(
  pad: Pad,
  preference: PadPreference,
  saved: SavedProfile,
): Profile | undefined {
  return (
    saved(pad) ??
    (preference.mode === "pad" && preference.id === pad.id
      ? preference.profile
      : undefined) ??
    (pad.mapping === "standard" ? standard : undefined)
  );
}

/**
 * The pad picked in Controles, wherever it is plugged now; if it is gone,
 * like without a choice: the first one that can play, known layouts first.
 */
export function choosePad<P extends Pad>(
  pads: readonly P[],
  preference: PadPreference,
  saved: SavedProfile,
): P | undefined {
  if (preference.mode === "keyboard") return undefined;
  const same =
    preference.mode === "pad" ? pads.filter((p) => p.id === preference.id) : [];
  return (
    same.find(
      (p) => preference.mode === "pad" && p.index === preference.index,
    ) ??
    same[0] ??
    pads.find((p) => p.mapping === "standard") ??
    pads.find((p) => !!saved(p))
  );
}

/**
 * An assigned pad as if its layout were the standard one, so the menus,
 * which read standard positions, work with it too.
 */
export function asStandard(pad: Pad, profile: Profile): Pad {
  if (pad.mapping === "standard") return pad;
  const buttons = Array.from({ length: 17 }, () => ({
    pressed: false,
    value: 0,
  }));
  for (const [action, { index }] of Object.entries(standard) as [
    Action,
    { index: number },
  ][])
    if (bindingPressed(pad, profile[action], 0.5))
      buttons[index] = { pressed: true, value: 1 };
  return { ...shape(pad), mapping: "standard", buttons, axes: [0, 0] };
}

/** A Gamepad's fields can be inherited getters, which a spread misses. */
const shape = ({ index, id, connected }: Pad) => ({ index, id, connected });
