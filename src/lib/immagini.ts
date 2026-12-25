import type { Json } from "./database.types";

export const CATEGORIE = ["cosa", "dove", "chi"] as const;
export type Categoria = (typeof CATEGORIE)[number];
export const NOME_CATEGORIA: Record<Categoria, string> = { cosa: "Che cosa", dove: "Dove", chi: "Con chi" };
export const eCategoria = (v: unknown): v is Categoria => CATEGORIE.includes(v as Categoria);

export type Simbolo = { id: number; nome: string };
/** "interrotta": ARASAAC non ha risposto, quindi l'elenco può essere incompleto. */
export type Ricerca = { simboli: Simbolo[]; interrotta: boolean };
export type Voce = {
  id: string;
  parola: string;
  categoria: Categoria;
  immagine: { tipo: "arasaac" | "foto"; src: string } | null;
};

/** Attiva se non è stata spenta dal terapista per questo bambino. */
export function sceltaAutomaticaAttiva(impostazioni: Json): boolean {
  return !(impostazioni && typeof impostazioni === "object" && !Array.isArray(impostazioni)
    && impostazioni.simboli_automatici === false);
}

const PAROLE_VUOTE = /^(a|ad|al|allo|alla|ai|agli|alle|da|dal|dallo|dalla|dai|dalle|di|del|dello|della|dei|delle|in|nel|nella|con|e|il|lo|la|i|gli|le|un|uno|una)$/i;

/** Toglie il nome del bambino: ad ARASAAC non deve arrivare mai. */
export function senzaNomeBambino(testo: string, sigla: string): string {
  const semplice = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const nomi = new Set([sigla, ...sigla.split(/\s+/)].map(semplice).filter((n) => n.length > 1));
  const parole = testo.split(/\s+/).filter((p) => p && !nomi.has(semplice(p)));
  return semplice(parole.join("")) === semplice(sigla) ? "" : parole.join(" ");
}

/**
 * Le parole da mandare ad ARASAAC per la scelta automatica. Oltre al nome del bambino toglie
 * quelle con la maiuscola dopo la prima, che di solito sono nomi propri: "pizza da Marco" → "pizza".
 */
export function parolaDaCercare(testo: string, sigla: string): string {
  const parole = senzaNomeBambino(testo, sigla).split(" ").filter((p, i) => p && (i === 0 || !/^\p{Lu}/u.test(p)));
  while (parole.length && PAROLE_VUOTE.test(parole.at(-1)!)) parole.pop();
  while (parole.length && PAROLE_VUOTE.test(parole[0])) parole.shift();
  return parole.join(" ");
}

export const LATO_FOTO = 800;
export const PESO_MASSIMO_FOTO = 900_000;

/**
 * Riscrive un JPEG tenendo solo ciò che serve a mostrarlo: via posizione GPS, data, modello del
 * telefono, commenti, e tutto ciò che segue la fine dell'immagine. Null se non è un JPEG quadrato valido.
 * Si usa sul telefono prima dell'invio e di nuovo sul server, che non si fida di ciò che riceve.
 */
export function pulisciJpeg(dati: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (dati[0] !== 0xff || dati[1] !== 0xd8) return null;
  const parti: Uint8Array[] = [dati.subarray(0, 2)];
  let quadrato = false;
  let i = 2;
  while (i + 1 < dati.length) {
    if (dati[i] !== 0xff) return null;
    const segno = dati[i + 1];
    if (segno === 0xff) { i++; continue; }
    if (segno === 0xd9) {
      if (!quadrato) return null;
      parti.push(dati.subarray(i, i + 2));
      const pulito = new Uint8Array(parti.reduce((n, p) => n + p.length, 0));
      let scritto = 0;
      for (const p of parti) { pulito.set(p, scritto); scritto += p.length; }
      return pulito;
    }
    const lunghezza = (dati[i + 2] << 8) | dati[i + 3];
    let fine = i + 2 + lunghezza;
    if (!(lunghezza >= 2) || fine > dati.length) return null;

    // Misure dell'immagine (SOF0-SOF15, esclusi DHT, JPG e DAC).
    if (segno >= 0xc0 && segno <= 0xcf && segno !== 0xc4 && segno !== 0xc8 && segno !== 0xcc) {
      const altezza = (dati[i + 5] << 8) | dati[i + 6];
      const larghezza = (dati[i + 7] << 8) | dati[i + 8];
      quadrato = altezza === larghezza && altezza > 0 && altezza <= LATO_FOTO;
      if (!quadrato) return null;
    }
    // Dopo SOS vengono i punti dell'immagine, fino al prossimo segno vero.
    if (segno === 0xda) {
      while (fine + 1 < dati.length
        && !(dati[fine] === 0xff && dati[fine + 1] !== 0 && !(dati[fine + 1] >= 0xd0 && dati[fine + 1] <= 0xd7))) fine++;
    }
    const intestazione = String.fromCharCode(...dati.subarray(i + 4, i + 15));
    const serve = segno === 0xe0 || segno === 0xee || (segno === 0xe2 && intestazione === "ICC_PROFILE")
      || !((segno >= 0xe0 && segno <= 0xef) || segno === 0xfe);
    if (serve) parti.push(dati.subarray(i, fine));
    i = fine;
  }
  return null;
}
