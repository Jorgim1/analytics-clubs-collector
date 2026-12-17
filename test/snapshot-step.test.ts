import { describe, expect, it } from "vitest";

import type {
  ClubInfo,
  LeaderboardRow,
  OverallStats,
  TipoRanking,
} from "../src/ea/snapshot.js";
import {
  snapshotClub,
  snapshotRankings,
  type SnapshotDeps,
} from "../src/steps/snapshot.js";
import type {
  ClubSnapshotRow,
  SnapshotRepo,
} from "../src/steps/snapshot-repo.js";

class FakeSnapshotRepo implements SnapshotRepo {
  clubSnapshots: ClubSnapshotRow[] = [];
  rankings: Array<{ tipo: TipoRanking; data: string; rows: LeaderboardRow[] }> = [];
  equipeUpdates: Array<{ clubId: number; nome: string | null }> = [];

  async upsertClubSnapshot(row: ClubSnapshotRow): Promise<void> {
    this.clubSnapshots.push(row);
  }
  async upsertRankingSnapshot(
    tipo: TipoRanking,
    data: string,
    rows: LeaderboardRow[],
  ): Promise<void> {
    this.rankings.push({ tipo, data, rows });
  }
  async updateEquipeInfo(
    clubId: number,
    info: { nome: string | null; crestAssetId: number | null },
  ): Promise<void> {
    this.equipeUpdates.push({ clubId, nome: info.nome });
  }
}

const info: ClubInfo = { name: "TKV eSports", crestAssetId: 99160819 };
const stats: OverallStats = {
  skillRating: 1620,
  promocoes: 2,
  rebaixamentos: 0,
  melhorDivisao: 3,
  divisaoAtual: 3,
};

function makeDeps(over: Partial<SnapshotDeps> = {}): SnapshotDeps {
  return {
    fetchClubInfo: async () => info,
    fetchOverallStats: async () => stats,
    fetchLeaderboard: async () => [],
    today: () => "2026-09-29",
    ...over,
  };
}

const club = { equipeId: "e1", clubId: 41937, nome: "TKV eSports" };

describe("snapshotClub", () => {
  it("grava o snapshot do dia e atualiza a equipe (CA1/CA2)", async () => {
    const repo = new FakeSnapshotRepo();
    const out = await snapshotClub(club, repo, makeDeps());
    expect(out.status).toBe("ok");
    expect(repo.clubSnapshots).toHaveLength(1);
    expect(repo.clubSnapshots[0].skill_rating).toBe(1620);
    expect(repo.clubSnapshots[0].data).toBe("2026-09-29");
    expect(repo.equipeUpdates[0].nome).toBe("TKV eSports");
  });

  it("erro no fetch vira status erro sem lancar (CA4)", async () => {
    const repo = new FakeSnapshotRepo();
    const out = await snapshotClub(
      club,
      repo,
      makeDeps({
        fetchOverallStats: async () => {
          throw new Error("403");
        },
      }),
    );
    expect(out.status).toBe("erro");
    expect(repo.clubSnapshots).toHaveLength(0);
  });
});

describe("snapshotRankings", () => {
  it("grava temporada e historico (CA3)", async () => {
    const repo = new FakeSnapshotRepo();
    const rows: LeaderboardRow[] = [
      {
        rank: 1,
        clubId: 1,
        clubName: "A",
        skillRating: 2000,
        divisao: 1,
        wins: 10,
        ties: 2,
        losses: 1,
        goals: 40,
        goalsAgainst: 10,
      },
    ];
    const res = await snapshotRankings(repo, makeDeps({ fetchLeaderboard: async () => rows }));
    expect(res.every((r) => r.status === "ok")).toBe(true);
    const tipos = repo.rankings.map((r) => r.tipo);
    expect(tipos).toContain("temporada");
    expect(tipos).toContain("historico");
  });
});
