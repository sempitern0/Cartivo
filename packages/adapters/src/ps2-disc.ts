// A PlayStation 2 disc as the one stream Play! reads (ADR-022 §3): under
// Emscripten it has a single image, whatever file it asks for. A one-file
// image is passed as it is. A CD dump (.cue with its .bin, or the .bin
// alone) becomes its tracks one after another, named .iso so that Play!
// detects the sectors by itself.
// Play! reads raw sectors as CD-ROM XA (MODE2) only, and tells the game
// «this is a CD» only for those: MODE1 sectors are rewritten to that layout
// as they are read, never reduced to their 2048 bytes of data (a DVD's).
import type { DiscImage } from "./disc.ts";
import type { DiscPart } from "../../storage/src/disc-identity.ts";
import { cueFiles } from "../../storage/src/cue.ts";
import { rawMode, RAW_SECTOR } from "../../storage/src/cd-sector.ts";

export type Ps2DiscDevice = {
  /** The path Play! opens: it takes the format from the extension. */
  path: string;
  size: number;
  /** The bytes at `position`; fewer than `size` at the end of the disc. */
  read(position: number, size: number): Uint8Array;
};

/** MODE1 (data at 16) as MODE2 form 1 (subheader at 16, data at 24). */
function toXa(sector: Uint8Array): Uint8Array {
  if (rawMode(sector) !== 1) return sector; // an audio sector, as it is
  const xa = new Uint8Array(sector.length);
  xa.set(sector.subarray(0, 15));
  xa[15] = 2;
  xa[18] = xa[22] = 8; // subheader, twice: data
  xa.set(sector.subarray(16, 16 + 2048), 24);
  return xa;
}

export function ps2DiscDevice(disc: DiscImage): Ps2DiscDevice {
  const image = disc.primary;
  const extension = image.name.slice(image.name.lastIndexOf(".")).toLowerCase();
  let tracks: DiscPart[] = [image];
  if (extension === ".cue") {
    const sheet = new TextDecoder().decode(
      disc.read(image, 0, image.blob.size),
    );
    tracks = cueFiles(sheet).map((name) => {
      const track = disc.find(name);
      if (!track) throw Error(`Falta la pista «${name}» del disco.`);
      return track;
    });
    if (!tracks.length)
      throw Error(`«${image.name}» no nombra ninguna pista del disco.`);
  }
  const size = tracks.reduce((sum, track) => sum + track.blob.size, 0);

  /** Straight from the player's files, across tracks. */
  const stored = (position: number, length: number) => {
    const out = new Uint8Array(Math.max(0, Math.min(length, size - position)));
    let start = 0;
    let filled = 0;
    for (const track of tracks) {
      const end = start + track.blob.size;
      const at = position + filled;
      if (filled < out.length && at < end) {
        const bytes = disc.read(track, at - start, out.length - filled);
        out.set(bytes, filled);
        filled += bytes.length;
      }
      start = end;
    }
    return out;
  };

  const dump = extension === ".cue" || extension === ".bin";
  const path = `/disc${dump ? ".iso" : extension}`;
  if (!dump || rawMode(stored(0, 16)) !== 1)
    return { path, size, read: stored };
  return {
    path,
    size,
    read(position, length) {
      const first = Math.floor(position / RAW_SECTOR) * RAW_SECTOR;
      const last = Math.ceil((position + length) / RAW_SECTOR) * RAW_SECTOR;
      const sectors = stored(first, last - first);
      for (let at = 0; at < sectors.length; at += RAW_SECTOR)
        sectors.set(toXa(sectors.subarray(at, at + RAW_SECTOR)), at);
      return sectors.slice(position - first, position - first + length);
    },
  };
}
