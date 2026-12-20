<script lang="ts">
  import { Dialog } from "bits-ui";
  import { fade, scale } from "svelte/transition";
  import { motion } from "./motion.svelte.ts";
  import { megabytes } from "./format.ts";
  import type {
    GameFiles,
    SystemInfo,
  } from "../../../packages/runtime/src/systems.ts";
  import type { GameChoice } from "./open-files.ts";
  import type { Question } from "./game-opener.svelte.ts";
  // Adding a game asks nothing when the file says it all (ADR-024): «Añadir»
  // opens the system's picker straight away. This dialog only appears when
  // something more is needed: which console an ambiguous image is for,
  // which of several games to play, the tracks a disc sheet names, or a file
  // opened during another game.
  let {
    question,
    onsystem,
    ongame,
    onpicktracks,
    onplay,
    onclose,
  }: {
    question: Question | undefined;
    onsystem: (files: File[], system: SystemInfo) => void;
    ongame: (game: GameChoice) => void;
    onpicktracks: () => void;
    onplay: (game: GameFiles<File>) => void;
    onclose: () => void;
  } = $props();
</script>

<Dialog.Root
  open={!!question}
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
        {#if open && question}
          <div
            {...props}
            class="add-dialog"
            data-pad-scope
            transition:scale={{ start: 0.96, duration: motion.ms(200) }}
          >
            {#if question.kind === "ambiguous"}
              {@const { files, options } = question}
              <Dialog.Title class="add-title">¿Para qué consola es?</Dialog.Title>
              <Dialog.Description class="add-text"
                >{files[0].name} · {megabytes(
                  files.reduce((sum, f) => sum + f.size, 0),
                )}</Dialog.Description
              >
              <div class="choices">
                {#each options as system (system.id)}
                  <button class="choice" onclick={() => onsystem(files, system)}
                    >{system.name}</button
                  >
                {/each}
              </div>
            {:else if question.kind === "several"}
              <Dialog.Title class="add-title">¿Cuál quieres jugar?</Dialog.Title>
              <Dialog.Description class="add-text"
                >Has abierto {question.games.length} juegos. Se añade el que elijas.</Dialog.Description
              >
              <ul class="games">
                {#each question.games as game (game)}
                  <li>
                    <button onclick={() => ongame(game)}
                      ><span>{game.name}</span><small
                        >{megabytes(game.size)}</small
                      ></button
                    >
                  </li>
                {/each}
              </ul>
            {:else if question.kind === "missing"}
              <Dialog.Title class="add-title"
                >Faltan archivos de «{question.file.name}»</Dialog.Title
              >
              <Dialog.Description class="add-text"
                >Elige también: {question.missing.join(", ")}.</Dialog.Description
              >
              <div class="actions">
                <button class="primary" onclick={onpicktracks}
                  >Elegir archivos</button
                >
                <Dialog.Close>Cancelar</Dialog.Close>
              </div>
            {:else}
              {@const { game } = question}
              <Dialog.Title class="add-title">{game.file.name}</Dialog.Title>
              <Dialog.Description class="add-text"
                >Abierto mientras jugabas a otro juego.</Dialog.Description
              >
              <div class="actions">
                <button class="primary" onclick={() => onplay(game)}
                  >Jugar {game.file.name}</button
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
  .games {
    display: grid;
    gap: 8px;
    max-height: min(420px, 50vh);
    margin: 22px 0 0;
    padding: 4px;
    overflow-y: auto;
    list-style: none;
  }
  .games button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    width: 100%;
    min-height: 48px;
    padding: 10px 16px;
    border: 0;
    border-radius: var(--radius-m);
    background: #262936;
    text-align: left;
  }
  .games button:hover,
  .games button:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px var(--text);
  }
  .games span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .games small {
    flex: none;
    color: var(--muted);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 22px;
  }
</style>
