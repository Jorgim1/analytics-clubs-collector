import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  parseClubInfo,
  parseLeaderboard,
  parseOverallStats,
  today,
} from "../src/ea/snapshot.js";

const here = dirname(fileURLToPath(import.meta.url));
const load = (f: string) =>
  JSON.parse(readFileSync(join(here, "fixtures", f), "utf8"));

describe("parseClubInfo (fixture 03)", () => {
  it("extrai nome e crestAssetId do Drama ES", () => {
    const info = parseClubInfo(load("03-clubs-info.json"), 190722);
    expect(info.name).toBe("Drama ES");
    expect(info.crestAssetId).toBe(99160612);
  });

  it("clube ausente retorna nulls", () => {
    const info = parseClubInfo(load("03-clubs-info.json"), 999);
    expect(info.name).toBeNull();
    expect(info.crestAssetId).toBeNull();
  });
});

describe("parseOverallStats (fixture 04)", () => {
  it("extrai skillRating, promocoes e rebaixamentos", () => {
    const s = parseOverallStats(load("04-clubs-overallStats.json"));
    expect(s.skillRating).toBe(1620);
    expect(s.promocoes).toBe(2);
    expect(s.rebaixamentos).toBe(0);
  });
});

describe("parseLeaderboard (fixture 12)", () => {
  it("normaliza as linhas do ranking", () => {
    const rows = parseLeaderboard(load("12-currentSeasonLeaderboard.json"));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0].rank).toBeGreaterThanOrEqual(1);
    expect(Number.isFinite(rows[0].clubId)).toBe(true);
  });
});

describe("today", () => {
  it("formata YYYY-MM-DD", () => {
    expect(today(new Date(2026, 8, 29))).toBe("2026-09-29");
  });
});
