// What the player says and does when the device cannot keep the speed
// (ADR-026): a lower resolution is a performance notice, not an error.
import { test } from "node:test";
import assert from "node:assert/strict";
import { whenTooSlow } from "../packages/runtime/src/slowness.ts";

test("with a lower resolution still possible, play goes on with a notice", () => {
  const verdict = whenTooSlow({
    lowered: true,
    slowMotion: false,
    loweredBefore: false,
  });
  assert.equal(verdict.pause, false);
  assert.equal(verdict.tone, "notice");
  assert.match(verdict.message, /resolución/);
  assert.doesNotMatch(verdict.message, /Reanuda/);
});

test("PS2 in slow motion lowering its resolution: a notice too", () => {
  const verdict = whenTooSlow({
    lowered: true,
    slowMotion: true,
    loweredBefore: false,
  });
  assert.equal(verdict.pause, false);
  assert.equal(verdict.tone, "notice");
});

test("nothing left to lower: the game pauses and says why", () => {
  const verdict = whenTooSlow({
    lowered: false,
    slowMotion: false,
    loweredBefore: false,
  });
  assert.equal(verdict.pause, true);
  assert.equal(verdict.tone, "problem");
  assert.match(verdict.message, /no consigue mantener la velocidad/);
});

test("already lowered this session: it keeps playing, without repeating itself", () => {
  // The new resolution takes effect next session (the core sets it when it
  // starts), so the device stays slow until then: no pause, no new notice.
  const verdict = whenTooSlow({
    lowered: false,
    slowMotion: false,
    loweredBefore: true,
  });
  assert.equal(verdict.pause, false);
  assert.equal(verdict.message, "");
});
