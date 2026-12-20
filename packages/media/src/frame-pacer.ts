// Turns animation-frame timestamps into emulated frames at the system's rate.
// The game never speeds up to catch up: after a stall (a slow first frame
// while the browser compiles WebAssembly, garbage collection, a busy device)
// the backlog is dropped and play continues. Only stalls that keep coming
// mean the device cannot hold the speed, and the player says so: a few with a
// core that is slow, more with one that is quick (shaders being compiled, a
// busy page), since then only the rest of the page can be the slow part.
// From then on (from the start for a demanding console, PS2) the game is paced
// in slow motion: while it cannot keep up it runs one frame per step, so
// every frame is shown and requests stay short.

export type PacerStep = { frames: number } | { tooSlow: true };

export class FramePacer {
  #rate: number;
  #maxBacklog: number;
  #tooSlow: { stalls: number; windowMs: number };
  #time = 0;
  #remainder = 0;
  #stalls: number[] = [];
  #slowMotion: boolean;
  /** What the core took per frame in the last batches, in ms. */
  #costs: number[] = [];

  /**
   * @param frameRate emulated frames per second.
   * @param maxBacklog frames behind that count as a stall (12 ≈ 200 ms).
   * @param tooSlow stalls within `windowMs` that mean the device is too slow
   *   (twice as many if the core itself is quick).
   * @param slowMotion never `tooSlow`: a slow game runs below its speed.
   */
  constructor(
    frameRate: number,
    maxBacklog = 12,
    tooSlow = { stalls: 3, windowMs: 5000 },
    slowMotion = false,
  ) {
    this.#slowMotion = slowMotion;
    this.#rate = frameRate / 1000;
    this.#maxBacklog = maxBacklog;
    this.#tooSlow = tooSlow;
  }

  /** Starts (or resumes) counting from `now`, with nothing owed. */
  start(now: number) {
    this.#time = now;
    this.#remainder = 0;
    this.#stalls = [];
  }

  /** The device is too slow for the game: paced in slow motion from `now`. */
  slowDown(now: number) {
    this.#slowMotion = true;
    this.start(now);
  }

  /** How long the core took for a batch: a slow screen is not a slow core. */
  worked(ms: number, frames: number) {
    this.#costs.push(ms / frames);
    if (this.#costs.length > 31) this.#costs.shift();
  }

  /**
   * The core alone nearly fills the time of a frame, or has not run yet. The
   * median: one batch held up for half a second says nothing of the others.
   */
  #slowCore() {
    const sorted = [...this.#costs].sort((a, b) => a - b);
    const median = sorted[sorted.length >> 1] ?? Infinity;
    return median * this.#rate > 0.8;
  }

  /** Frames to emulate now (at most 3 per call), or `tooSlow`. */
  // In slow motion the owed frames beyond the batch are kept until the
  // backlog is dropped as a stall; they never speed the game up.
  step(now: number): PacerStep {
    this.#remainder += (now - this.#time) * this.#rate;
    this.#time = now;
    if (this.#remainder > this.#maxBacklog) {
      this.#remainder = 0;
      this.#stalls = this.#stalls.filter(
        (t) => now - t < this.#tooSlow.windowMs,
      );
      this.#stalls.push(now);
      const { stalls } = this.#tooSlow;
      if (
        !this.#slowMotion &&
        this.#stalls.length >= (this.#slowCore() ? stalls : 2 * stalls)
      )
        return { tooSlow: true };
      return { frames: 1 };
    }
    // Behind in slow motion: catching up in batches would only make each
    // request longer and the picture choppier. A core quicker than the game
    // is not the one behind (a screen at 30 Hz), and batches keep its speed.
    const behind =
      this.#slowMotion &&
      now - (this.#stalls.at(-1) ?? -Infinity) < this.#tooSlow.windowMs &&
      this.#slowCore();
    const frames = Math.min(behind ? 1 : 3, Math.floor(this.#remainder));
    this.#remainder -= frames;
    return { frames };
  }
}
