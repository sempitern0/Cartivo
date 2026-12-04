// «Mantener la pantalla encendida» (ADR-026): while a game runs the screen
// does not dim or lock, for any console, through the Screen Wake Lock API.
// The browser drops the lock when the page is hidden; it is taken again
// when the player comes back. Switchable in Ajustes › Pantalla.

type Sentinel = { released: boolean; release(): Promise<void> };
/** The part of `navigator.wakeLock` used here. */
export type WakeLockApi = { request(type: "screen"): Promise<Sentinel> };

export class ScreenWake {
  #api: WakeLockApi | undefined;
  #wanted = false;
  #sentinel: Sentinel | undefined;

  constructor(api: WakeLockApi | undefined) {
    this.#api = api;
  }

  /** False where the browser has no Screen Wake Lock (the screen may dim). */
  get supported() {
    return !!this.#api;
  }

  /** Keeps the screen on (a game runs) or lets it rest. */
  async set(on: boolean) {
    this.#wanted = on;
    if (on) await this.#take();
    else {
      const sentinel = this.#sentinel;
      this.#sentinel = undefined;
      await sentinel?.release().catch(() => {});
    }
  }

  /** The page is visible again: the lock the browser dropped is retaken. */
  async visible() {
    if (this.#wanted) await this.#take();
  }

  /** The request in flight: a second one waits for it instead of leaking. */
  #pending: Promise<void> | undefined;

  #take() {
    if (!this.#api || (this.#sentinel && !this.#sentinel.released))
      return Promise.resolve();
    this.#pending ??= this.#request(this.#api).finally(() => {
      this.#pending = undefined;
    });
    return this.#pending;
  }

  async #request(api: WakeLockApi) {
    try {
      this.#sentinel = await api.request("screen");
      // Released or set(false) while the request was pending.
      if (!this.#wanted) await this.set(false);
    } catch {
      // Refused (battery saver, hidden page, permissions): the screen may
      // dim as usual; the game is not affected.
      this.#sentinel = undefined;
    }
  }
}

type Store = Pick<Storage, "getItem" | "setItem">;
const KEY = "cartivo:keep-awake:v1";

/** On unless the player turned it off on this device. */
export function readKeepAwake(store?: Store): boolean {
  try {
    return (store ?? localStorage).getItem(KEY) !== "false";
  } catch {
    return true;
  }
}

/** Returns false when storage is unavailable; the choice still applies now. */
export function writeKeepAwake(on: boolean, store?: Store): boolean {
  try {
    (store ?? localStorage).setItem(KEY, String(on));
    return true;
  } catch {
    return false;
  }
}
