<script lang="ts">
  // What the display options do, drawn as two small vector diagrams: where
  // the picture sits in this window (laid out by presentation(), so borders
  // and fallbacks are real) and a magnifier of a few source pixels, each as
  // wide as the browser will draw it. Uneven pixels and smoothing show there.
  import {
    presentation,
    pixelSpans,
    type AspectMode,
    type ScaleMode,
    type VideoDescriptor,
  } from "../../../packages/media/src/display-scaler.ts";

  let {
    video,
    scaleMode,
    aspectMode,
    smooth,
  }: {
    video: VideoDescriptor;
    scaleMode: ScaleMode;
    aspectMode: AspectMode;
    smooth: boolean;
  } = $props();

  let windowWidth = $state(1280);
  let windowHeight = $state(720);
  const modeLabel = {
    auto: "Automático",
    fit: "Ajustar",
    integer: "Píxel entero",
    "corrected-integer": "Entero corregido",
  };
  const uid = $props.id();
  const COLUMNS = 8;
  const ROWS = 5;

  let dpr = $state(globalThis.devicePixelRatio || 1);
  const layout = $derived(
    presentation(windowWidth, windowHeight, video, scaleMode, aspectMode, {
      dpr,
      smooth,
    }),
  );
  const factorX = $derived(layout.width / video.sourceWidth);
  const factorY = $derived(layout.height / video.sourceHeight);
  // A sharp picture keeps every pixel the same width (presentation()).
  const spans = (factor: number, count: number) =>
    layout.sharp
      ? Array<number>(count).fill(Math.max(1, Math.round(factor)))
      : pixelSpans(factor, count);
  const columns = $derived(spans(factorX, COLUMNS));
  const rows = $derived(spans(factorY, ROWS));
  const even = $derived(
    new Set(columns).size === 1 && new Set(rows).size === 1,
  );
  /** Cells of the magnifier: a diagonal band, where steps show. */
  const cells = $derived.by(() => {
    const out: { x: number; y: number; w: number; h: number; on: boolean }[] =
      [];
    let y = 0;
    rows.forEach((h, row) => {
      let x = 0;
      columns.forEach((w, column) => {
        const d = column - row;
        out.push({ x, y, w, h, on: d >= 1 && d <= 3 });
        x += w;
      });
      y += h;
    });
    return out;
  });
  const lensWidth = $derived(columns.reduce((a, b) => a + b, 0));
  const lensHeight = $derived(rows.reduce((a, b) => a + b, 0));
  const times = (f: number) =>
    `×${f.toLocaleString("es", { maximumFractionDigits: 2 })}`;
  const detail = $derived(
    `${modeLabel[layout.actualMode]} ${times(factorX)}` +
      (Math.abs(factorX - factorY) > 1e-6
        ? ` · ${times(factorY)} en vertical`
        : "") +
      (layout.sharp ? " · nítido" : ""),
  );
  const pixelArt = $derived(video.pixelArt);
</script>

<svelte:window
  bind:innerWidth={windowWidth}
  bind:innerHeight={windowHeight}
  bind:devicePixelRatio={dpr}
/>

<figure class="preview" data-testid="display-preview">
  <svg
    class="screen"
    viewBox={`0 0 ${windowWidth} ${windowHeight}`}
    aria-hidden="true"
  >
    <rect
      class="frame"
      x="0"
      y="0"
      width={windowWidth}
      height={windowHeight}
      rx={windowHeight * 0.05}
    />
    <rect
      class="image"
      x={layout.offsetX}
      y={layout.offsetY}
      width={layout.width}
      height={layout.height}
      rx={windowHeight * 0.015}
    />
  </svg>
  {#if pixelArt}
    <svg
      class="lens"
      viewBox={`0 0 ${lensWidth} ${lensHeight}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <defs>
        <filter id={`${uid}-smooth`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation={Math.max(factorX, 1) * 0.35} />
        </filter>
      </defs>
      <g
        filter={smooth ? `url(#${uid}-smooth)` : undefined}
        shape-rendering="crispEdges"
      >
        {#each cells as cell, index (index)}
          <rect
            class:on={cell.on}
            x={cell.x}
            y={cell.y}
            width={cell.w}
            height={cell.h}
          />
        {/each}
      </g>
    </svg>
  {/if}
  <figcaption>
    <span class="name">{detail}</span>
    {#if pixelArt}<span class="hint"
        >{smooth
          ? "Bordes suavizados"
          : even
            ? "Todos los píxeles miden igual"
            : "Unos píxeles salen más anchos que otros"}</span
      >{/if}
  </figcaption>
</figure>

<style>
  .preview {
    margin: 0 0 20px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-rows: auto auto;
    gap: 10px 16px;
    align-items: center;
    max-width: 520px;
  }
  svg {
    display: block;
    width: 100%;
    height: auto;
  }
  .screen {
    max-height: 120px;
  }
  .frame {
    fill: #0b0d13;
    stroke: #3a3f52;
    stroke-width: 1px;
    vector-effect: non-scaling-stroke;
  }
  .image {
    fill: color-mix(in srgb, var(--blue) 28%, #111218);
    stroke: var(--blue);
    stroke-width: 1.5px;
    vector-effect: non-scaling-stroke;
  }
  .lens {
    height: 120px;
    border-radius: 10px;
    background: #0b0d13;
  }
  .lens rect {
    fill: #1b2133;
  }
  .lens rect.on {
    fill: var(--blue);
  }
  figcaption {
    grid-column: 1 / -1;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    font-size: 13px;
  }
  .name {
    font-weight: 650;
  }
  .hint {
    color: var(--muted);
  }
  @media (max-width: 640px) {
    .preview {
      max-width: none;
    }
  }
</style>
