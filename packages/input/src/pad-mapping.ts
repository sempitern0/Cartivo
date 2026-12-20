// Assigning a pad's buttons, one control or all of them in turn. It compares
// with how the pad was at rest: many generic pads have triggers that rest at
// one end of their axis, or a D-pad that is a single axis (a «hat»), and
// those would otherwise look pressed all the time.
import {
  bindingPressed,
  essential,
  sameBinding,
  type Action,
  type Binding,
  type Pad,
  type Profile,
} from "./nes-input.ts";

const MOVED = 0.55;
/** A hat rests outside the range its eight directions use. */
const isHat = (rest: number) => Math.abs(rest) > 1.1;

/** What the player is pressing, compared with the pad at `rest`. */
export function movedBindings(pad: Pad, rest: readonly number[]): Binding[] {
  const found: Binding[] = [];
  pad.buttons.forEach((_, index) => {
    const binding: Binding = { kind: "button", index };
    if (bindingPressed(pad, binding, MOVED)) found.push(binding);
  });
  pad.axes.forEach((value, index) => {
    const from = rest[index] ?? 0;
    if (!Number.isFinite(value)) return;
    if (isHat(from)) {
      for (const slot of [0, 2, 4, 6] as const)
        if (Math.abs(value - (-1 + (slot * 2) / 7)) < 0.1)
          found.push({ kind: "hat", index, slot });
    } else if (Math.abs(value - from) > MOVED)
      found.push({ kind: "axis", index, direction: value < from ? -1 : 1 });
  });
  return found;
}

/** The profile with `action` on `binding`; whoever had it takes the old one. */
export function reassign(
  profile: Profile,
  action: Action,
  binding: Binding,
): Profile {
  const next = { ...profile };
  const owner = (Object.keys(profile) as Action[]).find((other) => {
    const used = profile[other];
    return other !== action && !!used && sameBinding(used, binding);
  });
  if (owner) next[owner] = profile[action];
  next[action] = binding;
  return next;
}

export type MappingStep = "release" | "listen" | "taken" | "done";

/** Asks for each action of `order` in turn; every press is released first. */
export class PadMapper {
  readonly order: readonly Action[];
  #at = 0;
  #draft: Partial<Profile> = {};
  #rest: number[];
  #released = false;
  #last: Binding | undefined;
  #taken = false;

  constructor(order: readonly Action[], pad: Pad) {
    this.order = order;
    this.#rest = [...pad.axes];
  }

  get current(): Action | undefined {
    return this.order[this.#at];
  }
  /** 1 for the first control. */
  get position() {
    return this.#at + 1;
  }
  get canSkip() {
    return !!this.current && !essential.includes(this.current);
  }
  get draft(): Partial<Profile> {
    return this.#draft;
  }

  /** The pad has no such button: the action stays without one. */
  skip() {
    if (!this.canSkip) return;
    this.#draft[this.current!] = null;
    this.#next();
  }

  back() {
    if (!this.#at) return;
    this.#at--;
    delete this.#draft[this.current!];
    this.#released = false;
    this.#taken = false;
  }

  read(pad: Pad): MappingStep {
    if (!this.current) return "done";
    const last = this.#last;
    if (last?.kind === "axis") {
      // A trigger that read 0 until first used: its real rest is the far end.
      const value = pad.axes[last.index] ?? 0;
      if (value * last.direction < -MOVED) this.#rest[last.index] = value;
    }
    const pressed = movedBindings(pad, this.#rest);
    if (!this.#released) {
      if (pressed.length) return this.#taken ? "taken" : "release";
      this.#released = true;
    }
    if (pressed.length !== 1) return this.#taken ? "taken" : "listen";
    const [binding] = pressed;
    this.#released = false;
    this.#taken = Object.values(this.#draft).some(
      (b) => !!b && sameBinding(b, binding),
    );
    if (this.#taken) return "taken";
    this.#last = binding;
    this.#draft[this.current] = binding;
    this.#next();
    return this.current ? "release" : "done";
  }

  #next() {
    this.#at++;
    this.#released = false;
    this.#taken = false;
  }
}
