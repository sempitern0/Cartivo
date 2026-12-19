import { test } from "node:test";
import assert from "node:assert/strict";
import {
  composeScreens,
  planScreens,
  planVideo,
  screenLayouts,
  touchAt,
} from "../packages/media/src/dual-screen.ts";
import { NDS_VIDEO } from "../packages/media/src/display-scaler.ts";
import {
  defaultDisplay,
  parseDisplay,
} from "../packages/media/src/display-preferences.ts";
import { Stylus } from "../packages/input/src/stylus.ts";

const RED = 0xff0000ff;
const BLUE = 0xffff0000;
/** The top screen red, the bottom one blue. */
const source = () => {
  const pixels = new Uint32Array(256 * 384).fill(RED);
  pixels.fill(BLUE, 256 * 192);
  return new Uint8ClampedArray(pixels.buffer);
};
const count = (image: Uint8ClampedArray, colour: number) =>
  new Uint32Array(image.buffer).filter((p) => p === colour).length;
const one = 256 * 192;

test("each layout shows both screens whole, at its size", () => {
  for (const [layout, width, height, top, bottom] of [
    ["stacked", 256, 384, one, one],
    ["side", 512, 192, one, one],
    ["large", 768, 384, one * 4, one],
  ] as const) {
    const plan = planScreens(NDS_VIDEO, layout);
    const image = composeScreens(source(), plan);
    assert.deepEqual([plan.width, plan.height], [width, height], layout);
    assert.equal(image.length, width * height * 4);
    assert.equal(count(image, RED), top, layout);
    assert.equal(count(image, BLUE), bottom, layout);
    assert.equal(planVideo(NDS_VIDEO, plan).displayAspect, width / height);
  }
  assert.deepEqual(
    composeScreens(source(), planScreens(NDS_VIDEO, "stacked")),
    source(),
  );
});

test("swapping makes the touch screen the large one", () => {
  const plan = planScreens(NDS_VIDEO, "large", true);
  const image = composeScreens(source(), plan);
  assert.equal(count(image, BLUE), one * 4);
  assert.equal(count(image, RED), one);
});

test("a large screen repeats each pixel, never blends or shifts it", () => {
  const pixels = new Uint32Array(source().buffer);
  pixels[3 * 256 + 5] = 0xff123456;
  const image = new Uint32Array(
    composeScreens(
      new Uint8ClampedArray(pixels.buffer),
      planScreens(NDS_VIDEO, "large"),
    ).buffer,
  );
  const found = [...image.keys()].filter((i) => image[i] === 0xff123456);
  const at = 6 * 768 + 10;
  assert.deepEqual(found, [at, at + 1, at + 768, at + 769]);
});

test("a touch lands on the same spot of the screen in every layout", () => {
  for (const layout of screenLayouts)
    for (const swapped of [false, true]) {
      const plan = planScreens(NDS_VIDEO, layout, swapped);
      const { x, y, scale } = plan.bottom;
      const point = touchAt(
        plan,
        (x + 64 * scale) / plan.width,
        (y + 48 * scale) / plan.height,
      );
      assert.ok(Math.abs(point!.x - 0.25) < 1e-9, layout);
      assert.ok(Math.abs(point!.y - 0.25) < 1e-9, layout);
      const top = plan.top;
      const onTop = [
        (top.x + 10) / plan.width,
        (top.y + 10) / plan.height,
      ] as const;
      assert.equal(touchAt(plan, ...onTop), undefined, "top: no touch");
      assert.ok(touchAt(plan, ...onTop, true), "held: slides on the edge");
    }
});

test("the cursor is drawn on the touch screen, also at its corner", () => {
  const plan = planScreens(NDS_VIDEO, "side");
  for (const cursor of [
    { x: 0.5, y: 0.5 },
    { x: 1, y: 1 },
    { x: 0, y: 0 },
  ]) {
    const image = composeScreens(source(), plan, cursor);
    assert.ok(count(image, 0xffffffff) > 0);
    assert.equal(count(image, RED), one, "never over the top screen");
  }
});

test("the layout is remembered; older preferences keep the console's", () => {
  const { screens: _, ...old } = defaultDisplay;
  assert.equal(parseDisplay({ v: 1, ...old })?.screens, "stacked");
  assert.equal(
    parseDisplay({ v: 1, ...old, screens: "large" })?.screens,
    "large",
  );
  assert.equal(parseDisplay({ v: 1, ...old, screens: "round" }), undefined);
});

const still = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } };
const none = { l2: false, r2: false };

test("a click shorter than a frame still touches for three", () => {
  const stylus = new Stylus(4 / 3);
  stylus.pointerDown({ x: 0.2, y: 0.4 });
  stylus.pointerUp();
  for (let i = 0; i < 3; i++)
    assert.deepEqual(stylus.read(none).touch, { x: 0.2, y: 0.4 });
  assert.equal(stylus.read(none).touch, undefined);
});

test("a drag follows the pointer and ends when lifted", () => {
  const stylus = new Stylus(4 / 3);
  stylus.pointerMove({ x: 0.9, y: 0.9 });
  assert.equal(stylus.read(none).touch, undefined, "hovering is not touching");
  stylus.pointerDown({ x: 0, y: 0 });
  stylus.read(none, still, 3);
  stylus.pointerMove({ x: 0.5, y: 0.5 });
  assert.deepEqual(stylus.read(none).touch, { x: 0.5, y: 0.5 });
  stylus.pointerUp();
  assert.equal(stylus.read(none).touch, undefined);
});

test("the pad's stick moves the cursor, R2 touches, and it hides alone", () => {
  const stylus = new Stylus(4 / 3);
  assert.equal(stylus.cursor, undefined);
  const right = { left: { x: 0, y: 0 }, right: { x: 1, y: 0 } };
  assert.equal(stylus.read(none, right, 9).touch, undefined);
  const { touch } = stylus.read({ ...none, r2: true }, still);
  assert.ok(Math.abs(touch!.x - 0.6) < 1e-9);
  for (let i = 0; i < 200; i++) stylus.read(none, right);
  assert.equal(stylus.cursor!.x, 1, "stops at the edge");
  for (let i = 0; i < 60; i++) stylus.read(none, still, 3);
  assert.equal(stylus.cursor, undefined);
});

test("L2 swaps once per press", () => {
  const stylus = new Stylus(4 / 3);
  const held = { ...none, l2: true };
  assert.equal(stylus.read(held).swap, true);
  assert.equal(stylus.read(held).swap, false);
  stylus.read(none);
  assert.equal(stylus.read(held).swap, true);
});
