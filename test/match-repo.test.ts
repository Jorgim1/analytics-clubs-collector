import { describe, expect, it } from "vitest";

import type { ParsedMatch, ParsedPlayer } from "../src/ea/parse-match.js";
import { SupabaseMatchRepo } from "../src/steps/match-repo.js";

type UpdateCall = {
  table: string;
  payload: Record<string, unknown>;
  eq: Record<string, unknown>;
  or: string | null;
  selected: boolean;
};

/**
 * Fake minimo de SupabaseClient que registra as chamadas de UPDATE encadeadas.
 * O builder resolve como `{ data, error }` ao ser aguardado (thenable).
 */
function makeFakeDb(): { db: unknown; updates: UpdateCall[] } {
  const updates: UpdateCall[] = [];
  const db = {
    from(table: string) {
      return {
        update(payload: Record<string, unknown>) {
          const call: UpdateCall = {
            table,
            payload,
            eq: {},
            or: null,
            selected: false,
          };
          updates.push(call);
          const builder = {
            eq(col: string, val: unknown) {
              call.eq[col] = val;
              return builder;
            },
            or(filter: string) {
              call.or = filter;
              return builder;
            },
            select(_cols?: string) {
              call.selected = true;
              // Fake: nenhuma linha "de verdade" afetada.
              return Promise.resolve({ data: [], error: null });
            },
          };
          return builder;
        },
      };
    },
  };
  return { db, updates };
}

function player(over: Partial<ParsedPlayer>): ParsedPlayer {
  return {
    club_id: 1,
    persona_id: 100,
    playername: null,
    pos: null,
    rating: 0,
    gols: 0,
    assistencias: 0,
    chutes: 0,
    passes_tentados: 0,
    passes_certos: 0,
    desarmes_tentados: 0,
    desarmes_certos: 0,
    defesas: 0,
    gols_sofridos: 0,
    clean_sheet_def: 0,
    clean_sheet_gk: 0,
    mom: 0,
    cartoes_vermelhos: 0,
    seconds_played: 0,
    raw_jogador: {},
    ...over,
  };
}

function match(players: ParsedPlayer[]): ParsedMatch {
  return {
    matchId: "MATCH1",
    matchType: "friendly",
    timestampEpoch: 0,
    statusAbandono: "completa",
    clubs: [],
    players,
    raw: {} as ParsedMatch["raw"],
  };
}

describe("SupabaseMatchRepo.reconcilePlayerNames", () => {
  it("emite UPDATE direcionado quando a EA devolve nome real (caso A)", async () => {
    const { db, updates } = makeFakeDb();
    const repo = new SupabaseMatchRepo(db as never);

    await repo.reconcilePlayerNames(
      match([player({ club_id: 7, persona_id: 42, playername: "NomeReal" })]),
    );

    expect(updates).toHaveLength(1);
    const u = updates[0];
    expect(u.table).toBe("partida_jogador");
    expect(u.payload).toEqual({ playername: "NomeReal" });
    expect(u.eq).toEqual({ match_id: "MATCH1", club_id: 7, persona_id: 42 });
    expect(u.or).toBe("playername.is.null,playername.eq.-");
  });

  it("todo UPDATE emitido carrega o guarda .or (nome bom nao e piorado) (caso B)", async () => {
    const { db, updates } = makeFakeDb();
    const repo = new SupabaseMatchRepo(db as never);

    await repo.reconcilePlayerNames(
      match([
        player({ persona_id: 1, playername: "Jogador Um" }),
        player({ persona_id: 2, playername: "Jogador Dois" }),
      ]),
    );

    expect(updates).toHaveLength(2);
    for (const u of updates) {
      expect(u.or).toBe("playername.is.null,playername.eq.-");
    }
  });

  it('nao emite UPDATE quando a EA devolve "-" ou vazio (caso C)', async () => {
    const { db, updates } = makeFakeDb();
    const repo = new SupabaseMatchRepo(db as never);

    const corrigidas = await repo.reconcilePlayerNames(
      match([
        player({ persona_id: 1, playername: "-" }),
        player({ persona_id: 2, playername: "" }),
        player({ persona_id: 3, playername: null }),
      ]),
    );

    expect(updates).toHaveLength(0);
    expect(corrigidas).toBe(0);
  });
});
