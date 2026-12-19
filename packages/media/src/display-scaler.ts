/**
 * Presentation geometry. Never changes the emulator's framebuffer or timing.
 * Sizes are CSS pixels; HiDPI rendering is the browser's responsibility.
 */
/**
 * «auto» (the default, ADR-026): laid out in physical pixels; whole lines
 * when they fill nearly the whole height, else the whole height with a sharp
 * image (see presentation()).
 */
export type ScaleMode = "auto" | "fit" | "integer" | "corrected-integer";
export type AspectMode = "corrected" | "native";
export type VideoDescriptor = {
  sourceWidth: number;
  sourceHeight: number;
  /**
   * The picture's aspect on its screen. With `lineWidth` it is the usual
   * mode's only: read the aspect with pictureAspect(), which follows the
   * mode.
   */
  displayAspect: number;
  /**
   * Consoles drawn for a TV whose pixels are not square: how wide one line
   * is in square pixels, the same for every mode of the console. The aspect
   * is that width over the mode's lines (pictureAspect()).
   */
  lineWidth?: number;
  pixelArt: boolean;
  /**
   * The video mode changes the picture's size (frames carry it): the source
   * size is the usual one, the core module's `video` the largest.
   */
  dynamicResolution: boolean;
};
/**
 * One NTSC line of the NES, SNES, Master System and Mega Drive in square
 * pixels: they draw 256 pixels at 5.37 MHz, 8:7 each on a TV (nesdev wiki
 * «Overscan»: 240/280 × 4/3), and the Mega Drive's 320 at 6.71 MHz are 32:35
 * each, the same width (libretro «Correct geometry», Pin Eight dot clocks).
 * PAL machines draw wider pixels (about 1.386 for the NES); games are shown
 * at the NTSC width.
 */
export const NTSC_LINE = (256 * 8) / 7;

/**
 * The picture's aspect: a console with `lineWidth` spans it over its lines
 * (each counted once when the picture is interlaced, 400 lines or more);
 * the others keep their `displayAspect`.
 */
export function pictureAspect(video: VideoDescriptor): number {
  if (!video.lineWidth) return video.displayAspect;
  const lines =
    video.sourceHeight >= 400 ? video.sourceHeight / 2 : video.sourceHeight;
  return video.lineWidth / lines;
}

export type DisplayLayout = {
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  actualMode: ScaleMode;
  fallback: boolean;
};

export const NES_VIDEO: VideoDescriptor = {
  sourceWidth: 256,
  sourceHeight: 240,
  displayAspect: NTSC_LINE / 240,
  lineWidth: NTSC_LINE,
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

/** Master System: 256×192 (224 or 240 lines in extended modes), at 4:3. */
export const SMS_VIDEO: VideoDescriptor = {
  sourceWidth: 256,
  sourceHeight: 192,
  displayAspect: NTSC_LINE / 192,
  lineWidth: NTSC_LINE,
  pixelArt: true,
  dynamicResolution: true,
};

/** Game Gear: a 160×144 window on a 4:3 LCD (pixels 6:5); cartridges in
 * Master System mode squeeze their 256×192 into that same LCD. */
export const GG_VIDEO: VideoDescriptor = {
  sourceWidth: 160,
  sourceHeight: 144,
  displayAspect: 4 / 3,
  pixelArt: true,
  dynamicResolution: true,
};

/** Mega Drive: 320×224 (H40); H32 is 256 wide and PAL V30 240 lines. Every
 * mode is shown at 4:3, as a TV did; frames carry their size. */
export const MD_VIDEO: VideoDescriptor = {
  sourceWidth: 320,
  sourceHeight: 224,
  displayAspect: NTSC_LINE / 224,
  lineWidth: NTSC_LINE,
  pixelArt: true,
  dynamicResolution: true,
};

/** SNES: 256×224; hi-res is 512 wide, PAL overscan 239 lines, interlace
 * doubles them. Every mode is shown at 4:3; frames carry their size. */
export const SNES_VIDEO: VideoDescriptor = {
  sourceWidth: 256,
  sourceHeight: 224,
  displayAspect: NTSC_LINE / 224,
  lineWidth: NTSC_LINE,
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

/** Game Boy Advance: square pixels, 3:2. */
export const GBA_VIDEO: VideoDescriptor = {
  sourceWidth: 240,
  sourceHeight: 160,
  displayAspect: 3 / 2,
  pixelArt: true,
  dynamicResolution: false,
};

/** Nintendo DS: two screens of 256 × 192 square pixels, the top one over
 * the bottom one; the page lays them out (dual-screen.ts). */
export const NDS_VIDEO: VideoDescriptor = {
  sourceWidth: 256,
  sourceHeight: 384,
  displayAspect: 2 / 3,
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
  const dar = aspect === "native" ? sw / sh : pictureAspect(video);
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
  } else if (mode === "corrected-integer") {
    // Whole lines, and for each pixel the whole number of columns nearest
    // to its shape on its screen (NES at ×4: 5 columns, 8:7 rounded): every
    // pixel the same size. The mode is that shape, whatever `aspect` says.
    const pixel = (pictureAspect(video) * sh) / sw;
    for (let lines = Math.floor(H / sh); lines >= 1; lines--) {
      const columns = Math.max(1, Math.round(lines * pixel));
      if (sw * columns <= W) {
        width = sw * columns;
        height = sh * lines;
        actualMode = "corrected-integer";
        break;
      }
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
    // «auto» lays out its own picture (presentation()); never a fallback.
    fallback: mode !== "auto" && mode !== actualMode,
  };
}

/** How the picture is drawn: its layout plus the canvas's drawing buffer. */
export type Presentation = DisplayLayout & {
  /** Size of the canvas's drawing buffer: the source, or a whole multiple. */
  backingWidth: number;
  backingHeight: number;
  /**
   * The buffer is larger than the picture on screen and the browser takes
   * it down smoothly («sharp bilinear»): pixels stay even and crisp at any
   * size. False when every source pixel is a whole number of screen pixels.
   */
  sharp: boolean;
};

/** Whole lines are kept when they fill at least this share of the height. */
export const WHOLE_LINES_FILL = 0.92;
/** Largest side of the drawing buffer, in pixels. */
export const MAX_BACKING = 4096;

/**
 * The picture for a container of W × H CSS pixels on a screen with `dpr`
 * physical pixels per CSS pixel. «auto» on pixel art:
 * - lays the picture out in physical pixels, so a laptop at 125 % or 150 %
 *   gets even pixels too;
 * - keeps whole lines (a whole vertical factor) when they fill at least
 *   WHOLE_LINES_FILL of the height: perfect pixels, slim borders;
 * - otherwise fills the height, the immersive choice, and draws the source
 *   at the next whole multiple with hard pixels for the browser to take
 *   down smoothly: no uneven columns, no blur.
 * Other modes, smooth pictures and polygon consoles keep the source canvas.
 */
export function presentation(
  containerWidth: number,
  containerHeight: number,
  video: VideoDescriptor,
  mode: ScaleMode = "auto",
  aspect: AspectMode = "corrected",
  { dpr = 1, smooth = false }: { dpr?: number; smooth?: boolean } = {},
): Presentation {
  const source = {
    backingWidth: video.sourceWidth,
    backingHeight: video.sourceHeight,
    sharp: false,
  };
  const ratio = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  if (mode !== "auto" || smooth || !video.pixelArt)
    return {
      ...displayLayout(containerWidth, containerHeight, video, mode, aspect),
      ...source,
    };
  // The fitted picture, in physical pixels.
  const fit = displayLayout(
    containerWidth * ratio,
    containerHeight * ratio,
    video,
    "fit",
    aspect,
  );
  if (!fit.width || !fit.height)
    return { ...fit, actualMode: "auto", fallback: false, ...source };
  const sw = video.sourceWidth;
  const sh = video.sourceHeight;
  const dar = fit.width / fit.height;
  let width = fit.width;
  let height = fit.height;
  const lines = Math.floor(fit.height / sh);
  if (lines >= 1 && (lines * sh) / fit.height >= WHOLE_LINES_FILL) {
    height = lines * sh;
    width = Math.min(fit.width, Math.round(height * dar));
  }
  const factor = (shown: number, size: number) =>
    Math.max(
      1,
      Math.min(Math.ceil(shown / size), Math.floor(MAX_BACKING / size)),
    );
  const kx = factor(width, sw);
  const ky = factor(height, sh);
  const W = Math.floor(containerWidth * ratio);
  const H = Math.floor(containerHeight * ratio);
  return {
    width: width / ratio,
    height: height / ratio,
    offsetX: Math.floor((W - width) / 2) / ratio,
    offsetY: Math.floor((H - height) / 2) / ratio,
    actualMode: "auto",
    fallback: false,
    backingWidth: sw * kx,
    backingHeight: sh * ky,
    sharp: sw * kx !== width || sh * ky !== height,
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
