"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cercaSimboli, proponiSimbolo } from "./arasaac";
import { eCategoria, PESO_MASSIMO_FOTO, pulisciJpeg, sceltaAutomaticaAttiva, type Ricerca } from "./immagini";
import { fraseErrore, problemaParola, testo, type Esito } from "./regole";
import { supabaseUtente } from "./supabase";
import { richiediUtente } from "./utente";

type Supabase = Awaited<ReturnType<typeof supabaseUtente>>;
type Errore = { message: string; code?: string };

const NON_PERMESSO: Esito = { errore: fraseErrore({ message: "non_permesso" }) };

/** Valgono le regole del database: chi non è collegato al bambino riceve null. */
async function leggiBambino(supabase: Supabase, id: string) {
  const { data } = await supabase.from("children").select("sigla, impostazioni").eq("id", id).maybeSingle();
  return data;
}

function frase(errore: Errore): string {
  return errore.code === "23505" ? "Questa parola c'è già. La trovi fra le immagini." : fraseErrore(errore);
}

const pagina = (bambino: string) => `/bambini/${bambino}/immagini`;

/**
 * Toglie le immagini che nessuna voce usa più, file compresi. Quelle recenti si lasciano:
 * un'altra persona potrebbe averle appena caricate e non ancora collegate alla sua voce.
 */
async function togliInutilizzate(supabase: Supabase, bambino: string, sostituita: string | null) {
  const recenti = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data } = await supabase
    .from("images").select("id, percorso_foto, creato_il, vocabulary(id)").eq("child_id", bambino).is("vocabulary", null);
  const inutili = (data ?? []).filter((i) => i.id === sostituita || i.creato_il < recenti);
  const file = inutili.flatMap((i) => i.percorso_foto ?? []);
  if (file.length > 0 && (await supabase.storage.from("foto").remove(file)).error) return;
  if (inutili.length > 0) await supabase.from("images").delete().in("id", inutili.map((i) => i.id));
}

type Nuova = { tipo: "arasaac"; arasaac_id: number } | { tipo: "foto"; percorso_foto: string };

/** Collega un'immagine alla voce. La parola usa la stessa immagine ovunque, quindi cambia in tutta l'agenda. */
async function collega(
  supabase: Supabase, bambino: string, voce: string, nuova: Nuova, manuale: boolean,
): Promise<Errore | null> {
  const prima = await supabase.from("vocabulary").select("image_id").eq("child_id", bambino).eq("id", voce).maybeSingle();
  if (prima.error) return prima.error;
  if (!prima.data) return { message: "non_permesso" };
  const immagine = await supabase.from("images").insert({ child_id: bambino, ...nuova }).select("id").single();
  if (immagine.error) return immagine.error;
  const { data, error } = await supabase
    .from("vocabulary").update({ image_id: immagine.data.id, scelta_manuale: manuale })
    .eq("child_id", bambino).eq("id", voce).select("id");
  if (error || data.length === 0) {
    await supabase.from("images").delete().eq("id", immagine.data.id);
    return error ?? { message: "non_permesso" };
  }
  await togliInutilizzate(supabase, bambino, prima.data.image_id);
  return null;
}

export async function creaVoce(_: Esito, dati: FormData): Promise<Esito> {
  await richiediUtente();
  const bambino = testo(dati, "bambino");
  const parola = testo(dati, "parola").replace(/\s+/g, " ");
  const categoria = testo(dati, "categoria");
  const problema = problemaParola(parola);
  if (problema) return { errore: problema };
  if (!eCategoria(categoria)) return { errore: "Scegli se è una cosa, un luogo o una persona." };

  const supabase = await supabaseUtente();
  const trovato = await leggiBambino(supabase, bambino);
  if (!trovato) return NON_PERMESSO;
  const { data, error } = await supabase
    .from("vocabulary").insert({ child_id: bambino, parola, categoria }).select("id").single();
  if (error) return { errore: frase(error) };

  if (sceltaAutomaticaAttiva(trovato.impostazioni)) {
    const simbolo = await proponiSimbolo(parola, categoria, trovato.sigla);
    // Se non riesce, la voce resta senza immagine e la pagina seguente chiede di sceglierla.
    if (simbolo !== null) await collega(supabase, bambino, data.id, { tipo: "arasaac", arasaac_id: simbolo }, false);
  }
  redirect(`${pagina(bambino)}/${data.id}?nuova=1`);
}

export async function cambiaVoce(_: Esito, dati: FormData): Promise<Esito> {
  await richiediUtente();
  const bambino = testo(dati, "bambino");
  const parola = testo(dati, "parola").replace(/\s+/g, " ");
  const categoria = testo(dati, "categoria");
  const problema = problemaParola(parola);
  if (problema) return { errore: problema };
  if (!eCategoria(categoria)) return { errore: "Scegli se è una cosa, un luogo o una persona." };
  const supabase = await supabaseUtente();
  const { data, error } = await supabase
    .from("vocabulary").update({ parola, categoria }).eq("child_id", bambino).eq("id", testo(dati, "voce")).select("id");
  if (error) return { errore: frase(error) };
  if (data.length === 0) return NON_PERMESSO;
  revalidatePath(pagina(bambino), "layout");
  return { fatto: "Parola salvata." };
}

export async function eliminaVoce(_: Esito, dati: FormData): Promise<Esito> {
  await richiediUtente();
  const bambino = testo(dati, "bambino");
  const supabase = await supabaseUtente();
  const { data, error } = await supabase
    .from("vocabulary").select("id, categoria, images(id, percorso_foto)")
    .eq("child_id", bambino).eq("id", testo(dati, "voce")).maybeSingle();
  if (error) return { errore: fraseErrore(error) };
  if (!data) return NON_PERMESSO;
  // Prima il file: se non si riesce a cancellarlo, la foto non deve sparire solo in apparenza.
  if (data.images?.percorso_foto) {
    const tolta = await supabase.storage.from("foto").remove([data.images.percorso_foto]);
    if (tolta.error) return { errore: "Non è stato possibile eliminare la foto. Riprova tra poco." };
  }
  const voce = await supabase.from("vocabulary").delete().eq("id", data.id);
  if (voce.error) return { errore: fraseErrore(voce.error) };
  await togliInutilizzate(supabase, bambino, data.images?.id ?? null);
  redirect(`${pagina(bambino)}?categoria=${data.categoria}`);
}

async function dopoLaScelta(supabase: Supabase, bambino: string, voce: string): Promise<never> {
  const { data } = await supabase.from("vocabulary").select("categoria").eq("id", voce).maybeSingle();
  revalidatePath(pagina(bambino), "layout");
  redirect(`${pagina(bambino)}?categoria=${data?.categoria ?? "cosa"}&salvata=${voce}#v-${voce}`);
}

export async function scegliSimbolo(_: Esito, dati: FormData): Promise<Esito> {
  await richiediUtente();
  const bambino = testo(dati, "bambino");
  const voce = testo(dati, "voce");
  const simbolo = testo(dati, "simbolo");
  if (!/^[1-9]\d{0,6}$/.test(simbolo)) return { errore: "Scegli un simbolo dall'elenco." };
  const supabase = await supabaseUtente();
  const errore = await collega(supabase, bambino, voce, { tipo: "arasaac", arasaac_id: Number(simbolo) }, true);
  if (errore) return { errore: fraseErrore(errore) };
  return dopoLaScelta(supabase, bambino, voce);
}

export async function salvaFoto(_: Esito, dati: FormData): Promise<Esito> {
  await richiediUtente();
  const bambino = testo(dati, "bambino");
  const voce = testo(dati, "voce");
  const file = dati.get("foto");
  const pulita = file instanceof File && file.size <= PESO_MASSIMO_FOTO
    ? pulisciJpeg(new Uint8Array(await file.arrayBuffer())) : null;
  if (!pulita) return { errore: "Questa foto non si può usare. Provane un'altra." };

  const supabase = await supabaseUtente();
  const percorso = `${bambino}/${randomUUID()}.jpg`;
  const archivio = supabase.storage.from("foto");
  const caricata = await archivio.upload(percorso, pulita, { contentType: "image/jpeg" });
  if (caricata.error) return { errore: "La foto non è stata salvata. Controlla la connessione e riprova." };
  const errore = await collega(supabase, bambino, voce, { tipo: "foto", percorso_foto: percorso }, true);
  if (errore) {
    await archivio.remove([percorso]);
    return { errore: fraseErrore(errore) };
  }
  return dopoLaScelta(supabase, bambino, voce);
}

/** Una Server Action e non un indirizzo: così le parole cercate non finiscono nei registri. */
export async function cerca(bambino: string, parola: string): Promise<Ricerca> {
  await richiediUtente();
  const trovato = await leggiBambino(await supabaseUtente(), String(bambino));
  if (!trovato) return { simboli: [], interrotta: false };
  return cercaSimboli(String(parola), trovato.sigla);
}

export async function cambiaSceltaAutomatica(_: Esito, dati: FormData): Promise<Esito> {
  await richiediUtente();
  const bambino = testo(dati, "bambino");
  const attiva = testo(dati, "attiva") === "si";
  const supabase = await supabaseUtente();
  const trovato = await leggiBambino(supabase, bambino);
  if (!trovato) return NON_PERMESSO;
  const { data, error } = await supabase
    .from("children")
    .update({ impostazioni: { ...(trovato.impostazioni as object), simboli_automatici: attiva } })
    .eq("id", bambino).select("id");
  if (error) return { errore: fraseErrore(error) };
  if (data.length === 0) return NON_PERMESSO;
  revalidatePath(pagina(bambino), "layout");
  return { fatto: attiva ? "Ora l'app propone un simbolo per ogni parola nuova." : "Ora i simboli si scelgono solo a mano." };
}
