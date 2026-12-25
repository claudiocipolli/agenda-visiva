import { execFileSync } from "node:child_process";

/** Esegue SQL come proprietario del database locale (come l'SQL Editor di Supabase). */
export function sql(testo: string): string {
  return execFileSync(
    "docker",
    ["exec", "-i", "supabase_db_agenda-visiva", "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-qAt"],
    { input: testo, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] },
  ).trim();
}
