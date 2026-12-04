import { test } from "node:test";
import assert from "node:assert/strict";
import {
  readKeepAwake,
  ScreenWake,
  writeKeepAwake,
} from "../packages/media/src/screen-wake.ts";

/** A fake Screen Wake Lock API: one sentinel at a time, released on hide. */
function fakeLock() {
  const log: string[] = [];
  let held: { released: boolean } | undefined;
  return {
    log,
    held: () => !!held && !held.released,
    api: {
      async request(type: "screen") {
        log.push(`request ${type}`);
        const sentinel = {
          released: false,
          async release() {
            if (sentinel.released) return;
            sentinel.released = true;
            log.push("release");
          },
          addEventListener() {},
        };
        held = sentinel;
        return sentinel;
      },
    },
    /** The browser drops the lock when the page is hidden. */
    hide() {
      if (held) held.released = true;
    },
  };
}

test("the screen stays on only while a game runs", async () => {
  const lock = fakeLock();
  const wake = new ScreenWake(lock.api);
  await wake.set(true);
  assert.equal(lock.held(), true);
  await wake.set(true); // already held: no second request
  assert.deepEqual(lock.log, ["request screen"]);
  await wake.set(false); // paused, menu or game closed
  assert.equal(lock.held(), false);
  assert.deepEqual(lock.log, ["request screen", "release"]);
});

test("back to the page, the lock the browser dropped is taken again", async () => {
  const lock = fakeLock();
  const wake = new ScreenWake(lock.api);
  await wake.set(true);
  lock.hide();
  await wake.visible(); // visibilitychange back to visible
  assert.equal(lock.held(), true);
  assert.equal(lock.log.filter((l) => l === "request screen").length, 2);
  await wake.set(false);
  await wake.visible(); // not playing: nothing to take
  assert.equal(lock.held(), false);
});

test("without the API, or when the browser refuses, nothing breaks", async () => {
  const none = new ScreenWake(undefined);
  await none.set(true);
  assert.equal(none.supported, false);
  const refused = new ScreenWake({
    request: async () => {
      throw new DOMException("No permitido", "NotAllowedError");
    },
  });
  await refused.set(true); // no throw
  assert.equal(refused.supported, true);
});

test("on by default and remembered (ADR-026)", () => {
  const data = new Map<string, string>();
  const store = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
  assert.equal(readKeepAwake(store), true);
  assert.equal(writeKeepAwake(false, store), true);
  assert.equal(readKeepAwake(store), false);
  const broken = {
    getItem: () => {
      throw new Error("bloqueado");
    },
    setItem: () => {
      throw new Error("bloqueado");
    },
  };
  assert.equal(readKeepAwake(broken), true);
  assert.equal(writeKeepAwake(false, broken), false);
});

test("two requests at once take one lock, and pausing releases it", async () => {
  const sentinels: { released: boolean }[] = [];
  const wake = new ScreenWake({
    async request() {
      await new Promise((r) => setTimeout(r, 5));
      const sentinel = {
        released: false,
        async release() {
          sentinel.released = true;
        },
      };
      sentinels.push(sentinel);
      return sentinel;
    },
  });
  // The game starts while the page becomes visible again.
  await Promise.all([wake.set(true), wake.visible()]);
  assert.equal(sentinels.length, 1);
  await wake.set(false);
  assert.ok(sentinels.every((s) => s.released));
});
