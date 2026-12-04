import { test } from "node:test";
import assert from "node:assert/strict";
import { padName } from "../packages/input/src/pad-name.ts";

test("a pad's name without the browser's technical suffixes", () => {
  assert.equal(
    padName(
      "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)",
    ),
    "Xbox Wireless Controller",
  );
  // Firefox: vendor-product-name.
  assert.equal(
    padName("054c-0ce6-DualSense Wireless Controller"),
    "DualSense Wireless Controller",
  );
  assert.equal(padName("   "), "Mando");
  assert.equal(padName("(STANDARD GAMEPAD)"), "Mando");
});
