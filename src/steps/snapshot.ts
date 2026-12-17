import {
  fetchClubInfo,
  fetchLeaderboard,
  fetchOverallStats,
  today,
  type ClubInfo,
  type LeaderboardRow,
  type OverallStats,
  type TipoRanking,
} from "../ea/snapshot.js";
import type { ClubToCollect } from "./club-repo.js";
import type { SnapshotRepo } from "./snapshot-repo.js";

export type SnapshotDeps = {
  fetchClubInfo: (clubId: number) => Promise<ClubInfo>;
  fetchOverallStats: (clubId: number) => Promise<OverallStats>;
  fetchLeaderboard: (tipo: TipoRanking) => Promise<LeaderboardRow[]>;
  today: () => string;
};

export const defaultSnapshotDeps: SnapshotDeps = {
  fetchClubInfo,
  fetchOverallStats,
  fetchLeaderboard,
  today,
};

export type SnapshotOutcome = {
  clubId: number;
  nome: string;
  status: "ok" | "erro";
  erro?: string;
};

/** Snapshot de um clube (nunca lanca - CA4). */
export async function snapshotClub(
  club: ClubToCollect,
  repo: SnapshotRepo,
  deps: SnapshotDeps = defaultSnapshotDeps,
): Promise<SnapshotOutcome> {
  try {
    const [info, stats] = await Promise.all([
      deps.fetchClubInfo(club.clubId),
      deps.fetchOverallStats(club.clubId),
    ]);
    await repo.upsertClubSnapshot({
      club_id: club.clubId,
      data: deps.today(),
      skill_rating: stats.skillRating,
      divisao_atual: stats.divisaoAtual,
      melhor_divisao: stats.melhorDivisao,
      promocoes: stats.promocoes,
      rebaixamentos: stats.rebaixamentos,
      nome: info.name,
      crest_asset_id: info.crestAssetId,
      raw: { info, stats },
    });
    await repo.updateEquipeInfo(club.clubId, {
      nome: info.name,
      crestAssetId: info.crestAssetId,
    });
    return { clubId: club.clubId, nome: club.nome, status: "ok" };
  } catch (err) {
    return {
      clubId: club.clubId,
      nome: club.nome,
      status: "erro",
      erro: (err as Error).message,
    };
  }
}

/** Snapshot de todos os clubes. Falha de um nao interrompe os demais (CA4). */
export async function snapshotAllClubs(
  clubs: ClubToCollect[],
  repo: SnapshotRepo,
  deps: SnapshotDeps = defaultSnapshotDeps,
): Promise<SnapshotOutcome[]> {
  const out: SnapshotOutcome[] = [];
  for (const club of clubs) {
    out.push(await snapshotClub(club, repo, deps));
  }
  return out;
}

/** Grava os rankings do dia (temporada e historico). Nunca lanca (CA4). */
export async function snapshotRankings(
  repo: SnapshotRepo,
  deps: SnapshotDeps = defaultSnapshotDeps,
): Promise<{ tipo: TipoRanking; status: "ok" | "erro"; erro?: string }[]> {
  const data = deps.today();
  const tipos: TipoRanking[] = ["temporada", "historico"];
  const results: { tipo: TipoRanking; status: "ok" | "erro"; erro?: string }[] =
    [];
  for (const tipo of tipos) {
    try {
      const rows = await deps.fetchLeaderboard(tipo);
      await repo.upsertRankingSnapshot(tipo, data, rows);
      results.push({ tipo, status: "ok" });
    } catch (err) {
      results.push({ tipo, status: "erro", erro: (err as Error).message });
    }
  }
  return results;
}
