<script lang="ts">
  // «Controles» in the pause (DESIGN.md): this console's buttons, the key and
  // the pad button each one is on, at a glance; changing them is one link
  // away (Ajustes › Controles). B or Escape go back to the menu.
  import { onMount } from "svelte";
  import { icons } from "./icons.ts";
  import { pads } from "./pads.svelte.ts";
  import { profiles } from "./profile.svelte.ts";
  import {
    getPadPreference,
    KEYBOARD_KEY,
    readKeyboard,
  } from "../../../packages/input/src/preferences.ts";
  import {
    keyLabel,
    standard,
    type Action,
  } from "../../../packages/input/src/nes-input.ts";
  import {
    padButtonLabel,
    padFamily,
  } from "../../../packages/input/src/pad-labels.ts";
  import type { SystemInfo } from "../../../packages/runtime/src/systems.ts";

  let { system, onclose }: { system: SystemInfo; onclose: () => void } =
    $props();

  const names: Partial<Record<Action, string>> = {
    a: "A",
    b: "B",
    x: "X",
    y: "Y",
    l: "L",
    r: "R",
    l2: "L2",
    r2: "R2",
    select: "Select",
    start: "Start",
  };
  const keyboard = readKeyboard(profiles.key(KEYBOARD_KEY));
  const preference = getPadPreference();
  /** The pad plays unless Controles set the keyboard alone. */
  const padOn = preference.mode !== "keyboard";
  const profile =
    preference.mode === "pad" ? (preference.profile ?? standard) : standard;
  const family = $derived(padFamily(pads.id));
  const pad = (action: Action) => padButtonLabel(profile[action], family);
  const dpad: Action[] = ["up", "left", "down", "right"];

  let panel = $state.raw<HTMLElement>();
  onMount(() => {
    panel?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    // On a phone the panel opens under the menu: bring it into view.
    panel?.scrollIntoView?.({ block: "nearest" });
  });
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
  class="panel controls card"
  data-player-chrome
  aria-label={`Controles de ${system.name}`}
  bind:this={panel}
  onkeydown={(e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onclose();
    }
  }}
>
  <header>
    <h2>Controles</h2>
    <p>{system.name}</p>
    <button
      class="close icon-button"
      aria-label="Cerrar controles"
      onclick={onclose}>{@html icons.close}</button
    >
  </header>

  <p class="device" class:ready={padOn && pads.name}>
    {@html icons.gamepad}{#if !padOn}Mando desactivado: juegas con el teclado.
    {:else if pads.name}{pads.name}
    {:else}Pulsa un botón del mando para ver dónde está cada botón en él.{/if}
  </p>

  <table>
    <thead>
      <tr>
        <th scope="col">Botón</th>
        <th scope="col">Teclado</th>
        {#if padOn && pads.name}<th scope="col">Mando</th>{/if}
      </tr>
    </thead>
    <tbody>
      <tr>
        <th scope="row">Cruceta</th>
        <td
          >{#each dpad as action (action)}<kbd>{keyLabel(keyboard[action])}</kbd
            >{/each}</td
        >
        {#if padOn && pads.name}<td
            ><kbd
              >{profile === standard
                ? "Cruceta o stick izq."
                : dpad.map(pad).join(" ")}</kbd
            ></td
          >{/if}
      </tr>
      {#each system.buttons as action (action)}
        <tr>
          <th scope="row">{system.labels?.[action] ?? names[action]}</th>
          <td><kbd>{keyLabel(keyboard[action])}</kbd></td>
          {#if padOn && pads.name}<td><kbd>{pad(action)}</kbd></td>{/if}
        </tr>
      {/each}
    </tbody>
  </table>

  <footer>
    <a class="button" href="#controles">Cambiar controles</a>
  </footer>
</section>

<style>
  .device {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 14px 0 4px;
    color: var(--muted);
    font-size: 14px;
  }
  .device.ready {
    color: var(--teal);
  }
  table {
    width: 100%;
    margin-top: 10px;
    border-collapse: collapse;
    font-size: 15px;
  }
  thead th {
    padding: 0 0 8px;
    color: var(--muted);
    font-size: 13px;
    font-weight: 600;
    text-align: left;
  }
  tbody th,
  td {
    padding: 7px 12px 7px 0;
    border-top: 1px solid var(--wash-strong);
    text-align: left;
    vertical-align: middle;
  }
  tbody th {
    font-weight: 650;
  }
  kbd {
    display: inline-block;
    min-width: 30px;
    margin: 2px 4px 2px 0;
    padding: 3px 8px;
    border: 1px solid var(--border);
    border-bottom-width: 2px;
    border-radius: var(--radius-s);
    background: var(--surface-2);
    font: inherit;
    font-size: 14px;
    font-weight: 650;
    text-align: center;
  }
  footer {
    margin-top: 18px;
  }
  .button {
    display: inline-flex;
    align-items: center;
    min-height: var(--target);
    padding: 0 18px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    text-decoration: none;
  }
</style>
