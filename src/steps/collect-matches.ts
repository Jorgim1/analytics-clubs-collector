import { EaBlockedError } from "../ea/http.js";
import {
  fetchClubMatches,
  type MatchType,
  type RawMatch,
} from "../ea/matches.js";
import type { ClubToCollect } from "./club-repo.js";

/** Tipos coletados nesta versao. Para reativar a liga, inclua 'leagueMatch'. */
export const COLETAR_TIPOS: MatchType[] = ["friendlyMatch"];

export type CollectStatus = "ok" | "bloqueado" | "erro";

export type CollectSummary = {
  clubId: number;
  nome: string;
  retornadas: number;
  novas: number;
  ignoradas: number;
  status: CollectStatus;
  erro?: string;
};

/**
 * Processa as partidas cruas de um clube e devolve quantas sao novas e quantas
 * foram ignoradas. A implementacao real (gravar as novas) e a HT006; o default
 * conta tudo como ignorado, mantendo o resumo honesto ate la.
 */
export type MatchProcessor = (
  clubId: number,
  raws: RawMatch[],
) => Promise<{ novas: number; ignoradas: number }>;

const defaultProcessor: MatchProcessor = async (_clubId, raws) => ({
  novas: 0,
  ignoradas: raws.length,
});

export type CollectDeps = {
  fetchMatches: (clubId: number, type: MatchType) => Promise<RawMatch[]>;
  processMatches: MatchProcessor;
};

export const defaultCollectDeps: CollectDeps = {
  fetchMatches: fetchClubMatches,
  processMatches: defaultProcessor,
};

/**
 * Coleta as partidas de UM clube. Nunca lanca: qualquer falha vira status no
 * resumo (CA3). Trata 403 como bloqueio (CA2).
 */
export async function collectClubMatches(
  club: ClubToCollect,
  deps: CollectDeps = defaultCollectDeps,
): Promise<CollectSummary> {
  const base: CollectSummary = {
    clubId: club.clubId,
    nome: club.nome,
    retornadas: 0,
    novas: 0,
    ignoradas: 0,
    status: "ok",
  };
  try {
    let retornadas = 0;
    let novas = 0;
    let ignoradas = 0;
    for (const tipo of COLETAR_TIPOS) {
      const raws = await deps.fetchMatches(club.clubId, tipo);
      retornadas += raws.length;
      const r = await deps.processMatches(club.clubId, raws);
      novas += r.novas;
      ignoradas += r.ignoradas;
    }
    return { ...base, retornadas, novas, ignoradas, status: "ok" };
  } catch (err) {
    if (err instanceof EaBlockedError) {
      return { ...base, status: "bloqueado", erro: err.message };
    }
    return { ...base, status: "erro", erro: (err as Error).message };
  }
}

/**
 * Coleta as partidas de todos os clubes. A falha de um nao interrompe os
 * demais (CA3). Retorna o resumo por clube (CA4).
 */
export async function collectAllMatches(
  clubs: ClubToCollect[],
  deps: CollectDeps = defaultCollectDeps,
): Promise<CollectSummary[]> {
  const summaries: CollectSummary[] = [];
  for (const club of clubs) {
    summaries.push(await collectClubMatches(club, deps));
  }
  return summaries;
}

/** Monta as linhas do resumo por clube para log (CA4). */
export function formatSummary(summaries: CollectSummary[]): string {
  const linhas = summaries.map((s) => {
    if (s.status === "bloqueado") {
      return `  [BLOQUEADO] ${s.nome} (${s.clubId}): EA respondeu 403`;
    }
    if (s.status === "erro") {
      return `  [ERRO] ${s.nome} (${s.clubId}): ${s.erro}`;
    }
    return `  [OK] ${s.nome} (${s.clubId}): ${s.retornadas} retornadas, ${s.novas} novas, ${s.ignoradas} ignoradas`;
  });
  return ["Resumo da coleta por clube:", ...linhas].join("\n");
}
