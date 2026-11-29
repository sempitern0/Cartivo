import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bottleneck,
  performanceReport,
} from "../apps/web/src/performance-report.ts";

test("the bottleneck is whichever the Worker spent longer on", () => {
  assert.equal(bottleneck({ gsMs: 3, waitMs: 12 }), "console");
  assert.equal(bottleneck({ gsMs: 12, waitMs: 3 }), "gpu");
  assert.equal(bottleneck(undefined), undefined);
});

test("the report has what is needed to compare two runs, one fact per line", () => {
  const text = performanceReport({
    game: "Silent Hill 2",
    system: "PlayStation 2",
    speed: 0.82,
    scale: 1,
    fps: 49.1,
    meanMs: 18.2,
    p95Ms: 31.4,
    timing: { gsMs: 4.25, waitMs: 13.5, frames: 240 },
    renderer: "ANGLE (Intel, Intel(R) Iris(R) Xe Graphics)",
    threads: 12,
    memoryGb: 8,
    userAgent: "Mozilla/5.0 Chrome/142",
    core: "play",
  });
  const lines = text.split("\n");
  assert.equal(lines[0], "Cartivo · informe de rendimiento");
  assert.ok(lines.includes("Juego: Silent Hill 2 (PlayStation 2)"));
  assert.ok(lines.includes("Velocidad: 82 %"));
  assert.ok(lines.includes("Resolución: ×1"));
  assert.ok(lines.includes("GS (GPU): 4.3 ms/fotograma"));
  assert.ok(lines.includes("Esperando a la consola (CPU): 13.5 ms/fotograma"));
  assert.ok(lines.includes("Cuello de botella: la consola (CPU)"));
  assert.ok(lines.includes("GPU: ANGLE (Intel, Intel(R) Iris(R) Xe Graphics)"));
  assert.ok(lines.includes("Núcleo: play"));
});
