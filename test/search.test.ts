import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { describe, expect, it } from "vitest";

import { findExactMatch, parseSearchResults } from "../src/ea/search.js";

const here = dirname(fileURLToPath(import.meta.url));
const tkv = JSON.parse(
  readFileSync(join(here, "fixtures", "13-search-tkv.json"), "utf8"),
);

describe("parseSearchResults", () => {
  it("normaliza o clube da fixture real (TKV eSports)", () => {
    const clubs = parseSearchResults(tkv);
    expect(clubs).toHaveLength(1);
    const c = clubs[0];
    expect(c.clubId).toBe(41937);
    expect(c.clubName).toBe("TKV eSports");
    expect(c.crestAssetId).toBe(99160819);
    // kitColor1 = 15921906 -> #F2F2F2
    expect(c.cor1).toBe("#F2F2F2");
  });

  it("retorna lista vazia para entrada invalida", () => {
    expect(parseSearchResults(null)).toEqual([]);
    expect(parseSearchResults({})).toEqual([]);
  });
});

describe("findExactMatch", () => {
  const clubs = parseSearchResults(tkv);

  it("casa nome exato ignorando maiusculas e espacos", () => {
    expect(findExactMatch(clubs, "TKV eSports").status).toBe("unico");
    expect(findExactMatch(clubs, "  tkv esports  ").status).toBe("unico");
  });

  it("retorna nenhum para nome inexistente", () => {
    expect(findExactMatch(clubs, "Clube Inexistente").status).toBe("nenhum");
  });

  it("retorna multiplos quando ha nomes identicos repetidos", () => {
    const dup = [...clubs, { ...clubs[0], clubId: 999 }];
    const r = findExactMatch(dup, "TKV eSports");
    expect(r.status).toBe("multiplos");
  });
});
