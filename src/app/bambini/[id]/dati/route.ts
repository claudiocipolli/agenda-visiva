import { strToU8, Zip, ZipDeflate, ZipPassThrough } from "fflate";
import { richiediBambinoDaTerapista } from "@/lib/bambino";
import { supabaseUtente } from "@/lib/supabase";

const RIGHE = 1000;

/** "Scarica i dati del bambino": un archivio con dati.json e la cartella foto. */
export async function GET(_: Request, { params }: RouteContext<"/bambini/[id]/dati">) {
  const { id, persone } = await richiediBambinoDaTerapista((await params).id);
  const supabase = await supabaseUtente();

  async function tutte<T = unknown>(
    tabella: "images" | "vocabulary" | "activities" | "activity_items" | "activity_exceptions",
    ordine: string[],
  ) {
    const righe: T[] = [];
    for (;;) {
      let richiesta = supabase.from(tabella).select("*").eq("child_id", id);
      for (const colonna of ordine) richiesta = richiesta.order(colonna as "child_id");
      const { data, error } = await richiesta.range(righe.length, righe.length + RIGHE - 1);
      if (error) throw new Error(`Esportazione non riuscita (${error.code})`);
      righe.push(...(data as T[]));
      if (data.length < RIGHE) return righe;
    }
  }

  const { data: bambino, error } = await supabase
    .from("children").select("sigla, impostazioni, creato_il").eq("id", id).single();
  if (error) throw new Error(`Esportazione non riuscita (${error.code})`);

  const immagini = await tutte<{ percorso_foto: string | null }>("images", ["id"]);
  const dati = {
    bambino,
    persone: persone.map(({ nome, ruolo }) => ({ nome, ruolo })),
    immagini,
    vocabolario: await tutte("vocabulary", ["id"]),
    attivita: await tutte("activities", ["id"]),
    voci_delle_attivita: await tutte("activity_items", ["activity_id", "vocabulary_id"]),
    eccezioni: await tutte("activity_exceptions", ["activity_id", "data"]),
  };

  // Le foto si leggono una alla volta mentre il file parte, così non serve tenerle tutte in memoria.
  // Se una non si riesce a leggere, il download si interrompe invece di risultare incompleto in silenzio.
  const percorsi = immagini.flatMap((i) => i.percorso_foto ?? []);
  let zip: Zip;
  let prossima = 0;
  const corpo = new ReadableStream<Uint8Array>({
    start(uscita) {
      zip = new Zip((errore, pezzo, ultimo) => {
        if (errore) return uscita.error(errore);
        uscita.enqueue(pezzo);
        if (ultimo) uscita.close();
      });
      const json = new ZipDeflate("dati.json");
      zip.add(json);
      json.push(strToU8(JSON.stringify(dati, null, 2)), true);
    },
    async pull() {
      const percorso = percorsi[prossima++];
      if (!percorso) {
        zip.end();
        return;
      }
      const { data: foto, error: erroreFoto } = await supabase.storage.from("foto").download(percorso);
      if (erroreFoto) throw new Error("Esportazione delle foto non riuscita");
      const file = new ZipPassThrough(`foto/${percorso.split("/")[1]}`);
      zip.add(file);
      file.push(new Uint8Array(await foto.arrayBuffer()), true);
    },
  });
  return new Response(corpo, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="agenda-visiva-dati.zip"',
      "Cache-Control": "no-store",
    },
  });
}
