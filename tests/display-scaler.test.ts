import { test } from "node:test";
import assert from "node:assert/strict";
import {
  displayLayout,
  NES_VIDEO,
  pixelSpans,
} from "../packages/media/src/display-scaler.ts";

test("NES fit (8:7 pixels) uses the full height without clipping", () => {
  assert.deepEqual(displayLayout(1920, 1080, NES_VIDEO), {
    width: 1316,
    height: 1079,
    offsetX: 302,
    offsetY: 0,
    actualMode: "fit",
    fallback: false,
  });
  assert.equal(displayLayout(2560, 1080, NES_VIDEO).width, 1316);
});
test("native pixel integer and NES corrected integer produce exact grid", () => {
  const native = displayLayout(1920, 1080, NES_VIDEO, "integer", "native");
  assert.deepEqual(
    [native.width, native.height, native.actualMode],
    [1024, 960, "integer"],
  );
  const corrected = displayLayout(1920, 1080, NES_VIDEO, "corrected-integer");
  assert.deepEqual(
    [corrected.width, corrected.height, corrected.actualMode],
    [1280, 960, "corrected-integer"],
  );
});
test("portrait/small areas fall back without crop or negative offsets", () => {
  for (const [w, h] of [
    [360, 780],
    [1280, 800],
    [2560, 1440],
    [80, 80],
    [0, 600],
    [NaN, 900],
  ]) {
    for (const mode of ["fit", "integer", "corrected-integer"] as const) {
      const result = displayLayout(w, h, NES_VIDEO, mode);
      assert.ok(result.width >= 0 && result.height >= 0);
      assert.ok(result.width <= (Number.isFinite(w) ? w : 0));
      assert.ok(result.height <= h);
      assert.ok(result.offsetX >= 0 && result.offsetY >= 0);
    }
  }
  assert.equal(displayLayout(360, 780, NES_VIDEO, "integer").fallback, false);
  assert.equal(displayLayout(200, 180, NES_VIDEO, "integer").fallback, true);
});
test("other consoles use own descriptor and do not inherit NES 4:3", () => {
  const psp = {
    ...NES_VIDEO,
    sourceWidth: 480,
    sourceHeight: 272,
    displayAspect: 30 / 17,
    lineWidth: undefined,
  };
  const fitted = displayLayout(1920, 1080, psp);
  assert.deepEqual([fitted.width, fitted.height], [1905, 1079]);
  // Square pixels: the whole-number grid is ×3 both ways.
  const grid = displayLayout(1920, 1080, psp, "corrected-integer");
  assert.deepEqual(
    [grid.width, grid.height, grid.actualMode],
    [1440, 816, "corrected-integer"],
  );
});

test("aspect labels for known displays", async () => {
  const { aspectLabel } = await import(
    "../packages/media/src/display-scaler.ts"
  );
  assert.equal(aspectLabel(4 / 3), "4:3");
  assert.equal(aspectLabel(10 / 9), "10:9");
  assert.equal(aspectLabel(1.5), "3:2");
  assert.equal(aspectLabel(1.234), "1.23");
});

test("pixelSpans: what each source pixel becomes on screen", () => {
  // Integer: every pixel the same. Uneven: the browser rounds, so some are
  // one screen pixel wider, which is what the preview shows.
  assert.deepEqual(pixelSpans(4, 5), [4, 4, 4, 4, 4]);
  assert.deepEqual(pixelSpans(2.5, 4), [3, 2, 3, 2]);
  const spans = pixelSpans(4.5, 8);
  assert.equal(
    spans.reduce((a, b) => a + b, 0),
    36,
  );
  assert.deepEqual(new Set(spans), new Set([4, 5]));
  assert.deepEqual(pixelSpans(0, 3), [1, 1, 1], "never empty");
});
