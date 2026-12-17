type Level = "info" | "warn" | "error";

function line(level: Level, msg: string): string {
  return `[${new Date().toISOString()}] [${level.toUpperCase()}] ${msg}`;
}

export const log = {
  info(msg: string): void {
    console.log(line("info", msg));
  },
  warn(msg: string): void {
    console.warn(line("warn", msg));
  },
  error(msg: string): void {
    console.error(line("error", msg));
  },
};
