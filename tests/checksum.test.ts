import { test } from "node:test";
import assert from "node:assert/strict";
import { crc32, crc32Blob } from "../packages/storage/src/checksum.ts";

test("crc32 gives the standard check value", async () => {
  assert.equal(await crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});

test("crc32Blob reads in blocks and matches crc32", async () => {
  const data = Uint8Array.from(
    { length: 20 * 1024 * 1024 + 17 },
    (_, i) => (i * 31) & 255,
  );
  const blob = new Blob([data]);
  assert.equal(
    await crc32Blob(blob, undefined, 1024 * 1024),
    await crc32(data),
  );
});

test("crc32Blob stops when its signal aborts", async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    crc32Blob(new Blob([new Uint8Array(1024)]), controller.signal),
    { name: "AbortError" },
  );
});
