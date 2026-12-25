import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { configurazione } from "./configurazione";
import type { Database } from "./database.types";

// Il browser non parla mai con Supabase: i cookie di accesso restano invisibili
// agli script della pagina.
export const opzioniCookie = {
  httpOnly: true,
  secure: process.env.VERCEL === "1",
  sameSite: "lax" as const,
  path: "/",
};

/** Agisce come la persona che ha fatto l'accesso: valgono le regole del database. */
export async function supabaseUtente() {
  const { url, chiavePubblica } = configurazione();
  const archivio = await cookies();
  return createServerClient<Database>(url!, chiavePubblica!, {
    cookieOptions: opzioniCookie,
    cookies: {
      getAll: () => archivio.getAll(),
      setAll(daSalvare) {
        try {
          for (const { name, value, options } of daSalvare) archivio.set(name, value, options);
        } catch {
          // Durante il disegno di una pagina i cookie non si possono scrivere:
          // ci pensa proxy.ts.
        }
      },
    },
  });
}

const senzaMemoria = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
};

/** Client anonimo usa e getta, per controllare una password senza toccare l'accesso in corso. */
export function supabaseAnonimo() {
  const { url, chiavePubblica } = configurazione();
  return createClient<Database>(url!, chiavePubblica!, senzaMemoria);
}

/**
 * Usa la chiave segreta e scavalca le regole del database.
 * Chi la chiama deve aver già verificato il permesso o il link.
 */
export function supabaseServer() {
  const { url, chiaveSegreta } = configurazione();
  return createClient<Database>(url!, chiaveSegreta!, senzaMemoria);
}
