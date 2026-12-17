import { fetchEa } from "./http.js";

/** Tipos de partida da EA. Nesta versao so coletamos amistosos (RN02). */
export type MatchType = "friendlyMatch" | "leagueMatch" | "playoffMatch";

/** Partida crua da EA (estrutura completa parseada na HT006). */
export type RawMatch = {
  matchId?: string | number;
  timestamp?: number;
  clubs?: Record<string, unknown>;
  players?: Record<string, Record<string, unknown>>;
  [key: string]: unknown;
};

/** Extrai o matchId como string (identificador unico). */
export function getMatchId(raw: RawMatch): string | null {
  if (raw?.matchId === undefined || raw?.matchId === null) return null;
  return String(raw.matchId);
}

/** Extrai os clubIds presentes na partida (chaves de `clubs`). */
export function getClubIds(raw: RawMatch): number[] {
  if (!raw?.clubs || typeof raw.clubs !== "object") return [];
  return Object.keys(raw.clubs)
    .map((k) => Number(k))
    .filter((n) => Number.isFinite(n));
}

/** Teto de partidas por requisicao aceito pela EA (RN01). */
export const MAX_RESULT_COUNT = 10;

/**
 * Busca as ultimas partidas de um clube (a EA devolve no maximo 10 - RN01).
 * Envia maxResultCount para pedir a janela cheia por tipo.
 */
export async function fetchClubMatches(
  clubId: number,
  matchType: MatchType = "friendlyMatch",
): Promise<RawMatch[]> {
  const json = await fetchEa(
    `clubs/matches?clubIds=${clubId}&matchType=${matchType}&maxResultCount=${MAX_RESULT_COUNT}`,
  );
  return Array.isArray(json) ? (json as RawMatch[]) : [];
}
