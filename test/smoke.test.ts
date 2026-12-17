import { describe, expect, it } from "vitest";

/**
 * Teste de fumaca: confirma que o toolchain (Vitest + TS + ESM) funciona.
 * Os testes de parsing/persistencia com as fixtures reais da EA entram na
 * Fase 2 (HT005/HT006/HT012).
 */
describe("toolchain", () => {
  it("roda o Vitest com ESM/TS", () => {
    expect(1 + 1).toBe(2);
  });
});
