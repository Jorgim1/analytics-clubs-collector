import type { MatchResult, NormalizedClub } from "../ea/types.js";
import { findExactMatch } from "../ea/search.js";
import { searchAllTime, searchCurrentSeason } from "../ea/search.js";
import type { TeamRepo, PendingTeam } from "./team-repo.js";

/** Buscas injetaveis (permite teste sem rede). */
export type SearchDeps = {
  searchAllTime: (nome: string) => Promise<NormalizedClub[]>;
  searchCurrentSeason: (nome: string) => Promise<NormalizedClub[]>;
};

export const defaultSearchDeps: SearchDeps = {
  searchAllTime,
  searchCurrentSeason,
};

export type IdentifyOutcome =
  | { teamId: string; nome: string; status: "identificada"; clubId: number }
  | { teamId: string; nome: string; status: "aguardando"; motivo: string };

/** Busca allTime e, se nao houver match exato, currentSeason (CA1). */
async function buscarMatch(
  nome: string,
  deps: SearchDeps,
): Promise<MatchResult> {
  const allTime = await deps.searchAllTime(nome);
  const m1 = findExactMatch(allTime, nome);
  if (m1.status !== "nenhum") return m1;
  const season = await deps.searchCurrentSeason(nome);
  return findExactMatch(season, nome);
}

/** Identifica uma equipe. Retorna o desfecho para o log. */
export async function identifyTeam(
  repo: TeamRepo,
  team: PendingTeam,
  deps: SearchDeps = defaultSearchDeps,
): Promise<IdentifyOutcome> {
  const match = await buscarMatch(team.nome_cadastro, deps);

  if (match.status === "nenhum") {
    const motivo = "nenhum clube encontrado com esse nome";
    await repo.savePending(team.id, motivo);
    return { teamId: team.id, nome: team.nome_cadastro, status: "aguardando", motivo };
  }

  if (match.status === "multiplos") {
    const motivo = "mais de um clube com esse nome";
    await repo.savePending(team.id, motivo);
    return { teamId: team.id, nome: team.nome_cadastro, status: "aguardando", motivo };
  }

  const club = match.club;
  if (await repo.isClubIdUsed(club.clubId, team.id)) {
    const motivo = `clubId ${club.clubId} ja usado por outra equipe`;
    await repo.savePending(team.id, motivo);
    return { teamId: team.id, nome: team.nome_cadastro, status: "aguardando", motivo };
  }

  await repo.saveIdentified(team.id, {
    club_id: club.clubId,
    nome_oficial: club.clubName,
    crest_asset_id: club.crestAssetId,
    kit_color1: club.cor1,
    kit_color2: club.cor2,
    kit_color3: club.cor3,
    cor1: club.cor1,
    cor2: club.cor2,
    cor3: club.cor3,
  });
  return {
    teamId: team.id,
    nome: team.nome_cadastro,
    status: "identificada",
    clubId: club.clubId,
  };
}

/** Identifica todas as equipes pendentes. Uma falha nao interrompe as demais. */
export async function identifyPendingTeams(
  repo: TeamRepo,
  deps: SearchDeps = defaultSearchDeps,
): Promise<IdentifyOutcome[]> {
  const teams = await repo.getPendingTeams();
  const outcomes: IdentifyOutcome[] = [];
  for (const team of teams) {
    try {
      outcomes.push(await identifyTeam(repo, team, deps));
    } catch (err) {
      const motivo = `erro na identificacao: ${(err as Error).message}`;
      try {
        await repo.savePending(team.id, motivo);
      } catch {
        // se ate o savePending falhar, seguimos para a proxima equipe
      }
      outcomes.push({
        teamId: team.id,
        nome: team.nome_cadastro,
        status: "aguardando",
        motivo,
      });
    }
  }
  return outcomes;
}
