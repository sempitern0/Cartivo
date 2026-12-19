import { test } from "node:test";
import assert from "node:assert/strict";
import {
  displayLayout,
  GB_VIDEO,
  GG_VIDEO,
  MD_VIDEO,
  NES_VIDEO,
  pictureAspect,
  SMS_VIDEO,
  SNES_VIDEO,
  type VideoDescriptor,
} from "../packages/media/src/display-scaler.ts";

// NES, SNES, Master System and Mega Drive H32 draw at 5.37 MHz: 8:7 pixels
// on an NTSC TV; Mega Drive H40 at 6.71 MHz: 32:35 pixels. Every mode spans
// the same 256 × 8/7 square pixels a line (nesdev wiki «Overscan»).
const LINE = (256 * 8) / 7;
const mode = (
  video: VideoDescriptor,
  sourceWidth: number,
  sourceHeight: number,
) => ({
  ...video,
  sourceWidth,
  sourceHeight,
});
const close = (actual: number, expected: number, what: string) =>
  assert.ok(
    Math.abs(actual - expected) < 1e-9,
    `${what}: ${actual} ≠ ${expected}`,
  );

test("8:7 pixels: the picture is 256 × 8/7 wide for every mode", () => {
  close(pictureAspect(NES_VIDEO), LINE / 240, "NES 256×240");
  close(pictureAspect(SNES_VIDEO), LINE / 224, "SNES 256×224");
  close(pictureAspect(mode(SNES_VIDEO, 512, 224)), LINE / 224, "SNES hi-res");
  close(pictureAspect(mode(SNES_VIDEO, 512, 448)), LINE / 224, "interlaced");
  close(pictureAspect(mode(SNES_VIDEO, 256, 239)), LINE / 239, "PAL overscan");
  close(pictureAspect(MD_VIDEO), LINE / 224, "MD H40: 320 × 32/35");
  close(pictureAspect(mode(MD_VIDEO, 256, 224)), LINE / 224, "MD H32");
  close(pictureAspect(mode(MD_VIDEO, 320, 240)), LINE / 240, "MD PAL V30");
  close(pictureAspect(SMS_VIDEO), LINE / 192, "SMS 256×192");
  close(pictureAspect(GB_VIDEO), 10 / 9, "square pixels keep their aspect");
  // The Game Gear's LCD is 4:3 whatever mode the cartridge runs in.
  close(pictureAspect(GG_VIDEO), 4 / 3, "GG 160×144");
  close(pictureAspect(mode(GG_VIDEO, 256, 192)), 4 / 3, "GG in SMS mode");
});

test("«Corregido» lays the NES out at 8:7, not 4:3", () => {
  const nes = displayLayout(1920, 1080, NES_VIDEO);
  assert.equal(nes.width, Math.floor(1080 * (LINE / 240)));
  // Whole CSS pixels: within one pixel of the exact aspect.
  assert.ok(Math.abs(nes.width / nes.height - LINE / 240) < 0.002, "NES");
  const sms = displayLayout(1920, 1080, SMS_VIDEO);
  assert.ok(Math.abs(sms.width / sms.height - LINE / 192) < 0.002, "SMS");
  // «Nativo» still shows square pixels.
  const native = displayLayout(1920, 1080, NES_VIDEO, "fit", "native");
  assert.equal(native.width, 1152);
});

test("«Entero corregido» is the nearest whole-number grid for each pixel", () => {
  // 4 lines per line, round(4 × 8/7) = 5 columns per pixel.
  const nes = displayLayout(1920, 1080, NES_VIDEO, "corrected-integer");
  assert.deepEqual(
    [nes.width, nes.height, nes.actualMode],
    [1280, 960, "corrected-integer"],
  );
  const sms = displayLayout(1920, 1080, SMS_VIDEO, "corrected-integer");
  assert.deepEqual(
    [sms.width, sms.height, sms.actualMode],
    [256 * 6, 192 * 5, "corrected-integer"],
  );
  const snes = displayLayout(1920, 1080, SNES_VIDEO, "corrected-integer");
  assert.deepEqual([snes.width, snes.height], [256 * 5, 224 * 4]);
  // Square pixels: the same as whole pixels.
  const gb = displayLayout(1920, 1080, GB_VIDEO, "corrected-integer");
  assert.deepEqual(
    [gb.width, gb.height, gb.actualMode],
    [160 * 7, 144 * 7, "corrected-integer"],
  );
});

test("«Entero corregido» keeps the pixel's shape whatever the aspect choice", () => {
  const native = displayLayout(
    1920,
    1080,
    NES_VIDEO,
    "corrected-integer",
    "native",
  );
  assert.deepEqual(
    [native.width, native.height, native.actualMode],
    [1280, 960, "corrected-integer"],
  );
});
