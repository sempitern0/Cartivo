<script lang="ts">
  import { onMount } from "svelte";
  import { presentation, type ScaleMode, type AspectMode, type VideoDescriptor } from "../../../packages/media/src/display-scaler.ts";
  let { video, label, scaleMode = "auto", aspectMode = "corrected", smooth = false, frames = 0, frame, screen = $bindable(), fallback = $bindable(false) }: {
    /** Framebuffer and display aspect of the running system. */
    video: VideoDescriptor; label: string;
    scaleMode?: ScaleMode; aspectMode?: AspectMode; smooth?: boolean; frames?: number; screen: HTMLCanvasElement | undefined;
    /** True when the chosen scale does not fit and "fit" is used instead. */
    fallback?: boolean;
    /**
     * The last frame of a core that sends pixels (none for one that draws on
     * the canvas itself, ADR-017): drawn into the canvas's buffer, again
     * whenever the buffer changes, also while paused.
     */
    frame?: ImageData;
  } = $props();
  let container: HTMLDivElement;
  let width = $state(0);
  let height = $state(0);
  // Physical pixels per CSS pixel: changes with the screen, the zoom and
  // full screen on another monitor.
  let dpr = $state(globalThis.devicePixelRatio || 1);
  let calculated = $derived(presentation(width, height, video, scaleMode, aspectMode, { dpr, smooth }));
  $effect(() => {
    fallback = width > 0 && calculated.fallback;
  });
  /** The frame at its own size, for drawing it into a larger buffer. */
  let scratch: OffscreenCanvas | undefined;
  // A new buffer (window, full screen, a mode) clears the canvas; the effect
  // runs once the canvas has its new size, and with every frame.
  $effect(() => {
    void calculated.backingWidth;
    void calculated.backingHeight;
    if (frame && screen) draw(screen, frame);
  });
  /**
   * As it is when the buffer has the frame's size; otherwise through a
   * canvas of its own, scaled with hard pixels into the buffer (a whole
   * multiple that the browser then takes down smoothly, «Automático»).
   */
  function draw(canvas: HTMLCanvasElement, image: ImageData) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Canvas 2D no disponible");
    const { width, height } = image;
    if (canvas.width === width && canvas.height === height) {
      ctx.putImageData(image, 0, 0);
      return;
    }
    // A new mode before the canvas has its buffer: the next run draws it.
    if (canvas.width % width || canvas.height % height) return;
    scratch ??= new OffscreenCanvas(width, height);
    if (scratch.width !== width || scratch.height !== height) {
      scratch.width = width;
      scratch.height = height;
    }
    scratch.getContext("2d")!.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(scratch, 0, 0, canvas.width, canvas.height);
  }
  onMount(() => {
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) { width = rect.width; height = rect.height; }
    });
    observer.observe(container);
    let query: MediaQueryList | undefined;
    const watch = () => {
      dpr = globalThis.devicePixelRatio || 1;
      query?.removeEventListener("change", watch);
      query = globalThis.matchMedia?.(`(resolution: ${dpr}dppx)`);
      query?.addEventListener("change", watch);
    };
    watch();
    return () => {
      observer.disconnect();
      query?.removeEventListener("change", watch);
    };
  });
</script>

<div class="stage" bind:this={container} data-testid="game-stage">
  <!-- svelte-ignore a11y_no_noninteractive_tabindex a11y_no_noninteractive_element_interactions -->
  <canvas bind:this={screen} width={calculated.backingWidth} height={calculated.backingHeight} tabindex="0"
    aria-label={`Pantalla del juego ${label}. Escape para pausar.`}
    data-frames={frames}
    data-source-width={video.sourceWidth}
    data-source-height={video.sourceHeight}
    style:width={calculated.width + "px"}
    style:height={calculated.height + "px"}
    data-actual-scale={calculated.actualMode}
    data-scale-fallback={String(calculated.fallback)}
    data-sharp={String(calculated.sharp)}
    class:smooth={smooth || !video.pixelArt}
    class:sharp={calculated.sharp}
  ></canvas>
</div>

<style>
.stage { position: relative; width: 100%; height: 100%; min-height: 0; min-width: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; background: #050507; }
canvas { display: block; max-width: 100%; max-height: 100%; flex: none; background: #000; image-rendering: pixelated; border: 0; }
canvas.smooth { image-rendering: auto; }
/* A whole multiple of the picture, taken down smoothly: even, crisp pixels. */
canvas.sharp { image-rendering: auto; }
/* The game itself shows that it has the input: no ring over the picture. */
canvas:focus, canvas:focus-visible { outline: none; }
</style>
