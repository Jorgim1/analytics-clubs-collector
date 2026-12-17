import type { SupabaseClient } from "@supabase/supabase-js";

import type { LeaderboardRow, TipoRanking } from "../ea/snapshot.js";

export type ClubSnapshotRow = {
  club_id: number;
  data: string;
  skill_rating: number | null;
  divisao_atual: number | null;
  melhor_divisao: number | null;
  promocoes: number | null;
  rebaixamentos: number | null;
  nome: string | null;
  crest_asset_id: number | null;
  raw: unknown;
};

export interface SnapshotRepo {
  upsertClubSnapshot(row: ClubSnapshotRow): Promise<void>;
  upsertRankingSnapshot(
    tipo: TipoRanking,
    data: string,
    rows: LeaderboardRow[],
  ): Promise<void>;
  updateEquipeInfo(
    clubId: number,
    info: { nome: string | null; crestAssetId: number | null },
  ): Promise<void>;
}

export class SupabaseSnapshotRepo implements SnapshotRepo {
  constructor(private readonly db: SupabaseClient) {}

  async upsertClubSnapshot(row: ClubSnapshotRow): Promise<void> {
    const { error } = await this.db
      .from("snapshot_clube")
      .upsert({ ...row, atualizado_em: new Date().toISOString() }, {
        onConflict: "club_id,data",
      });
    if (error) throw new Error(`upsertClubSnapshot: ${error.message}`);
  }

  async upsertRankingSnapshot(
    tipo: TipoRanking,
    data: string,
    rows: LeaderboardRow[],
  ): Promise<void> {
    if (rows.length === 0) return;
    const payload = rows.map((r) => ({
      tipo,
      data,
      rank: r.rank,
      club_id: r.clubId,
      club_name: r.clubName,
      skill_rating: r.skillRating,
      divisao: r.divisao,
      wins: r.wins,
      ties: r.ties,
      losses: r.losses,
      goals: r.goals,
      goals_against: r.goalsAgainst,
      raw: r,
      atualizado_em: new Date().toISOString(),
    }));
    const { error } = await this.db
      .from("snapshot_ranking")
      .upsert(payload, { onConflict: "tipo,data,rank" });
    if (error) throw new Error(`upsertRankingSnapshot: ${error.message}`);
  }

  async updateEquipeInfo(
    clubId: number,
    info: { nome: string | null; crestAssetId: number | null },
  ): Promise<void> {
    const patch: Record<string, unknown> = {
      atualizado_em: new Date().toISOString(),
    };
    if (info.nome !== null) patch.nome_oficial = info.nome;
    if (info.crestAssetId !== null) patch.crest_asset_id = info.crestAssetId;
    const { error } = await this.db
      .from("equipes")
      .update(patch)
      .eq("club_id", clubId)
      .eq("excluida", false);
    if (error) throw new Error(`updateEquipeInfo: ${error.message}`);
  }
}
