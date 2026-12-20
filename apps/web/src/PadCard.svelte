<!--
  The pad in Controles: whether it can play, its drawing (it lights up as it
  is pressed), where each button is, and changing one or all of them. The
  reading of the pad and the keyboard's side stay in ControlsPanel.
-->
<script lang="ts">
  import { slide } from "svelte/transition";
  import { icons } from "./icons.ts";
  import PadArt from "./PadArt.svelte";
  import PadButton from "./PadButton.svelte";
  import { pads as known } from "./pads.svelte.ts";
  import { asStandard } from "../../../packages/input/src/pad-choice.ts";
  import { padFamily } from "../../../packages/input/src/pad-labels.ts";
  import { padName } from "../../../packages/input/src/pad-name.ts";
  import type {
    MappingStep,
    PadMapper,
  } from "../../../packages/input/src/pad-mapping.ts";
  import {
    actionLabels as labels,
    type Action,
    type Pad,
    type Profile,
  } from "../../../packages/input/src/nes-input.ts";

  let {
    pads,
    selected = $bindable(),
    pad,
    profile,
    connection,
    raw,
    deadzone = $bindable(),
    buttons,
    asking,
    onchoose,
    onassign,
    onskip,
    onback,
    oncancel,
    onreset,
    ondeadzone,
  }: {
    pads: readonly Pad[];
    selected: number;
    /** The selected pad, as it is now. */
    pad?: Pad;
    profile?: Profile;
    connection: string;
    raw: string;
    deadzone: number;
    /** The buttons some console uses, after the four directions. */
    buttons: readonly Action[];
    /** The assignment under way. */
    asking?: { mapper: PadMapper; action: Action; step: MappingStep };
    onchoose: () => void;
    /** One action, or every one in turn. */
    onassign: (action?: Action) => void;
    onskip: () => void;
    onback: () => void;
    oncancel: () => void;
    onreset: () => void;
    ondeadzone: (value: number) => void;
  } = $props();

  const support = $derived(pad && (profile ? "ready" : known.support(pad)));
  const family = $derived(padFamily(pad?.id ?? ""));
  const standardLayout = $derived(pad?.mapping === "standard");
  const own = $derived(!!pad && !!known.saved(pad));
  const drawn = $derived(
    !pad || support === "unsupported"
      ? undefined
      : standardLayout
        ? pad
        : profile
          ? asStandard(pad, profile)
          : { ...pad, buttons: [], axes: [] }, // nobody knows what is what yet
  );
  const badge = { ready: "Compatible", assign: "Falta asignar", unsupported: "No compatible" };
  const all = $derived<Action[]>(["up", "down", "left", "right", ...buttons]);
  /** The prompt's buttons must not take the focus from the test area. */
  const keepFocus = (e: PointerEvent) => e.preventDefault();
</script>

<article class="device card" aria-labelledby="pad-title">
  <header>
    <span class="device-icon">{@html icons.gamepad}</span>
    <h3 id="pad-title">{pad ? padName(pad.id) : "Sin mando"}</h3>
    {#if support}<span class="badge {support}" data-testid="pad-support"
        >{badge[support]}</span
      >{/if}
  </header>

  <PadArt
    pad={drawn}
    {family}
    asked={asking?.action}
    consoleNames={!!asking || (!!pad && !standardLayout)}
  />

  {#if asking}
    <div class="capture" role="group" aria-label="Asignar el mando">
      <p aria-live="polite">
        {#if asking.step === "release"}Suelta todos los controles.
        {:else if asking.step === "taken"}Ese control ya está asignado.{/if}
        Pulsa el control para: <strong>{labels[asking.action]}</strong>
      </p>
      {#if asking.mapper.order.length > 1}
        <progress
          value={asking.mapper.position - 1}
          max={asking.mapper.order.length}
          aria-label="Progreso de la asignación"
        ></progress>
        <small>{asking.mapper.position} de {asking.mapper.order.length}</small>
      {/if}
      <div class="buttons">
        {#if asking.mapper.order.length > 1}
          <button
            onpointerdown={keepFocus}
            disabled={asking.mapper.position === 1}
            onclick={onback}>Anterior</button
          ><button
            onpointerdown={keepFocus}
            disabled={!asking.mapper.canSkip}
            onclick={onskip}>Mi mando no lo tiene</button
          >
        {/if}
        <button onpointerdown={keepFocus} onclick={oncancel}>Cancelar</button>
      </div>
    </div>
  {/if}

  <label for="input-pad" class="pad-label">Mando</label><select
    id="input-pad"
    bind:value={selected}
    onchange={onchoose}
    ><option value={-1}>Solo teclado</option>{#each pads as p (p.index)}<option
        value={p.index}
        >{padName(p.id)} · {badge[known.support(p)].toLowerCase()}</option
      >{/each}</select
  >
  <p class="hint" data-testid="connection-status" aria-live="polite">
    {connection}
  </p>
  {#if pad}
    {#if support === "unsupported"}<p class="hint warn">
        Este dispositivo tiene muy pocos botones para jugar. Usa otro mando o el
        teclado.
      </p>
    {:else}
      {#if support === "assign"}<p class="hint warn">
          Este mando necesita asignación manual. El teclado sigue disponible.
        </p>{/if}
      {#if profile}
        <h4>Dónde está cada botón</h4>
        <ul class="map" aria-label="Asignaciones del mando">
          {#each all as action (action)}<li>
              <button
                class:asked={asking?.action === action}
                aria-label={`Asignar botón ${labels[action]}`}
                onclick={() => onassign(action)}
                ><span>{labels[action]}</span><PadButton
                  binding={profile[action]}
                  {family}
                  known={standardLayout}
                /></button
              >
            </li>{/each}
        </ul>
      {/if}
      <div class="buttons">
        <button class:primary={!profile} onclick={() => onassign()}
          >Asignar controles</button
        >{#if own}<button onclick={onreset}>Restablecer mando</button>{/if}
      </div>
      {#if profile}<details transition:slide={{ duration: 120 }}>
          <summary>Ajuste fino</summary>
          <label class="deadzone"
            >Zona muerta: {Math.round(deadzone * 100)} %
            <input
              aria-label="Zona muerta"
              type="range"
              min="0.15"
              max="0.6"
              step="0.05"
              bind:value={deadzone}
              oninput={(e) => ondeadzone(Number(e.currentTarget.value))}
            /></label
          >
          <p class="raw">{raw}</p>
        </details>{/if}
    {/if}
  {/if}
</article>

<style>
  .device {
    padding: 22px 24px;
    min-width: 0;
  }
  header {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  h3 {
    flex: 1;
    margin: 0;
    min-width: 0;
    font-size: 21px;
    font-weight: 650;
    overflow-wrap: anywhere;
  }
  h4 {
    margin: 20px 0 10px;
    font-size: 15px;
    font-weight: 650;
  }
  .device-icon {
    display: inline-flex;
    padding: 10px 12px;
    border-radius: var(--radius);
    background: #232737;
  }
  .badge {
    --tone: var(--teal);
    flex: none;
    padding: 5px 12px;
    border-radius: var(--radius-pill);
    background: color-mix(in srgb, var(--tone) 18%, transparent);
    color: var(--tone);
    font-size: 13px;
    font-weight: 700;
  }
  .badge.assign {
    --tone: var(--gold);
  }
  .badge.unsupported {
    --tone: var(--coral);
  }
  .capture {
    margin: 0 0 14px;
    padding: 14px 16px;
    border: 1px solid color-mix(in srgb, var(--gold) 55%, transparent);
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--gold) 8%, transparent);
  }
  .capture p {
    margin: 0;
    line-height: 1.5;
  }
  .capture strong {
    color: var(--gold);
    font-size: 18px;
  }
  progress {
    display: block;
    width: 100%;
    height: 6px;
    margin: 12px 0 4px;
    appearance: none;
    border: 0;
    border-radius: var(--radius-pill);
    overflow: hidden;
    background: var(--wash-strong);
  }
  progress::-webkit-progress-bar {
    background: var(--wash-strong);
  }
  progress::-webkit-progress-value {
    background: var(--gold);
  }
  progress::-moz-progress-bar {
    background: var(--gold);
  }
  small,
  .hint,
  .raw,
  .pad-label,
  .deadzone,
  summary {
    color: var(--muted);
  }
  .hint {
    margin: 10px 0 0;
    font-size: 13px;
    line-height: 1.55;
  }
  .warn {
    color: var(--gold);
    font-size: 14px;
  }
  .pad-label {
    display: block;
    margin-top: 8px;
    font-size: 13px;
  }
  select {
    display: block;
    width: 100%;
    margin: 6px 0 4px;
  }
  .map {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 148px), 1fr));
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .map button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    padding: 6px 8px 6px 14px;
    font-size: 14px;
    font-weight: 650;
  }
  .map .asked {
    border-color: var(--gold);
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 12px;
  }
  details {
    margin-top: 16px;
  }
  summary {
    cursor: pointer;
    font-size: 14px;
  }
  .deadzone {
    display: block;
    margin-top: 10px;
    font-size: 14px;
  }
  .deadzone input {
    display: block;
    width: min(100%, 320px);
    margin-top: 8px;
  }
  .raw {
    font-size: 12px;
    overflow-wrap: anywhere;
  }
</style>
