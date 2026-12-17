import { fetchEa } from "./http.js";
import { toInt, toText } from "./parse-num.js";

export type ClubInfo = {
  name: string | null;
  crestAssetId: number | null;
};

export type OverallStats = {
  skillRating: number | null;
  promocoes: number | null;
  rebaixamentos: number | null;
  melhorDivisao: number | null;
  divisaoAtual: number | null;
};

export type TipoRanking = "temporada" | "historico";

export type LeaderboardRow = {
  rank: number;
  clubId: number;
  clubName: string | null;
  skillRating: number | null;
  divisao: number | null;
  wins: number | null;
  ties: number | null;
  losses: number | null;
  goals: number | null;
  goalsAgainst: number | null;
};

function intOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = toInt(v, Number.NaN);
  return Number.isNaN(n) ? null : n;
}

/** Data local no formato YYYY-MM-DD (sem shift de fuso). */
export function today(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** clubs/info vem indexado pelo clubId. */
export function parseClubInfo(json: unknown, clubId: number): ClubInfo {
  const obj = (json ?? {}) as Record<string, { name?: string; customKit?: { crestAssetId?: string | number } }>;
  const c = obj[String(clubId)];
  if (!c) return { name: null, crestAssetId: null };
  return {
    name: toText(c.name),
    crestAssetId: intOrNull(c.customKit?.crestAssetId),
  };
}

type RawOverall = {
  skillRating?: string | number;
  promotions?: string | number;
  relegations?: string | number;
  bestDivision?: string | number | null;
  currentDivision?: string | number | null;
};

/** clubs/overallStats vem como array com 1 item por clube. */
export function parseOverallStats(json: unknown): OverallStats {
  const arr = Array.isArray(json) ? (json as RawOverall[]) : [];
  const s = arr[0] ?? {};
  return {
    skillRating: intOrNull(s.skillRating),
    promocoes: intOrNull(s.promotions),
    rebaixamentos: intOrNull(s.relegations),
    melhorDivisao: intOrNull(s.bestDivision),
    divisaoAtual: intOrNull(s.currentDivision),
  };
}

type RawLeaderboard = {
  rank?: string | number;
  clubId?: string | number;
  clubName?: string;
  skillRating?: string | number;
  currentDivision?: string | number;
  wins?: string | number;
  ties?: string | number;
  losses?: string | number;
  goals?: string | number;
  goalsAgainst?: string | number;
};

export function parseLeaderboard(json: unknown): LeaderboardRow[] {
  if (!Array.isArray(json)) return [];
  const rows: LeaderboardRow[] = [];
  for (const raw of json as RawLeaderboard[]) {
    const clubId = intOrNull(raw.clubId);
    const rank = intOrNull(raw.rank);
    if (clubId === null || rank === null) continue;
    rows.push({
      rank,
      clubId,
      clubName: toText(raw.clubName),
      skillRating: intOrNull(raw.skillRating),
      divisao: intOrNull(raw.currentDivision),
      wins: intOrNull(raw.wins),
      ties: intOrNull(raw.ties),
      losses: intOrNull(raw.losses),
      goals: intOrNull(raw.goals),
      goalsAgainst: intOrNull(raw.goalsAgainst),
    });
  }
  return rows;
}

export async function fetchClubInfo(clubId: number): Promise<ClubInfo> {
  const json = await fetchEa(`clubs/info?clubIds=${clubId}`);
  return parseClubInfo(json, clubId);
}

export async function fetchOverallStats(clubId: number): Promise<OverallStats> {
  const json = await fetchEa(`clubs/overallStats?clubIds=${clubId}`);
  return parseOverallStats(json);
}

export async function fetchLeaderboard(
  tipo: TipoRanking,
): Promise<LeaderboardRow[]> {
  const endpoint =
    tipo === "temporada" ? "currentSeasonLeaderboard" : "allTimeLeaderboard";
  const json = await fetchEa(`${endpoint}?count=100`);
  return parseLeaderboard(json);
}
