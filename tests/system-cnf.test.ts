import { test } from "node:test";
import assert from "node:assert/strict";
import { discSerial, type ReadAt } from "../packages/storage/src/system-cnf.ts";
import {
  ps1DiscDemo,
  ps1DiscIso,
} from "../packages/fixtures/src/ps1-disc-demo.ts";

/** A reader over bytes that counts what it reads. */
function reader(bytes: Uint8Array) {
  const stats = { bytes: 0 };
  const read: ReadAt = async (offset, count) => {
    stats.bytes += count;
    return bytes.slice(offset, offset + count);
  };
  return { read, stats, size: bytes.length };
}

test("a raw MODE2/2352 track gives the serial of BOOT", async () => {
  const { bin } = ps1DiscDemo(undefined, "cdrom:\\SCUS_941.63;1");
  const { read, size, stats } = reader(bin);
  assert.equal(await discSerial(read, size), "SCUS-94163");
  assert.ok(stats.bytes <= 64 * 1024, `${stats.bytes} bytes read`);
});

test("a 2048-byte image gives the same serial", async () => {
  const { read, size } = reader(ps1DiscIso(undefined, "cdrom:\\SCUS_941.63;1"));
  assert.equal(await discSerial(read, size), "SCUS-94163");
});

test("BOOT2 (PlayStation 2) wins", async () => {
  const { read, size } = reader(
    ps1DiscIso(undefined, "x", "cdrom0:\\SLUS_200.62;1"),
  );
  assert.equal(await discSerial(read, size), "SLUS-20062");
});

test("a program that is not a serial, or no volume, gives nothing", async () => {
  const demo = reader(ps1DiscIso());
  assert.equal(await discSerial(demo.read, demo.size), undefined);
  const noise = Uint8Array.from({ length: 100_000 }, (_, i) => (i * 97) & 255);
  const junk = reader(noise);
  assert.equal(await discSerial(junk.read, junk.size), undefined);
  const tiny = reader(new Uint8Array(10));
  assert.equal(await discSerial(tiny.read, tiny.size), undefined);
});
