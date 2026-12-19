import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaultDisplay,
  parseDisplay,
  readDisplay,
  readRenderCeiling,
  writeRenderCeiling,
  writeDisplay,
  displayKey,
} from "../packages/media/src/display-preferences.ts";

class Memory {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

test("display preferences round-trip per system", () => {
  const store = new Memory();
  const prefs = {
    scale: "integer",
    aspect: "native",
    smooth: true,
    resolution: 2,
    screens: "side",
    dithering: true,
    internalScale: 1,
  } as const;
  assert.equal(writeDisplay("nes", prefs, store), true);
  assert.deepEqual(readDisplay("nes", store), prefs);
  assert.deepEqual(readDisplay("snes", store), defaultDisplay);
});

test("invalid or foreign values fall back to the original look", () => {
  assert.equal(
    parseDisplay({ v: 1, scale: "huge", aspect: "native", smooth: false }),
    undefined,
  );
  assert.equal(
    parseDisplay({ v: 2, scale: "fit", aspect: "native", smooth: false }),
    undefined,
  );
  assert.equal(
    parseDisplay({ v: 1, scale: "fit", aspect: "native", smooth: "yes" }),
    undefined,
  );
  const store = new Memory();
  store.setItem(displayKey("nes"), "{not json");
  assert.deepEqual(readDisplay("nes", store), defaultDisplay);
  assert.equal(defaultDisplay.smooth, false);
});

test("unavailable storage does not throw", () => {
  const broken = {
    getItem(): string | null {
      throw Error("blocked");
    },
    setItem() {
      throw Error("blocked");
    },
  };
  assert.deepEqual(readDisplay("nes", broken), defaultDisplay);
  assert.equal(writeDisplay("nes", defaultDisplay, broken), false);
});

test("preferences saved before the resolution existed mean automatic", () => {
  assert.deepEqual(
    parseDisplay({ v: 1, scale: "fit", aspect: "corrected", smooth: false }),
    { ...defaultDisplay, scale: "fit" },
  );
  assert.equal(
    parseDisplay({ ...defaultDisplay, v: 1, resolution: 5 }),
    undefined,
  );
});

test("the resolution ceiling of a system is remembered", () => {
  const store = new Memory();
  assert.equal(readRenderCeiling("ps2", store), 4);
  writeRenderCeiling("ps2", 2, store);
  assert.equal(readRenderCeiling("ps2", store), 2);
  assert.equal(readRenderCeiling("n64", store), 4);
  store.setItem("cartivo:render-ceiling:n64:v2", "9");
  assert.equal(readRenderCeiling("n64", store), 4, "an invalid value");
});

test("on an integrated GPU, PS2 starts at its own resolution until the device proves more", async () => {
  const { firstRenderCeiling, integratedGpu, readRenderCeiling } = await import(
    "../packages/media/src/display-preferences.ts"
  );
  assert.equal(
    integratedGpu("ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)"),
    true,
  );
  assert.equal(integratedGpu("ANGLE (Intel, Intel(R) UHD Graphics 620)"), true);
  assert.equal(
    integratedGpu("ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11)"),
    true,
  );
  assert.equal(integratedGpu("Mali-G78"), true);
  assert.equal(integratedGpu("ANGLE (NVIDIA, NVIDIA GeForce RTX 3060)"), false);
  assert.equal(integratedGpu("ANGLE (AMD, AMD Radeon RX 6700 XT)"), false);
  assert.equal(integratedGpu(undefined), false);
  assert.equal(firstRenderCeiling("ps2", "Intel(R) Iris(R) Xe Graphics"), 1);
  assert.equal(firstRenderCeiling("ps2", "NVIDIA GeForce RTX 3060"), 4);
  assert.equal(firstRenderCeiling("n64", "Intel(R) Iris(R) Xe Graphics"), 4);
  const empty = { getItem: () => null, setItem() {} };
  assert.equal(readRenderCeiling("ps2", empty, 1), 1);
  const learned = { getItem: () => "2", setItem() {} };
  assert.equal(readRenderCeiling("ps2", learned, 1), 2);
});

test("«Automático» is the default scale and is remembered", () => {
  assert.equal(defaultDisplay.scale, "auto");
  assert.equal(
    parseDisplay({ ...defaultDisplay, v: 1, scale: "auto" })?.scale,
    "auto",
  );
  // A choice saved before it existed is kept as it was.
  assert.equal(
    parseDisplay({ ...defaultDisplay, v: 1, scale: "fit" })?.scale,
    "fit",
  );
});

test("PS1 picture options: original dithering on, ×2 off, and saved ones kept", () => {
  assert.equal(defaultDisplay.dithering, true);
  assert.equal(defaultDisplay.internalScale, 1);
  const store = new Memory();
  // Saved before the options existed: the original look.
  store.setItem(
    displayKey("ps1"),
    JSON.stringify({ v: 1, scale: "auto", aspect: "corrected", smooth: false }),
  );
  assert.deepEqual(readDisplay("ps1", store), defaultDisplay);
  const sharp = {
    ...defaultDisplay,
    dithering: false,
    internalScale: 2,
  } as const;
  writeDisplay("ps1", sharp, store);
  assert.deepEqual(readDisplay("ps1", store), sharp);
  for (const bad of [{ dithering: "no" }, { internalScale: 3 }])
    assert.equal(parseDisplay({ v: 1, ...defaultDisplay, ...bad }), undefined);
});
