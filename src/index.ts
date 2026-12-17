import { config } from "./config.js";
import { log } from "./logger.js";
import { makeRealDeps, runCollector } from "./run.js";
import { createCollectorClient } from "./supabase.js";

/**
 * Ponto de entrada da rotina de coleta (HT007).
 *
 * Executa por um unico comando (npm start / npm run dev) na ordem:
 *   1. Identificar clubes (HT011)
 *   2. Coletar partidas amistosas (HT005/HT006/HT012)
 *   3. Gravar snapshots de clube e ranking (HT010)
 *
 * Pode ser agendada no Agendador de Tarefas do Windows. As credenciais vem do
 * .env local (config.ts), fora do repositorio (CA5).
 */
async function main(): Promise<void> {
  log.info(
    `Analytics Clubs collector | plataforma ${config.eaPlatform} | ` +
      `limite abandono ${config.abandonoLimiteSegundos}s | ` +
      `intervalo ${config.eaIntervaloMs}ms`,
  );
  const db = createCollectorClient();
  const report = await runCollector(makeRealDeps(db));
  if (report.erros.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  log.error(`Falha fatal na rotina: ${(err as Error).message}`);
  process.exitCode = 1;
});
