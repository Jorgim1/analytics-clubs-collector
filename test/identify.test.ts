import { describe, expect, it } from "vitest";

import { identifyTeam } from "../src/steps/identify.js";
import type {
  IdentifiedData,
  PendingTeam,
  TeamRepo,
} from "../src/steps/team-repo.js";
import type { NormalizedClub } from "../src/ea/types.js";

function makeClub(over: Partial<NormalizedClub> = {}): NormalizedClub {
  return {
    clubId: 41937,
    clubName: "TKV eSports",
    crestAssetId: 99160819,
    cor1: "#F2F2F2",
    cor2: "#FF1234",
    cor3: "#093".padEnd(7, "0"),
    ...over,
  };
}

class FakeRepo implements TeamRepo {
  identified: Array<{ id: string; data: IdentifiedData }> = [];
  pending: Array<{ id: string; motivo: string }> = [];
  usedClubIds = new Set<number>();

  async getPendingTeams(): Promise<PendingTeam[]> {
    return [];
  }
  async isClubIdUsed(clubId: number): Promise<boolean> {
    return this.usedClubIds.has(clubId);
  }
  async saveIdentified(teamId: string, data: IdentifiedData): Promise<void> {
    this.identified.push({ id: teamId, data });
  }
  async savePending(teamId: string, motivo: string): Promise<void> {
    this.pending.push({ id: teamId, motivo });
  }
}

const team: PendingTeam = { id: "t1", nome_cadastro: "TKV eSports" };

describe("identifyTeam", () => {
  it("grava identificada com cores quando ha match unico", async () => {
    const repo = new FakeRepo();
    const out = await identifyTeam(repo, team, {
      searchAllTime: async () => [makeClub()],
      searchCurrentSeason: async () => [],
    });
    expect(out.status).toBe("identificada");
    expect(repo.identified).toHaveLength(1);
    expect(repo.identified[0].data.club_id).toBe(41937);
    expect(repo.identified[0].data.cor1).toBe("#F2F2F2");
  });

  it("cai para currentSeason quando allTime nao acha (CA1)", async () => {
    const repo = new FakeRepo();
    let allTimeChamado = false;
    let seasonChamado = false;
    const out = await identifyTeam(repo, team, {
      searchAllTime: async () => {
        allTimeChamado = true;
        return [];
      },
      searchCurrentSeason: async () => {
        seasonChamado = true;
        return [makeClub()];
      },
    });
    expect(allTimeChamado).toBe(true);
    expect(seasonChamado).toBe(true);
    expect(out.status).toBe("identificada");
  });

  it("fica aguardando quando nao encontra (CA4)", async () => {
    const repo = new FakeRepo();
    const out = await identifyTeam(repo, team, {
      searchAllTime: async () => [],
      searchCurrentSeason: async () => [],
    });
    expect(out.status).toBe("aguardando");
    expect(repo.pending).toHaveLength(1);
  });

  it("fica aguardando quando o clubId ja esta em uso (CA4)", async () => {
    const repo = new FakeRepo();
    repo.usedClubIds.add(41937);
    const out = await identifyTeam(repo, team, {
      searchAllTime: async () => [makeClub()],
      searchCurrentSeason: async () => [],
    });
    expect(out.status).toBe("aguardando");
    if (out.status === "aguardando") {
      expect(out.motivo).toContain("ja usado");
    }
    expect(repo.identified).toHaveLength(0);
  });

  it("fica aguardando quando ha multiplos nomes identicos (CA4)", async () => {
    const repo = new FakeRepo();
    const out = await identifyTeam(repo, team, {
      searchAllTime: async () => [makeClub(), makeClub({ clubId: 999 })],
      searchCurrentSeason: async () => [],
    });
    expect(out.status).toBe("aguardando");
  });
});
