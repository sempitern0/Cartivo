<script lang="ts">
  // The display options of one console (scale, aspect, smoothing): in the
  // pause's Opciones and in Ajustes › Pantalla. Values and
  // persistence belong to the caller; this only shows them and reports.
  import type {
    DisplayPreferences,
    PictureOptions,
  } from "../../../packages/media/src/display-preferences.ts";
  import type {
    AspectMode,
    ScaleMode,
    VideoDescriptor,
  } from "../../../packages/media/src/display-scaler.ts";
  import {
    aspectLabel,
    pictureAspect,
  } from "../../../packages/media/src/display-scaler.ts";
  import {
    renderChoices,
    type RenderChoice,
  } from "../../../packages/runtime/src/render-scale.ts";
  import DisplayPreview from "./DisplayPreview.svelte";
  let {
    video,
    scaleMode,
    aspectMode,
    smooth,
    name = "display",
    resolution,
    autoScale = 1,
    picture,
    onchange,
  }: {
    video: VideoDescriptor;
    scaleMode: ScaleMode;
    aspectMode: AspectMode;
    smooth: boolean;
    /** Radio group names: unique when two sets share a page. */
    name?: string;
    /** Only for a console drawn by the GPU: its rendering resolution. */
    resolution?: RenderChoice;
    /** What «Automática» means on this device. */
    autoScale?: number;
    /** Only for a core whose picture can change (PS1): its options. */
    picture?: PictureOptions;
    onchange: (patch: Partial<DisplayPreferences>) => void;
  } = $props();
  // A TV console's pixels (8:7) name its look better than its picture's
  // aspect, which changes with the mode (pictureAspect()).
  const ratio = $derived(
    video.lineWidth ? "Píxel 8:7" : aspectLabel(video.displayAspect),
  );
  /** Square-pixel systems (Game Boy): corrected and native look the same. */
  const squarePixels = $derived(
    Math.abs(pictureAspect(video) - video.sourceWidth / video.sourceHeight) < 1e-6,
  );
  const scaleOptions = $derived<{ value: ScaleMode; label: string; hint: string }[]>([
    { value: "auto", label: "Automático", hint: "Píxeles iguales y nítidos; llena la pantalla" },
    { value: "fit", label: "Ajustar", hint: "Ocupa todo el espacio disponible" },
    { value: "integer", label: "Píxel entero", hint: "Píxeles idénticos; puede dejar bordes" },
    ...(squarePixels
      ? []
      : [{ value: "corrected-integer" as const, label: `${ratio} entero`, hint: "Proporción original con píxel entero" }]),
  ]);
  const aspectOptions = $derived<{ value: AspectMode; label: string; hint: string }[]>([
    { value: "corrected", label: `${ratio} original`, hint: "Como se veía en su pantalla" },
    { value: "native", label: "Píxeles cuadrados", hint: `Imagen original de ${video.sourceWidth} × ${video.sourceHeight}` },
  ]);
  const size = (scale: number) =>
    `${video.sourceWidth * scale} × ${video.sourceHeight * scale}`;
  const resolutionLabel = (choice: RenderChoice) =>
    choice === "auto"
      ? `Automática (${size(autoScale)})`
      : choice === 1
        ? `Original (${size(1)})`
        : `×${choice} (${size(choice)})`;
</script>

  <DisplayPreview {video} {scaleMode} {aspectMode} {smooth} />
  <fieldset>
    <legend>Escalado</legend>
    <div class="options" class:two={scaleOptions.length === 2}>
      {#each scaleOptions as option}<label
          class="option"
          class:checked={scaleMode === option.value}
        >
          <input
            type="radio"
            name={`${name}-scale`}
            value={option.value}
            checked={scaleMode === option.value}
            onchange={() => onchange({ scale: option.value })}
          />
          <svg class="diagram" viewBox="0 0 80 50" aria-hidden="true">
            <rect class="screen" x="1" y="1" width="78" height="48" rx="5" />
            {#if option.value === "auto"}<rect class="image" x="13" y="4" width="54" height="42" rx="2" /><path class="px" d="M13 18h54M13 32h54M31 4v42M49 4v42" />
            {:else if option.value === "fit"}<rect class="image" x="13" y="4" width="54" height="42" rx="2" />
            {:else if option.value === "integer"}<rect class="image" x="22" y="9" width="36" height="32" rx="2" /><path class="px" d="M22 17h36M22 25h36M22 33h36M31 9v32M40 9v32M49 9v32" />
            {:else}<rect class="image" x="19" y="9" width="42" height="32" rx="2" /><path class="px" d="M19 17h42M19 25h42M19 33h42M29.5 9v32M40 9v32M50.5 9v32" />{/if}
          </svg>
          <span class="name">{option.label}</span>
          <span class="hint">{option.hint}</span>
        </label>{/each}
    </div>
  </fieldset>
  {#if !squarePixels}<fieldset>
    <legend>Proporción</legend>
    <div class="options two">
      {#each aspectOptions as option}<label
          class="option"
          class:checked={aspectMode === option.value}
        >
          <input
            type="radio"
            name={`${name}-aspect`}
            value={option.value}
            checked={aspectMode === option.value}
            onchange={() => onchange({ aspect: option.value })}
          />
          <svg class="diagram" viewBox="0 0 80 50" aria-hidden="true">
            <rect class="screen" x="1" y="1" width="78" height="48" rx="5" />
            {#if option.value === "corrected"}<rect class="image" x="12" y="5" width="56" height="40" rx="2" />
            {:else}<rect class="image" x="17" y="5" width="46" height="40" rx="2" />{/if}
          </svg>
          <span class="name">{option.label}</span>
          <span class="hint">{option.hint}</span>
        </label>{/each}
    </div>
  </fieldset>{/if}
  {#if resolution !== undefined}<label class="resolution">
      <span class="name">Resolución 3D</span>
      <select
        value={String(resolution)}
        onchange={(e) => {
          const value = e.currentTarget.value;
          onchange({
            resolution:
              renderChoices.find((c) => String(c) === value) ?? "auto",
          });
        }}
      >
        {#each renderChoices as choice}<option value={String(choice)}
            >{resolutionLabel(choice)}</option
          >{/each}
      </select>
      <span class="hint"
        >Automática elige la que mejor llena tu pantalla y la baja si el
        equipo no mantiene la velocidad. Se aplica la próxima vez que abras
        el juego.</span
      >
    </label>{/if}
  {#if picture}<label class="switch">
      <input
        type="checkbox"
        role="switch"
        checked={picture.internalScale === 2}
        onchange={(e) =>
          onchange({ internalScale: e.currentTarget.checked ? 2 : 1 })}
      />
      <span class="track" aria-hidden="true"></span>
      <span>
        <span class="name">Resolución interna ×2</span>
        <span class="hint"
          >Dibuja el 3D al doble de resolución: polígonos y texturas más
          nítidos. Pide más al equipo; desactivado es la imagen original.</span
        >
      </span>
    </label>
    <label class="switch">
      <input
        type="checkbox"
        role="switch"
        checked={picture.dithering}
        onchange={(e) => onchange({ dithering: e.currentTarget.checked })}
      />
      <span class="track" aria-hidden="true"></span>
      <span>
        <span class="name">Tramado original</span>
        <span class="hint"
          >La trama de puntos con la que la consola mezclaba colores.
          Desactivado da degradados limpios.</span
        >
      </span>
    </label>{/if}
  <!-- Polygons are always scaled smoothly: the switch is for pixel art. -->
  {#if video.pixelArt}<label class="switch">
    <input
      type="checkbox"
      role="switch"
      checked={smooth}
      onchange={(e) => onchange({ smooth: e.currentTarget.checked })}
    />
    <span class="track" aria-hidden="true"></span>
    <span>
      <span class="name">Suavizado</span>
      <span class="hint"
        >Difumina los bordes de los píxeles. Desactivado conserva el aspecto
        original.</span
      >
    </span>
  </label>{/if}

<style>
  .options { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
  .options.two { grid-template-columns: repeat(2, minmax(0, 1fr)); max-width: 66%; }
  .option { position: relative; display: grid; gap: 4px; padding: 14px; border-radius: var(--radius-m); border: 1px solid var(--border); background: var(--surface-2); cursor: pointer; }
  .option:hover { border-color: var(--border-strong); }
  .option.checked { border-color: var(--blue); box-shadow: var(--glow); }
  /* The invisible input covers the whole card so pointer and keyboard both hit it. */
  .option input, .switch input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; z-index: 1; }
  .option:has(input:focus-visible), .switch:has(input:focus-visible) { outline: 2px solid var(--focus); outline-offset: 3px; }
  .diagram { width: 100%; max-width: 120px; height: auto; margin-bottom: 6px; }
  .diagram .screen { fill: #0b0d13; stroke: #3a3f52; stroke-width: 1.5; }
  .diagram .image { fill: #24324b; stroke: var(--blue); stroke-width: 1.5; }
  .option.checked .diagram .image { fill: #2b4f7d; }
  .diagram .px { stroke: #619de566; stroke-width: 0.8; }
  .resolution { display: grid; gap: 6px; margin-top: 20px; padding: 14px; border-radius: var(--radius-m); border: 1px solid var(--border); background: var(--surface-2); }
  .resolution select { max-width: 320px; }
  .switch { position: relative; display: flex; align-items: flex-start; gap: 14px; margin-top: 20px; padding: 14px; border-radius: var(--radius-m); border: 1px solid var(--border); background: var(--surface-2); cursor: pointer; }
  .track { flex: none; position: relative; width: 44px; height: 26px; border-radius: var(--radius-pill); background: #2a2e3d; border: 1px solid var(--border); margin-top: 2px; }
  .track::after { content: ""; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: var(--muted); }
  .switch:has(input:checked) .track { background: var(--blue); border-color: var(--blue); }
  .switch:has(input:checked) .track::after { left: 21px; background: var(--bg); }
  .track::after { transition: left 120ms ease-out; }
  @media (max-width: 640px) {
    .options, .options.two { grid-template-columns: minmax(0, 1fr); max-width: none; }
    .option { grid-template-columns: 72px 1fr; column-gap: 12px; align-items: center; }
    .option .diagram { grid-row: 1 / span 2; margin: 0; }
  }
</style>
