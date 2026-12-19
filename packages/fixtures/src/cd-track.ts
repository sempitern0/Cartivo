/** Original Cartivo fixture, PolyForm Noncommercial-1.0.0 (repository LICENSE).
 * A volume of 2048-byte sectors as a raw 2352-byte CD track, the way discs
 * are dumped: sync, header and user data per sector, with the subheader of
 * MODE2 form 1. EDC/ECC are left zero: the cores do not check them.
 */
const SECTOR = 2048;
const RAW = 2352;

/** 0–99 as binary-coded decimal (12 → 0x12). */
const bcd = (n: number) => parseInt(String(n), 16);

export function cdTrack(iso: Uint8Array, mode: 1 | 2): Uint8Array {
  const count = iso.length / SECTOR;
  const bin = new Uint8Array(count * RAW);
  for (let lba = 0; lba < count; lba++) {
    const at = lba * RAW;
    bin.fill(0xff, at + 1, at + 11); // sync: 00 FF×10 00
    const msf = lba + 150;
    const minute = bcd(Math.floor(msf / 4500));
    const second = bcd(Math.floor(msf / 75) % 60);
    bin.set([minute, second, bcd(msf % 75), mode], at + 12);
    if (mode === 2) bin.set([0, 0, 8, 0, 0, 0, 8, 0], at + 16); // form 1, data
    bin.set(
      iso.subarray(lba * SECTOR, (lba + 1) * SECTOR),
      at + (mode === 2 ? 24 : 16),
    );
  }
  return bin;
}
