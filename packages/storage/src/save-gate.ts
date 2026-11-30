// Battery RAM commits only when it may have changed (EmulatorCore.
// saveVersion): the PS2 card is 8 MiB, packed on the console's thread, and
// is committed every two seconds otherwise. Owned by the Worker's flush.

export class SaveGate<Owner> {
  #last: { owner: Owner; version: number } | undefined;

  /**
   * True when `owner` (the running core) reports the version it had at the
   * last commit. A version of 0 or none means the core cannot tell.
   */
  unchanged(owner: Owner, version: number | undefined): boolean {
    return (
      !!version && this.#last?.owner === owner && this.#last.version === version
    );
  }

  /** After a successful commit of `owner`'s save at `version`. */
  committed(owner: Owner, version: number | undefined) {
    if (version) this.#last = { owner, version };
  }

  /** The game was closed: nothing to compare with. */
  clear() {
    this.#last = undefined;
  }
}
