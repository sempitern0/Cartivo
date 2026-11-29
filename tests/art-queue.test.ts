import { test } from "node:test";
import assert from "node:assert/strict";
import {
  classify,
  due,
  MAX_ATTEMPTS,
  nextAttempt,
  readArtSetting,
  RETRY_DELAYS_MS,
  writeArtSetting,
} from "../packages/storage/src/art-queue.ts";
import type { GameInfo } from "../packages/storage/src/game-info.ts";

test("a download outcome becomes the image's state", () => {
  assert.equal(classify({ status: 200 }), "ok");
  assert.equal(classify({ status: 404 }), "missing");
  assert.equal(classify({ status: 500 }), "server");
  assert.equal(classify({ status: 403 }), "server");
  assert.equal(classify({ error: "network" }), "server");
  assert.equal(classify({ error: "timeout" }), "server");
  assert.equal(classify({ error: "quota" }), "storage");
  assert.equal(classify({ error: "offline" }), "offline");
  // Not a full disk (a locked file, a game removed meanwhile): try again later.
  assert.equal(classify({ error: "write" }), "pending");
});

test("failures wait longer each time and stop after five attempts", () => {
  const now = 1_000_000;
  RETRY_DELAYS_MS.forEach((delay, i) =>
    assert.equal(
      nextAttempt({ state: "server", attempts: i + 1 }, now),
      now + delay,
    ),
  );
  assert.equal(
    nextAttempt({ state: "server", attempts: MAX_ATTEMPTS }, now),
    undefined,
  );
  assert.equal(
    nextAttempt({ state: "storage", attempts: 1 }, now),
    now + RETRY_DELAYS_MS[0],
  );
  for (const state of ["ok", "missing"] as const)
    assert.equal(nextAttempt({ state, attempts: 1 }, now), undefined);
});

const info = (
  art: GameInfo["art"],
  status: GameInfo["status"] = "recognized",
): GameInfo => ({
  status,
  name: "Tetris (Japan)",
  fileName: "t.gb",
  index: "ede7f0e",
  art,
});

test("nothing is due offline, with downloads off, or for an unrecognised game", () => {
  const pending = info({});
  assert.deepEqual(due(pending, 0, false, true), []);
  assert.deepEqual(due(pending, 0, true, false), []);
  assert.deepEqual(due(info({}, "unknown"), 0, true, true), []);
  assert.deepEqual(due(pending, 0, true, true), ["boxart", "title", "snap"]);
});

test("an image that failed offline is due as soon as the connection is back", () => {
  const art = {
    boxart: { state: "offline" as const, attempts: 1, next: 99_999 },
    title: { state: "server" as const, attempts: 1, next: 99_999 },
    snap: { state: "ok" as const, attempts: 1 },
  };
  assert.deepEqual(due(info(art), 10, true, true), ["boxart"]);
  assert.deepEqual(due(info(art), 100_000, true, true), ["boxart", "title"]);
  const spent = {
    boxart: { state: "server" as const, attempts: MAX_ATTEMPTS },
  };
  assert.deepEqual(due(info(spent), 1e12, true, true), ["title", "snap"]);
});

test("downloading images is on unless the player turned it off", () => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  };
  assert.equal(readArtSetting(storage), true);
  writeArtSetting(false, storage);
  assert.equal(readArtSetting(storage), false);
  writeArtSetting(true, storage);
  assert.equal(readArtSetting(storage), true);
  assert.equal(
    readArtSetting({
      getItem: () => {
        throw Error("blocked");
      },
    }),
    true,
  );
});
