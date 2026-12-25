import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { supabaseUtente } from "./supabase";

export type Utente = {
  id: string;
  email: string;
  nome: string;
  terapista: boolean;
  amministratore: boolean;
};

export const leggiUtente = cache(async (): Promise<Utente | null> => {
  const supabase = await supabaseUtente();
  const { data } = await supabase.auth.getClaims();
  if (!data) return null;
  const { data: profilo, error } = await supabase
    .from("profiles")
    .select("nome, ruolo_base, amministratore")
    .eq("id", data.claims.sub)
    .maybeSingle();
  if (error) throw new Error(`Lettura del profilo non riuscita (${error.code})`);
  if (!profilo) return null;
  return {
    id: data.claims.sub,
    email: data.claims.email ?? "",
    nome: profilo.nome,
    terapista: profilo.ruolo_base === "terapista",
    amministratore: profilo.amministratore,
  };
});

export async function richiediUtente(): Promise<Utente> {
  return (await leggiUtente()) ?? redirect("/entra");
}
