import { test } from "node:test";
import assert from "node:assert/strict";
import { SaveGate } from "../packages/storage/src/save-gate.ts";

const a = { id: "a" };
const b = { id: "b" };

test("an unchanged save of the same core is not packed again", () => {
  const gate = new SaveGate<object>();
  assert.equal(gate.unchanged(a, 7), false, "nothing committed yet");
  gate.committed(a, 7);
  assert.equal(gate.unchanged(a, 7), true);
  assert.equal(gate.unchanged(a, 8), false, "the game wrote");
  gate.committed(a, 8);
  assert.equal(gate.unchanged(a, 7), false, "back to an older card");
});

test("a new core, or one that cannot tell, always commits", () => {
  const gate = new SaveGate<object>();
  gate.committed(a, 7);
  assert.equal(gate.unchanged(b, 7), false, "reset, import or reload");
  for (const version of [undefined, 0]) {
    assert.equal(gate.unchanged(a, version), false);
    gate.committed(a, version);
    assert.equal(
      gate.unchanged(a, 7),
      true,
      "an unknown version keeps the last",
    );
  }
  gate.clear();
  assert.equal(gate.unchanged(a, 7), false);
});
