import type { Binding } from "./nes-input.ts";

/**
 * How a pad prints its buttons. The standard mapping numbers them by
 * position (0 is the bottom face button), so the label depends on the pad.
 */
export type PadFamily = "xbox" | "playstation" | "nintendo";

/** From the browser's id: Sony (054c) and Nintendo (057e) by vendor or name. */
export function padFamily(id: string): PadFamily {
  if (/054c|playstation|dualsense|dualshock/i.test(id)) return "playstation";
  if (/057e|nintendo|pro controller|joy-con/i.test(id)) return "nintendo";
  return "xbox";
}

// Standard-mapping indices 0–9: south, east, west, north, L, R, L2, R2,
// select, start (https://w3c.github.io/gamepad/#remapping).
const names: Record<PadFamily, readonly string[]> = {
  xbox: ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "Vista", "Menú"],
  playstation: [
    "✕",
    "○",
    "□",
    "△",
    "L1",
    "R1",
    "L2",
    "R2",
    "Create",
    "Options",
  ],
  nintendo: ["B", "A", "Y", "X", "L", "R", "ZL", "ZR", "−", "+"],
};
/**
 * The colour (a theme token) of each face button: south, east, west, north.
 * Nintendo prints them all alike.
 */
export const faceTones: Record<PadFamily, readonly string[]> = {
  xbox: ["teal", "coral", "blue", "gold"],
  playstation: ["blue", "coral", "violet", "teal"],
  nintendo: ["text", "text", "text", "text"],
};
const shared: Record<number, string> = {
  10: "Stick izq. (pulsar)",
  11: "Stick der. (pulsar)",
  12: "Cruceta ↑",
  13: "Cruceta ↓",
  14: "Cruceta ←",
  15: "Cruceta →",
  16: "Botón central",
};
const arrows = { "0:-1": "←", "0:1": "→", "1:-1": "↑", "1:1": "↓" } as const;

const hats = { 0: "↑", 2: "→", 4: "↓", 6: "←" } as const;

/**
 * A binding as the player finds it on their pad: «✕», «LT», «Stick izq. ←».
 * `known`: the pad has the standard layout; another one only numbers its
 * buttons, from 1 as they are printed on generic pads.
 */
export function padButtonLabel(
  binding: Binding | null,
  family: PadFamily,
  known = true,
): string {
  if (!binding) return "—";
  if (binding.kind === "hat") return `Cruceta ${hats[binding.slot]}`;
  if (!known)
    return binding.kind === "button"
      ? `Botón ${binding.index + 1}`
      : `Eje ${binding.index + 1} ${binding.direction < 0 ? "−" : "+"}`;
  if (binding.kind === "axis") {
    const stick = binding.index < 2 ? "Stick izq." : "Stick der.";
    const key =
      `${binding.index % 2}:${binding.direction}` as keyof typeof arrows;
    return `${stick} ${arrows[key]}`;
  }
  return (
    names[family][binding.index] ??
    shared[binding.index] ??
    `Botón ${binding.index}`
  );
}
