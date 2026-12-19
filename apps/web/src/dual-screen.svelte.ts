// The two screens of a Nintendo DS in the player: how they are laid out,
// which one is large, and the stylus, from the pointer over the picture or
// from a pad. The rules are in packages/ (dual-screen.ts, stylus.ts); this
// only joins them to the canvas and to Svelte.
import {
  composeScreens,
  planScreens,
  planVideo,
  touchAt,
  type ScreenLayout,
} from "../../../packages/media/src/dual-screen.ts";
import type { VideoDescriptor } from "../../../packages/media/src/display-scaler.ts";
import { Stylus, type TouchPoint } from "../../../packages/input/src/stylus.ts";
import type { InputReading } from "../../../packages/input/src/capture.ts";

export class DualScreen {
  #source: VideoDescriptor;
  #layout: () => ScreenLayout;
  #stylus: Stylus;
  #swapped = $state(false);
  #cursor = $state.raw<TouchPoint>();
  readonly #plan = $derived.by(() =>
    planScreens(this.#source, this.#layout(), this.#swapped),
  );
  /** The picture as laid out: what the stage scales. */
  readonly video = $derived.by(() => planVideo(this.#source, this.#plan));

  constructor(source: VideoDescriptor, layout: () => ScreenLayout) {
    this.#source = source;
    this.#layout = layout;
    const { width, height } = planScreens(source, "stacked").screen;
    this.#stylus = new Stylus(width / height);
  }

  /** Swapping only shows with one screen larger than the other. */
  get swappable() {
    return this.#layout() === "large";
  }

  swap() {
    if (this.swappable) this.#swapped = !this.#swapped;
  }

  /** The console's picture, laid out. */
  show({ data }: ImageData): ImageData {
    const { width, height } = this.#plan;
    const pixels = composeScreens(data, this.#plan, this.#cursor);
    return new ImageData(
      pixels as Uint8ClampedArray<ArrayBuffer>,
      width,
      height,
    );
  }

  /** One batch of frames: the stylus for the core, if it is down. */
  read({ input, analog }: InputReading, frames: number) {
    const { touch, swap } = this.#stylus.read(input, analog, frames);
    if (swap) this.swap();
    this.#cursor = this.#stylus.cursor;
    return touch;
  }

  /** The stylus is lifted (pause, reset). */
  clear() {
    this.#stylus.clear();
    this.#cursor = undefined;
  }

  /** Mouse, finger or pen over the picture; returns how to stop. */
  listen(canvas: HTMLCanvasElement): () => void {
    let pointer: number | undefined;
    const at = (e: PointerEvent, hold: boolean) => {
      const box = canvas.getBoundingClientRect();
      if (!box.width || !box.height) return;
      return touchAt(
        this.#plan,
        (e.clientX - box.left) / box.width,
        (e.clientY - box.top) / box.height,
        hold,
      );
    };
    const down = (e: PointerEvent) => {
      if (pointer !== undefined || e.button !== 0) return;
      const point = at(e, false);
      if (!point) return;
      pointer = e.pointerId;
      // Dragging past the edge keeps the stylus on the screen.
      canvas.setPointerCapture(pointer);
      this.#stylus.pointerDown(point);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      const point = at(e, true);
      if (point) this.#stylus.pointerMove(point);
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      pointer = undefined;
      this.#stylus.pointerUp();
    };
    const stop = new AbortController();
    const { signal } = stop;
    canvas.addEventListener("pointerdown", down, { signal });
    canvas.addEventListener("pointermove", move, { signal });
    canvas.addEventListener("pointerup", up, { signal });
    canvas.addEventListener("pointercancel", up, { signal });
    // A finger draws on the game instead of scrolling or zooming the page.
    const before = canvas.style.touchAction;
    canvas.style.touchAction = "none";
    return () => {
      stop.abort();
      canvas.style.touchAction = before;
    };
  }
}
