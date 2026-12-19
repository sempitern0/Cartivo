// Display preferences of the running system (scale, aspect, smoothing and,
// for a core that has them, its picture options), remembered per system on
// this device.
import {
  defaultDisplay,
  readDisplay,
  writeDisplay,
  type DisplayPreferences,
} from "../../../packages/media/src/display-preferences.ts";
import type {
  AspectMode,
  ScaleMode,
} from "../../../packages/media/src/display-scaler.ts";
import type { ScreenLayout } from "../../../packages/media/src/dual-screen.ts";
import type { RenderChoice } from "../../../packages/runtime/src/render-scale.ts";
import type { SystemInfo } from "../../../packages/runtime/src/systems.ts";

export class DisplaySettings implements DisplayPreferences {
  scale = $state<ScaleMode>(defaultDisplay.scale);
  aspect = $state<AspectMode>(defaultDisplay.aspect);
  smooth = $state(defaultDisplay.smooth);
  resolution = $state<RenderChoice>(defaultDisplay.resolution);
  screens = $state<ScreenLayout>(defaultDisplay.screens);
  dithering = $state(defaultDisplay.dithering);
  internalScale = $state<1 | 2>(defaultDisplay.internalScale);
  /** Says whether the last change will be remembered. */
  note = $state("");
  #system: SystemInfo;

  constructor(system: SystemInfo) {
    this.#system = system;
    this.#assign(readDisplay(system.id));
  }

  #assign(prefs: DisplayPreferences) {
    this.scale = prefs.scale;
    this.aspect = prefs.aspect;
    this.smooth = prefs.smooth;
    this.resolution = prefs.resolution;
    this.screens = prefs.screens;
    this.dithering = prefs.dithering;
    this.internalScale = prefs.internalScale;
  }

  set(patch: Partial<DisplayPreferences>) {
    const next: DisplayPreferences = {
      scale: this.scale,
      aspect: this.aspect,
      smooth: this.smooth,
      resolution: this.resolution,
      screens: this.screens,
      dithering: this.dithering,
      internalScale: this.internalScale,
      ...patch,
    };
    this.#assign(next);
    this.note = writeDisplay(this.#system.id, next)
      ? `Se recordará para ${this.#system.name} en este dispositivo.`
      : "Aplicado solo en esta sesión: el navegador no permite guardarlo.";
  }
}
