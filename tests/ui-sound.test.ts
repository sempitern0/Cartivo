import { test } from "node:test";
import assert from "node:assert/strict";
import {
  readUiSound,
  UI_SOUND_KEY,
  UiSoundGate,
  writeUiSound,
} from "../packages/media/src/ui-sound-gate.ts";

const on = { enabled: true, gameRunning: false, device: "pad" as const };

test("no cue while a game runs or when switched off", () => {
  const gate = new UiSoundGate();
  assert.equal(gate.allow("select", 0, { ...on, gameRunning: true }), false);
  assert.equal(gate.allow("select", 0, { ...on, enabled: false }), false);
});

test("pointer use is silent except start and error", () => {
  const gate = new UiSoundGate();
  const pointer = { ...on, device: "pointer" as const };
  assert.equal(gate.allow("select", 0, pointer), false);
  assert.equal(gate.allow("move", 0, pointer), false);
  assert.equal(gate.allow("start", 0, pointer), true);
  assert.equal(gate.allow("error", 0, pointer), true);
});

test("the keyboard sounds like the pad", () => {
  const gate = new UiSoundGate();
  assert.equal(gate.allow("move", 0, { ...on, device: "keyboard" }), true);
});

test("a held D-pad moves sound at most every 40 ms", () => {
  const gate = new UiSoundGate();
  assert.equal(gate.allow("move", 0, on), true);
  assert.equal(gate.allow("move", 20, on), false);
  assert.equal(gate.allow("move", 40, on), true);
  assert.equal(
    gate.allow("select", 41, on),
    true,
    "other cues are not throttled",
  );
});

test("interface sounds are on by default and remembered", () => {
  const data = new Map<string, string>();
  const store = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
  assert.equal(readUiSound(store), true);
  assert.equal(writeUiSound(false, store), true);
  assert.equal(data.get(UI_SOUND_KEY), "off");
  assert.equal(readUiSound(store), false);
  data.set(UI_SOUND_KEY, "raro");
  assert.equal(readUiSound(store), true);
});
