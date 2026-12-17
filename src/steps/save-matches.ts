import { config } from "../config.js";
import { getMatchId, type RawMatch } from "../ea/matches.js";
import { parseMatch } from "../ea/parse-match.js";
import type { MatchProcessor } from "./collect-matches.js";
import type { MatchRepo } from "./match-repo.js";

export type SaveOptions = {
  /** Limite de abandono em segundos (HT012). Default: config. */
  limiteAbandono?: number;
};

/**
 * Cria o processador de partidas (HT006) usado pela coleta (HT005):
 * grava apenas as partidas com match_id inexistente na base e conta quantas
 * sao novas e quantas foram ignoradas (ja existentes, invalidas ou com erro).
 * O status de abandono (HT012) e calculado no parse com o limite da config.
 */
export function makeMatchProcessor(
  repo: MatchRepo,
  options: SaveOptions = {},
): MatchProcessor {
  const limiteAbandono = options.limiteAbandono ?? config.abandonoLimiteSegundos;
  return async (_clubId: number, raws: RawMatch[]) => {
    if (raws.length === 0) return { novas: 0, ignoradas: 0 };

    const ids = raws
      .map((r) => getMatchId(r))
      .filter((id): id is string => id !== null);
    const existentes = await repo.getExistingMatchIds(ids);

    let novas = 0;
    let ignoradas = 0;

    for (const raw of raws) {
      const parsed = parseMatch(raw, limiteAbandono);
      // Partida invalida: ignora.
      if (!parsed) {
        ignoradas += 1;
        continue;
      }
      // Partida ja existente: nao regrava (CA3/RN04), mas reconcilia o
      // playername de linhas com nome ausente/placeholder quando a EA agora
      // devolve um nome real. Nenhuma outra coluna e tocada.
      if (existentes.has(parsed.matchId)) {
        try {
          await repo.reconcilePlayerNames(parsed);
        } catch (err) {
          console.error(
            `[save-matches] falha ao reconciliar nomes de ${parsed.matchId}: ${(err as Error).message}`,
          );
        }
        ignoradas += 1;
        continue;
      }
      try {
        const clubIds = parsed.clubs.map((c) => c.club_id);
        const clubEquipe = await repo.getClubEquipeMap(clubIds);
        await repo.insertMatch(parsed, clubEquipe);
        // Evita regravar se o mesmo matchId aparecer de novo nesta execucao
        // (ex.: partida entre dois clubes cadastrados) - CA4.
        existentes.add(parsed.matchId);
        novas += 1;
      } catch (err) {
        console.error(
          `[save-matches] falha ao gravar ${parsed.matchId}: ${(err as Error).message}`,
        );
        ignoradas += 1;
      }
    }

    return { novas, ignoradas };
  };
}
