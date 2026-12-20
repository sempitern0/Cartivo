<script lang="ts">
  // «Controles» in the pause (DESIGN.md): this console's buttons, the key and
  // the pad button each one is on, at a glance; changing them is one link
  // away (Ajustes › Controles). B or Escape go back to the menu.
  import { onMount } from "svelte";
  import { icons } from "./icons.ts";
  import PadButton from "./PadButton.svelte";
  import { pads } from "./pads.svelte.ts";
  import { padName } from "../../../packages/input/src/pad-name.ts";
  import { profiles } from "./profile.svelte.ts";
  import {
    getPadPreference,
    KEYBOARD_KEY,
    readKeyboard,
  } from "../../../packages/input/src/preferences.ts";
  import {
    actionLabels,
    keyLabel,
    stickIsDpad,
    type Action,
  } from "../../../packages/input/src/nes-input.ts";
  import { padFamily } from "../../../packages/input/src/pad-labels.ts";
  import type { SystemInfo } from "../../../packages/runtime/src/systems.ts";

  let { system, onclose }: { system: SystemInfo; onclose: () => void } =
    $props();

  const keyboard = readKeyboard(profiles.key(KEYBOARD_KEY));
  const preference = getPadPreference();
  /** The pad plays unless Controles set the keyboard alone. */
  const padOn = preference.mode !== "keyboard";
  /** The pad the game reads, not just the first one connected. */
  const using = $derived(pads.inUse(preference));
  const family = $derived(padFamily(using?.pad.id ?? ""));
  const known = $derived(using?.pad.mapping === "standard");
  const stickToo = $derived(!!using && stickIsDpad(using.pad, using.profile));
  const dpad: Action[] = ["up", "left", "down", "right"];
  /** N64's stick is its own; elsewhere the left stick doubles as D-pad. */
  const ownStick = $derived(!!system.analogStick);

  let panel = $state.raw<HTMLElement>();
  onMount(() => {
    panel?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    // On a phone the panel opens under the menu: bring it into view.
    panel?.scrollIntoView?.({ block: "nearest" });
  });
</script>

{#snippet pad(action: Action)}{#if using}<PadButton
      binding={using.profile[action]}
      {family}
      {known}
    />{/if}{/snippet}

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

  <p class="device" class:ready={!!using}>
    {@html icons.gamepad}{#if !padOn}Mando desactivado: juegas con el teclado.
    {:else if using}{padName(using.pad.id)}
    {:else}Pulsa un botón del mando para ver dónde está cada botón en él.{/if}
  </p>

  <table>
    <thead>
      <tr>
        <th scope="col">Botón</th>
        <th scope="col">Teclado</th>
        {#if using}<th scope="col">Mando</th>{/if}
      </tr>
    </thead>
    <tbody>
      <!-- N64's stick is its own: the keyboard's direction keys tilt it
           and only the pad's D-pad is the D-pad (capture.ts). Elsewhere the
           keys and the left stick both work the D-pad. -->
      {#if ownStick}
        <tr>
          <th scope="row">Stick</th>
          <td
            >{#each dpad as action (action)}<kbd
                >{keyLabel(keyboard[action])}</kbd
              >{/each}</td
          >
          {#if using}<td><kbd>Stick izq.</kbd></td>{/if}
        </tr>
      {/if}
      <tr>
        <th scope="row">Cruceta</th>
        <td
          >{#if ownStick}<span class="none">Solo en el mando</span
            >{:else}{#each dpad as action (action)}<kbd
                >{keyLabel(keyboard[action])}</kbd
              >{/each}{/if}</td
        >
        {#if using}<td
            >{#if stickToo && using.profile.up?.kind === "button" && using.profile.up.index === 12}<kbd
                >{ownStick ? "Cruceta" : "Cruceta o stick izq."}</kbd
              >{:else}{#each dpad as action (action)}{@render pad(
                  action,
                )}{/each}{/if}</td
          >{/if}
      </tr>
      {#each system.buttons as action (action)}
        <tr>
          <th scope="row">{system.labels?.[action] ?? actionLabels[action]}</th>
          <td><kbd>{keyLabel(keyboard[action])}</kbd></td>
          {#if using}<td>{@render pad(action)}</td>{/if}
        </tr>
      {/each}
    </tbody>
  </table>
  {#if system.dualScreen}<p class="device">
      Toca la pantalla inferior con el ratón o el dedo. Con el mando, mueve el
      cursor con el stick derecho y pulsa «{system.labels?.r2}».
    </p>{/if}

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
  .none {
    color: var(--muted);
    font-size: 14px;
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
