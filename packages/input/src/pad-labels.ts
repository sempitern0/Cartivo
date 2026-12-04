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

/** A binding as the player finds it on their pad: «✕», «LT», «Stick izq. ←». */
export function padButtonLabel(binding: Binding, family: PadFamily): string {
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
