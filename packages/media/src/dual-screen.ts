/**
 * A console with two screens (Nintendo DS). The core sends both in one
 * picture, the top one over the bottom one; these are the ways to lay them
 * out, and where the stylus falls. Pure: pixels and numbers in, out.
 */
import type { TouchPoint } from "../../input/src/stylus.ts";
import type { VideoDescriptor } from "./display-scaler.ts";

/** One above the other (as the console), side by side, or one large. */
export const screenLayouts = ["stacked", "side", "large"] as const;
export type ScreenLayout = (typeof screenLayouts)[number];

type Place = { x: number; y: number; scale: 1 | 2 };
export type ScreenPlan = {
  width: number;
  height: number;
  /** Size of one screen, as the core draws it. */
  screen: { width: number; height: number };
  top: Place;
  bottom: Place;
};

/**
 * Where each screen goes. `large` draws one at twice the size, with hard
 * pixels, and the other beside it at the bottom, so both stay in sight;
 * `swapped` makes the bottom (touch) one the large one.
 */
export function planScreens(
  video: Pick<VideoDescriptor, "sourceWidth" | "sourceHeight">,
  layout: ScreenLayout,
  swapped = false,
): ScreenPlan {
  const width = video.sourceWidth;
  const height = video.sourceHeight / 2;
  const screen = { width, height };
  if (layout === "side")
    return {
      width: width * 2,
      height,
      screen,
      top: { x: 0, y: 0, scale: 1 },
      bottom: { x: width, y: 0, scale: 1 },
    };
  if (layout === "large") {
    const large: Place = { x: 0, y: 0, scale: 2 };
    const small: Place = { x: width * 2, y: height, scale: 1 };
    return {
      width: width * 3,
      height: height * 2,
      screen,
      top: swapped ? small : large,
      bottom: swapped ? large : small,
    };
  }
  return {
    width,
    height: height * 2,
    screen,
    top: { x: 0, y: 0, scale: 1 },
    bottom: { x: 0, y: height, scale: 1 },
  };
}

/** The console's picture as that plan shows it (square pixels). */
export const planVideo = (
  video: VideoDescriptor,
  { width, height }: ScreenPlan,
): VideoDescriptor => ({
  ...video,
  sourceWidth: width,
  sourceHeight: height,
  displayAspect: width / height,
});

const BLACK = 0xff000000;
const WHITE = 0xffffffff;

/** RGBA of both screens laid out as planned, with the stylus if given. */
export function composeScreens(
  source: Uint8ClampedArray,
  plan: ScreenPlan,
  cursor?: TouchPoint,
): Uint8ClampedArray {
  const { width, height, screen } = plan;
  const from = new Uint32Array(
    source.buffer,
    source.byteOffset,
    source.byteLength / 4,
  );
  const to = new Uint32Array(width * height).fill(BLACK);
  [plan.top, plan.bottom].forEach(({ x, y, scale }, index) => {
    const first = index * screen.width * screen.height;
    for (let row = 0; row < screen.height; row++) {
      const line = first + row * screen.width;
      const at = (y + row * scale) * width + x;
      if (scale === 1) {
        to.set(from.subarray(line, line + screen.width), at);
        continue;
      }
      for (let column = 0; column < screen.width; column++)
        to[at + column * 2] = to[at + column * 2 + 1] = from[line + column];
      to.copyWithin(at + width, at, at + screen.width * 2);
    }
  });
  if (cursor) drawCursor(to, plan, cursor);
  return new Uint8ClampedArray(to.buffer);
}

/** A white cross outlined in black, so it shows on any picture. */
function drawCursor(to: Uint32Array, plan: ScreenPlan, point: TouchPoint) {
  const { x, y, scale } = plan.bottom;
  const right = plan.screen.width - 1;
  const down = plan.screen.height - 1;
  const cx = Math.min(right, Math.floor(point.x * plan.screen.width));
  const cy = Math.min(down, Math.floor(point.y * plan.screen.height));
  const paint = (dx: number, dy: number, colour: number) => {
    const px = cx + dx;
    const py = cy + dy;
    if (px < 0 || py < 0 || px > right || py > down) return;
    for (let i = 0; i < scale * scale; i++)
      to[
        (y + py * scale + Math.floor(i / scale)) * plan.width +
          x +
          px * scale +
          (i % scale)
      ] = colour;
  };
  for (const [reach, thick, colour] of [
    [5, 1, BLACK],
    [4, 0, WHITE],
  ])
    for (let along = -reach; along <= reach; along++)
      for (let across = -thick; across <= thick; across++) {
        paint(along, across, colour);
        paint(across, along, colour);
      }
}

/**
 * The touch position under a point of the laid out picture, given in 0…1 of
 * its width and height. Outside the touch screen there is none, unless
 * `hold`: a stylus already down slides along the edge.
 */
export function touchAt(
  plan: ScreenPlan,
  across: number,
  down: number,
  hold = false,
): TouchPoint | undefined {
  const { x, y, scale } = plan.bottom;
  const point = {
    x: (across * plan.width - x) / (plan.screen.width * scale),
    y: (down * plan.height - y) / (plan.screen.height * scale),
  };
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  const nearest = { x: clamp(point.x), y: clamp(point.y) };
  const inside = nearest.x === point.x && nearest.y === point.y;
  return inside || hold ? nearest : undefined;
}
