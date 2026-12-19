// Raw CD sectors, as dumps (.bin) keep them: a sync pattern, a header whose
// last byte is the mode, and the data after it (MODE1) or after a subheader
// too (MODE2 form 1).
export const RAW_SECTOR = 2352;

const SYNC = [0, ...Array<number>(10).fill(0xff), 0];

/** The mode of the raw data sector starting at `head`; undefined if it is not one. */
export const rawMode = (head: Uint8Array): number | undefined =>
  head.length >= 16 && SYNC.every((byte, i) => head[i] === byte)
    ? head[15]
    : undefined;
