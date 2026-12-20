<!--
  The player's pad, with the names it prints. What they press lights up as
  they press it; the control being assigned pulses.
-->
<script lang="ts">
  import {
    actionLabels,
    actions,
    standard,
  } from "../../../packages/input/src/nes-input.ts";
  import type { Action, Pad } from "../../../packages/input/src/nes-input.ts";
  import {
    faceTones,
    padButtonLabel,
    type PadFamily,
  } from "../../../packages/input/src/pad-labels.ts";
  let {
    pad,
    family,
    asked,
    consoleNames = false,
  }: {
    /** By standard positions (asStandard); none: the drawing is dimmed. */
    pad?: Pad;
    family: PadFamily;
    asked?: Action;
    /** The names the prompt uses (the console's), not the pad's. */
    consoleNames?: boolean;
  } = $props();

  const lit = (index: number) =>
    !!pad?.buttons[index]?.pressed || (pad?.buttons[index]?.value ?? 0) > 0.5;
  const target = $derived(asked && standard[asked].index);
  const name = (index: number) => {
    const action =
      consoleNames && actions.find((a) => standard[a].index === index);
    return action
      ? actionLabels[action]
      : padButtonLabel({ kind: "button", index }, family);
  };
  const axis = (index: number) => {
    const value = pad?.axes[index] ?? 0;
    return Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0;
  };
  // Positions of the standard layout; the diamond is south, east, west, north.
  const faces = [
    { index: 0, x: 262, y: 103 },
    { index: 1, x: 286, y: 79 },
    { index: 2, x: 238, y: 79 },
    { index: 3, x: 262, y: 55 },
  ];
  const tops = [
    { index: 6, x: 60, y: -14 },
    { index: 7, x: 226, y: -14 },
    { index: 4, x: 54, y: 10 },
    { index: 5, x: 232, y: 10 },
  ];
  const cross = [
    { index: 12, x: 67, y: 55, w: 18, h: 19 },
    { index: 13, x: 67, y: 88, w: 18, h: 19 },
    { index: 14, x: 50, y: 72, w: 19, h: 18 },
    { index: 15, x: 83, y: 72, w: 19, h: 18 },
  ];
  const middle = [
    { index: 8, x: 128 },
    { index: 9, x: 186 },
  ];
  // Xbox and Switch Pro pads have the left stick above the D-pad; the
  // drawing keeps one shape and only the names change.
  const sticks = [
    { index: 10, x: 122, y: 122, axis: 0 },
    { index: 11, x: 216, y: 122, axis: 2 },
  ];
</script>

<svg
  class:idle={!pad}
  viewBox="0 -16 338 188"
  aria-hidden="true"
  focusable="false"
>
  {#each tops as { index, x, y } (index)}<g
      class="key"
      class:lit={lit(index)}
      class:asked={target === index}
      ><rect {x} {y} width="52" height="20" rx="8" /><text
        x={x + 26}
        y={y + 14}>{name(index)}</text
      ></g
    >{/each}
  <path
    class="shell"
    d="M78 34h182c38 0 62 30 68 72 4 30-4 62-28 62-20 0-28-18-40-36H78c-12 18-20 36-40 36-24 0-32-32-28-62 6-42 30-72 68-72z"
  />
  <rect class="hub" x="67" y="72" width="18" height="18" />
  {#each cross as { index, x, y, w, h } (index)}<rect
      class="key"
      class:lit={lit(index)}
      class:asked={target === index}
      {x}
      {y}
      width={w}
      height={h}
      rx="4"
    />{/each}
  {#each middle as { index, x } (index)}<g
      class="key small"
      class:lit={lit(index)}
      class:asked={target === index}
      ><rect {x} y="62" width="24" height="12" rx="6" /><text
        x={x + 12}
        y="88">{name(index)}</text
      ></g
    >{/each}
  {#each sticks as stick (stick.index)}<g
      class="key stick"
      class:lit={lit(stick.index)}
      ><circle cx={stick.x} cy={stick.y} r="20" /><circle
        class="cap"
        cx={stick.x + axis(stick.axis) * 8}
        cy={stick.y + axis(stick.axis + 1) * 8}
        r="13"
      /></g
    >{/each}
  {#each faces as { index, x, y } (index)}<g
      class="key face"
      class:lit={lit(index)}
      class:asked={target === index}
      style={`--tone: var(--${consoleNames ? "text" : faceTones[family][index]})`}
      ><circle cx={x} cy={y} r="14" /><text {x} y={y + 5}>{name(index)}</text
      ></g
    >{/each}
</svg>

<style>
  svg {
    display: block;
    width: min(100%, 400px);
    margin: 18px auto 10px;
    overflow: visible;
    transition: opacity var(--dur) ease;
  }
  .idle {
    opacity: 0.45;
  }
  .shell {
    fill: #20232f;
    stroke: var(--border-strong);
    stroke-width: 2;
  }
  .hub,
  .key,
  .key rect,
  .key circle {
    fill: #11131b;
  }
  .key,
  .key rect,
  .key circle {
    stroke: #3a3f52;
    stroke-width: 1.5;
    transition: fill var(--dur-fast) ease;
  }
  text {
    fill: var(--muted);
    stroke: none;
    font-size: 11px;
    font-weight: 700;
    text-anchor: middle;
  }
  .small text {
    font-size: 9px;
  }
  .face circle {
    stroke: var(--tone);
    stroke-width: 2;
  }
  .face text {
    fill: var(--tone);
    font-size: 14px;
  }
  .stick .cap {
    fill: #2a2e3d;
  }
  .lit:is(rect),
  .lit rect,
  .lit circle,
  .lit .cap {
    fill: var(--tone, var(--teal));
    stroke: var(--tone, var(--teal));
  }
  .lit:not(.small) text {
    fill: var(--on-accent);
  }
  .asked:is(rect),
  .asked rect,
  .asked circle {
    fill: color-mix(in srgb, var(--gold) 35%, #11131b);
    stroke: var(--gold);
    stroke-width: 3;
    animation: ask 0.9s ease-in-out infinite alternate;
  }
  @keyframes ask {
    to {
      fill: color-mix(in srgb, var(--gold) 80%, #11131b);
    }
  }
</style>
