import "server-only";
import { simboloScelto } from "./dizionario";
import { parolaDaCercare, senzaNomeBambino, type Categoria, type Ricerca, type Simbolo } from "./immagini";

const RISULTATI = 40;

function indirizzi() {
  // Solo nei test locali: un finto ARASAAC. Online viene ignorato.
  const prova = process.env.VERCEL ? undefined : process.env.ARASAAC_DI_PROVA;
  return prova
    ? { ricerca: `${prova}/api/pictograms/it`, disegni: `${prova}/pictograms` }
    : { ricerca: "https://api.arasaac.org/api/pictograms/it", disegni: "https://static.arasaac.org/pictograms" };
}

type Pittogramma = { _id: number; keywords?: { keyword?: string }[]; violence?: boolean; sex?: boolean };

/** Sempre dal vivo: l'archivio viene aggiornato. Null se ARASAAC non risponde. */
async function interroga(tipo: "bestsearch" | "search", parola: string): Promise<Simbolo[] | null> {
  try {
    const risposta = await fetch(`${indirizzi().ricerca}/${tipo}/${encodeURIComponent(parola)}`, {
      cache: "no-store", signal: AbortSignal.timeout(6000),
    });
    if (risposta.status === 404) return []; // Nessun risultato: è un caso normale.
    if (!risposta.ok) return null;
    const trovati = (await risposta.json()) as Pittogramma[];
    return trovati
      .filter((p) => Number.isInteger(p._id) && !p.violence && !p.sex)
      .map((p) => ({ id: p._id, nome: p.keywords?.[0]?.keyword ?? "" }));
  } catch {
    return null;
  }
}

async function cerca(parola: string): Promise<Ricerca> {
  // "/" e "?" cambierebbero l'indirizzo della richiesta.
  const pulita = parola.toLowerCase().replace(/[/?#\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!pulita || /^\.+$/.test(pulita)) return { simboli: [], interrotta: false };
  const [migliori, altri] = await Promise.all([interroga("bestsearch", pulita), interroga("search", pulita)]);
  const unici = new Map([...(migliori ?? []), ...(altri ?? [])].reverse().map((s) => [s.id, s]));
  return { simboli: [...unici.values()].reverse(), interrotta: !migliori || !altri };
}

/** Ricerca fatta dalla persona: prima il simbolo scelto a mano, poi quelli di ARASAAC. */
export async function cercaSimboli(parola: string, sigla: string): Promise<Ricerca> {
  const { simboli, interrotta } = await cerca(senzaNomeBambino(parola, sigla));
  const scelto = simboloScelto(parola);
  const tutti = scelto === null ? simboli : [{ id: scelto, nome: parola }, ...simboli.filter((s) => s.id !== scelto)];
  return { simboli: tutti.slice(0, RISULTATI), interrotta };
}

/** Il simbolo proposto per una parola nuova, o null. I nomi di persona non si cercano mai. */
export async function proponiSimbolo(parola: string, categoria: Categoria, sigla: string): Promise<number | null> {
  const scelto = simboloScelto(parola, categoria);
  if (scelto !== null || categoria === "chi") return scelto;
  return (await cerca(parolaDaCercare(parola, sigla))).simboli[0]?.id ?? null;
}

const SETTIMANA = 7 * 24 * 60 * 60;

/**
 * Il disegno di un simbolo. La copia si aggiorna ogni settimana; se ARASAAC non risponde,
 * Next continua a servire l'ultima ricevuta.
 */
export async function scaricaDisegno(id: number): Promise<Response> {
  const scarica = (misura: 300 | 500) => fetch(`${indirizzi().disegni}/${id}/${id}_${misura}.png`, {
    next: { revalidate: SETTIMANA }, signal: AbortSignal.timeout(10_000),
  });
  const piccolo = await scarica(300);
  // Ad alcuni simboli, come "merenda" (4695), manca la misura piccola.
  return piccolo.status === 404 ? scarica(500) : piccolo;
}
