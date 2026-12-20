import { test } from "node:test";
import assert from "node:assert/strict";
import { matchBytes } from "../packages/storage/src/match-bytes.ts";
import { smd } from "../packages/fixtures/src/md-control-demo.ts";

const bytes = (...values: number[]) => Uint8Array.from(values);

test("NES: the iNES header goes, as No-Intro hashes the headerless dump", () => {
  const header = bytes(
    0x4e,
    0x45,
    0x53,
    0x1a,
    1,
    1,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
  );
  const prg = Uint8Array.from({ length: 32 }, (_, i) => i);
  const rom = new Uint8Array([...header, ...prg]);
  assert.deepEqual(matchBytes("nes", rom), prg);
  assert.deepEqual(matchBytes("nes", prg), prg, "no header, unchanged");
});

test("SNES: a 512-byte copier header goes; a clean dump stays", () => {
  const clean = new Uint8Array(2048).fill(7);
  const copier = new Uint8Array(512 + 2048);
  copier.set(clean, 512);
  assert.deepEqual(matchBytes("snes", copier), clean);
  assert.equal(matchBytes("snes", clean), clean);
});

test("N64: byte-swapped and little-endian dumps become big-endian", () => {
  const z64 = new Uint8Array(4096);
  z64.set([0x80, 0x37, 0x12, 0x40, 0xa1, 0xa2, 0xa3, 0xa4]);
  const v64 = z64.map((_, i) => z64[i ^ 1]);
  const n64 = z64.map((_, i) => z64[i ^ 3]);
  assert.deepEqual(matchBytes("n64", v64), z64);
  assert.deepEqual(matchBytes("n64", n64), z64);
  assert.equal(matchBytes("n64", z64), z64);
  const junk = new Uint8Array(4096).fill(1);
  assert.equal(matchBytes("n64", junk), junk, "unknown order: unchanged");
});

test("other consoles are hashed as they are", () => {
  const rom = new Uint8Array(1536).fill(3);
  for (const system of ["gb", "gbc", "gba", "sms", "md"])
    assert.equal(matchBytes(system, rom), rom);
});

test("Mega Drive: a .smd dump becomes the plain cartridge", () => {
  const plain = Uint8Array.from({ length: 0x8000 }, (_, i) => (i * 31) >> 3);
  assert.deepEqual(matchBytes("md", smd(plain)), plain);
  assert.equal(matchBytes("md", plain), plain);
});
