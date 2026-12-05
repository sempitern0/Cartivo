<script lang="ts">
  // An on/off setting: the whole card is the target, for the mouse, the
  // keyboard (Space) and the pad (A). Styles: .switch in theme.css.
  let {
    checked = $bindable(false),
    name,
    hint,
    onchange,
  }: {
    checked?: boolean;
    name: string;
    hint?: string;
    onchange?: (event: Event & { currentTarget: HTMLInputElement }) => void;
  } = $props();
  // The name names it; the hint describes it (read after, not as its name).
  const id = $props.id();
</script>

<label class="switch">
  <input
    type="checkbox"
    role="switch"
    aria-labelledby={`${id}-name`}
    aria-describedby={hint ? `${id}-hint` : undefined}
    bind:checked
    {onchange}
  />
  <span class="track" aria-hidden="true"></span>
  <span>
    <span class="name" id={`${id}-name`}>{name}</span>
    {#if hint}<span class="hint" id={`${id}-hint`}>{hint}</span>{/if}
  </span>
</label>
