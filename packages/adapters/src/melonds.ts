// melonDS (C++ → standalone WebAssembly, ADR-028), Nintendo DS only, behind
// the EmulatorCore contract. cores/melonds/dist/melonds.wasm is built and
// committed by CI on explicit request; it starts games directly with
// FreeBIOS, without any Nintendo BIOS or firmware.
import type { TouchPoint } from "../../input/src/stylus.ts";
import { validateNdsRom } from "./nds-header.ts";
import {
  BridgeCore,
  libretroInputBits,
  wasmLoader,
  type Bridge,
} from "./wasm-host.ts";

type MelonDsBridge = Bridge & {
  cartivo_create(rom: number, length: number): number;
  /** The stylus on the bottom screen (0–255, 0–191), or lifted. */
  cartivo_set_touch(core: number, down: number, x: number, y: number): void;
};

const loader = wasmLoader(
  "melonDS",
  new URL("../../../cores/melonds/dist/melonds.wasm", import.meta.url),
);

/** Node tests cannot fetch file URLs: hand the bytes in before prepare(). */
export const provideMelonDsBinary = (bytes: Uint8Array) =>
  loader.provide(bytes);

/** Compiles the wasm once per Worker (lazy: only when a DS game starts). */
export const prepareMelonDs = () => loader.prepare();

/** A 0…1 position as one of `size` pixels. */
const pixel = (position: number, size: number) =>
  Math.max(0, Math.min(size - 1, Math.floor(position * size)));

export class MelonDsAdapter extends BridgeCore<MelonDsBridge> {
  /** Requires prepareMelonDs() to have finished. */
  constructor(rom: Uint8Array, save?: Uint8Array) {
    validateNdsRom(rom);
    super(
      loader.module(),
      {
        name: "melonDS",
        // Both screens, the top one over the bottom one.
        width: 256,
        height: 384,
        // The bridge reads the first twelve: the DS has no L2 or R2.
        bits: libretroInputBits,
        create: (wasm, pointer, length) => wasm.cartivo_create(pointer, length),
        battery: (saveBytes) => saveBytes > 0,
      },
      rom,
      save,
    );
  }

  touch(point?: TouchPoint) {
    this.call((wasm, core) =>
      wasm.cartivo_set_touch(
        core,
        point ? 1 : 0,
        point ? pixel(point.x, 256) : 0,
        point ? pixel(point.y, 192) : 0,
      ),
    );
  }
}
