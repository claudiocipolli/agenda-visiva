import "server-only";
import { proponiSimbolo } from "./arasaac";
import { sceltaAutomaticaAttiva, type Categoria } from "./immagini";
import type { supabaseUtente } from "./supabase";

export type Supabase = Awaited<ReturnType<typeof supabaseUtente>>;
export type Errore = { message: string; code?: string };

/** Valgono le regole del database: chi non è collegato al bambino riceve null. */
export async function leggiBambino(supabase: Supabase, id: string) {
  const { data } = await supabase.from("children").select("sigla, impostazioni").eq("id", id).maybeSingle();
  return data;
}

/**
 * Toglie le immagini che nessuna voce usa più, file compresi. Quelle recenti si lasciano:
 * un'altra persona potrebbe averle appena caricate e non ancora collegate alla sua voce.
 */
export async function togliInutilizzate(supabase: Supabase, bambino: string, sostituita: string | null) {
  const recenti = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data } = await supabase
    .from("images").select("id, percorso_foto, creato_il, vocabulary(id)").eq("child_id", bambino).is("vocabulary", null);
  const inutili = (data ?? []).filter((i) => i.id === sostituita || i.creato_il < recenti);
  const file = inutili.flatMap((i) => i.percorso_foto ?? []);
  if (file.length > 0 && (await supabase.storage.from("foto").remove(file)).error) return;
  if (inutili.length > 0) await supabase.from("images").delete().in("id", inutili.map((i) => i.id));
}

type Nuova = { tipo: "arasaac"; arasaac_id: number } | { tipo: "foto"; percorso_foto: string };

/**
 * Collega un'immagine alla voce. La parola usa la stessa immagine ovunque, quindi cambia in tutta l'agenda.
 * Una proposta automatica non sostituisce mai un'immagine che c'è già.
 */
export async function collega(
  supabase: Supabase, bambino: string, voce: string, nuova: Nuova, manuale: boolean,
): Promise<Errore | null> {
  const prima = await supabase.from("vocabulary").select("image_id").eq("child_id", bambino).eq("id", voce).maybeSingle();
  if (prima.error) return prima.error;
  if (!prima.data) return { message: "non_permesso" };
  const immagine = await supabase.from("images").insert({ child_id: bambino, ...nuova }).select("id").single();
  if (immagine.error) return immagine.error;
  const modifica = supabase
    .from("vocabulary").update({ image_id: immagine.data.id, scelta_manuale: manuale })
    .eq("child_id", bambino).eq("id", voce);
  const { data, error } = await (manuale ? modifica : modifica.is("image_id", null)).select("id");
  if (error || data.length === 0) {
    await supabase.from("images").delete().eq("id", immagine.data.id);
    return error ?? { message: "non_permesso" };
  }
  await togliInutilizzate(supabase, bambino, prima.data.image_id);
  return null;
}

/** Propone un simbolo per le parole senza immagine. Se non riesce restano senza: si sceglie a mano, quando si vuole. */
export async function proponiImmagini(supabase: Supabase, bambino: string, parole: string[]) {
  const trovato = await leggiBambino(supabase, bambino);
  if (!trovato || !sceltaAutomaticaAttiva(trovato.impostazioni)) return;
  const { data } = await supabase
    .from("vocabulary").select("id, parola, categoria").eq("child_id", bambino).is("image_id", null);
  const chieste = new Set(parole.map((p) => p.toLowerCase()));
  await Promise.all((data ?? []).filter((v) => chieste.has(v.parola.toLowerCase())).map(async (v) => {
    const simbolo = await proponiSimbolo(v.parola, v.categoria as Categoria, trovato.sigla);
    if (simbolo !== null) await collega(supabase, bambino, v.id, { tipo: "arasaac", arasaac_id: simbolo }, false);
  }));
}
