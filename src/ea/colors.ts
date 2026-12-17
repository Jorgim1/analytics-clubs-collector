/**
 * As cores do uniforme vem da EA como inteiro decimal RGB, geralmente em
 * string (ex.: "15921906"). Convertemos para hex #RRGGBB (HT011 CA3).
 */
export function decimalToHex(value: string | number): string | null {
  const n = typeof value === "string" ? Number(value.trim()) : value;
  if (!Number.isFinite(n) || n < 0 || n > 0xffffff) return null;
  const hex = Math.round(n).toString(16).padStart(6, "0").toUpperCase();
  return `#${hex}`;
}
