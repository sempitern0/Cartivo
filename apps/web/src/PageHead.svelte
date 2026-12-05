<!--
  Head of a page (Juegos, Ajustes, Acerca de): back arrow and a left-aligned
  title, one line, lined up with the content under it. The title is bound so
  the page can focus it when it opens.
-->
<script lang="ts">
  import { icons } from "./icons.ts";

  let {
    title,
    back = "Volver al inicio",
    heading = $bindable(),
  }: {
    title: string;
    back?: string;
    heading?: HTMLHeadingElement;
  } = $props();
</script>

<div class="page-head">
  <a
    class="back icon-button"
    href="#inicio"
    data-pad-back
    aria-label={back}
    title={back}>{@html icons.back}</a
  >
  <h1 bind:this={heading} tabindex="-1">{title}</h1>
</div>

<style>
  .page-head {
    display: flex;
    align-items: center;
    gap: 16px;
    margin: 8px 0 32px;
  }
  h1 {
    margin: 0;
    font-size: clamp(32px, 4vw, 44px);
    font-weight: 780;
    letter-spacing: -0.03em;
    line-height: 1.05;
    text-align: left;
  }
  h1:focus {
    outline: none;
  }
  .back {
    width: 48px;
    height: 48px;
    border: 0;
    border-radius: 50%;
    background: #ffffff0d;
    color: var(--text);
    transition:
      transform 0.2s ease,
      border-color 0.2s ease;
  }
  .back:hover {
    transform: translateX(-3px);
    background: #ffffff1a;
  }
</style>
