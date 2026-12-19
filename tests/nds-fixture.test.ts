import assert from "node:assert/strict";
import { test } from "node:test";
import { ndsControlDemo } from "../packages/fixtures/src/nds-control-demo.ts";

test("la fixture de Nintendo DS es un cartucho casero con las dos CPU", () => {
  const rom = ndsControlDemo();
  const view = new DataView(rom.buffer);
  const text = (from: number, to: number) =>
    new TextDecoder().decode(rom.subarray(from, to));
  assert.equal(text(0, 12), "CARTIVO DEMO");
  assert.equal(text(12, 16), "####", "casero: sin área segura");

  const program = (field: number) => {
    const [offset, entry, address, size] = [0, 4, 8, 12].map((i) =>
      view.getUint32(field + i, true),
    );
    assert.equal(entry, address);
    assert.ok(size > 0 && offset + size <= rom.length);
    return { offset, address, size };
  };
  const nine = program(0x20);
  const seven = program(0x30);
  assert.equal(nine.address, 0x02000000);
  assert.equal(seven.address, 0x037f8000);
  assert.ok(seven.offset >= nine.offset + nine.size, "no se solapan");

  // Sin logo: es arte de Nintendo y el arranque directo no lo mira.
  assert.ok(rom.subarray(0xc0, 0x15c).every((byte) => byte === 0));
  // CRC-16 de la cabecera: incluido su propio valor, el resto es cero.
  let crc = 0xffff;
  for (const byte of rom.subarray(0, 0x160)) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >> 1) ^ 0xa001 : crc >> 1;
  }
  assert.equal(crc, 0, "la cabecera lleva su CRC");
});
