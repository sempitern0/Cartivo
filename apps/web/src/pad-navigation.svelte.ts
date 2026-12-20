// Cartivo's own screens with a gamepad (ADR-006): the D-pad or left stick
// moves focus to the nearest control in that direction, A presses it and B
// acts as Escape (closes a panel) or, when nothing handles it, presses the
// screen's `[data-pad-back]` control. Whoever reads the pad for something
// else (a running game, the controls test) claims it meanwhile.
import {
  asStandard,
  choosePad,
} from "../../../packages/input/src/pad-choice.ts";
import { pads } from "./pads.svelte.ts";
import {
  nearest,
  PadIntents,
  PadActivity,
  type Box,
  type Direction,
} from "../../../packages/input/src/ui-navigation.ts";
import type { Pad } from "../../../packages/input/src/nes-input.ts";
import { ui } from "./input-mode.svelte.ts";

// Menu items (Bits UI menus, ADR-019) use a roving tabindex of -1.
const FOCUSABLE =
  'button, a[href], summary, select, input:not([type="file"]):not([type="hidden"]), [tabindex="0"], [role="menuitem"]';

/** Who reads the pad now, and whether using it may switch the interface. */
const owners = new Map<string, { switchesInterface: boolean }>();
const intents = new PadIntents();
let absorbNext = false;

/**
 * From a component: while `busy()` holds (and until the component goes),
 * the pad belongs to `owner` and does not move the menus. When it comes
 * back, buttons still held are ignored until released. Playing with it
 * still switches the automatic interface to «Mando»; configuring it (the
 * controls test) passes `switchesInterface: false`, so the screen being
 * set up does not change under the player.
 */
export function claimPadWhile(
  owner: string,
  busy: () => boolean,
  { switchesInterface = true } = {},
) {
  $effect(() => {
    if (!busy()) return;
    owners.set(owner, { switchesInterface });
    return () => {
      if (owners.delete(owner) && !owners.size) absorbNext = true;
    };
  });
}

/**
 * The pad that moves the menus, by standard positions: the first one with a
 * known layout, else one this player assigned.
 */
function standardPad(): Pad | undefined {
  try {
    const all = Array.from(navigator.getGamepads?.() ?? []).filter(
      (p): p is Gamepad => !!p?.connected,
    );
    const pad = choosePad(all, { mode: "auto" }, pads.saved);
    const profile = pad && pads.saved(pad);
    return pad && profile ? asStandard(pad, profile) : pad;
  } catch {
    // Blocked by a permissions policy: the menus stay keyboard and pointer.
  }
  return undefined;
}

function usable(el: HTMLElement) {
  if (el.matches(":disabled") || el.closest("[inert],[hidden]")) return false;
  return el.checkVisibility
    ? el.checkVisibility({ visibilityProperty: true })
    : el.getClientRects().length > 0;
}

/** A radio or checkbox inside its label is reached (and drawn) as the label. */
const target = (el: Element) =>
  (el.matches("input") && el.closest("label")) || el;

function box(el: Element): Box {
  const r = target(el).getBoundingClientRect();
  const row = el.closest<HTMLElement>("[data-pad-row]")?.dataset.padRow;
  return { x: r.x, y: r.y, width: r.width, height: r.height, row };
}

/**
 * Controls on screen; inside an open modal (the pause menu), only its own,
 * and while a game is open, only the player's (`[data-pad-scope]`), so the
 * pad never wanders to the page around it.
 */
function candidates() {
  const scope =
    document.querySelector("dialog:modal") ??
    Array.from(document.querySelectorAll<HTMLElement>("[data-pad-scope]")).find(
      usable,
    ) ??
    document;
  return Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    usable,
  );
}

function focus(el: HTMLElement) {
  el.focus({ preventScroll: true });
  target(el).scrollIntoView({ block: "nearest", inline: "nearest" });
}

/** Left/right change a slider or a select, like the arrow keys would. */
function adjust(el: Element, dir: Direction) {
  if (dir !== "left" && dir !== "right") return false;
  const forward = dir === "right";
  if (el instanceof HTMLInputElement && el.type === "range") {
    if (forward) el.stepUp();
    else el.stepDown();
  } else if (el instanceof HTMLSelectElement) {
    const next = el.selectedIndex + (forward ? 1 : -1);
    if (next < 0 || next >= el.options.length) return true;
    el.selectedIndex = next;
  } else return false;
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

/** The focused element, if it is one of `all` (on screen, in the dialog). */
function focusedIn(all: HTMLElement[]) {
  const current = document.activeElement;
  return current instanceof HTMLElement && all.includes(current)
    ? current
    : undefined;
}

/** Moves the focus (or changes a slider); whether anything changed. */
function move(dir: Direction): boolean {
  const all = candidates();
  const from = focusedIn(all);
  if (from && adjust(from, dir)) return true;
  if (!from) {
    // Nothing focused yet: start at the first control on screen.
    const first = all.find((el) => box(el).y + box(el).height > 0) ?? all[0];
    if (first) focus(first);
    return !!first;
  }
  const others = all.filter((el) => el !== from);
  const index = nearest(box(from), others.map(box), dir);
  if (index >= 0) focus(others[index]);
  return index >= 0;
}

function accept() {
  const current = focusedIn(candidates());
  if (current) current.click();
  else move("down");
}

function back() {
  const from =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : document.body;
  let unhandled = false;
  // Panels stop Escape where they handle it; reaching the window means no
  // one did.
  const reached = () => (unhandled = true);
  window.addEventListener("keydown", reached, { once: true });
  from.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      bubbles: true,
      cancelable: true,
    }),
  );
  window.removeEventListener("keydown", reached);
  if (unhandled)
    candidates()
      .find((el) => el.matches("[data-pad-back]"))
      ?.click();
}

/** What moved the focus, for the interface sounds (ADR-024). */
export type NavigationKind = "move" | "accept" | "back";
export type NavigationSource = "pad" | "keyboard";
const listeners = new Set<
  (kind: NavigationKind, source: NavigationSource) => void
>();
/** Calls `listener` on every move, accept and back of the pad or arrows. */
export function onPadMove(
  listener: (kind: NavigationKind, source: NavigationSource) => void,
) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
const tell = (kind: NavigationKind, source: NavigationSource) => {
  for (const listener of listeners) listener(kind, source);
};

/** Y: the screen's second action, as the `y` key on the focused control. */
function secondary() {
  const current = focusedIn(candidates());
  current?.dispatchEvent(
    new KeyboardEvent("keydown", { key: "y", code: "KeyY", bubbles: true }),
  );
}

/**
 * Controls that already use the arrow keys themselves: tabs, radios, menus,
 * sliders and text. Anywhere else an arrow moves the focus like the D-pad.
 */
const OWN_ARROWS =
  'input, select, textarea, [contenteditable], [role="tab"], [role="radio"], [role="menuitem"], [role="option"], [role="slider"], [role="spinbutton"], [role="combobox"]';
const ARROWS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

/** Starts listening; returns the cleanup. Call once, from the app root. */
export function startPadNavigation() {
  let frame = 0;
  const activity = new PadActivity();
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const pad = standardPad();
    const used = activity.read(pad);
    if (used && [...owners.values()].every((o) => o.switchesInterface))
      ui.lastDevice = "pad";
    // Without a pad, the automatic interface goes back to keyboard and mouse.
    if (!pad && ui.lastDevice === "pad") ui.lastDevice = "pointer";
    if (owners.size) return;
    if (absorbNext) {
      absorbNext = false;
      intents.absorb(pad, now);
      return;
    }
    const wanted = intents.read(pad, now);
    if (!wanted.length) return;
    for (const intent of wanted)
      if (intent === "accept") {
        tell("accept", "pad");
        accept();
      } else if (intent === "back") {
        tell("back", "pad");
        back();
      } else if (intent === "secondary") secondary();
      else if (move(intent)) tell("move", "pad");
  };
  // A pointer or a real key hands the interface back to them.
  const other = (event: Event) => {
    if (event.isTrusted) ui.lastDevice = "pointer";
  };
  // The arrow keys walk the screen like the D-pad (rows of games, the pause
  // menu), unless the focused control uses them or a game owns the input.
  const arrows = (event: KeyboardEvent) => {
    // The pad's B arrives as a synthetic Escape: told already, as the pad.
    if (!event.isTrusted) return;
    const dir = ARROWS[event.key];
    if (
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey
    )
      return;
    if (owners.size) return;
    const current = document.activeElement;
    if (current instanceof Element && current.closest(OWN_ARROWS)) {
      if (event.key === "Enter" || event.key === "Escape")
        tell(event.key === "Enter" ? "accept" : "back", "keyboard");
      return;
    }
    if (event.key === "Enter" || event.key === " ")
      return tell("accept", "keyboard");
    if (event.key === "Escape") return tell("back", "keyboard");
    if (!dir) return;
    event.preventDefault();
    if (move(dir)) tell("move", "keyboard");
  };
  frame = requestAnimationFrame(loop);
  window.addEventListener("keydown", arrows);
  window.addEventListener("pointerdown", other, true);
  window.addEventListener("keydown", other, true);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("keydown", arrows);
    window.removeEventListener("pointerdown", other, true);
    window.removeEventListener("keydown", other, true);
  };
}
