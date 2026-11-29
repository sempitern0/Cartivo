// Interface sounds (ADR-024): short CC0 clicks from Kenney's «Interface
// Sounds», served with the app (public/sounds, precached) and played with
// Web Audio. Never while a game runs, never for the mouse (see
// packages/media/src/ui-sound-gate.ts), and switchable in Ajustes › Sonido.
import {
  readUiSound,
  UiSoundGate,
  writeUiSound,
  type UiCue,
  type UiSoundState,
} from "../../../packages/media/src/ui-sound-gate.ts";
import { readSound } from "../../../packages/media/src/sound-preferences.ts";
import { onPadMove } from "./pad-navigation.svelte.ts";
import { ui } from "./input-mode.svelte.ts";

/** Below the games' level (their output gain is 0.3 at full volume). */
const LEVEL = 0.35;
const CUES: readonly UiCue[] = [
  "move",
  "select",
  "back",
  "open",
  "close",
  "error",
  "start",
];

const gate = new UiSoundGate();
let enabled = readUiSound();
let gameRunning = false;
let device: UiSoundState["device"] = "pointer";
let context: AudioContext | undefined;
const buffers = new Map<UiCue, AudioBuffer>();

/** The game took (or gave back) the speakers. */
export function setGameRunning(running: boolean) {
  gameRunning = running;
}

export const uiSoundEnabled = () => enabled;

/** «Sonidos de la interfaz»; false when the browser cannot keep it. */
export function setUiSound(on: boolean) {
  enabled = on;
  return writeUiSound(on);
}

/** Plays `cue` if the rules allow it now. Never throws, never waits. */
export function playUiCue(cue: UiCue) {
  // A pad press is no DOM event: the interface mode knows it was the pad.
  const used = ui.lastDevice === "pad" ? "pad" : device;
  if (
    !context ||
    !gate.allow(cue, performance.now(), { enabled, gameRunning, device: used })
  )
    return;
  const buffer = buffers.get(cue);
  const { volume, muted } = readSound();
  if (!buffer || muted || !volume) return;
  try {
    const source = context.createBufferSource();
    const gain = context.createGain();
    gain.gain.value = LEVEL * volume;
    source.buffer = buffer;
    source.connect(gain).connect(context.destination);
    source.start();
  } catch {
    // A closed or suspended context: the interface stays silent.
  }
}

/**
 * Starts listening; returns the cleanup. Call once, from the app root. The
 * context may only start after a key press or a click: a pad's buttons are
 * no gesture for the browser, so with a pad alone it waits for one.
 */
export function startUiSound() {
  const base = import.meta.env.BASE_URL;
  const unlock = () => {
    if (context) {
      if (context.state === "suspended") void context.resume().catch(() => {});
      return;
    }
    try {
      context = new AudioContext();
    } catch {
      return;
    }
    const audio = context;
    for (const cue of CUES)
      void fetch(`${base}sounds/${cue}.wav`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
        .then((bytes) => audio.decodeAudioData(bytes))
        .then((buffer) => void buffers.set(cue, buffer))
        .catch(() => {});
  };
  const key = (event: KeyboardEvent) => {
    if (!event.isTrusted) return;
    device = "keyboard";
    unlock();
  };
  const pointer = (event: PointerEvent) => {
    if (!event.isTrusted) return;
    device = "pointer";
    unlock();
  };
  const stopPad = onPadMove((kind, source) => {
    device = source;
    playUiCue(kind === "accept" ? "select" : kind);
  });
  window.addEventListener("keydown", key, true);
  window.addEventListener("pointerdown", pointer, true);
  return () => {
    stopPad();
    window.removeEventListener("keydown", key, true);
    window.removeEventListener("pointerdown", pointer, true);
    void context?.close().catch(() => {});
    context = undefined;
  };
}
