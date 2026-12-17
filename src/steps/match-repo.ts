import type { SupabaseClient } from "@supabase/supabase-js";

import { isRealPlayerName, type ParsedMatch } from "../ea/parse-match.js";

/** Mapa club_id -> equipe_id (equipes cadastradas). */
export type ClubEquipeMap = Map<number, string>;

export interface MatchRepo {
  /** Quais desses match_id ja existem na base (inclui editadas/removidas). */
  getExistingMatchIds(ids: string[]): Promise<Set<string>>;
  /** Mapa club_id -> equipe_id das equipes ativas. */
  getClubEquipeMap(clubIds: number[]): Promise<ClubEquipeMap>;
  /** Grava uma partida nova (partidas + partida_clube + partida_jogador). */
  insertMatch(parsed: ParsedMatch, clubEquipe: ClubEquipeMap): Promise<void>;
  /**
   * Para uma partida JA existente, atualiza SOMENTE o `playername` de linhas
   * cujo nome atual e NULL/'-' quando a EA agora devolve um nome real. Nao toca
   * em nenhuma outra coluna. Retorna quantas linhas foram corrigidas (log/contagem).
   */
  reconcilePlayerNames(parsed: ParsedMatch): Promise<number>;
}

export class SupabaseMatchRepo implements MatchRepo {
  constructor(private readonly db: SupabaseClient) {}

  async getExistingMatchIds(ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const { data, error } = await this.db
      .from("partidas")
      .select("match_id")
      .in("match_id", ids);
    if (error) throw new Error(`getExistingMatchIds: ${error.message}`);
    return new Set((data ?? []).map((r) => String(r.match_id)));
  }

  async getClubEquipeMap(clubIds: number[]): Promise<ClubEquipeMap> {
    const map: ClubEquipeMap = new Map();
    if (clubIds.length === 0) return map;
    const { data, error } = await this.db
      .from("equipes")
      .select("id, club_id")
      .in("club_id", clubIds)
      .eq("excluida", false);
    if (error) throw new Error(`getClubEquipeMap: ${error.message}`);
    for (const r of data ?? []) {
      if (r.club_id !== null) map.set(Number(r.club_id), r.id as string);
    }
    return map;
  }

  async insertMatch(
    parsed: ParsedMatch,
    clubEquipe: ClubEquipeMap,
  ): Promise<void> {
    // 1) partidas (uma linha por match_id). onConflict do nothing: nao sobrescreve.
    const { error: ePartida } = await this.db
      .from("partidas")
      .upsert(
        {
          match_id: parsed.matchId,
          match_type: parsed.matchType,
          timestamp_epoch: parsed.timestampEpoch,
          raw: parsed.raw,
        },
        { onConflict: "match_id", ignoreDuplicates: true },
      );
    if (ePartida) throw new Error(`insert partidas: ${ePartida.message}`);

    // 2) partida_clube (uma por clube presente). status_abandono da partida (HT012).
    const clubeRows = parsed.clubs.map((c) => ({
      match_id: parsed.matchId,
      club_id: c.club_id,
      equipe_id: clubEquipe.get(c.club_id) ?? null,
      gols: c.gols,
      gols_contra: c.gols_contra,
      resultado: c.resultado,
      adversario_club_id: c.adversario_club_id,
      adversario_nome: c.adversario_nome,
      status_abandono: parsed.statusAbandono,
      raw_clube: c.raw_clube,
    }));
    const { error: eClube } = await this.db
      .from("partida_clube")
      .upsert(clubeRows, {
        onConflict: "match_id,club_id",
        ignoreDuplicates: true,
      });
    if (eClube) throw new Error(`insert partida_clube: ${eClube.message}`);

    // 3) partida_jogador (uma por jogador humano dos dois times)
    const jogadorRows = parsed.players.map((p) => ({
      match_id: parsed.matchId,
      club_id: p.club_id,
      persona_id: p.persona_id,
      equipe_id: clubEquipe.get(p.club_id) ?? null,
      playername: p.playername,
      pos: p.pos,
      rating: p.rating,
      gols: p.gols,
      assistencias: p.assistencias,
      chutes: p.chutes,
      passes_tentados: p.passes_tentados,
      passes_certos: p.passes_certos,
      desarmes_tentados: p.desarmes_tentados,
      desarmes_certos: p.desarmes_certos,
      defesas: p.defesas,
      gols_sofridos: p.gols_sofridos,
      clean_sheet_def: p.clean_sheet_def,
      clean_sheet_gk: p.clean_sheet_gk,
      mom: p.mom,
      cartoes_vermelhos: p.cartoes_vermelhos,
      seconds_played: p.seconds_played,
      raw_jogador: p.raw_jogador,
    }));
    if (jogadorRows.length > 0) {
      const { error: eJog } = await this.db
        .from("partida_jogador")
        .upsert(jogadorRows, {
          onConflict: "match_id,club_id,persona_id",
          ignoreDuplicates: true,
        });
      if (eJog) throw new Error(`insert partida_jogador: ${eJog.message}`);
    }
  }

  async reconcilePlayerNames(parsed: ParsedMatch): Promise<number> {
    let corrigidas = 0;
    for (const p of parsed.players) {
      // So reconcilia quando o valor NOVO vindo da EA e um nome real; jogadores
      // com nome ausente/placeholder sao ignorados (nunca grava "-").
      if (!isRealPlayerName(p.playername)) continue;
      // UPDATE direcionado: so atinge linhas cujo nome atual e NULL ou "-".
      // Nenhuma outra coluna e tocada.
      const { data, error } = await this.db
        .from("partida_jogador")
        .update({ playername: p.playername })
        .eq("match_id", parsed.matchId)
        .eq("club_id", p.club_id)
        .eq("persona_id", p.persona_id)
        .or("playername.is.null,playername.eq.-")
        .select("persona_id");
      if (error) throw new Error(`reconcilePlayerNames: ${error.message}`);
      corrigidas += data?.length ?? 0;
    }
    return corrigidas;
  }
}
