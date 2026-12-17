import type { SupabaseClient } from "@supabase/supabase-js";

/** Equipe aguardando identificacao (subset das colunas de `equipes`). */
export type PendingTeam = {
  id: string;
  nome_cadastro: string;
};

/** Dados gravados quando a equipe e identificada (HT011 CA2/CA3). */
export type IdentifiedData = {
  club_id: number;
  nome_oficial: string;
  crest_asset_id: number | null;
  kit_color1: string | null;
  kit_color2: string | null;
  kit_color3: string | null;
  cor1: string | null;
  cor2: string | null;
  cor3: string | null;
};

/**
 * Abstracao do acesso as equipes. A implementacao real usa Supabase; os testes
 * usam um fake in-memory, mantendo a orquestracao da HT011 deterministica.
 */
export interface TeamRepo {
  /** Equipes ativas, sem club_id e aguardando identificacao. */
  getPendingTeams(): Promise<PendingTeam[]>;
  /** True se o club_id ja pertence a outra equipe ativa. */
  isClubIdUsed(clubId: number, exceptTeamId: string): Promise<boolean>;
  /** Marca a equipe como identificada e grava os dados do clube. */
  saveIdentified(teamId: string, data: IdentifiedData): Promise<void>;
  /** Mantem a equipe aguardando e registra o motivo (HT011 CA4). */
  savePending(teamId: string, motivo: string): Promise<void>;
}

/** Implementacao do TeamRepo sobre o Supabase (service role). */
export class SupabaseTeamRepo implements TeamRepo {
  constructor(private readonly db: SupabaseClient) {}

  async getPendingTeams(): Promise<PendingTeam[]> {
    const { data, error } = await this.db
      .from("equipes")
      .select("id, nome_cadastro")
      .is("club_id", null)
      .eq("excluida", false)
      .eq("status_identificacao", "aguardando_identificacao");
    if (error) throw new Error(`getPendingTeams: ${error.message}`);
    return (data ?? []) as PendingTeam[];
  }

  async isClubIdUsed(clubId: number, exceptTeamId: string): Promise<boolean> {
    const { data, error } = await this.db
      .from("equipes")
      .select("id")
      .eq("club_id", clubId)
      .eq("excluida", false)
      .neq("id", exceptTeamId);
    if (error) throw new Error(`isClubIdUsed: ${error.message}`);
    return (data ?? []).length > 0;
  }

  async saveIdentified(teamId: string, data: IdentifiedData): Promise<void> {
    const { error } = await this.db
      .from("equipes")
      .update({
        ...data,
        status_identificacao: "identificada",
        motivo_pendencia: null,
        atualizado_em: new Date().toISOString(),
      })
      .eq("id", teamId);
    if (error) throw new Error(`saveIdentified: ${error.message}`);
  }

  async savePending(teamId: string, motivo: string): Promise<void> {
    const { error } = await this.db
      .from("equipes")
      .update({
        status_identificacao: "aguardando_identificacao",
        motivo_pendencia: motivo,
        atualizado_em: new Date().toISOString(),
      })
      .eq("id", teamId);
    if (error) throw new Error(`savePending: ${error.message}`);
  }
}
