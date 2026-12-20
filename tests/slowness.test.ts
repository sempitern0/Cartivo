// What the player reads when the device cannot keep the speed (ADR-026): a
// performance notice, never an order to resume a game that was paused.
import { test } from "node:test";
import assert from "node:assert/strict";
import { slowNotice } from "../packages/runtime/src/slowness.ts";

test("with a lower resolution still possible, the notice says so", () => {
  for (const slowMotion of [false, true])
    assert.match(slowNotice({ lowered: true, slowMotion }), /resolución menor/);
});

test("nothing left to lower: the game still goes on", () => {
  const message = slowNotice({ lowered: false, slowMotion: false });
  assert.match(message, /más lento/);
  assert.doesNotMatch(message, /resolución|[Rr]eanuda/);
});
