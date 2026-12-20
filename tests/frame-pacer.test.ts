// The game loop's pacing: system rate, never faster to catch up, a single
// stall is absorbed, repeated stalls mean the device is too slow.
import { test } from "node:test";
import assert from "node:assert/strict";
import { FramePacer } from "../packages/media/src/frame-pacer.ts";

const frames = (step: ReturnType<FramePacer["step"]>) =>
  "frames" in step ? step.frames : "tooSlow";

test("frames follow the system rate, at most 3 per call", () => {
  const pacer = new FramePacer(60);
  pacer.start(0);
  let total = 0;
  for (let t = 1000 / 60; t <= 1000; t += 1000 / 60)
    total += frames(pacer.step(t)) as number;
  assert.ok(Math.abs(total - 60) <= 1, `${total} frames in one second`);
  assert.equal(frames(pacer.step(1000 + 100)), 3, "capped at 3");
});

test("one stall (a slow first frame) is dropped, not paused or rushed", () => {
  const pacer = new FramePacer(60);
  pacer.start(0);
  assert.equal(
    frames(pacer.step(400)),
    1,
    "24 frames owed: dropped, one frame",
  );
  assert.equal(frames(pacer.step(400 + 1000 / 60)), 1, "then the normal pace");
});

test("stalls that keep coming mean the device is too slow", () => {
  const pacer = new FramePacer(60);
  pacer.start(0);
  assert.equal(frames(pacer.step(300)), 1);
  assert.equal(frames(pacer.step(600)), 1);
  assert.equal(frames(pacer.step(900)), "tooSlow");
  // Stalls far apart do not add up; resuming clears the count.
  pacer.start(0);
  assert.equal(frames(pacer.step(300)), 1);
  assert.equal(frames(pacer.step(6000)), 1);
  assert.equal(frames(pacer.step(12000)), 1);
});

/** 60 frames of play at 60 Hz with a core that takes `costMs` a frame. */
function play(pacer: FramePacer, from: number, costMs: number) {
  let now = from;
  for (let i = 0; i < 60; i++) {
    const step = pacer.step((now += 1000 / 60));
    assert.ok("frames" in step);
    if (step.frames) pacer.worked(costMs * step.frames, step.frames);
  }
  return now;
}

test("a few hiccups with a quick core do not mean a slow device", () => {
  // N64 compiling shaders: the batch itself is slow, the rest take 7 ms.
  const pacer = new FramePacer(60);
  pacer.start(0);
  let now = play(pacer, 0, 7);
  for (let i = 0; i < 4; i++) {
    pacer.worked(600, 3);
    assert.equal(frames(pacer.step((now += 600))), 1, `hiccup ${i + 1}`);
    now = play(pacer, now, 7);
  }
  // The same hiccups with a core that cannot keep up do.
  const slow = new FramePacer(60);
  slow.start(0);
  now = play(slow, 0, 20);
  assert.equal(frames(slow.step((now += 600))), 1);
  assert.equal(frames(slow.step((now += 600))), 1);
  assert.equal(frames(slow.step((now += 600))), "tooSlow");
});

test("a page that stalls all the time is too slow, however quick the core", () => {
  // The GPU can be the slow one, and the core does not see it.
  const pacer = new FramePacer(60);
  pacer.start(0);
  let now = play(pacer, 0, 4);
  for (let i = 0; i < 5; i++) assert.equal(frames(pacer.step((now += 400))), 1);
  assert.equal(frames(pacer.step((now += 400))), "tooSlow");
});

test("slow motion never pauses and runs one frame per step while behind", () => {
  const pacer = new FramePacer(60, undefined, undefined, true);
  pacer.start(0);
  for (const now of [300, 600, 900, 1200])
    assert.equal(frames(pacer.step(now)), 1, "a stall, never tooSlow");
  // 100 ms owe six frames: one at a time while the last stall is recent…
  assert.equal(frames(pacer.step(1300)), 1);
  // …and in batches again once the device has kept up for a while.
  pacer.start(0);
  assert.equal(frames(pacer.step(50)), 3);
});

test("a game found too slow goes on in slow motion, told only once", () => {
  const pacer = new FramePacer(60);
  pacer.start(0);
  pacer.step(300);
  pacer.step(600);
  assert.equal(frames(pacer.step(900)), "tooSlow");
  pacer.slowDown(900);
  for (const now of [1200, 1500, 1800, 2100, 2400])
    assert.equal(frames(pacer.step(now)), 1);
});

test("slow motion is for a slow device, not for a slow screen", () => {
  // A display at 30 Hz (a browser saving energy) and one stall at the start:
  // a core that is quick keeps its speed, one that is slow does not.
  const run = (costMs: number) => {
    const pacer = new FramePacer(60, undefined, undefined, true);
    pacer.start(0);
    let now = 500;
    let frames = 0;
    for (let i = 0; i < 300; i++) {
      const step = pacer.step((now += 1000 / 30));
      assert.ok("frames" in step);
      if (step.frames) pacer.worked(costMs * step.frames, step.frames);
      frames += step.frames;
    }
    return frames / 10;
  };
  assert.ok(run(4) > 58, `${run(4)}`);
  assert.ok(run(30) < 35, `${run(30)}`);
});
