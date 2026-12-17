import { describe, expect, it } from "vitest";

import { decimalToHex } from "../src/ea/colors.js";

describe("decimalToHex", () => {
  it("converte os valores reais documentados", () => {
    expect(decimalToHex("15921906")).toBe("#F2F2F2");
    expect(decimalToHex("5775459")).toBe("#582063");
  });

  it("aceita numero e string", () => {
    expect(decimalToHex(15921906)).toBe("#F2F2F2");
    expect(decimalToHex(" 5775459 ")).toBe("#582063");
  });

  it("preenche zeros a esquerda", () => {
    expect(decimalToHex(0)).toBe("#000000");
    expect(decimalToHex(255)).toBe("#0000FF");
  });

  it("rejeita valores invalidos ou fora da faixa", () => {
    expect(decimalToHex("abc")).toBeNull();
    expect(decimalToHex(-1)).toBeNull();
    expect(decimalToHex(16777216)).toBeNull();
  });
});
