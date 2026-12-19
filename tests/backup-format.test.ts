import { test } from "node:test";
import assert from "node:assert/strict";
import {
  backupBody,
  backupBytes,
  backupFormat,
  maxBackupFile,
} from "../packages/storage/src/formats.ts";

const CARD = 8 * 1024 * 1024;

test("PS2 copies carry the card as base64 without its trailing zeros", () => {
  assert.equal(backupFormat("ps2"), "cartivo-ps2-card-v1");
  const card = new Uint8Array(CARD);
  card.set([0x43, 0x4d, 0x43, 0x31, 1, 0, 0, 0, 0xff]);
  const body = backupBody("ps2", card);
  assert.deepEqual(Object.keys(body), ["data"]);
  const text = JSON.stringify(body);
  assert.ok(text.length < 100, `${text.length}`);
  assert.deepEqual(backupBytes("ps2", JSON.parse(text), CARD), card);
  // A full card still fits the file cap.
  const full = new Uint8Array(CARD).fill(7);
  assert.ok(
    JSON.stringify(backupBody("ps2", full)).length < maxBackupFile("ps2"),
  );
  assert.deepEqual(backupBytes("ps2", backupBody("ps2", full), CARD), full);
  assert.deepEqual(
    backupBytes("ps2", backupBody("ps2", new Uint8Array(CARD)), CARD),
    new Uint8Array(CARD),
  );
});

test("other systems keep their JSON byte arrays", () => {
  const sram = Uint8Array.from([0, 1, 255, 0]);
  assert.deepEqual(backupBody("gb", sram), { bytes: [0, 1, 255, 0] });
  assert.deepEqual(backupBytes("gb", { bytes: [0, 1, 255, 0] }, 4), sram);
  assert.equal(maxBackupFile("gb"), 2 << 20);
});

test("malformed copies are refused", () => {
  for (const body of [
    { bytes: [0, 1, 2] }, // wrong size
    { bytes: [0, 1, 2, 256] },
    { bytes: [0, 1, 2, 1.5] },
    { bytes: "0123" },
    {},
    null,
  ])
    assert.equal(backupBytes("gb", body, 4), undefined, JSON.stringify(body));
  for (const body of [
    { data: "!!!" },
    { data: 3 },
    { bytes: [1] },
    { data: btoa("x".repeat(9)) }, // longer than the card
  ])
    assert.equal(backupBytes("ps2", body, 8), undefined, JSON.stringify(body));
});

test("a DS cartridge's copy can be imported again, whatever its size", () => {
  // 0xFF, an erased chip, is the longest byte in the plain format.
  for (const size of [512 << 10, 8 << 20]) {
    const save = new Uint8Array(size).fill(255);
    const file = JSON.stringify(backupBody("nds", save));
    assert.ok(file.length < maxBackupFile("nds"), `${size}`);
    assert.deepEqual(backupBytes("nds", JSON.parse(file), size), save);
  }
});
