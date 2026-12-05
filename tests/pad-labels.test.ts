import { test } from "node:test";
import assert from "node:assert/strict";
import { padFamily, padButtonLabel } from "../packages/input/src/pad-labels.ts";

test("the pad's family from the browser's id", () => {
  assert.equal(
    padFamily(
      "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)",
    ),
    "xbox",
  );
  assert.equal(
    padFamily(
      "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)",
    ),
    "playstation",
  );
  assert.equal(padFamily("054c-05c4-Wireless Controller"), "playstation");
  assert.equal(
    padFamily("Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)"),
    "nintendo",
  );
  assert.equal(padFamily("8BitDo SN30 Pro"), "xbox");
});

test("face buttons by position, named as each pad prints them", () => {
  const south = { kind: "button", index: 0 } as const;
  const east = { kind: "button", index: 1 } as const;
  assert.equal(padButtonLabel(south, "xbox"), "A");
  assert.equal(padButtonLabel(south, "playstation"), "✕");
  assert.equal(padButtonLabel(south, "nintendo"), "B");
  assert.equal(padButtonLabel(east, "nintendo"), "A");
  assert.equal(
    padButtonLabel({ kind: "button", index: 6 }, "playstation"),
    "L2",
  );
  assert.equal(padButtonLabel({ kind: "button", index: 7 }, "nintendo"), "ZR");
  assert.equal(padButtonLabel({ kind: "button", index: 9 }, "xbox"), "Menú");
  assert.equal(
    padButtonLabel({ kind: "button", index: 12 }, "xbox"),
    "Cruceta ↑",
  );
});

test("sticks and unknown buttons still say something useful", () => {
  assert.equal(
    padButtonLabel({ kind: "axis", index: 0, direction: -1 }, "xbox"),
    "Stick izq. ←",
  );
  assert.equal(
    padButtonLabel({ kind: "axis", index: 3, direction: 1 }, "xbox"),
    "Stick der. ↓",
  );
  assert.equal(
    padButtonLabel({ kind: "button", index: 17 }, "xbox"),
    "Botón 17",
  );
});
