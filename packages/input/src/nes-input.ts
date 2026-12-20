/** Cartivo input: local, normalized P1 controls. No dependency on a core ABI.
 * Each system declares which of these its pad has (systems.ts `buttons`);
 * a core ignores the rest (each adapter packs only its own keys).
 */
export const actions = [
  "up",
  "down",
  "left",
  "right",
  "a",
  "b",
  "select",
  "start",
  "l",
  "r",
  "x",
  "y",
  "l2",
  "r2",
] as const;
export type Action = (typeof actions)[number];
/** Each action's name in Cartivo's screens (a console may rename it:
 * systems.ts `labels`). */
export const actionLabels: Record<Action, string> = {
  up: "Arriba",
  down: "Abajo",
  left: "Izquierda",
  right: "Derecha",
  a: "A",
  b: "B",
  select: "Select",
  start: "Start",
  l: "L",
  r: "R",
  l2: "L2",
  r2: "R2",
  x: "X",
  y: "Y",
};
/** Added after profiles were first saved: older profiles may lack them. */
const later: readonly Action[] = ["l", "r", "x", "y", "l2", "r2"];
export type InputState = Record<Action, boolean>;
export type Binding =
  | { kind: "button"; index: number }
  | { kind: "axis"; index: number; direction: -1 | 1 }
  /** A D-pad on a single axis: eight directions clockwise from up (0). */
  | { kind: "hat"; index: number; slot: 0 | 2 | 4 | 6 };
/** `null`: the pad has no button for that action, and the player skipped it. */
export type Profile = Record<Action, Binding | null>;
/** Without these no console can be played; the rest can be skipped. */
export const essential: readonly Action[] = [
  "up",
  "down",
  "left",
  "right",
  "a",
  "b",
];
export interface Pad {
  index: number;
  id: string;
  connected: boolean;
  mapping: string;
  buttons: readonly { pressed: boolean; value: number }[];
  axes: readonly number[];
}
export const neutral = (): InputState =>
  Object.fromEntries(actions.map((a) => [a, false])) as InputState;
export const keys: Record<string, Action> = {
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
  KeyL: "a",
  KeyK: "b",
  KeyQ: "select",
  Enter: "start",
  KeyI: "l",
  KeyO: "r",
  KeyU: "x",
  KeyJ: "y",
  KeyY: "l2",
  KeyP: "r2",
};
export const standard: Record<Action, Binding & { kind: "button" }> = {
  up: { kind: "button", index: 12 },
  down: { kind: "button", index: 13 },
  left: { kind: "button", index: 14 },
  right: { kind: "button", index: 15 },
  // By position, as every console's labels assume (systems.ts): the bottom
  // face button is B (Cruz, N64 A), the right one A (Círculo), the RetroPad
  // layout. A pad prints its own names on them (pad-labels.ts).
  b: { kind: "button", index: 0 },
  a: { kind: "button", index: 1 },
  select: { kind: "button", index: 8 },
  start: { kind: "button", index: 9 },
  l: { kind: "button", index: 4 },
  r: { kind: "button", index: 5 },
  // Standard mapping by position: north = X, west = Y (as on a SNES pad).
  x: { kind: "button", index: 3 },
  y: { kind: "button", index: 2 },
  // Triggers of the standard mapping (PlayStation L2/R2).
  l2: { kind: "button", index: 6 },
  r2: { kind: "button", index: 7 },
};
export function bindingPressed(
  pad: Pad,
  binding: Binding | null,
  deadzone: number,
): boolean {
  if (!binding) return false;
  if (binding.kind === "button")
    return (
      !!pad.buttons[binding.index]?.pressed ||
      (pad.buttons[binding.index]?.value ?? 0) > 0.5
    );
  const value = pad.axes[binding.index];
  if (binding.kind === "hat") {
    if (!Number.isFinite(value) || Math.abs(value) > 1.1) return false;
    const apart = Math.abs(Math.round(((value + 1) * 7) / 2) - binding.slot);
    return Math.min(apart, 8 - apart) <= 1; // a diagonal presses both
  }
  return Number.isFinite(value) && value * binding.direction > deadzone;
}
/** The left stick also works the D-pad, unless the player assigned it. */
export function stickIsDpad(pad: Pick<Pad, "mapping">, profile: Profile) {
  return (
    pad.mapping === "standard" &&
    !Object.values(profile).some((b) => b?.kind === "axis" && b.index < 2)
  );
}
export function sample(
  pad: Pad | undefined,
  profile: Profile | undefined,
  held: ReadonlySet<string>,
  deadzone = 0.25,
  keyboard: KeyboardProfile = defaultKeyboard,
  /** False for a controller whose stick is its own (analog.ts), not a
   * stand-in for the D-pad. */
  stickAsDpad = true,
): InputState {
  const state = neutral();
  for (const code of held) {
    const action = keyboardAction(code, keyboard);
    if (action) state[action] = true;
  }
  if (pad?.connected && profile) {
    for (const action of actions)
      state[action] ||= bindingPressed(pad, profile[action], deadzone);
    if (stickAsDpad && stickIsDpad(pad, profile)) {
      state.left ||= (pad.axes[0] ?? 0) < -deadzone;
      state.right ||= (pad.axes[0] ?? 0) > deadzone;
      state.up ||= (pad.axes[1] ?? 0) < -deadzone;
      state.down ||= (pad.axes[1] ?? 0) > deadzone;
    }
  }
  // Opposite directions neutralize deterministically; no impossible NES D-pad states.
  if (state.up && state.down) state.up = state.down = false;
  if (state.left && state.right) state.left = state.right = false;
  return state;
}
type PressedBinding = Exclude<Binding, { kind: "hat" }>;
export function pressedBindings(pad: Pad, deadzone = 0.55): PressedBinding[] {
  const out: PressedBinding[] = [];
  pad.buttons.forEach((_, index) => {
    const b: PressedBinding = { kind: "button", index };
    if (bindingPressed(pad, b, deadzone)) out.push(b);
  });
  pad.axes.forEach((value, index) => {
    if (Number.isFinite(value) && Math.abs(value) > deadzone)
      out.push({ kind: "axis", index, direction: value < 0 ? -1 : 1 });
  });
  return out;
}
export function sameBinding(a: Binding, b: Binding): boolean {
  return (
    a.kind === b.kind &&
    a.index === b.index &&
    (a.kind === "button" ||
      (a.kind === "axis" && b.kind === "axis" && a.direction === b.direction) ||
      (a.kind === "hat" && b.kind === "hat" && a.slot === b.slot))
  );
}
export function parseProfile(value: unknown, pad: Pad): Profile | undefined {
  if (!value || typeof value !== "object") return;
  const source = value as Record<string, unknown>;
  const result = {} as Profile;
  for (const action of actions) {
    const raw = source[action];
    if (raw === null && !essential.includes(action)) {
      result[action] = null;
      continue;
    }
    if (!raw && later.includes(action)) continue; // filled in below
    if (!raw || typeof raw !== "object") return;
    const b = raw as Record<string, unknown>;
    if (!Number.isInteger(b.index) || (b.index as number) < 0) return;
    if (b.kind === "button" && (b.index as number) < pad.buttons.length)
      result[action] = { kind: "button", index: b.index as number };
    else if (
      b.kind === "axis" &&
      (b.index as number) < pad.axes.length &&
      (b.direction === 1 || b.direction === -1)
    )
      result[action] = {
        kind: "axis",
        index: b.index as number,
        direction: b.direction,
      };
    else if (
      b.kind === "hat" &&
      (b.index as number) < pad.axes.length &&
      (b.slot === 0 || b.slot === 2 || b.slot === 4 || b.slot === 6)
    )
      result[action] = { kind: "hat", index: b.index as number, slot: b.slot };
    else return;
  }
  // Older profiles: give new buttons their standard index, or the first free one.
  for (const action of later) {
    if (result[action] !== undefined) continue;
    const used = Object.values(result);
    const free = [standard[action].index, ...pad.buttons.keys()].find(
      (index) =>
        index < pad.buttons.length &&
        !used.some((b) => !!b && sameBinding(b, { kind: "button", index })),
    );
    result[action] =
      free === undefined ? null : { kind: "button", index: free };
  }
  const bound = Object.values(result).filter((b) => b !== null);
  return bound.some((b, i) => bound.slice(i + 1).some((c) => sameBinding(b, c)))
    ? undefined
    : result;
}
/** An index is a slot, never identity. Any observed replacement requires explicit reactivation. */
export function sameDevice(a: Pad | undefined, b: Pad | undefined): boolean {
  return (
    !!a &&
    !!b &&
    a.connected &&
    b.connected &&
    a.index === b.index &&
    a.id === b.id &&
    a.mapping === b.mapping &&
    a.buttons.length === b.buttons.length &&
    a.axes.length === b.axes.length
  );
}

export type KeyboardProfile = Record<Action, string>;
export const defaultKeyboard = Object.fromEntries(
  Object.entries(keys).map(([code, action]) => [action, code]),
) as KeyboardProfile;
const letters = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((c) => `Key${c}`);
export function allowedKey(code: string): boolean {
  return (
    code !== "KeyF" &&
    /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Enter|Shift(Left|Right)|Numpad[0-9])$/.test(
      code,
    )
  );
}
export function parseKeyboard(value: unknown): KeyboardProfile | undefined {
  if (!value || typeof value !== "object") return;
  const result = {} as KeyboardProfile;
  for (const action of actions) {
    const code = (value as Record<string, unknown>)[action];
    if (code === undefined && later.includes(action)) continue;
    if (typeof code !== "string" || !allowedKey(code)) return;
    result[action] = code;
  }
  // Older profiles: default keys for new buttons, or the first free letter.
  for (const action of later) {
    if (result[action]) continue;
    const used = new Set(Object.values(result));
    const free = [defaultKeyboard[action], ...letters].find(
      (code) => !used.has(code) && code !== "KeyF",
    );
    if (!free) return;
    result[action] = free;
  }
  return new Set(Object.values(result)).size === actions.length
    ? result
    : undefined;
}
export function keyLabel(code: string): string {
  const names: Record<string, string> = {
    ArrowUp: "↑",
    ArrowDown: "↓",
    ArrowLeft: "←",
    ArrowRight: "→",
    ShiftRight: "Mayús derecha",
    ShiftLeft: "Mayús izquierda",
    Enter: "Enter",
    Space: "Espacio",
  };
  return (
    names[code] ?? code.replace(/^Key|^Digit/, "").replace(/^Numpad/, "Num ")
  );
}

// A second directional layout is available without occupying eight
// remappable slots. Explicit custom bindings always win.
const movementAliases: Record<string, Action> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  // Older releases used arrows as primary and WASD as secondary.
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
  // A browser may report ShiftRight normally, but it is difficult to
  // discover and can conflict with accessibility/browser shortcuts.
  ShiftRight: "select",
  KeyQ: "select",
};
const legacyDirection: Partial<Record<Action, string>> = {
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
  select: "ShiftRight",
};
export function keyboardAction(
  code: string,
  keyboard: KeyboardProfile,
): Action | undefined {
  // A key remapped by the player wins over a default binding that still
  // points at the same code (for example A moved to W while Up keeps W).
  const primary =
    actions.find(
      (a) => keyboard[a] === code && keyboard[a] !== defaultKeyboard[a],
    ) ?? actions.find((a) => keyboard[a] === code);
  if (primary) return primary;
  const alias = movementAliases[code];
  return alias &&
    (keyboard[alias] === defaultKeyboard[alias] ||
      keyboard[alias] === legacyDirection[alias])
    ? alias
    : undefined;
}
