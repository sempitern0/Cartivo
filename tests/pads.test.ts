// Which pads can play, and assigning the buttons of those whose layout the
// browser does not know: triggers that rest at one end, D-pads on one axis.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  asStandard,
  choosePad,
  padSupport,
} from "../packages/input/src/pad-choice.ts";
import { PadMapper, reassign } from "../packages/input/src/pad-mapping.ts";
import { padButtonLabel } from "../packages/input/src/pad-labels.ts";
import { padName } from "../packages/input/src/pad-name.ts";
import {
  actions,
  bindingPressed,
  parseProfile,
  sample,
  standard,
  type Binding,
  type Profile,
} from "../packages/input/src/nes-input.ts";

const REST = 1.2857;
const generic = (buttons = 10, axes = [0, 0, -1, REST]) => ({
  index: 0,
  id: "Generic USB Joystick",
  connected: true,
  mapping: "",
  buttons: Array.from({ length: buttons }, () => ({
    pressed: false,
    value: 0,
  })),
  axes,
});

test("a pad is ready, needs its buttons assigned, or cannot play", () => {
  assert.equal(padSupport({ ...generic(), mapping: "standard" }), "ready");
  assert.equal(padSupport(generic()), "assign");
  assert.equal(padSupport(generic(), standard), "ready");
  assert.equal(padSupport(generic(3, [0])), "unsupported");
});

test("known layouts go first; one without buttons assigned is not chosen", () => {
  const known = { ...generic(), index: 1, mapping: "standard" };
  const none = () => undefined;
  assert.equal(choosePad([generic(), known], { mode: "auto" }, none), known);
  assert.equal(choosePad([generic()], { mode: "auto" }, none), undefined);
  assert.equal(
    choosePad([generic()], { mode: "auto" }, () => standard)?.index,
    0,
  );
  assert.equal(choosePad([known], { mode: "keyboard" }, none), undefined);
});

test("assigning a generic pad: its D-pad on one axis, a trigger that rests at −1", () => {
  const pad = generic();
  const mapper = new PadMapper(["up", "right", "l2", "a", "x"], pad);
  assert.equal(mapper.read(pad), "listen", "at rest nothing is pressed");
  const press = (set: () => void, clear: () => void) => {
    set();
    const step = mapper.read(pad);
    clear();
    mapper.read(pad);
    return step;
  };
  press(
    () => (pad.axes[3] = -1),
    () => (pad.axes[3] = REST),
  );
  press(
    () => (pad.axes[3] = -0.4286),
    () => (pad.axes[3] = REST),
  );
  press(
    () => (pad.axes[2] = 1),
    () => (pad.axes[2] = -1),
  );
  // The same control twice is refused, and the action is asked again.
  assert.equal(
    press(
      () => (pad.axes[2] = 1),
      () => (pad.axes[2] = -1),
    ),
    "taken",
  );
  assert.equal(mapper.current, "a");
  assert.equal(mapper.canSkip, false);
  pad.buttons[7].pressed = true;
  mapper.read(pad);
  pad.buttons[7].pressed = false;
  assert.equal(mapper.current, "x");
  mapper.skip();
  assert.equal(mapper.read(pad), "done");
  assert.deepEqual(mapper.draft, {
    up: { kind: "hat", index: 3, slot: 0 },
    right: { kind: "hat", index: 3, slot: 2 },
    l2: { kind: "axis", index: 2, direction: 1 },
    a: { kind: "button", index: 7 },
    x: null,
  });
});

test("a trigger that reads 0 until it is first used does not get stuck", () => {
  const pad = generic(10, [0]);
  const mapper = new PadMapper(["l2", "a"], pad);
  mapper.read(pad);
  pad.axes[0] = 1;
  mapper.read(pad);
  pad.axes[0] = -1; // its real rest
  assert.equal(mapper.read(pad), "listen");
});

test("a D-pad on one axis presses two directions on a diagonal, none at rest", () => {
  const pad = generic();
  const at = (value: number) => {
    pad.axes[3] = value;
    return ([0, 2, 4, 6] as const).filter((slot) =>
      bindingPressed(pad, { kind: "hat", index: 3, slot }, 0.25),
    );
  };
  assert.deepEqual(at(REST), []);
  assert.deepEqual(at(-1), [0]);
  assert.deepEqual(at(-0.7143), [0, 2]);
  assert.deepEqual(at(0.1429), [4]);
  assert.deepEqual(at(1), [0, 6]);
});

test("changing one button swaps it with the one that had it", () => {
  const next = reassign(standard, "a", { kind: "button", index: 0 });
  assert.deepEqual(next.a, { kind: "button", index: 0 });
  assert.deepEqual(next.b, { kind: "button", index: 1 });
  // …and the left stick is still the D-pad.
  const pad = { ...generic(16, [-1, 0]), mapping: "standard" };
  assert.equal(sample(pad, next, new Set()).left, true);
});

test("skipped buttons survive being saved; essential ones cannot be skipped", () => {
  const pad = generic(16);
  const saved = { ...standard, x: null } as Profile;
  const parse = (p: unknown) =>
    parseProfile(JSON.parse(JSON.stringify(p)), pad);
  assert.equal(parse(saved)?.x, null);
  assert.equal(parse({ ...standard, a: null }), undefined);
  const hat: Binding = { kind: "hat", index: 3, slot: 6 };
  assert.deepEqual(parse({ ...standard, left: hat })?.left, hat);
});

test("the menus read an assigned pad by standard positions", () => {
  const pad = generic();
  const profile = { ...standard, b: { kind: "button", index: 7 } } as Profile;
  pad.buttons[7].pressed = true;
  const seen = asStandard(pad, profile);
  assert.equal(seen.buttons[0].pressed, true);
  assert.equal(seen.mapping, "standard");
  assert.equal(actions.length, 14);
});

test("pads are named as people know them", () => {
  assert.equal(
    padName(
      "Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)",
    ),
    "DualShock 4",
  );
  assert.equal(padName("054c-0ce6-Wireless Controller"), "DualSense");
  assert.equal(padName("Wireless Controller"), "Wireless Controller");
  assert.equal(padName(""), "Mando");
  const second: Binding = { kind: "button", index: 1 };
  assert.equal(padButtonLabel(second, "playstation"), "○");
  assert.equal(padButtonLabel(second, "xbox", false), "Botón 2");
});
