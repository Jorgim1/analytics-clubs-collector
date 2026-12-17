import type { SupabaseClient } from "@supabase/supabase-js";

/** Clube pronto para coleta de partidas. */
export type ClubToCollect = {
  equipeId: string;
  clubId: number;
  nome: string;
};

export interface ClubRepo {
  /** Equipes ativas e identificadas (com club_id). */
  getActiveIdentifiedClubs(): Promise<ClubToCollect[]>;
  /** Marca a data da ultima coleta da equipe. */
  touchLastCollection(equipeId: string): Promise<void>;
}

export class SupabaseClubRepo implements ClubRepo {
  constructor(private readonly db: SupabaseClient) {}

  async getActiveIdentifiedClubs(): Promise<ClubToCollect[]> {
    const { data, error } = await this.db
      .from("equipes")
      .select("id, club_id, nome_oficial, nome_cadastro")
      .eq("excluida", false)
      .eq("status_identificacao", "identificada")
      .not("club_id", "is", null);
    if (error) throw new Error(`getActiveIdentifiedClubs: ${error.message}`);
    return (data ?? []).map((r) => ({
      equipeId: r.id as string,
      clubId: Number(r.club_id),
      nome: (r.nome_oficial as string) ?? (r.nome_cadastro as string),
    }));
  }

  async touchLastCollection(equipeId: string): Promise<void> {
    const { error } = await this.db
      .from("equipes")
      .update({ ultima_coleta_em: new Date().toISOString() })
      .eq("id", equipeId);
    if (error) throw new Error(`touchLastCollection: ${error.message}`);
  }
}
