import "server-only";
import type { Attivita, Momento } from "./calendario";
import { supabaseUtente } from "./supabase";
import { leggiVocabolario } from "./vocabolario";
import type { Voce } from "./immagini";

const COLONNE = `id, versione, data, inizio, fine, momento, ripeti_settimanale, fino_al,
  activity_items(vocabulary_id, ordine),
  activity_exceptions!activity_exceptions_child_id_activity_id_fkey(data, attivita_sostitutiva_id)` as const;

type Riga = {
  id: string; versione: number; data: string; inizio: string | null; fine: string | null; momento: string | null;
  ripeti_settimanale: boolean; fino_al: string | null;
  activity_items: { vocabulary_id: string; ordine: number }[];
  activity_exceptions: { data: string; attivita_sostitutiva_id: string | null }[];
};

function componi(r: Riga, voci: Map<string, Voce>): Attivita {
  return {
    id: r.id, versione: r.versione, data: r.data,
    inizio: r.inizio?.slice(0, 5) ?? null, fine: r.fine?.slice(0, 5) ?? null,
    momento: r.momento as Momento | null, ripeti: r.ripeti_settimanale, finoAl: r.fino_al,
    voci: r.activity_items.sort((a, b) => a.ordine - b.ordine).flatMap((i) => voci.get(i.vocabulary_id) ?? []),
    eccezioni: r.activity_exceptions
      .map((e) => ({ data: e.data, sostitutiva: e.attivita_sostitutiva_id }))
      .sort((a, b) => a.data.localeCompare(b.data)),
  };
}

const perId = (voci: Voce[]) => new Map(voci.map((v) => [v.id, v]));

/** Le attività che possono cadere fra i due giorni, compresi, e il vocabolario del bambino. */
export async function leggiAttivita(bambino: string, dal: string, al: string) {
  const supabase = await supabaseUtente();
  const [vocabolario, { data, error }] = await Promise.all([
    leggiVocabolario(bambino),
    supabase.from("activities").select(COLONNE).eq("child_id", bambino).lte("data", al)
      .or(`data.gte.${dal},and(ripeti_settimanale.is.true,or(fino_al.is.null,fino_al.gte.${dal}))`),
  ]);
  if (error) throw new Error(`Lettura delle attività non riuscita (${error.code})`);
  const voci = perId(vocabolario);
  return { vocabolario, attivita: data.map((r) => componi(r, voci)) };
}

/** Un'attività, o null se non c'è più. "sostituisce": prende il posto di una data di un'attività ripetuta. */
export async function leggiUnaAttivita(bambino: string, id: string) {
  const supabase = await supabaseUtente();
  const [vocabolario, attivita, serie] = await Promise.all([
    leggiVocabolario(bambino),
    supabase.from("activities").select(COLONNE).eq("child_id", bambino).eq("id", id).maybeSingle(),
    supabase.from("activity_exceptions").select("data").eq("child_id", bambino).eq("attivita_sostitutiva_id", id).maybeSingle(),
  ]);
  const errore = attivita.error ?? serie.error;
  if (errore) throw new Error(`Lettura dell'attività non riuscita (${errore.code})`);
  return {
    vocabolario, attivita: attivita.data && componi(attivita.data, perId(vocabolario)), sostituisce: serie.data !== null,
  };
}
