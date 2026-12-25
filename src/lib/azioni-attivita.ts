"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { leggiDati, MASSIMO_ATTIVITA, problemaDati, type Dati } from "./bozza";
import { eData } from "./calendario";
import { proponiImmagini, type Supabase } from "./collega-immagini";
import { fraseErrore, UUID } from "./regole";
import { supabaseUtente } from "./supabase";
import { richiediUtente } from "./utente";

/** "conflitto": un'altra persona ha salvato prima. "versione": quella attuale, per chi sceglie di salvare lo stesso. */
export type EsitoAttivita = { errore: string; conflitto?: boolean; versione?: number };

const NON_VALIDA: EsitoAttivita = { errore: "Alcuni dati non sono validi. Controlla e riprova." };
const conflitto = (errore: { message: string; code?: string }): EsitoAttivita => ({
  errore: fraseErrore(errore), conflitto: errore.message === "modificata_da_altri",
});

/** Come si aspettano le funzioni del database. */
const perDatabase = ({ finoAl, ...dati }: Dati) => ({ ...dati, fino_al: finoAl });

/** I simboli si cercano dopo la risposta: salvare non aspetta mai ARASAAC. */
function cercaImmaginiDopo(supabase: Supabase, bambino: string, attivita: Dati[]) {
  after(() => proponiImmagini(supabase, bambino, attivita.flatMap((a) => a.voci.map((v) => v.parola))).catch(() => {}));
}

function alCalendario(bambino: string, giorno: string, salvata?: string): never {
  revalidatePath(`/bambini/${bambino}`, "layout");
  redirect(`/bambini/${bambino}?g=${giorno}${salvata ? `&salvata=${salvata}` : ""}`);
}

/** Dopo il salvataggio porta al calendario; risponde solo se qualcosa non va. */
export async function creaAttivita(bambino: string, attivita: Dati[]): Promise<EsitoAttivita> {
  await richiediUtente();
  if (!UUID.test(bambino) || !Array.isArray(attivita) || attivita.length === 0) return NON_VALIDA;
  if (attivita.length > MASSIMO_ATTIVITA) return { errore: `Salva al massimo ${MASSIMO_ATTIVITA} attività alla volta.` };
  const lette = attivita.map(leggiDati).filter((d) => d !== null);
  if (lette.length !== attivita.length) return NON_VALIDA;
  for (const d of lette) {
    const problema = problemaDati(d);
    if (problema) return { errore: problema };
  }
  const supabase = await supabaseUtente();
  const { data, error } = await supabase.rpc("crea_attivita", { p_child: bambino, p_attivita: lette.map(perDatabase) });
  if (error) return conflitto(error);
  cercaImmaginiDopo(supabase, bambino, lette);
  return alCalendario(bambino, lette[0].data, data[0]);
}

/** Con soloData cambia quella sola data di un'attività ripetuta. */
export async function modificaAttivita(
  bambino: string, attivita: string, versione: number, dati: Dati, soloData: string | null,
): Promise<EsitoAttivita> {
  await richiediUtente();
  const letti = leggiDati(dati);
  if (!letti || !UUID.test(bambino) || !UUID.test(attivita) || !Number.isInteger(versione)
    || !(soloData === null || eData(soloData))) return NON_VALIDA;
  const problema = problemaDati(letti);
  if (problema) return { errore: problema };
  const supabase = await supabaseUtente();
  const { data, error } = await supabase.rpc("modifica_attivita", {
    p_child: bambino, p_attivita: attivita, p_versione: versione, p_dati: perDatabase(letti), p_solo_data: soloData ?? undefined,
  });
  if (error) {
    const esito = conflitto(error);
    if (!esito.conflitto || soloData) return esito;
    const attuale = await supabase.from("activities").select("versione").eq("child_id", bambino).eq("id", attivita).maybeSingle();
    return { ...esito, versione: attuale.data?.versione };
  }
  cercaImmaginiDopo(supabase, bambino, [letti]);
  return alCalendario(bambino, letti.data, data);
}

/** Con soloData salta quella sola data. "giorno" è quello da mostrare dopo. */
export async function eliminaAttivita(
  bambino: string, attivita: string, versione: number, soloData: string | null, giorno: string,
): Promise<EsitoAttivita> {
  await richiediUtente();
  if (!UUID.test(bambino) || !UUID.test(attivita) || !Number.isInteger(versione)
    || !(soloData === null || eData(soloData)) || !eData(giorno)) return NON_VALIDA;
  const supabase = await supabaseUtente();
  const { error } = await supabase.rpc("elimina_attivita", {
    p_child: bambino, p_attivita: attivita, p_versione: versione, p_solo_data: soloData ?? undefined,
  });
  if (error) return conflitto(error);
  return alCalendario(bambino, giorno);
}

/** Rimette in calendario una data saltata. */
export async function rimettiData(bambino: string, attivita: string, data: string): Promise<EsitoAttivita> {
  await richiediUtente();
  if (!UUID.test(bambino) || !UUID.test(attivita) || !eData(data)) return NON_VALIDA;
  const supabase = await supabaseUtente();
  const { error } = await supabase.from("activity_exceptions").delete()
    .eq("child_id", bambino).eq("activity_id", attivita).eq("data", data).eq("tipo", "saltata");
  if (error) return conflitto(error);
  return alCalendario(bambino, data, attivita);
}
