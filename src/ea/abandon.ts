/** Status de abandono de uma partida (espelha o enum status_abandono). */
export type StatusAbandono = "sem_indicio" | "pendente" | "confirmada";

/** Limite padrao (segundos). O valor efetivo vem da config (CA2). */
export const DEFAULT_ABANDONO = 5000;

/** Maior tempo jogado (segundos) entre uma lista de jogadores. */
export function maxSecondsPlayed(
  players: Array<{ seconds_played: number }>,
): number {
  let max = 0;
  for (const p of players) {
    if (p.seconds_played > max) max = p.seconds_played;
  }
  return max;
}

/**
 * Decide o status de abandono de uma partida a partir do maior tempo jogado.
 * 'pendente' quando o maior secondsPlayed for ESTRITAMENTE menor que o limite
 * (CA1: "menor que 5000"); caso contrario 'sem_indicio' (CA4).
 * Nao altera nem consulta o placar (CA3).
 */
export function computeAbandonStatus(
  players: Array<{ seconds_played: number }>,
  limite: number = DEFAULT_ABANDONO,
): StatusAbandono {
  return maxSecondsPlayed(players) < limite ? "pendente" : "sem_indicio";
}
