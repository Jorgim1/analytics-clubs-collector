import "dotenv/config";

/**
 * Configuracao da rotina de coleta, lida do ambiente (.env local).
 * Nenhum valor sensivel fica fixo no codigo (HT007 CA5).
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.length === 0) {
    throw new Error(
      `Variavel de ambiente ausente: ${name}. Defina-a no .env (veja .env.example).`,
    );
  }
  return value;
}

function numberFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const config = {
  supabaseUrl: required("SUPABASE_URL"),
  supabaseServiceRoleKey: required("SUPABASE_SERVICE_ROLE_KEY"),
  eaPlatform: process.env.EA_PLATFORM ?? "common-gen5",
  // Limite de abandono configuravel (HT012 CA2)
  abandonoLimiteSegundos: numberFromEnv("ABANDONO_LIMITE_SEGUNDOS", 5000),
  // Intervalo entre chamadas a EA (HT005 CA5)
  eaIntervaloMs: numberFromEnv("EA_INTERVALO_MS", 1500),
};

export type Config = typeof config;
