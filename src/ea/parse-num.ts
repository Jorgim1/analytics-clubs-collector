/**
 * A API da EA envia quase todos os numeros como string (ex.: "16", "7.60").
 * Campos ausentes ou vazios viram o valor default (CA1).
 */

export function toInt(value: unknown, fallback = 0): number {
  if (value === null || value === undefined || value === "") return fallback;
  const n = Number(String(value).trim().replace(",", "."));
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

export function toFloat(value: unknown, fallback = 0): number {
  if (value === null || value === undefined || value === "") return fallback;
  const n = Number(String(value).trim().replace(",", "."));
  return Number.isFinite(n) ? n : fallback;
}

/** Texto simples: retorna null quando vazio/ausente. */
export function toText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  return s.length > 0 ? s : null;
}
