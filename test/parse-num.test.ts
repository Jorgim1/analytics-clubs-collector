import { describe, expect, it } from "vitest";

import { toFloat, toInt, toText } from "../src/ea/parse-num.js";

describe("toInt", () => {
  it("converte string numerica", () => {
    expect(toInt("16")).toBe(16);
    expect(toInt("0")).toBe(0);
  });
  it("vazio/undefined viram o fallback", () => {
    expect(toInt("")).toBe(0);
    expect(toInt(undefined)).toBe(0);
    expect(toInt(null, 5)).toBe(5);
  });
  it("trunca decimais", () => {
    expect(toInt("7.6")).toBe(7);
  });
});

describe("toFloat", () => {
  it("converte nota com ponto", () => {
    expect(toFloat("7.60")).toBeCloseTo(7.6);
  });
  it("aceita virgula", () => {
    expect(toFloat("6,60")).toBeCloseTo(6.6);
  });
  it("vazio vira fallback", () => {
    expect(toFloat("")).toBe(0);
  });
});

describe("toText", () => {
  it("retorna texto ou null", () => {
    expect(toText("TED MP10")).toBe("TED MP10");
    expect(toText("")).toBeNull();
    expect(toText(undefined)).toBeNull();
  });
});
