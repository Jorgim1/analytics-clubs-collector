import { computeAbandonStatus, DEFAULT_ABANDONO, type StatusAbandono } from "./abandon.js";
import { toFloat, toInt, toText } from "./parse-num.js";
import type { RawMatch } from "./matches.js";

export type ResultadoVED = "V" | "E" | "D";

export type ParsedClub = {
  club_id: number;
  gols: number;
  gols_contra: number;
  resultado: ResultadoVED;
  adversario_club_id: number | null;
  adversario_nome: string | null;
  raw_clube: unknown;
};

export type ParsedPlayer = {
  club_id: number;
  persona_id: number;
  playername: string | null;
  pos: string | null;
  rating: number;
  gols: number;
  assistencias: number;
  chutes: number;
  passes_tentados: number;
  passes_certos: number;
  desarmes_tentados: number;
  desarmes_certos: number;
  defesas: number;
  gols_sofridos: number;
  clean_sheet_def: number;
  clean_sheet_gk: number;
  mom: number;
  cartoes_vermelhos: number;
  seconds_played: number;
  raw_jogador: unknown;
};

export type ParsedMatch = {
  matchId: string;
  matchType: "friendly";
  timestampEpoch: number;
  statusAbandono: StatusAbandono;
  clubs: ParsedClub[];
  players: ParsedPlayer[];
  raw: RawMatch;
};

/**
 * Indica se `name` e um nome de jogador "de verdade" (nao ausente/placeholder).
 * Trata `null`/`undefined`/`""`/strings so com espacos e strings so com hifens
 * (ex.: `"-"`, `"--"`) como "sem nome". Usado na reconciliacao de playername
 * para (a) so aceitar um valor NOVO da EA que seja real e (b) nunca gravar
 * placeholder por cima de uma linha existente.
 */
export function isRealPlayerName(
  name: string | null | undefined,
): name is string {
  if (name === null || name === undefined) return false;
  const s = String(name).trim();
  if (s.length === 0) return false;
  return !/^-+$/.test(s);
}

/** Resultado por gols pro x gols contra (CA2). */
export function computeResult(gols: number, golsContra: number): ResultadoVED {
  if (gols > golsContra) return "V";
  if (gols < golsContra) return "D";
  return "E";
}

type RawClub = {
  goals?: string | number;
  goalsAgainst?: string | number;
  details?: { name?: string; clubId?: number | string };
};

/** Extrai os dados de um clube na partida e identifica o adversario. */
export function parseClubRow(raw: RawMatch, clubId: number): ParsedClub {
  const clubs = (raw.clubs ?? {}) as Record<string, RawClub>;
  const c = clubs[String(clubId)] ?? {};
  const gols = toInt(c.goals);
  const golsContra = toInt(c.goalsAgainst);

  // O adversario e o outro clubId presente em clubs.
  let adversarioId: number | null = null;
  let adversarioNome: string | null = null;
  for (const key of Object.keys(clubs)) {
    if (Number(key) !== clubId) {
      adversarioId = Number(key);
      adversarioNome = toText(clubs[key]?.details?.name);
      break;
    }
  }

  return {
    club_id: clubId,
    gols,
    gols_contra: golsContra,
    resultado: computeResult(gols, golsContra),
    adversario_club_id: adversarioId,
    adversario_nome: adversarioNome,
    raw_clube: c,
  };
}

/** Mapeia um jogador humano (todos os campos texto->numero). */
export function parsePlayerRow(
  raw: Record<string, unknown>,
  clubId: number,
  personaId: number,
): ParsedPlayer {
  return {
    club_id: clubId,
    persona_id: personaId,
    playername: toText(raw.playername),
    pos: toText(raw.pos),
    rating: toFloat(raw.rating),
    gols: toInt(raw.goals),
    assistencias: toInt(raw.assists),
    chutes: toInt(raw.shots),
    passes_tentados: toInt(raw.passattempts),
    passes_certos: toInt(raw.passesmade),
    desarmes_tentados: toInt(raw.tackleattempts),
    desarmes_certos: toInt(raw.tacklesmade),
    defesas: toInt(raw.saves),
    gols_sofridos: toInt(raw.goalsconceded),
    clean_sheet_def: toInt(raw.cleansheetsdef),
    clean_sheet_gk: toInt(raw.cleansheetsgk),
    mom: toInt(raw.mom),
    cartoes_vermelhos: toInt(raw.redcards),
    seconds_played: toInt(raw.secondsPlayed),
    raw_jogador: raw,
  };
}

function resolveTimestamp(raw: RawMatch): number {
  if (raw.timestamp !== undefined) return toInt(raw.timestamp);
  const clubs = (raw.clubs ?? {}) as Record<string, { date?: string | number }>;
  const first = Object.values(clubs)[0];
  return toInt(first?.date);
}

/**
 * Monta a partida completa: os dois clubes e todos os jogadores humanos.
 * O limite de abandono (HT012) e parametrizavel; o valor efetivo vem da config
 * (CA2). O status e por partida (maior secondsPlayed entre todos os jogadores).
 */
export function parseMatch(
  raw: RawMatch,
  limiteAbandono: number = DEFAULT_ABANDONO,
): ParsedMatch | null {
  const matchId =
    raw.matchId === undefined || raw.matchId === null
      ? null
      : String(raw.matchId);
  if (!matchId) return null;

  const clubsObj = (raw.clubs ?? {}) as Record<string, unknown>;
  const clubIds = Object.keys(clubsObj)
    .map((k) => Number(k))
    .filter((n) => Number.isFinite(n));

  const clubs = clubIds.map((id) => parseClubRow(raw, id));

  const playersObj = (raw.players ?? {}) as Record<
    string,
    Record<string, Record<string, unknown>>
  >;
  const players: ParsedPlayer[] = [];
  for (const clubKey of Object.keys(playersObj)) {
    const clubId = Number(clubKey);
    if (!Number.isFinite(clubId)) continue;
    const byPersona = playersObj[clubKey] ?? {};
    for (const personaKey of Object.keys(byPersona)) {
      const personaId = Number(personaKey);
      if (!Number.isFinite(personaId)) continue;
      players.push(parsePlayerRow(byPersona[personaKey], clubId, personaId));
    }
  }

  return {
    matchId,
    matchType: "friendly",
    timestampEpoch: resolveTimestamp(raw),
    statusAbandono: computeAbandonStatus(players, limiteAbandono),
    clubs,
    players,
    raw,
  };
}
