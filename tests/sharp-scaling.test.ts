import { test } from "node:test";
import assert from "node:assert/strict";
import {
  GB_VIDEO,
  MD_VIDEO,
  N64_VIDEO,
  NES_VIDEO,
  presentation,
} from "../packages/media/src/display-scaler.ts";

// «Automático»: laid out in the screen's physical pixels, whole lines when
// they fill nearly the whole height, otherwise the whole screen with a
// sharp image (nearest to a whole multiple, then one smooth step down).

const pick = (p: ReturnType<typeof presentation>) => ({
  width: p.width,
  height: p.height,
  backing: [p.backingWidth, p.backingHeight],
  sharp: p.sharp,
});

test("whole lines when they nearly fill the screen: Game Boy at ×7 in 1080p", () => {
  const p = presentation(1920, 1080, GB_VIDEO, "auto", "corrected");
  assert.deepEqual(pick(p), {
    width: 1120,
    height: 1008,
    backing: [1120, 1008],
    sharp: false, // every source pixel is exactly 7 × 7 screen pixels
  });
  assert.equal(p.actualMode, "auto");
  assert.equal(p.fallback, false);
});

test("otherwise the whole height, sharp: NES in 1080p fills 1440 × 1080", () => {
  const p = presentation(1920, 1080, NES_VIDEO, "auto", "corrected");
  assert.deepEqual(pick(p), {
    width: 1440,
    height: 1080,
    backing: [256 * 6, 240 * 5], // the next whole multiples, then down
    sharp: true,
  });
  assert.equal(p.offsetX, 240);
  const md = presentation(1920, 1080, MD_VIDEO, "auto", "corrected");
  assert.deepEqual(pick(md), {
    width: 1440,
    height: 1080,
    backing: [320 * 5, 224 * 5],
    sharp: true,
  });
});

test("physical pixels: the same screen at 125 % gives the same picture", () => {
  // A 1920 × 1080 laptop screen with Windows at 125 % is 1536 × 864 CSS px.
  const p = presentation(1536, 864, NES_VIDEO, "auto", "corrected", {
    dpr: 1.25,
  });
  assert.deepEqual(
    [p.width, p.height, p.backingWidth, p.backingHeight],
    [1440 / 1.25, 864, 256 * 6, 240 * 5],
  );
  const gb = presentation(1536, 864, GB_VIDEO, "auto", "corrected", {
    dpr: 1.25,
  });
  assert.deepEqual(
    [gb.width, gb.height, gb.backingWidth, gb.backingHeight],
    [1120 / 1.25, 1008 / 1.25, 1120, 1008],
  );
});

test("a small window still fills its height", () => {
  const p = presentation(600, 400, NES_VIDEO, "auto", "corrected");
  assert.deepEqual(pick(p), {
    width: 533,
    height: 399, // as «fit» rounds: 533 / (4 / 3)
    backing: [256 * 3, 240 * 2],
    sharp: true,
  });
});

test("smooth, polygon consoles and the other modes keep the source canvas", () => {
  const smooth = presentation(1920, 1080, NES_VIDEO, "auto", "corrected", {
    smooth: true,
  });
  assert.deepEqual(pick(smooth), {
    width: 1440,
    height: 1080,
    backing: [256, 240],
    sharp: false,
  });
  const n64 = presentation(1920, 1080, N64_VIDEO, "auto", "corrected");
  assert.deepEqual(n64.backingWidth, 640);
  assert.equal(n64.sharp, false);
  const integer = presentation(1920, 1080, NES_VIDEO, "integer", "native");
  assert.deepEqual(
    [integer.width, integer.height, integer.backingWidth, integer.actualMode],
    [1024, 960, 256, "integer"],
  );
});

test("the drawing buffer stays bounded on very large screens", () => {
  const p = presentation(7680, 4320, GB_VIDEO, "auto", "corrected");
  assert.ok(p.backingWidth <= 4096 && p.backingHeight <= 4096);
  assert.equal(p.backingWidth % 160, 0, "still a whole multiple");
  assert.ok(p.width > 0 && p.height > 0);
});
