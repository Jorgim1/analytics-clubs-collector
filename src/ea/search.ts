import { decimalToHex } from "./colors.js";
import { fetchEa } from "./http.js";
import type { EaSearchClub, MatchResult, NormalizedClub } from "./types.js";

/** Normaliza a resposta crua da busca em clubes padronizados. */
export function parseSearchResults(json: unknown): NormalizedClub[] {
  if (!Array.isArray(json)) return [];
  const clubs: NormalizedClub[] = [];
  for (const raw of json as EaSearchClub[]) {
    const clubId = Number(raw?.clubId);
    if (!Number.isFinite(clubId)) continue;
    const kit = raw?.clubInfo?.customKit;
    const name = raw?.clubName ?? raw?.clubInfo?.name ?? "";
    clubs.push({
      clubId,
      clubName: name,
      crestAssetId: kit?.crestAssetId ? Number(kit.crestAssetId) : null,
      cor1: kit?.kitColor1 ? decimalToHex(kit.kitColor1) : null,
      cor2: kit?.kitColor2 ? decimalToHex(kit.kitColor2) : null,
      cor3: kit?.kitColor3 ? decimalToHex(kit.kitColor3) : null,
    });
  }
  return clubs;
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * Casa a lista de clubes com o nome procurado, ignorando maiusculas e espacos
 * nas pontas. Retorna unico, nenhum ou multiplos (CA2/CA4).
 */
export function findExactMatch(
  clubs: NormalizedClub[],
  nome: string,
): MatchResult {
  const alvo = normalizeName(nome);
  const iguais = clubs.filter((c) => normalizeName(c.clubName) === alvo);
  if (iguais.length === 0) return { status: "nenhum" };
  if (iguais.length === 1) return { status: "unico", club: iguais[0] };
  return { status: "multiplos", clubs: iguais };
}

const encode = (name: string) => encodeURIComponent(name);

/** Busca no ranking historico (allTimeLeaderboard/search). */
export async function searchAllTime(nome: string): Promise<NormalizedClub[]> {
  const json = await fetchEa(`allTimeLeaderboard/search?clubName=${encode(nome)}`);
  return parseSearchResults(json);
}

/** Busca no ranking da temporada (currentSeasonLeaderboard/search). */
export async function searchCurrentSeason(
  nome: string,
): Promise<NormalizedClub[]> {
  const json = await fetchEa(
    `currentSeasonLeaderboard/search?clubName=${encode(nome)}&maxResultCount=50`,
  );
  return parseSearchResults(json);
}
