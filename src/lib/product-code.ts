/** How product codes are compared: ignoring case, spaces and dashes, so
 * "SRV-001", "srv 001" and "SRV001" count as the same code. */
export function codeKey(code: string | null | undefined): string {
  return String(code ?? "")
    .toLowerCase()
    .replace(/[\s-]+/g, "");
}

/** The code after the highest number in use: SRV-006 after SRV-005 (a new product starts with it). */
export function nextProductCode(codes: (string | null | undefined)[], prefix = "SRV"): string {
  // Only plain numbered codes count (not random ones like SRV-7K39)
  const numbered = new RegExp(`^${prefix}[\\s-]*(\\d+)$`, "i");
  const top = Math.max(0, ...codes.map((c) => Number(numbered.exec((c ?? "").trim())?.[1] ?? 0)));
  return `${prefix}-${String(top + 1).padStart(3, "0")}`;
}
