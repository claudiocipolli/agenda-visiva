import "server-only";
import type { Categoria, Voce } from "./immagini";
import { supabaseUtente } from "./supabase";

const DURATA_LINK = 60 * 60;

/** Quante parole aspettano ancora un'immagine. */
export async function contaSenzaImmagine(bambino: string): Promise<number> {
  const supabase = await supabaseUtente();
  const { count, error } = await supabase
    .from("vocabulary").select("id", { count: "exact", head: true }).eq("child_id", bambino).is("image_id", null);
  if (error) throw new Error("Lettura del vocabolario non riuscita");
  return count ?? 0;
}

/** Le voci del bambino in ordine alfabetico. Le foto hanno un link che scade dopo un'ora. */
export async function leggiVocabolario(bambino: string, filtro: { voce?: string } = {}): Promise<Voce[]> {
  const supabase = await supabaseUtente();
  let richiesta = supabase
    .from("vocabulary")
    .select("id, parola, categoria, images(arasaac_id, percorso_foto)")
    .eq("child_id", bambino);
  if (filtro.voce) richiesta = richiesta.eq("id", filtro.voce);
  const { data, error } = await richiesta;
  if (error) throw new Error(`Lettura del vocabolario non riuscita (${error.code})`);

  const percorsi = data.flatMap((v) => v.images?.percorso_foto ?? []);
  const link = new Map<string, string>();
  if (percorsi.length > 0) {
    const firmati = await supabase.storage.from("foto").createSignedUrls(percorsi, DURATA_LINK);
    if (firmati.error) throw new Error("Lettura delle foto non riuscita");
    for (const f of firmati.data) if (f.path && f.signedUrl) link.set(f.path, f.signedUrl);
  }

  return data
    .map((v): Voce => {
      const foto = v.images?.percorso_foto && link.get(v.images.percorso_foto);
      return {
        id: v.id,
        parola: v.parola,
        categoria: v.categoria as Categoria,
        immagine: foto ? { tipo: "foto", src: foto }
          : v.images?.arasaac_id ? { tipo: "arasaac", src: `/simboli/${v.images.arasaac_id}` } : null,
      };
    })
    .sort((a, b) => a.parola.localeCompare(b.parola, "it"));
}
