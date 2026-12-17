import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { describe, expect, it } from "vitest";

import { getClubIds, getMatchId, type RawMatch } from "../src/ea/matches.js";

const here = dirname(fileURLToPath(import.meta.url));
const matches: RawMatch[] = JSON.parse(
  readFileSync(join(here, "fixtures", "14-matches-friendly-tkv.json"), "utf8"),
);

describe("matches helpers (fixture real)", () => {
  it("a fixture tem 10 partidas", () => {
    expect(matches).toHaveLength(10);
  });

  it("getMatchId devolve string", () => {
    const id = getMatchId(matches[0]);
    expect(typeof id).toBe("string");
    expect(id).toBe("43030898740345");
  });

  it("getClubIds extrai os dois clubes da partida", () => {
    const ids = getClubIds(matches[0]);
    expect(ids).toContain(41937);
    expect(ids.length).toBeGreaterThanOrEqual(2);
  });

  it("lida com partida sem matchId ou sem clubs", () => {
    expect(getMatchId({} as RawMatch)).toBeNull();
    expect(getClubIds({} as RawMatch)).toEqual([]);
  });
});
