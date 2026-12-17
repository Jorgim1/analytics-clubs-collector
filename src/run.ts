import type { SupabaseClient } from "@supabase/supabase-js";

import { log } from "./logger.js";
import {
  collectAllMatches,
  defaultCollectDeps,
  formatSummary,
  type CollectSummary,
} from "./steps/collect-matches.js";
import { SupabaseClubRepo, type ClubToCollect } from "./steps/club-repo.js";
import {
  identifyPendingTeams,
  type IdentifyOutcome,
} from "./steps/identify.js";
import { SupabaseMatchRepo } from "./steps/match-repo.js";
import { makeMatchProcessor } from "./steps/save-matches.js";
import {
  snapshotAllClubs,
  snapshotRankings,
  type SnapshotOutcome,
} from "./steps/snapshot.js";
import { SupabaseSnapshotRepo } from "./steps/snapshot-repo.js";
import { SupabaseTeamRepo } from "./steps/team-repo.js";

export type RunReport = {
  identificacoes: IdentifyOutcome[];
  coleta: CollectSummary[];
  snapshots: SnapshotOutcome[];
  erros: string[];
};

/** Dependencias da rotina (injetaveis para teste). */
export type RunDeps = {
  identify: () => Promise<IdentifyOutcome[]>;
  listClubs: () => Promise<ClubToCollect[]>;
  touchLastCollection: (equipeId: string) => Promise<void>;
  collect: (clubs: ClubToCollect[]) => Promise<CollectSummary[]>;
  snapshotClubs: (clubs: ClubToCollect[]) => Promise<SnapshotOutcome[]>;
  snapshotRankings: () => Promise<{ tipo: string; status: string; erro?: string }[]>;
};

/** Monta as dependencias reais sobre o cliente Supabase (service role). */
export function makeRealDeps(db: SupabaseClient): RunDeps {
  const teamRepo = new SupabaseTeamRepo(db);
  const clubRepo = new SupabaseClubRepo(db);
  const matchRepo = new SupabaseMatchRepo(db);
  const snapshotRepo = new SupabaseSnapshotRepo(db);
  const processor = makeMatchProcessor(matchRepo);
  return {
    identify: () => identifyPendingTeams(teamRepo),
    listClubs: () => clubRepo.getActiveIdentifiedClubs(),
    touchLastCollection: (equipeId) => clubRepo.touchLastCollection(equipeId),
    collect: (clubs) =>
      collectAllMatches(clubs, {
        ...defaultCollectDeps,
        processMatches: processor,
      }),
    snapshotClubs: (clubs) => snapshotAllClubs(clubs, snapshotRepo),
    snapshotRankings: () => snapshotRankings(snapshotRepo),
  };
}

async function safe<T>(
  etapa: string,
  fn: () => Promise<T>,
  erros: string[],
  fallback: T,
): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const msg = `${etapa}: ${(err as Error).message}`;
    log.error(msg);
    erros.push(msg);
    return fallback;
  }
}

/**
 * Executa a rotina completa (HT007): identificar -> coletar -> snapshots.
 * Cada etapa e protegida; uma falha nao derruba as demais. Loga inicio, fim e
 * um resumo. Idempotente (garantido pelas etapas: match_id unico e upserts).
 */
export async function runCollector(deps: RunDeps): Promise<RunReport> {
  const inicio = Date.now();
  const erros: string[] = [];
  log.info("Inicio da rotina de coleta");

  // ETAPA 1 - Identificar clubes (HT011)
  log.info("Etapa 1/3: identificando equipes pendentes");
  const identificacoes = await safe("identificacao", deps.identify, erros, []);
  for (const o of identificacoes) {
    if (o.status === "identificada") {
      log.info(`  identificada: ${o.nome} (clubId ${o.clubId})`);
    } else {
      log.warn(`  aguardando: ${o.nome} - ${o.motivo}`);
    }
  }

  // Lista de clubes ativos e identificados
  const clubs = await safe("listar clubes", deps.listClubs, erros, []);
  log.info(`${clubs.length} clube(s) ativo(s) e identificado(s)`);

  // ETAPA 2 - Coletar partidas (HT005/006/012)
  log.info("Etapa 2/3: coletando partidas amistosas");
  const coleta = await safe(
    "coleta",
    () => deps.collect(clubs),
    erros,
    [] as CollectSummary[],
  );
  if (coleta.length > 0) log.info(formatSummary(coleta));
  // Marca ultima coleta dos clubes processados com sucesso
  for (const s of coleta) {
    if (s.status === "ok") {
      const club = clubs.find((c) => c.clubId === s.clubId);
      if (club) {
        await safe(
          "touchLastCollection",
          () => deps.touchLastCollection(club.equipeId),
          erros,
          undefined,
        );
      }
    }
  }

  // ETAPA 3 - Snapshots (HT010)
  log.info("Etapa 3/3: gravando snapshots de clube e ranking");
  const snapshots = await safe(
    "snapshot clubes",
    () => deps.snapshotClubs(clubs),
    erros,
    [] as SnapshotOutcome[],
  );
  const rankings = await safe(
    "snapshot rankings",
    deps.snapshotRankings,
    erros,
    [],
  );
  for (const r of rankings) {
    if (r.status !== "ok") log.warn(`  ranking ${r.tipo}: ${r.erro}`);
  }

  // Resumo final
  const totalNovas = coleta.reduce((acc, s) => acc + s.novas, 0);
  const dur = ((Date.now() - inicio) / 1000).toFixed(1);
  log.info(
    `Fim da rotina em ${dur}s - ${clubs.length} clube(s), ${totalNovas} partida(s) nova(s), ${erros.length} erro(s)`,
  );

  return { identificacoes, coleta, snapshots, erros };
}
