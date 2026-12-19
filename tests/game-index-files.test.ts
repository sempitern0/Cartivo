import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { parseGameIndex } from "../packages/storage/src/game-index.ts";

// The generated indices (tools/build-game-index.mjs), one per console.
const SYSTEMS = [
  "nes",
  "snes",
  "gb",
  "gbc",
  "gba",
  "nds",
  "sms",
  "gg",
  "md",
  "n64",
  "ps1",
  "ps2",
];
const BUDGET = 3 * 1024 * 1024;
const file = (id: string) =>
  readFileSync(
    new URL(`../apps/web/public/game-index/${id}.json`, import.meta.url),
  );

test("every console has a valid index from the pinned commit", () => {
  for (const id of SYSTEMS) {
    const index = parseGameIndex(JSON.parse(file(id).toString()), id);
    assert.ok(index, id);
    assert.equal(index.source, "ede7f0e", id);
    assert.ok(index.games.length > 500, `${id}: ${index.games.length}`);
  }
});

test("disc consoles can be looked up by serial", () => {
  for (const id of ["ps1", "ps2"]) {
    const index = parseGameIndex(JSON.parse(file(id).toString()), id)!;
    assert.ok(Object.keys(index.serial).length > 500, id);
  }
});

test("the indices fit the budget once compressed", () => {
  const total = SYSTEMS.reduce((n, id) => n + gzipSync(file(id)).length, 0);
  assert.ok(total <= BUDGET, `${(total / 1024 / 1024).toFixed(2)} MB`);
});
