<script lang="ts">
  import { onMount } from "svelte";
  import { presentation, type ScaleMode, type AspectMode, type VideoDescriptor } from "../../../packages/media/src/display-scaler.ts";
  let { video, label, scaleMode = "auto", aspectMode = "corrected", smooth = false, frames = 0, screen = $bindable(), fallback = $bindable(false), backing = $bindable("") }: {
    /** Framebuffer and display aspect of the running system. */
    video: VideoDescriptor; label: string;
    scaleMode?: ScaleMode; aspectMode?: AspectMode; smooth?: boolean; frames?: number; screen: HTMLCanvasElement | undefined;
    /** True when the chosen scale does not fit and "fit" is used instead. */
    fallback?: boolean;
    /**
     * The canvas's drawing buffer, «width×height»: the source, or a whole
     * multiple of it for the browser to take down smoothly (presentation()).
     * It changes with the window; the page then draws the frame again.
     */
    backing?: string;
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
  $effect(() => {
    backing = `${calculated.backingWidth}x${calculated.backingHeight}`;
  });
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
