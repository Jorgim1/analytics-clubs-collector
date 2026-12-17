import { describe, expect, it } from "vitest";

import {
  computeAbandonStatus,
  maxSecondsPlayed,
} from "../src/ea/abandon.js";

const players = (...secs: number[]) =>
  secs.map((s) => ({ seconds_played: s }));

describe("maxSecondsPlayed", () => {
  it("retorna o maior tempo jogado", () => {
    expect(maxSecondsPlayed(players(10, 5528, 3000))).toBe(5528);
    expect(maxSecondsPlayed([])).toBe(0);
  });
});

describe("computeAbandonStatus (limite 5000)", () => {
  it("partida completa (5528s) -> sem_indicio (CA4)", () => {
    expect(computeAbandonStatus(players(5528, 5500))).toBe("sem_indicio");
  });

  it("W.O. no inicio (4s) -> pendente (CA1)", () => {
    expect(computeAbandonStatus(players(4, 3, 2))).toBe("pendente");
  });

  it("abandono no meio (3180s) -> pendente (CA1)", () => {
    expect(computeAbandonStatus(players(3180, 3000))).toBe("pendente");
  });

  it("exatamente 5000 -> sem_indicio (limite estrito)", () => {
    expect(computeAbandonStatus(players(5000))).toBe("sem_indicio");
  });

  it("4999 -> pendente", () => {
    expect(computeAbandonStatus(players(4999))).toBe("pendente");
  });
});

describe("limite parametrizavel (CA2)", () => {
  it("usa o limite informado em vez do default", () => {
    expect(computeAbandonStatus(players(3180), 3000)).toBe("sem_indicio");
    expect(computeAbandonStatus(players(3180), 4000)).toBe("pendente");
  });
});
