import { config } from "../config.js";

export class EaBlockedError extends Error {
  constructor(public readonly path: string) {
    super(`EA respondeu 403 (bloqueio) em ${path}`);
    this.name = "EaBlockedError";
  }
}

export class EaHttpError extends Error {
  constructor(
    public readonly path: string,
    public readonly status: number,
  ) {
    super(`EA respondeu ${status} em ${path}`);
    this.name = "EaHttpError";
  }
}

const BASE_URL = process.env.EA_BASE_URL ?? "https://proclubs.ea.com/api/fc";

/** Cabecalhos de navegador exigidos pela EA (sem eles: 403). */
const BROWSER_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
    "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept: "application/json",
  Referer: "https://www.ea.com/",
  Origin: "https://www.ea.com",
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Faz um GET na API da EA e devolve o JSON. Aplica um intervalo antes da
 * chamada para respeitar o rate limit (HT005 CA5).
 *
 * TODOS os endpoints da EA exigem o parametro de query `platform` (sem ele a
 * resposta e 400). Ele e injetado aqui de forma central, entao as funcoes que
 * montam paths nao precisam repeti-lo.
 */
export async function fetchEa<T = unknown>(path: string): Promise<T> {
  await sleep(config.eaIntervaloMs);
  const url = new URL(`${BASE_URL}/${path.replace(/^\//, "")}`);
  if (!url.searchParams.has("platform")) {
    url.searchParams.set("platform", config.eaPlatform);
  }
  const res = await fetch(url, { headers: BROWSER_HEADERS });
  if (res.status === 403) {
    throw new EaBlockedError(path);
  }
  if (!res.ok) {
    throw new EaHttpError(path, res.status);
  }
  return (await res.json()) as T;
}
