/** Original Cartivo code, PolyForm Noncommercial-1.0.0 (repository LICENSE).
 * The ARM (32-bit) instructions the Nintendo DS fixture needs, with labels
 * and a literal pool after the code. Little-endian words, as both CPUs run.
 */
export type Condition = keyof typeof CONDITIONS;
const CONDITIONS = { eq: 0x0, ne: 0x1, al: 0xe } as const;
const DATA = {
  and: 0x0,
  tst: 0x8,
  orr: 0xc,
  mov: 0xd,
} as const;
export type DataOp = keyof typeof DATA;

export function armEmitter() {
  const code: number[] = [];
  const labels = new Map<string, number>();
  const branches: { at: number; label: string }[] = [];
  const literals: { at: number; value: number }[] = [];
  const emit = (word: number) => void code.push(word >>> 0);
  const cond = (c: Condition) => CONDITIONS[c] << 28;

  /** An 8-bit value rotated right by an even amount. */
  const immediate = (value: number) => {
    for (let turn = 0; turn < 16; turn++) {
      const v = turn
        ? ((value << (turn * 2)) | (value >>> (32 - turn * 2))) >>> 0
        : value >>> 0;
      if (v < 256) return (turn << 8) | v;
    }
    throw Error(`Inmediato ARM no representable: ${value}`);
  };
  /** tst writes no register, only flags. */
  const s = (op: DataOp) => (op === "tst" ? 1 << 20 : 0);
  const transfer =
    (opcode: number) =>
    (rd: number, rn: number, offset = 0) =>
      emit(cond("al") | opcode | (rn << 16) | (rd << 12) | offset);
  const half =
    (opcode: number) =>
    (rd: number, rn: number, offset = 0) =>
      emit(
        cond("al") |
          opcode |
          (rn << 16) |
          (rd << 12) |
          ((offset >> 4) << 8) |
          (offset & 15),
      );

  return {
    /** rd = rn op value (rn is ignored by mov). */
    op(op: DataOp, rd: number, rn: number, value: number, c: Condition = "al") {
      emit(
        cond(c) |
          (1 << 25) |
          (DATA[op] << 21) |
          s(op) |
          (rn << 16) |
          (rd << 12) |
          immediate(value),
      );
    },
    /** rd = rn op (rm shifted left; a negative shift goes right). */
    reg(op: DataOp, rd: number, rn: number, rm: number, shift = 0) {
      const kind = shift < 0 ? 1 << 5 : 0;
      emit(
        cond("al") |
          (DATA[op] << 21) |
          s(op) |
          (rn << 16) |
          (rd << 12) |
          (Math.abs(shift) << 7) |
          kind |
          rm,
      );
    },
    /** rd = any 32-bit constant. */
    li(rd: number, value: number, c: Condition = "al") {
      literals.push({ at: code.length, value: value >>> 0 });
      emit(cond(c) | 0x059f0000 | (rd << 12));
    },
    ldr: transfer(0x05900000),
    str: transfer(0x05800000),
    ldrh: half(0x01d000b0),
    strh: half(0x01c000b0),
    label(name: string) {
      labels.set(name, code.length);
    },
    b(label: string, c: Condition = "al") {
      branches.push({ at: code.length, label });
      emit(cond(c) | 0x0a000000);
    },
    link(): Uint8Array {
      for (const { at, label } of branches) {
        const target = labels.get(label);
        if (target === undefined)
          throw Error(`Etiqueta «${label}» sin definir`);
        code[at] = (code[at] | ((target - at - 2) & 0xffffff)) >>> 0;
      }
      const pool = new Map<number, number>();
      for (const { at, value } of literals) {
        let index = pool.get(value);
        if (index === undefined) {
          index = code.length;
          pool.set(value, index);
          code.push(value);
        }
        const offset = (index - at - 2) * 4;
        if (offset < 0 || offset > 0xfff)
          throw Error("Literal ARM demasiado lejos");
        code[at] = (code[at] | offset) >>> 0;
      }
      const out = new Uint8Array(code.length * 4);
      const view = new DataView(out.buffer);
      code.forEach((word, i) => view.setUint32(i * 4, word, true));
      return out;
    },
  };
}
