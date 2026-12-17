/** Objeto de clube retornado pela busca (allTime/currentSeason search). */
export type EaSearchClub = {
  clubId: string | number;
  clubName?: string;
  currentDivision?: string | number;
  clubInfo?: {
    name?: string;
    customKit?: {
      kitColor1?: string;
      kitColor2?: string;
      kitColor3?: string;
      crestAssetId?: string;
    };
  };
};

/** Clube normalizado a partir da busca da EA. */
export type NormalizedClub = {
  clubId: number;
  clubName: string;
  crestAssetId: number | null;
  cor1: string | null;
  cor2: string | null;
  cor3: string | null;
};

/** Resultado do casamento por nome exato. */
export type MatchResult =
  | { status: "unico"; club: NormalizedClub }
  | { status: "nenhum" }
  | { status: "multiplos"; clubs: NormalizedClub[] };
