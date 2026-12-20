import { test } from "node:test";
import assert from "node:assert/strict";
import {
  sample,
  standard,
  parseProfile,
  pressedBindings,
  sameDevice,
  parseKeyboard,
} from "../packages/input/src/nes-input.ts";
import type { Pad } from "../packages/input/src/nes-input.ts";
const pad = (): Pad => ({
  index: 0,
  id: "test",
  connected: true,
  mapping: "standard",
  buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
  axes: [0, 0],
});
test("standard input merges keyboard, deadzone and neutralizes opposite directions", () => {
  const p = pad();
  p.buttons[1].pressed = true; // east: A
  p.axes = [0.24, -0.8];
  const state = sample(p, standard, new Set(["KeyK", "ArrowDown"]));
  assert.equal(state.a, true);
  assert.equal(state.b, true);
  assert.equal(state.up, false);
  assert.equal(state.down, false);
  assert.equal(state.right, false);
  p.axes = [0.8, 0];
  assert.equal(sample(p, standard, new Set()).right, true);
  assert.equal(sample(p, standard, new Set(["ArrowLeft"])).right, false);
  assert.equal(sample(undefined, undefined, new Set(["KeyL"])).a, true);
  p.connected = false;
  assert.equal(sample(p, standard, new Set()).a, false);
});
test("nonstandard pad needs explicit mapping and axes", () => {
  const p = pad();
  p.mapping = "";
  p.buttons[0].pressed = true;
  p.axes = [1, 1];
  assert.equal(sample(p, undefined, new Set()).a, false);
  assert.equal(sample(p, standard, new Set()).right, false);
  const mapped = {
    ...standard,
    right: { kind: "axis" as const, index: 0, direction: 1 as const },
  };
  assert.equal(sample(p, mapped, new Set()).right, true);
});
test("profile validation rejects malformed, out-of-range and duplicate bindings", () => {
  const p = pad();
  assert.deepEqual(parseProfile(standard, p), standard);
  for (const value of [
    null,
    {},
    { ...standard, a: { kind: "button", index: 99 } },
    { ...standard, a: standard.b },
    { ...standard, a: { kind: "axis", index: 0, direction: 0 } },
    { ...standard, a: { kind: "axis", index: NaN, direction: 1 } },
  ])
    assert.equal(parseProfile(value, p), undefined);
});
test("capture rejects jitter and invalid axes; simultaneous input stays explicit", () => {
  const p = pad();
  p.axes = [0.2, NaN];
  assert.deepEqual(pressedBindings(p), []);
  p.buttons[2].pressed = true;
  p.axes = [-0.9, 0];
  assert.deepEqual(pressedBindings(p), [
    { kind: "button", index: 2 },
    { kind: "axis", index: 0, direction: -1 },
  ]);
});
test("slot reuse does not establish controller identity", () => {
  const p = pad();
  assert.equal(sameDevice(p, pad()), true);
  for (const replacement of [
    undefined,
    { ...pad(), id: "other" },
    { ...pad(), mapping: "" },
    { ...pad(), connected: false },
  ])
    assert.equal(sameDevice(p, replacement), false);
});

test("custom keyboard profiles validate complete unique safe bindings", async () => {
  const { defaultKeyboard, parseKeyboard } = await import(
    "../packages/input/src/nes-input.ts"
  );
  const custom = { ...defaultKeyboard, a: "KeyC" };
  assert.deepEqual(parseKeyboard(custom), custom);
  assert.equal(parseKeyboard({ ...custom, b: "KeyC" }), undefined);
  assert.equal(parseKeyboard({ ...custom, a: "Tab" }), undefined);
  assert.equal(parseKeyboard({}), undefined);
  assert.equal(
    sample(undefined, undefined, new Set(["KeyC"]), 0.25, custom).a,
    true,
  );
  assert.equal(
    sample(undefined, undefined, new Set(["KeyL"]), 0.25, custom).a,
    false,
  );
});

test("WASD aliases coexist with arrows and respect remapping collisions", async () => {
  const { defaultKeyboard } = await import(
    "../packages/input/src/nes-input.ts"
  );
  assert.equal(sample(undefined, undefined, new Set(["KeyW"])).up, true);
  assert.equal(sample(undefined, undefined, new Set(["KeyA"])).left, true);
  assert.equal(sample(undefined, undefined, new Set(["KeyS"])).down, true);
  assert.equal(sample(undefined, undefined, new Set(["KeyD"])).right, true);
  assert.equal(sample(undefined, undefined, new Set(["ArrowDown"])).down, true);
  const custom = { ...defaultKeyboard, a: "KeyW" };
  const state = sample(undefined, undefined, new Set(["KeyW"]), 0.25, custom);
  assert.equal(state.a, true);
  assert.equal(state.up, false);
  assert.equal(
    sample(undefined, undefined, new Set(["KeyD"]), 0.25, {
      ...defaultKeyboard,
      right: "KeyJ",
    }).right,
    false,
  );
});

test("NES direction input is identical for WASD and arrow menus", () => {
  for (const [letter, arrow, direction] of [
    ["KeyW", "ArrowUp", "up"],
    ["KeyS", "ArrowDown", "down"],
    ["KeyA", "ArrowLeft", "left"],
    ["KeyD", "ArrowRight", "right"],
  ] as const) {
    const viaWASD = sample(undefined, undefined, new Set([letter]));
    const viaArrow = sample(undefined, undefined, new Set([arrow]));
    assert.equal(viaWASD[direction], true);
    assert.deepEqual(viaWASD, viaArrow);
  }
});

test("Select, Start and the legacy right Shift binding are normalized", async () => {
  const { defaultKeyboard, keyboardAction } = await import(
    "../packages/input/src/nes-input.ts"
  );
  assert.equal(keyboardAction("KeyQ", defaultKeyboard), "select");
  assert.equal(keyboardAction("ShiftRight", defaultKeyboard), "select");
  assert.equal(keyboardAction("Enter", defaultKeyboard), "start");
  const legacy = { ...defaultKeyboard, select: "ShiftRight" };
  assert.equal(keyboardAction("ShiftRight", legacy), "select");
  assert.equal(keyboardAction("KeyQ", legacy), "select");
  assert.equal(keyboardAction("KeyS", legacy), "down");
  assert.equal(keyboardAction("ArrowDown", legacy), "down");
});

test("L and R: I/O on the keyboard and LB/RB on a standard pad", () => {
  const p = pad();
  p.buttons[4].pressed = true;
  assert.equal(sample(p, standard, new Set()).l, true);
  assert.equal(sample(p, standard, new Set(["KeyO"])).r, true);
  assert.equal(sample(undefined, undefined, new Set(["KeyI"])).l, true);
});

test("L2 and R2: Y/P on the keyboard and the triggers of a standard pad", () => {
  const p = pad();
  p.buttons[6].value = 0.9; // analogue trigger, pressed past half way
  assert.equal(sample(p, standard, new Set()).l2, true);
  assert.equal(sample(p, standard, new Set(["KeyP"])).r2, true);
  assert.equal(sample(undefined, undefined, new Set(["KeyY"])).l2, true);
  // A profile saved before L2/R2 existed gets them on the triggers.
  const before = Object.fromEntries(
    Object.entries(standard).filter(([action]) => !/2$/.test(action)),
  );
  const profile = parseProfile(before, p);
  assert.deepEqual(profile?.l2, { kind: "button", index: 6 });
  assert.deepEqual(profile?.r2, { kind: "button", index: 7 });
});

test("profiles saved before L/R existed keep every binding", () => {
  // Keyboard: the eight original actions, one of them already on I.
  const old = {
    up: "KeyW",
    down: "KeyS",
    left: "KeyA",
    right: "KeyD",
    a: "KeyI",
    b: "KeyK",
    select: "KeyQ",
    start: "Enter",
  };
  const keyboard = parseKeyboard(old);
  assert.ok(keyboard);
  assert.equal(keyboard.a, "KeyI");
  assert.equal(keyboard.r, "KeyO");
  assert.ok(keyboard.l !== "KeyI" && keyboard.l.startsWith("Key"));
  // Gamepad: a manual profile that already uses buttons 4 and 5.
  const p = pad();
  const manual = {
    up: { kind: "button", index: 12 },
    down: { kind: "button", index: 13 },
    left: { kind: "button", index: 14 },
    right: { kind: "button", index: 15 },
    a: { kind: "button", index: 4 },
    b: { kind: "button", index: 5 },
    select: { kind: "button", index: 8 },
    start: { kind: "button", index: 9 },
  };
  const profile = parseProfile(manual, p);
  assert.ok(profile);
  assert.deepEqual(profile.a, { kind: "button", index: 4 });
  assert.deepEqual(profile.l, { kind: "button", index: 0 });
  assert.deepEqual(profile.r, { kind: "button", index: 1 });
  // A pad without free buttons keeps the rest, and has no L/R.
  const tiny = { ...pad(), buttons: p.buttons.slice(0, 16) };
  tiny.buttons = tiny.buttons.slice(0, 8);
  const eight = Object.fromEntries(
    Object.keys(manual).map((k, i) => [k, { kind: "button", index: i }]),
  );
  const small = parseProfile(eight, tiny);
  assert.deepEqual(small?.start, { kind: "button", index: 7 });
  assert.equal(small?.l, null);
});

test("the standard pad goes by position: the bottom face button is the console's bottom one", () => {
  // As every console's labels assume (systems.ts): Cruz, SNES B, N64 A and
  // Mega Drive B at the bottom; Círculo / SNES A on the right; Cuadrado / Y on
  // the left; Triángulo / X on top.
  const p = pad();
  const press = (index: number) => {
    const q = pad();
    q.buttons[index].pressed = true;
    return sample(q, standard, new Set());
  };
  assert.equal(press(0).b, true);
  assert.equal(press(0).a, false);
  assert.equal(press(1).a, true);
  assert.equal(press(2).y, true);
  assert.equal(press(3).x, true);
  assert.equal(sample(p, standard, new Set()).b, false);
});
