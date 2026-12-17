import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { describe, expect, it } from "vitest";

import type { RawMatch } from "../src/ea/matches.js";
import type { ParsedMatch } from "../src/ea/parse-match.js";
import { makeMatchProcessor } from "../src/steps/save-matches.js";
import type { ClubEquipeMap, MatchRepo } from "../src/steps/match-repo.js";

const here = dirname(fileURLToPath(import.meta.url));
const matches: RawMatch[] = JSON.parse(
  readFileSync(join(here, "fixtures", "14-matches-friendly-tkv.json"), "utf8"),
);

class FakeMatchRepo implements MatchRepo {
  saved = new Set<string>();
  insertCount = 0;
  reconcileCalls: string[] = [];

  async getExistingMatchIds(ids: string[]): Promise<Set<string>> {
    return new Set(ids.filter((id) => this.saved.has(id)));
  }
  async getClubEquipeMap(): Promise<ClubEquipeMap> {
    return new Map();
  }
  async insertMatch(parsed: ParsedMatch): Promise<void> {
    this.saved.add(parsed.matchId);
    this.insertCount += 1;
  }
  async reconcilePlayerNames(parsed: ParsedMatch): Promise<number> {
    this.reconcileCalls.push(parsed.matchId);
    return 0;
  }
}

describe("makeMatchProcessor", () => {
  it("grava todas as partidas novas na primeira passada (CA1)", async () => {
    const repo = new FakeMatchRepo();
    const process = makeMatchProcessor(repo);
    const r = await process(41937, matches);
    expect(r.novas).toBe(10);
    expect(r.ignoradas).toBe(0);
    expect(repo.insertCount).toBe(10);
  });

  it("nao regrava partidas ja existentes (CA3/RN04)", async () => {
    const repo = new FakeMatchRepo();
    const process = makeMatchProcessor(repo);
    await process(41937, matches);
    const segunda = await process(41937, matches);
    expect(segunda.novas).toBe(0);
    expect(segunda.ignoradas).toBe(10);
    expect(repo.insertCount).toBe(10); // nao aumentou
  });

  it("reconcilia nomes das partidas ja existentes numa segunda passada", async () => {
    const repo = new FakeMatchRepo();
    const process = makeMatchProcessor(repo);
    await process(41937, matches);
    const segunda = await process(41937, matches);
    // Todas as 10 ja existiam na segunda passada: reconcile chamado para cada.
    expect(segunda.ignoradas).toBe(10);
    expect(repo.reconcileCalls.length).toBe(10);
    expect(repo.insertCount).toBe(10); // nao inseriu de novo
  });

  it("grava a partida uma unica vez mesmo vinda de dois clubes (CA4)", async () => {
    const repo = new FakeMatchRepo();
    const process = makeMatchProcessor(repo);
    // simula a coleta do clube A e depois do clube B com as mesmas partidas
    await process(41937, matches);
    const doAdversario = await process(30210, matches);
    expect(doAdversario.novas).toBe(0);
    expect(repo.insertCount).toBe(10);
  });
});
