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
  return name || "Mando";
}
