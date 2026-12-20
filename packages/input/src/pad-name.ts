/** Pads whose own name says nothing («Wireless Controller»), by their ids. */
const generic: Record<string, string> = {
  "054c:05c4": "DualShock 4",
  "054c:09cc": "DualShock 4",
  "054c:0ce6": "DualSense",
  "054c:0df2": "DualSense Edge",
  "054c:0268": "DualShock 3",
};

/**
 * A pad's name as people know it: the browser's id without its technical
 * parts (Chromium's «(STANDARD GAMEPAD Vendor… Product…)», Firefox's
 * «vendor-product-» prefix). Empty ids read «Mando».
 */
export function padName(id: string): string {
  const name = id
    .replace(/\([^)]*\)/g, "")
    .replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, "")
    .trim();
  if (/^(wireless controller)?$/i.test(name)) {
    const [, vendor, product] =
      /(?:vendor: *)?([0-9a-f]{4})(?:-| *product: *)([0-9a-f]{4})/i.exec(id) ??
      [];
    return generic[`${vendor}:${product}`.toLowerCase()] ?? (name || "Mando");
  }
  return name;
}
