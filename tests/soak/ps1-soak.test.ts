// Prueba de resistencia de PS1 (fase 1): una sesión larga de la demo propia
// sin que crezca la memoria ni se desajuste el audio. Fuera de `pnpm test`
// por su duración: `pnpm test:soak` (CARTIVO_SOAK_MINUTES, 10 por defecto).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PcsxRearmedAdapter,
  preparePcsx,
  providePcsxBinary,
} from "../../packages/adapters/src/pcsx-rearmed.ts";
import { DiscImage } from "../../packages/adapters/src/disc.ts";
import { ps1ControlDemo } from "../../packages/fixtures/src/ps1-control-demo.ts";
import { neutral } from "../../packages/input/src/nes-input.ts";

providePcsxBinary(
  readFileSync(
    new URL("../../cores/pcsx-rearmed/dist/pcsx-rearmed.wasm", import.meta.url),
  ),
);

const MINUTES = Number(process.env.CARTIVO_SOAK_MINUTES ?? 10);
const FPS = 60;
/** Audio the bridge resamples to, per second (mono). */
const RATE = 48000;

test(`PS1 holds ${MINUTES} min of play: memory flat, audio in step`, async () => {
  await preparePcsx();
  const exe = ps1ControlDemo();
  const part = { name: "demo.exe", blob: new Blob([exe as BlobPart]) };
  const core = new PcsxRearmedAdapter(
    new DiscImage([part], part, (_, start, end) => exe.slice(start, end)),
  );
  const frames = MINUTES * 60 * FPS;
  const memory = () => process.memoryUsage().arrayBuffers;
  let samples = 0;
  let warm = 0;
  for (let frame = 0; frame < frames; frame += 3) {
    // The player presses something now and then, as in a real session.
    core.input(frame % 600 < 30 ? { ...neutral(), a: true } : neutral());
    const out = core.advance(3);
    samples += out.audio?.length ?? 0;
    if (frame === 60 * FPS) warm = memory(); // after a minute
  }
  const grown = memory() - warm;
  // Garbage between collections is fine; a leak per frame is not (a frame
  // of pixels is 300 KiB: 1 KiB a frame over the session is ~35 MiB).
  assert.ok(
    grown < 32 * 1024 * 1024,
    `memoria +${(grown / 2 ** 20).toFixed(1)} MiB`,
  );
  // Within 1 % of the samples real time asks for at the game's own rate.
  const rate = core.frameRate ?? FPS;
  const expected = (frames / rate) * RATE;
  assert.ok(
    Math.abs(samples - expected) / expected < 0.01,
    `audio ${samples} muestras, esperado ~${Math.round(expected)}`,
  );
  core.dispose();
});
