import { describe, expect, it } from "vitest";

import { runCollector, type RunDeps } from "../src/run.js";
import type { ClubToCollect } from "../src/steps/club-repo.js";
import type { CollectSummary } from "../src/steps/collect-matches.js";
import type { IdentifyOutcome } from "../src/steps/identify.js";
import type { SnapshotOutcome } from "../src/steps/snapshot.js";

const clubs: ClubToCollect[] = [
  { equipeId: "e1", clubId: 41937, nome: "TKV eSports" },
];

function makeDeps(over: Partial<RunDeps> = {}): { deps: RunDeps; order: string[] } {
  const order: string[] = [];
  const deps: RunDeps = {
    identify: async (): Promise<IdentifyOutcome[]> => {
      order.push("identify");
      return [{ teamId: "e1", nome: "TKV eSports", status: "identificada", clubId: 41937 }];
    },
    listClubs: async () => {
      order.push("listClubs");
      return clubs;
    },
    touchLastCollection: async () => {
      order.push("touch");
    },
    collect: async (): Promise<CollectSummary[]> => {
      order.push("collect");
      return [
        { clubId: 41937, nome: "TKV eSports", retornadas: 10, novas: 4, ignoradas: 6, status: "ok" },
      ];
    },
    snapshotClubs: async (): Promise<SnapshotOutcome[]> => {
      order.push("snapshotClubs");
      return [{ clubId: 41937, nome: "TKV eSports", status: "ok" }];
    },
    snapshotRankings: async () => {
      order.push("snapshotRankings");
      return [{ tipo: "temporada", status: "ok" }];
    },
    ...over,
  };
  return { deps, order };
}

describe("runCollector", () => {
  it("roda as etapas na ordem identificar->coletar->snapshot (CA1)", async () => {
    const { deps, order } = makeDeps();
    const report = await runCollector(deps);
    expect(order.indexOf("identify")).toBeLessThan(order.indexOf("collect"));
    expect(order.indexOf("collect")).toBeLessThan(order.indexOf("snapshotClubs"));
    expect(report.erros).toHaveLength(0);
    expect(report.coleta[0].novas).toBe(4);
  });

  it("erro em uma etapa nao impede as demais", async () => {
    const { deps, order } = makeDeps({
      collect: async () => {
        throw new Error("falha na coleta");
      },
    });
    const report = await runCollector(deps);
    // snapshots ainda rodaram
    expect(order).toContain("snapshotClubs");
    expect(report.erros.length).toBeGreaterThan(0);
  });

  it("marca a ultima coleta dos clubes processados com sucesso", async () => {
    const { deps, order } = makeDeps();
    await runCollector(deps);
    expect(order).toContain("touch");
  });
});
