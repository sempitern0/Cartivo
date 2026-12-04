/**
 * Presentation geometry. Never changes the emulator's framebuffer or timing.
 * Sizes are CSS pixels; HiDPI rendering is the browser's responsibility.
 */
export type ScaleMode = "fit" | "integer" | "corrected-integer";
export type AspectMode = "corrected" | "native";
export type VideoDescriptor = {
  sourceWidth: number;
  sourceHeight: number;
  displayAspect: number;
  pixelArt: boolean;
  /**
   * The video mode changes the picture's size (frames carry it): the source
   * size is the usual one, the core module's `video` the largest.
   */
  dynamicResolution: boolean;
};
export type DisplayLayout = {
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  actualMode: "fit" | "integer" | "corrected-integer";
  fallback: boolean;
};

export const NES_VIDEO: VideoDescriptor = {
  sourceWidth: 256,
  sourceHeight: 240,
  displayAspect: 4 / 3,
  pixelArt: true,
  dynamicResolution: false,
};

/** Game Boy and Game Boy Color: square pixels, 10:9. */
export const GB_VIDEO: VideoDescriptor = {
  sourceWidth: 160,
  sourceHeight: 144,
  displayAspect: 10 / 9,
  pixelArt: true,
  dynamicResolution: false,
};

/** Game Boy Advance: square pixels, 3:2. */
/** Master System: 256×192 (224 or 240 lines in extended modes), at 4:3. */
export const SMS_VIDEO: VideoDescriptor = {
  sourceWidth: 256,
  sourceHeight: 192,
  displayAspect: 4 / 3,
  pixelArt: true,
  dynamicResolution: true,
};

/** Mega Drive: 320×224 (H40); H32 is 256 wide and PAL V30 240 lines. Every
 * mode is shown at 4:3, as a TV did; frames carry their size. */
export const MD_VIDEO: VideoDescriptor = {
  sourceWidth: 320,
  sourceHeight: 224,
  displayAspect: 4 / 3,
  pixelArt: true,
  dynamicResolution: true,
};

/** SNES: 256×224; hi-res is 512 wide, PAL overscan 239 lines, interlace
 * doubles them. Every mode is shown at 4:3; frames carry their size. */
export const SNES_VIDEO: VideoDescriptor = {
  sourceWidth: 256,
  sourceHeight: 224,
  displayAspect: 4 / 3,
  pixelArt: true,
  dynamicResolution: true,
};

/** PlayStation: every mode (256–640 wide, 240 or 480 lines, more in PAL) is
 * shown at 4:3; frames carry their size, starting with the usual 320 × 240. */
export const PS1_VIDEO: VideoDescriptor = {
  sourceWidth: 320,
  sourceHeight: 240,
  displayAspect: 4 / 3,
  pixelArt: true,
  dynamicResolution: true,
};

/** Nintendo 64: the core renders every game at 640 × 480 (4:3) with WebGL2;
 * polygons, not pixel art, so it is scaled smoothly. */
export const N64_VIDEO: VideoDescriptor = {
  sourceWidth: 640,
  sourceHeight: 480,
  displayAspect: 4 / 3,
  pixelArt: false,
  dynamicResolution: false,
};

/** PlayStation 2: the GS presents every video mode on a 640 × 448 surface
 * (4:3) with WebGL2 (ADR-022); a PAL game's 512 lines are scaled to it. */
export const PS2_VIDEO: VideoDescriptor = {
  sourceWidth: 640,
  sourceHeight: 448,
  displayAspect: 4 / 3,
  pixelArt: false,
  dynamicResolution: false,
};

export const GBA_VIDEO: VideoDescriptor = {
  sourceWidth: 240,
  sourceHeight: 160,
  displayAspect: 3 / 2,
  pixelArt: true,
  dynamicResolution: false,
};

export function displayLayout(
  containerWidth: number,
  containerHeight: number,
  video: VideoDescriptor,
  mode: ScaleMode = "fit",
  aspect: AspectMode = "corrected",
): DisplayLayout {
  const W = Math.max(
    0,
    Math.floor(Number.isFinite(containerWidth) ? containerWidth : 0),
  );
  const H = Math.max(
    0,
    Math.floor(Number.isFinite(containerHeight) ? containerHeight : 0),
  );
  const sw = video.sourceWidth;
  const sh = video.sourceHeight;
  if (
    !Number.isFinite(sw) ||
    !Number.isFinite(sh) ||
    sw <= 0 ||
    sh <= 0 ||
    !Number.isFinite(video.displayAspect) ||
    video.displayAspect <= 0 ||
    !W ||
    !H
  ) {
    return {
      width: 0,
      height: 0,
      offsetX: 0,
      offsetY: 0,
      actualMode: "fit",
      fallback: mode !== "fit",
    };
  }
  const dar = aspect === "native" ? sw / sh : video.displayAspect;
  let width = 0;
  let height = 0;
  let actualMode: DisplayLayout["actualMode"] = "fit";
  if (mode === "integer") {
    const factor = Math.floor(Math.min(W / sw, H / sh));
    if (factor >= 1) {
      width = sw * factor;
      height = sh * factor;
      actualMode = "integer";
    }
  } else if (
    mode === "corrected-integer" &&
    aspect === "corrected" &&
    sw === 256 &&
    sh === 240 &&
    Math.abs(dar - 4 / 3) < 1e-6
  ) {
    // Square output pixel grid with 5 horizontal and 4 vertical CSS pixels
    // per source pixel (and integer multiples thereof).
    const factor = Math.floor(Math.min(W / (sw * 5), H / (sh * 4)));
    if (factor >= 1) {
      width = sw * 5 * factor;
      height = sh * 4 * factor;
      actualMode = "corrected-integer";
    }
  }
  if (!width || !height) {
    // Constrain both dimensions, with no crop/stretch even below 1x.
    width = Math.min(W, Math.floor(H * dar));
    height = Math.min(H, Math.floor(width / dar));
    // Preserve fit in narrow viewports where flooring would collapse a dimension.
    if (!width || !height) {
      height = Math.min(H, Math.floor(W / dar));
      width = Math.min(W, Math.floor(height * dar));
    }
    actualMode = "fit";
  }
  return {
    width,
    height,
    offsetX: Math.floor((W - width) / 2),
    offsetY: Math.floor((H - height) / 2),
    actualMode,
    fallback: mode !== actualMode,
  };
}

/** Human label for a display aspect ratio («4:3», «10:9», «3:2»…). */
export function aspectLabel(aspect: number): string {
  for (const [w, h] of [
    [4, 3],
    [10, 9],
    [3, 2],
    [16, 9],
    [8, 7],
    [1, 1],
  ] as const)
    if (Math.abs(aspect - w / h) < 0.01) return `${w}:${h}`;
  return aspect.toFixed(2);
}

/**
 * Screen pixels taken by each of `count` source pixels at `factor`, as the
 * browser rounds them: all equal at an integer factor, uneven otherwise.
 * Never less than one. For the display preview (Ajustes › Pantalla).
 */
export function pixelSpans(factor: number, count: number): number[] {
  const edge = (i: number) => Math.round(i * factor);
  return Array.from({ length: count }, (_, i) =>
    Math.max(1, edge(i + 1) - edge(i)),
  );
}
