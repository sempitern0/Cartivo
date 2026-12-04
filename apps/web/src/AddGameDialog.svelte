<script lang="ts" module>
  import type { SystemInfo } from "../../../packages/runtime/src/systems.ts";
  export type AddState =
    | { kind: "ambiguous"; name: string; size: number; options: SystemInfo[] }
    | { kind: "missing"; file: string; tracks: string[] }
    | { kind: "pending"; file: string };
</script>

<script lang="ts">
  import { Dialog } from "bits-ui";
  import { fade, scale } from "svelte/transition";
  import { motion } from "./motion.svelte.ts";
  import { megabytes } from "./format.ts";
  // Adding a game asks nothing when the file says it all (ADR-024): «Añadir»
  // opens the system's picker straight away. This dialog only appears when
  // something more is needed: which console an ambiguous image is for, the
  // tracks a disc sheet names, or a file opened during another game.
  let {
    state,
    onchoose,
    onpicktracks,
    onplay,
    onclose,
  }: {
    state: AddState | undefined;
    onchoose: (system: SystemInfo) => void;
    onpicktracks: () => void;
    onplay: () => void;
    onclose: () => void;
  } = $props();
</script>

<Dialog.Root
  open={!!state}
  onOpenChange={(open) => {
    if (!open) onclose();
  }}
>
  <Dialog.Portal>
    <Dialog.Overlay forceMount>
      {#snippet child({ props, open })}
        {#if open}<div
            {...props}
            class="add-overlay"
            transition:fade={{ duration: motion.ms(160) }}
          ></div>{/if}
      {/snippet}
    </Dialog.Overlay>
    <Dialog.Content forceMount>
      {#snippet child({ props, open })}
        {#if open && state}
          <div
            {...props}
            class="add-dialog"
            data-pad-scope
            transition:scale={{ start: 0.96, duration: motion.ms(200) }}
          >
            {#if state.kind === "ambiguous"}
              <Dialog.Title class="add-title">¿Para qué consola es?</Dialog.Title>
              <Dialog.Description class="add-text"
                >{state.name} · {megabytes(state.size)}</Dialog.Description
              >
              <div class="choices">
                {#each state.options as system (system.id)}
                  <button class="choice" onclick={() => onchoose(system)}
                    >{system.name}</button
                  >
                {/each}
              </div>
            {:else if state.kind === "missing"}
              <Dialog.Title class="add-title"
                >Faltan archivos de «{state.file}»</Dialog.Title
              >
              <Dialog.Description class="add-text"
                >Elige también: {state.tracks.join(", ")}.</Dialog.Description
              >
              <div class="actions">
                <button class="primary" onclick={onpicktracks}
                  >Elegir archivos</button
                >
                <Dialog.Close>Cancelar</Dialog.Close>
              </div>
            {:else}
              <Dialog.Title class="add-title">{state.file}</Dialog.Title>
              <Dialog.Description class="add-text"
                >Abierto mientras jugabas a otro juego.</Dialog.Description
              >
              <div class="actions">
                <button class="primary" onclick={onplay}
                  >Jugar {state.file}</button
                >
                <Dialog.Close>Descartar</Dialog.Close>
              </div>
            {/if}
          </div>
        {/if}
      {/snippet}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<style>
  :global(.add-overlay) {
    position: fixed;
    inset: 0;
    z-index: var(--z-modal);
    background: #0009;
    backdrop-filter: blur(3px);
  }
  :global(.add-dialog) {
    position: fixed;
    z-index: var(--z-modal-top);
    top: 50%;
    left: 50%;
    translate: -50% -50%;
    width: min(480px, calc(100vw - 32px));
    padding: 28px;
    border-radius: 20px;
    background: var(--surface);
    box-shadow: 0 30px 80px var(--veil);
  }
  :global(.add-title) {
    margin: 0 0 6px;
    font-size: 22px;
    overflow-wrap: anywhere;
  }
  :global(.add-text) {
    margin: 0;
    color: var(--muted);
    font-size: 15px;
    overflow-wrap: anywhere;
  }
  .choices {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 14px;
    margin-top: 22px;
  }
  .choice {
    min-height: 112px;
    border-radius: var(--radius-m);
    border: 0;
    background: #262936;
    font-size: 18px;
    font-weight: 600;
  }
  .choice:hover,
  .choice:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px var(--text);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 22px;
  }
</style>
