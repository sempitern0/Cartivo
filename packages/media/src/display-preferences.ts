import type { AspectMode, ScaleMode } from "./display-scaler.ts";
import { screenLayouts, type ScreenLayout } from "./dual-screen.ts";
import {
  MAX_RENDER_SCALE,
  renderChoices,
  type RenderChoice,
} from "../../runtime/src/render-scale.ts";

/**
 * Presentation choices: they never touch timing, and only `resolution`
 * (consoles drawn by the GPU) changes what the core renders.
 */
export type DisplayPreferences = {
  scale: ScaleMode;
  aspect: AspectMode;
  /** Bilinear smoothing. Off by default to keep the original pixel look. */
  smooth: boolean;
  /** Rendering resolution of a console drawn by the GPU (ADR-023). */
  resolution: RenderChoice;
  /** How a console with two screens (DS) shows them. */
  screens: ScreenLayout;
} & PictureOptions;

/**
 * What a core that has them (PS1) draws: its own dithering and its internal
 * resolution. Optional improvements: the original look by default (ADR-026).
 */
export type PictureOptions = {
  /** The console's own dithering (on: as the original). */
  dithering: boolean;
  /** Internal resolution: 1 as the original, 2 for sharper 3D. */
  internalScale: 1 | 2;
};

export function isPictureOptions(value: unknown): value is PictureOptions {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.dithering === "boolean" &&
    (v.internalScale === 1 || v.internalScale === 2)
  );
}

/** The picture options of a set of preferences, as a core takes them. */
export const pictureOptions = ({
  dithering,
  internalScale,
}: PictureOptions): PictureOptions => ({ dithering, internalScale });

export const defaultDisplay: DisplayPreferences = {
  // Physical pixels, whole lines or a sharp full-height picture (ADR-026).
  scale: "auto",
  aspect: "corrected",
  smooth: false,
  resolution: "auto",
  screens: "stacked",
  dithering: true,
  internalScale: 1,
};

const scales: readonly ScaleMode[] = [
  "auto",
  "fit",
  "integer",
  "corrected-integer",
];
const aspects: readonly AspectMode[] = ["corrected", "native"];

export function parseDisplay(value: unknown): DisplayPreferences | undefined {
  if (!value || typeof value !== "object") return;
  const v = value as Record<string, unknown>;
  if (v.v !== 1) return;
  if (!scales.includes(v.scale as ScaleMode)) return;
  if (!aspects.includes(v.aspect as AspectMode)) return;
  if (typeof v.smooth !== "boolean") return;
  // Added later: preferences saved before it mean «auto».
  const resolution = v.resolution ?? "auto";
  if (!renderChoices.includes(resolution as RenderChoice)) return;
  const screens = v.screens ?? defaultDisplay.screens;
  if (!screenLayouts.includes(screens as ScreenLayout)) return;
  // Added later too: the original picture.
  const picture = {
    dithering: v.dithering ?? defaultDisplay.dithering,
    internalScale: v.internalScale ?? defaultDisplay.internalScale,
  };
  if (!isPictureOptions(picture)) return;
  return {
    ...picture,
    scale: v.scale as ScaleMode,
    aspect: v.aspect as AspectMode,
    smooth: v.smooth,
    resolution: resolution as RenderChoice,
    screens: screens as ScreenLayout,
  };
}

export const displayKey = (system: string) => `cartivo:display:${system}:v1`;

type Store = Pick<Storage, "getItem" | "setItem">;

export function readDisplay(system: string, store?: Store): DisplayPreferences {
  try {
    const raw = (store ?? localStorage).getItem(displayKey(system));
    return parseDisplay(JSON.parse(raw ?? "null")) ?? { ...defaultDisplay };
  } catch {
    return { ...defaultDisplay };
  }
}

/** Returns false when storage is unavailable; the choice still applies now. */
export function writeDisplay(
  system: string,
  prefs: DisplayPreferences,
  store?: Store,
): boolean {
  try {
    (store ?? localStorage).setItem(
      displayKey(system),
      JSON.stringify({ v: 1, ...prefs }),
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * The highest resolution this device held at full speed for a system: set
 * when «auto» proved too much, so the next game opens lower.
 */
// v2: ceilings noted before hiccups stopped counting (ADR-023) are dropped.
const ceilingKey = (system: string) => `cartivo:render-ceiling:${system}:v2`;

export function readRenderCeiling(
  system: string,
  store?: Store,
  first = MAX_RENDER_SCALE,
): number {
  try {
    const stored = (store ?? localStorage).getItem(ceilingKey(system));
    const value = Number(stored);
    return stored !== null &&
      Number.isInteger(value) &&
      value >= 1 &&
      value <= MAX_RENDER_SCALE
      ? value
      : first;
  } catch {
    return first;
  }
}

/**
 * A GPU that shares the CPU's memory and power (laptops, handhelds, phones):
 * WebGL's renderer string names it (Iris, UHD, Radeon(TM) Graphics, Mali…).
 */
export function integratedGpu(renderer: string | undefined): boolean {
  if (!renderer) return false;
  return (
    /\b(Intel|Iris|UHD|HD Graphics|Mali|Adreno|PowerVR|Apple)\b|Radeon\(TM\) Graphics|Radeon Vega/i.test(
      renderer,
    ) && !/\bArc\b/i.test(renderer)
  );
}

/**
 * Where «auto» starts on a device that has not proved anything yet (ADR-026):
 * PS2 on an integrated GPU at its own resolution, since drawing more costs
 * the speed the game needs; everything else as high as the screen asks.
 */
export function firstRenderCeiling(
  system: string,
  renderer: string | undefined,
): number {
  return system === "ps2" && integratedGpu(renderer) ? 1 : MAX_RENDER_SCALE;
}

export function writeRenderCeiling(
  system: string,
  ceiling: number,
  store?: Store,
) {
  try {
    (store ?? localStorage).setItem(ceilingKey(system), String(ceiling));
  } catch {
    // Not remembered: the same adjustment happens again next time.
  }
}
