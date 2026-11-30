// «Copiar informe» (PS2 performance work, ADR-026): one plain-text report
// per session, so two runs on the same device can be compared and the
// owner can pass the numbers on. Nothing leaves the device unless copied.
import type { CoreTiming } from "../../../packages/media/src/frame-metrics.ts";

/** Which side the Worker waited on longer: the console's thread or the GS. */
export function bottleneck(
  timing: CoreTiming | undefined,
): "console" | "gpu" | undefined {
  if (!timing) return undefined;
  return timing.waitMs >= timing.gsMs ? "console" : "gpu";
}

export type ReportInput = {
  game: string;
  system: string;
  /** Speed against the original (1 = 100 %). */
  speed: number;
  scale?: number;
  fps: number;
  meanMs: number;
  p95Ms: number;
  timing?: CoreTiming & { frames: number };
  renderer?: string;
  threads?: number;
  memoryGb?: number;
  userAgent: string;
  /** The core that ran the game (systems.ts cores). */
  core?: string;
};

const ms = (value: number) => `${value.toFixed(1)} ms/fotograma`;

export function performanceReport(r: ReportInput): string {
  const side = bottleneck(r.timing);
  return [
    "Cartivo · informe de rendimiento",
    `Juego: ${r.game} (${r.system})`,
    `Velocidad: ${Math.round(r.speed * 100)} %`,
    ...(r.scale ? [`Resolución: ×${r.scale}`] : []),
    `Fotogramas emulados: ${r.fps.toFixed(1)}/s`,
    `Worker, ida y vuelta: media ${r.meanMs.toFixed(1)} ms, p95 ${r.p95Ms.toFixed(1)} ms`,
    ...(r.core ? [`Núcleo: ${r.core}`] : []),
    ...(r.timing
      ? [
          `GS (GPU): ${ms(r.timing.gsMs)}`,
          `Esperando a la consola (CPU): ${ms(r.timing.waitMs)}`,
          `Cuello de botella: ${side === "console" ? "la consola (CPU)" : "el GS (GPU)"}`,
          `Muestras: ${r.timing.frames} fotogramas`,
        ]
      : []),
    ...(r.renderer ? [`GPU: ${r.renderer}`] : []),
    ...(r.threads ? [`Hilos de CPU: ${r.threads}`] : []),
    ...(r.memoryGb ? [`Memoria (aprox.): ${r.memoryGb} GB`] : []),
    `Navegador: ${r.userAgent}`,
  ].join("\n");
}
