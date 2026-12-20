<!--
  Notices about games being added: opening their files, recognising them and
  fetching covers (ADR-025). They float in a corner: the page never jumps.
-->
<script lang="ts">
  import { onMount } from "svelte";
  import { icons } from "./icons.ts";
  import { artNotice, displayName } from "./game-name.ts";
  import { onArtProblem, onRecognized } from "./recognizer.ts";
  import CartivoProgress from "./CartivoProgress.svelte";
  let { visible, opening }: { visible: boolean; opening: boolean } = $props();

  type Note = { text: string; good?: boolean };
  /** «Reconocido: …», said once when a game added is first looked up. */
  let recognized = $state.raw<Note>();
  /** One general notice per visit when covers cannot be fetched. */
  let art = $state.raw<Note>();
  let artSaid = false;
  onMount(() =>
    onArtProblem((problem) => {
      if (artSaid) return;
      artSaid = true;
      art = { text: artNotice(problem) };
    }),
  );
  onMount(() =>
    onRecognized((_hash, info, first) => {
      if (!first) return;
      recognized =
        info.status === "recognized"
          ? {
              text: `Reconocido: ${displayName({ name: info.fileName, info }).title}`,
              good: true,
            }
          : {
              text:
                info.status === "compressed"
                  ? `${info.fileName}: formato comprimido, aún no se puede reconocer.`
                  : `No reconocido: ${info.fileName}`,
            };
    }),
  );
</script>

{#snippet note({ text, good }: Note, close: () => void)}
  <p class="notice" class:warn={!good} role="status">
    {@html good ? icons.check : icons.info}<span>{text}</span><button
      class="icon-button"
      aria-label="Cerrar aviso"
      onclick={close}>{@html icons.close}</button
    >
  </p>
{/snippet}

{#if visible && (opening || recognized || art)}
  <div class="notices">
    {#if opening}<div class="notice opening" role="status">
        <span>Abriendo el juego…<CartivoProgress label="Abriendo el juego" /></span>
      </div>{/if}
    {#if recognized}{@render note(recognized, () => (recognized = undefined))}{/if}
    {#if art}{@render note(art, () => (art = undefined))}{/if}
  </div>
{/if}

<style>
  .notices {
    position: fixed;
    z-index: var(--z-notice);
    left: 24px;
    bottom: 24px;
    display: grid;
    gap: 10px;
    max-width: min(420px, calc(100vw - 48px));
  }
  :global(:root[data-ui="pad"]) .notices {
    bottom: 96px;
  }
  .notice {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 0;
    padding: 10px 8px 10px 16px;
    border-radius: var(--radius-m);
    background: #1f222dee;
    box-shadow: var(--shadow-float);
    backdrop-filter: blur(8px);
    font-size: 15px;
  }
  .notice > :global(svg) {
    flex: none;
    width: 20px;
    height: 20px;
    color: var(--teal);
  }
  .notice.warn > :global(svg) {
    color: var(--gold);
  }
  .notice span {
    flex: 1;
  }
  .notice.opening {
    padding: 14px 18px;
    /* Most games open at once: only a slow one is worth saying. */
    animation: appear 160ms 400ms both;
  }
  @keyframes appear {
    from {
      opacity: 0;
    }
  }
  .notice .icon-button {
    width: 36px;
    height: 36px;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--muted);
  }
</style>
