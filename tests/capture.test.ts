import { test } from "node:test";
import assert from "node:assert/strict";
import { InputCapture } from "../packages/input/src/capture.ts";
import {
  defaultKeyboard,
  standard,
  type Pad,
  type Profile,
} from "../packages/input/src/nes-input.ts";
import type { PadPreference } from "../packages/input/src/preferences.ts";

const pad = (index = 0, id = "pad"): Pad => ({
  index,
  id,
  connected: true,
  mapping: "standard",
  buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
  axes: [0, 0],
});

function setup(preference: PadPreference = { mode: "auto" }) {
  const state = { pads: [] as (Pad | null)[], preference };
  const capture = new InputCapture(
    { ...defaultKeyboard },
    () => state.pads,
    () => state.preference,
  );
  capture.start({ ...defaultKeyboard });
  return { state, capture };
}

test("input is ignored until every control is released once", () => {
  const { capture } = setup();
  capture.keyDown("KeyL");
  assert.equal(capture.read().ready, false);
  capture.keyUp("KeyL");
  assert.equal(capture.read().ready, false); // the release frame is skipped
  capture.keyDown("KeyL");
  const r = capture.read();
  assert.equal(r.ready, true);
  assert.equal(r.input.a, true);
  capture.clear();
  assert.equal(capture.read().ready, false);
});

test("only bound keys are captured and repeats are not re-pressed", () => {
  const { capture } = setup();
  assert.equal(capture.keyDown("KeyZ"), false);
  assert.equal(capture.keyDown("ArrowLeft", true), true);
  capture.read();
  assert.equal(capture.read().input.left, false);
});

test("the first standard pad is chosen and its loss pauses the game", () => {
  const { state, capture } = setup();
  const p = pad(1);
  state.pads = [null, p];
  capture.read();
  p.buttons[1].pressed = true; // east: A (by position)
  let r = capture.read();
  assert.equal(r.connected, true);
  assert.equal(r.status, "Mando conectado");
  assert.equal(r.input.a, true);
  state.pads = [];
  r = capture.read();
  assert.equal(r.lost, true);
  assert.match(r.status, /desconectado/);
});

test("the chosen pad plays again in another slot; without it, another one does", () => {
  const { state, capture } = setup({
    mode: "pad",
    index: 0,
    id: "mine",
    deadzone: 0.25,
  });
  const other = pad(0, "other");
  const mine = pad(2, "mine");
  state.pads = [other, null, mine];
  capture.read();
  mine.buttons[1].pressed = true;
  assert.equal(capture.read().input.a, true);
  // It goes: the game pauses, and resuming takes the one that is left.
  state.pads = [other];
  assert.equal(capture.read().lost, true);
  capture.start({ ...defaultKeyboard });
  assert.equal(capture.read().lost, false);
  other.buttons[1].pressed = true;
  assert.equal(capture.read().input.a, true);
});

test("a pad that shows up in mid-game plays once its button is released", () => {
  const { state, capture } = setup();
  capture.read();
  const p = pad(0);
  p.buttons[1].pressed = true; // the press that reveals it to the browser
  state.pads = [p];
  capture.keyDown("KeyD");
  let r = capture.read();
  assert.equal(r.connected, true);
  assert.equal(r.input.a, false);
  assert.equal(r.input.right, true, "the keyboard keeps playing");
  p.buttons[1].pressed = false;
  capture.read();
  p.buttons[1].pressed = true;
  r = capture.read();
  assert.equal(r.input.a, true);
});

test("a pad without a known layout plays with its saved assignment", () => {
  const p = { ...pad(0, "generic"), mapping: "" };
  const profile = { ...standard, a: { kind: "button", index: 5 } } as Profile;
  profile.r = null;
  const capture = new InputCapture(
    { ...defaultKeyboard },
    () => [p],
    () => ({ mode: "auto" }),
    false,
    () => profile,
  );
  capture.read();
  p.buttons[5].pressed = true;
  assert.equal(capture.read().input.a, true);
});

test("on-screen taps press briefly and clear with the session", () => {
  const { capture } = setup();
  capture.read();
  capture.tap("start");
  assert.equal(capture.read().input.start, true);
  capture.clear();
  capture.read();
  assert.equal(capture.read().input.start, false);
});

test("a blocked Gamepad API leaves the keyboard working", () => {
  const capture = new InputCapture(
    { ...defaultKeyboard },
    () => {
      throw Error("blocked");
    },
    () => ({ mode: "auto" }),
  );
  capture.read();
  capture.keyDown("KeyL");
  const r = capture.read();
  assert.match(r.status, /bloqueado/);
  assert.equal(r.input.a, true);
});
