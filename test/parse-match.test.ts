import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { describe, expect, it } from "vitest";

import { computeResult, parseMatch } from "../src/ea/parse-match.js";
import type { RawMatch } from "../src/ea/matches.js";

const here = dirname(fileURLToPath(import.meta.url));
const matches: RawMatch[] = JSON.parse(
  readFileSync(join(here, "fixtures", "14-matches-friendly-tkv.json"), "utf8"),
);

describe("computeResult", () => {
  it("decide V/E/D por gols", () => {
    expect(computeResult(3, 0)).toBe("V");
    expect(computeResult(1, 1)).toBe("E");
    expect(computeResult(0, 2)).toBe("D");
  });
});

describe("parseMatch (fixture real)", () => {
  const parsed = parseMatch(matches[0]);

  it("extrai matchId e os dois clubes", () => {
    expect(parsed).not.toBeNull();
    expect(parsed!.matchId).toBe("43030898740345");
    expect(parsed!.clubs.length).toBe(2);
  });

  it("calcula o resultado do TKV (0x2 = D) e identifica o adversario", () => {
    const tkv = parsed!.clubs.find((c) => c.club_id === 41937)!;
    expect(tkv.gols).toBe(0);
    expect(tkv.gols_contra).toBe(2);
    expect(tkv.resultado).toBe("D");
    expect(tkv.adversario_club_id).not.toBeNull();
    expect(tkv.adversario_club_id).not.toBe(41937);
  });

  it("parseia os jogadores humanos com campos convertidos", () => {
    const tkvPlayers = parsed!.players.filter((p) => p.club_id === 41937);
    expect(tkvPlayers.length).toBe(11);
    const ted = tkvPlayers.find((p) => p.playername === "TED MP10")!;
    expect(ted.pos).toBe("midfielder");
    expect(ted.rating).toBeCloseTo(6.6);
    expect(ted.passes_certos).toBe(14);
    expect(ted.passes_tentados).toBe(21);
    expect(ted.gols_sofridos).toBe(2);
    expect(typeof ted.gols).toBe("number");
  });

  it("grava os jogadores dos dois times (RN03)", () => {
    const clubesComJogador = new Set(parsed!.players.map((p) => p.club_id));
    expect(clubesComJogador.size).toBe(2);
  });

  it("partida completa recebe status sem_indicio (HT012 CA4)", () => {
    expect(parsed!.statusAbandono).toBe("sem_indicio");
  });
});

describe("parseMatch - abandono (HT012)", () => {
  const rawWO: RawMatch = {
    matchId: "999",
    timestamp: 1790000000,
    clubs: {
      "41937": { goals: "3", goalsAgainst: "0", details: { name: "TKV" } },
      "30210": { goals: "0", goalsAgainst: "3", details: { name: "INSONY" } },
    },
    players: {
      "41937": { "1": { playername: "A", secondsPlayed: "4", goals: "0" } },
      "30210": { "2": { playername: "B", secondsPlayed: "3", goals: "0" } },
    },
  };

  it("W.O. no inicio (4s) vira pendente sem alterar o placar (CA1/CA3)", () => {
    const p = parseMatch(rawWO, 5000)!;
    expect(p.statusAbandono).toBe("pendente");
    // placar preservado
    const tkv = p.clubs.find((c) => c.club_id === 41937)!;
    expect(tkv.gols).toBe(3);
    expect(tkv.gols_contra).toBe(0);
  });

  it("respeita o limite informado (CA2)", () => {
    const p = parseMatch(rawWO, 3)!; // limite baixo: 4s >= 3 -> sem_indicio
    expect(p.statusAbandono).toBe("sem_indicio");
  });
});
