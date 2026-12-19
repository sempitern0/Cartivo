/**
 * The stylus of a console with a touch screen, from a mouse or a finger
 * (pointer*) or from a pad: its right stick moves a cursor and R2 presses.
 * Frames are counted by the caller's reads, so it needs no clock.
 */
import { centered, type Analog, type Stick } from "./analog.ts";
import type { InputState } from "./nes-input.ts";

/** A position on the touch screen, each axis in 0…1 from its top left. */
export type TouchPoint = { x: number; y: number };

export function isTouchPoint(value: unknown): value is TouchPoint {
  if (!value || typeof value !== "object") return false;
  const { x, y } = value as TouchPoint;
  return [x, y].every(
    (n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1,
  );
}

/** A quick click still lasts this many frames: games look once per frame
 * and many want the pen on two of them in a row. */
const MIN_FRAMES = 3;
/** Frames the pad's cursor stays in sight after its last use (3 s). */
const CURSOR_FRAMES = 180;
/** Share of the screen's width that a full tilt crosses in one frame. */
const SPEED = 1 / 90;

export class Stylus {
  /** The touch screen's shape, so the cursor is as fast in both axes. */
  #aspect: number;
  #pointer: TouchPoint | undefined;
  #down = false;
  #frames = 0;
  #cursor: TouchPoint = { x: 0.5, y: 0.5 };
  #shown = 0;
  #held = false;

  constructor(aspect: number) {
    this.#aspect = aspect;
  }

  pointerDown(point: TouchPoint) {
    this.#pointer = point;
    this.#down = true;
    this.#frames = 0;
    this.#shown = 0;
  }

  pointerMove(point: TouchPoint) {
    if (this.#down) this.#pointer = point;
  }

  /** Lifted, once the game has had time to see it. */
  pointerUp() {
    this.#down = false;
  }

  /** Nothing pressed any more (pause, reset). */
  clear() {
    this.#pointer = undefined;
    this.#down = false;
    this.#shown = 0;
    this.#held = false;
  }

  /** Where to draw the pad's cursor, while it is in use. */
  get cursor(): TouchPoint | undefined {
    return this.#shown > 0 ? this.#cursor : undefined;
  }

  /**
   * One batch of `frames`: where the stylus is, and whether L2, which swaps
   * the screens, has just been pressed.
   */
  read(
    input: Pick<InputState, "l2" | "r2">,
    { right }: Analog = centered(),
    frames = 1,
  ): { touch?: TouchPoint; swap: boolean } {
    const swap = input.l2 && !this.#held;
    this.#held = input.l2;
    return { touch: this.#touch(input.r2, right, frames), swap };
  }

  #touch(pressed: boolean, stick: Stick, frames: number) {
    const moving = stick.x !== 0 || stick.y !== 0;
    if (moving || pressed) {
      const step = SPEED * frames;
      const clamp = (n: number) => Math.max(0, Math.min(1, n));
      this.#cursor = {
        x: clamp(this.#cursor.x + stick.x * step),
        y: clamp(this.#cursor.y + stick.y * step * this.#aspect),
      };
      this.#shown = CURSOR_FRAMES;
    } else this.#shown = Math.max(0, this.#shown - frames);
    if (this.#pointer) {
      const point = this.#pointer;
      if (!this.#down && this.#frames >= MIN_FRAMES) this.#pointer = undefined;
      else {
        this.#frames += frames;
        return point;
      }
    }
    return pressed ? this.#cursor : undefined;
  }
}
