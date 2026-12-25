import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types";

const url = process.env.SUPABASE_URL ?? "";
// I test creano e cancellano account: mai contro il progetto online.
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url)) {
  throw new Error("I test girano solo sul Supabase locale: avvia `npx supabase start` e controlla .env.local");
}

export type Cliente = SupabaseClient<Database>;
const opzioni = { auth: { persistSession: false, autoRefreshToken: false } };

export const PASSWORD = "tre-parole-a-caso";
export const server: Cliente = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, opzioni);
export const nuovoCliente = (): Cliente =>
  createClient<Database>(url, process.env.SUPABASE_PUBLISHABLE_KEY!, opzioni);

export type Persona = { id: string; email: string; api: Cliente };

/** Un account inventato, che parla direttamente con l'API come farebbe un malintenzionato. */
export async function creaPersona(nome: string): Promise<Persona> {
  const email = `${nome.toLowerCase()}-${randomUUID()}@example.com`;
  const { data, error } = await server.auth.admin.createUser({
    email, password: PASSWORD, email_confirm: true, user_metadata: { nome }, app_metadata: { creato_da_invito: true },
  });
  if (error) throw error;
  const api = nuovoCliente();
  const accesso = await api.auth.signInWithPassword({ email, password: PASSWORD });
  if (accesso.error) throw accesso.error;
  return { id: data.user.id, email, api };
}

export function valore<T>(esito: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (esito.error) throw new Error(esito.error.message);
  return esito.data as NonNullable<T>;
}
