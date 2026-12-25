import "server-only";
import { notFound } from "next/navigation";
import { sceltaAutomaticaAttiva } from "./immagini";
import { UUID, type Ruolo } from "./regole";
import { supabaseUtente } from "./supabase";
import { richiediUtente } from "./utente";

/** Il bambino e il mio ruolo. Se non sono collegato risponde "non trovato", senza rivelare che esiste. */
export async function richiediBambino(id: string) {
  const utente = await richiediUtente();
  if (!UUID.test(id)) notFound();
  const supabase = await supabaseUtente();
  const { data, error } = await supabase
    .from("children")
    .select("id, sigla, impostazioni, child_members(user_id, ruolo, profiles(nome))")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Lettura del bambino non riuscita (${error.code})`);
  const persone = (data?.child_members ?? []).map((m) => ({
    id: m.user_id,
    ruolo: m.ruolo as Ruolo,
    nome: m.profiles.nome || "Senza nome",
  }));
  const io = persone.find((p) => p.id === utente.id);
  if (!data || !io) notFound();
  persone.sort((a, b) => b.ruolo.localeCompare(a.ruolo) || a.nome.localeCompare(b.nome, "it"));
  return {
    utente, id: data.id, sigla: data.sigla, persone, terapista: io.ruolo === "terapista",
    automatici: sceltaAutomaticaAttiva(data.impostazioni),
  };
}

export async function richiediBambinoDaTerapista(id: string) {
  const bambino = await richiediBambino(id);
  if (!bambino.terapista) notFound();
  return bambino;
}
