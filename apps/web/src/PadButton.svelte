<!--
  A pad's button drawn as it is on the pad: face buttons round and with their
  colour, the rest as keys. The text is the name the pad prints.
-->
<script lang="ts">
  import type { Binding } from "../../../packages/input/src/nes-input.ts";
  import {
    faceTones,
    padButtonLabel,
    type PadFamily,
  } from "../../../packages/input/src/pad-labels.ts";
  let {
    binding,
    family,
    known = true,
  }: {
    binding: Binding | null;
    family: PadFamily;
    /** The pad has the standard layout, so its names are known. */
    known?: boolean;
  } = $props();
  const tone = $derived(
    known && binding?.kind === "button"
      ? faceTones[family][binding.index]
      : undefined,
  );
</script>

<span
  class="pad-button"
  class:face={!!tone}
  style={tone && `--tone: var(--${tone})`}
  >{padButtonLabel(binding, family, known)}</span
>

<style>
  .pad-button {
    display: inline-grid;
    place-items: center;
    min-width: 30px;
    min-height: 30px;
    padding: 2px 9px;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-s);
    background: var(--surface-2);
    color: var(--text);
    font-size: 13px;
    font-weight: 700;
    line-height: 1.2;
    text-align: center;
  }
  .face {
    width: 30px;
    height: 30px;
    padding: 0;
    border: 2px solid var(--tone);
    border-radius: 50%;
    background: color-mix(in srgb, var(--tone) 14%, var(--surface-2));
    color: var(--tone);
    font-size: 14px;
  }
</style>
