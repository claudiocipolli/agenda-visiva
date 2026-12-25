"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { indirizzoApp } from "./indirizzo";
import { fraseErrore, problemaSigla, testo, type Esito } from "./regole";
import { supabaseServer, supabaseUtente } from "./supabase";
import { richiediUtente } from "./utente";

export async function creaBambino(_: Esito, dati: FormData): Promise<Esito> {
  await richiediUtente();
  const sigla = testo(dati, "sigla");
  const problema = problemaSigla(sigla);
  if (problema) return { errore: problema };
  const supabase = await supabaseUtente();
  const { data, error } = await supabase.rpc("crea_bambino", { p_sigla: sigla });
  if (error) return { errore: fraseErrore(error) };
  redirect(`/bambini/${data}`);
}

export async function rinominaBambino(_: Esito, dati: FormData): Promise<Esito> {
  await richiediUtente();
  const id = testo(dati, "bambino");
  const sigla = testo(dati, "sigla");
  const problema = problemaSigla(sigla);
  if (problema) return { errore: problema };
  const supabase = await supabaseUtente();
  const { data, error } = await supabase.from("children").update({ sigla }).eq("id", id).select("id");
  if (error) return { errore: fraseErrore(error) };
  if (data.length === 0) return { errore: fraseErrore({ message: "non_permesso" }) };
  revalidatePath(`/bambini/${id}`, "layout");
  return { fatto: "Nome salvato." };
}

export async function creaInvito(_: Esito, dati: FormData): Promise<Esito> {
  await richiediUtente();
  const bambino = testo(dati, "bambino");
  const ruolo = testo(dati, "ruolo");
  if (ruolo !== "terapista" && ruolo !== "genitore") return { errore: "Scegli chi vuoi invitare." };
  const supabase = await supabaseUtente();
  const { data, error } = await supabase.rpc("crea_invito", { p_child: bambino, p_ruolo: ruolo });
  if (error) return { errore: fraseErrore(error) };
  // Dopo # il token resta nel telefono di chi apre: non finisce nei registri del server
  // né nelle anteprime di WhatsApp.
  return { link: `${await indirizzoApp()}/invito#${data}` };
}

/** Solo per l'amministratore: chi accetta diventa terapista senza essere collegato a nessun bambino. */
export async function creaInvitoTerapista(): Promise<Esito> {
  await richiediUtente();
  const supabase = await supabaseUtente();
  const { data, error } = await supabase.rpc("crea_invito_terapista");
  if (error) return { errore: fraseErrore(error) };
  return { link: `${await indirizzoApp()}/invito#${data}` };
}

export async function annullaInvito(_: Esito, dati: FormData): Promise<Esito> {
  await richiediUtente();
  const supabase = await supabaseUtente();
  const { error } = await supabase.rpc("annulla_invito", { p_invito: testo(dati, "invito") });
  if (error) return { errore: "Questo invito non è più attivo. Ricarica la pagina." };
  const bambino = testo(dati, "bambino");
  revalidatePath(bambino ? `/bambini/${bambino}/persone` : "/amministrazione");
  return { fatto: "Invito annullato." };
}

export async function togliPersona(_: Esito, dati: FormData): Promise<Esito> {
  const utente = await richiediUtente();
  const bambino = testo(dati, "bambino");
  const persona = testo(dati, "persona");
  const supabase = await supabaseUtente();
  const { error } = await supabase.rpc("togli_persona", { p_child: bambino, p_user: persona });
  if (error) return { errore: fraseErrore(error) };
  if (persona === utente.id) redirect("/");
  revalidatePath(`/bambini/${bambino}`, "layout");
  return { fatto: "Persona tolta." };
}

export async function eliminaBambino(_: Esito, dati: FormData): Promise<Esito> {
  const utente = await richiediUtente();
  const id = testo(dati, "bambino");
  const supabase = await supabaseUtente();
  const { data: bambino, error: erroreLettura } = await supabase
    .from("children")
    .select("sigla, child_members!inner(user_id, ruolo)")
    .eq("id", id)
    .eq("child_members.user_id", utente.id)
    .eq("child_members.ruolo", "terapista")
    .maybeSingle();
  if (erroreLettura) return { errore: fraseErrore(null) };
  if (!bambino) return { errore: fraseErrore({ message: "non_permesso" }) };
  if (testo(dati, "conferma").toLowerCase() !== bambino.sigla.toLowerCase()) {
    return { errore: `Per confermare scrivi esattamente: ${bambino.sigla}` };
  }

  // Permesso verificato qui sopra: ora si svuota l'archivio foto.
  const foto = supabaseServer().storage.from("foto");
  for (;;) {
    const { data: file, error } = await foto.list(id, { limit: 100 });
    if (error) return { errore: "Non è stato possibile eliminare le foto. Riprova tra poco." };
    if (file.length === 0) break;
    const { data: tolte, error: erroreFoto } = await foto.remove(file.map((f) => `${id}/${f.name}`));
    if (erroreFoto || tolte.length === 0) {
      return { errore: "Non è stato possibile eliminare le foto. Riprova tra poco." };
    }
  }
  const { error } = await supabase.rpc("elimina_bambino", { p_child: id });
  if (error) return { errore: fraseErrore(error) };
  redirect("/");
}

export async function creaLinkPassword(_: Esito, dati: FormData): Promise<Esito> {
  await richiediUtente();
  const supabase = await supabaseUtente();
  const { data, error } = await supabase.rpc("crea_link_password", { p_user: testo(dati, "persona") });
  if (error) return { errore: fraseErrore(error) };
  return { link: `${await indirizzoApp()}/reimposta#${data}` };
}
