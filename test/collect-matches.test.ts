import { describe, expect, it } from "vitest";

import { EaBlockedError } from "../src/ea/http.js";
import type { RawMatch } from "../src/ea/matches.js";
import {
  collectAllMatches,
  collectClubMatches,
  formatSummary,
  type CollectDeps,
} from "../src/steps/collect-matches.js";
import type { ClubToCollect } from "../src/steps/club-repo.js";

const club: ClubToCollect = { equipeId: "e1", clubId: 41937, nome: "TKV eSports" };

function fakeMatches(n: number): RawMatch[] {
  return Array.from({ length: n }, (_, i) => ({ matchId: String(i) }));
}

describe("collectClubMatches", () => {
  it("sucesso: conta retornadas e aplica o processador", async () => {
    const deps: CollectDeps = {
      fetchMatches: async () => fakeMatches(10),
      processMatches: async (_id, raws) => ({ novas: 3, ignoradas: raws.length - 3 }),
    };
    const s = await collectClubMatches(club, deps);
    expect(s.status).toBe("ok");
    expect(s.retornadas).toBe(10);
    expect(s.novas).toBe(3);
    expect(s.ignoradas).toBe(7);
  });

  it("403 vira status bloqueado (CA2)", async () => {
    const deps: CollectDeps = {
      fetchMatches: async () => {
        throw new EaBlockedError("clubs/matches");
      },
      processMatches: async () => ({ novas: 0, ignoradas: 0 }),
    };
    const s = await collectClubMatches(club, deps);
    expect(s.status).toBe("bloqueado");
  });

  it("erro generico vira status erro sem lancar", async () => {
    const deps: CollectDeps = {
      fetchMatches: async () => {
        throw new Error("timeout");
      },
      processMatches: async () => ({ novas: 0, ignoradas: 0 }),
    };
    const s = await collectClubMatches(club, deps);
    expect(s.status).toBe("erro");
    expect(s.erro).toContain("timeout");
  });
});

describe("collectAllMatches", () => {
  it("o erro de um clube nao interrompe os demais (CA3)", async () => {
    const clubs: ClubToCollect[] = [
      { equipeId: "e1", clubId: 1, nome: "A" },
      { equipeId: "e2", clubId: 2, nome: "B" },
      { equipeId: "e3", clubId: 3, nome: "C" },
    ];
    const deps: CollectDeps = {
      fetchMatches: async (clubId) => {
        if (clubId === 2) throw new Error("falha no B");
        return fakeMatches(5);
      },
      processMatches: async (_id, raws) => ({ novas: raws.length, ignoradas: 0 }),
    };
    const summaries = await collectAllMatches(clubs, deps);
    expect(summaries).toHaveLength(3);
    expect(summaries[0].status).toBe("ok");
    expect(summaries[1].status).toBe("erro");
    expect(summaries[2].status).toBe("ok");
    // o resumo formatado inclui as 3 linhas
    expect(formatSummary(summaries).split("\n")).toHaveLength(4);
  });
});
