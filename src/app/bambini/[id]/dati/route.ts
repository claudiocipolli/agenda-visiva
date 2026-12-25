import { richiediBambinoDaTerapista } from "@/lib/bambino";
import { supabaseUtente } from "@/lib/supabase";

const RIGHE = 1000;

/** "Scarica i dati del bambino". Dalla fase 2 dovrà comprendere anche i file delle foto. */
export async function GET(_: Request, { params }: RouteContext<"/bambini/[id]/dati">) {
  const { id, persone } = await richiediBambinoDaTerapista((await params).id);
  const supabase = await supabaseUtente();

  async function tutte(
    tabella: "images" | "vocabulary" | "activities" | "activity_items" | "activity_exceptions",
    ordine: string[],
  ) {
    const righe: unknown[] = [];
    for (;;) {
      let richiesta = supabase.from(tabella).select("*").eq("child_id", id);
      for (const colonna of ordine) richiesta = richiesta.order(colonna as "child_id");
      const { data, error } = await richiesta.range(righe.length, righe.length + RIGHE - 1);
      if (error) throw new Error(`Esportazione non riuscita (${error.code})`);
      righe.push(...data);
      if (data.length < RIGHE) return righe;
    }
  }

  const { data: bambino, error } = await supabase
    .from("children").select("sigla, impostazioni, creato_il").eq("id", id).single();
  if (error) throw new Error(`Esportazione non riuscita (${error.code})`);

  const dati = {
    bambino,
    persone: persone.map(({ nome, ruolo }) => ({ nome, ruolo })),
    immagini: await tutte("images", ["id"]),
    vocabolario: await tutte("vocabulary", ["id"]),
    attivita: await tutte("activities", ["id"]),
    voci_delle_attivita: await tutte("activity_items", ["activity_id", "vocabulary_id"]),
    eccezioni: await tutte("activity_exceptions", ["activity_id", "data"]),
  };
  return new Response(JSON.stringify(dati, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="agenda-visiva-dati.json"',
      "Cache-Control": "no-store",
    },
  });
}
