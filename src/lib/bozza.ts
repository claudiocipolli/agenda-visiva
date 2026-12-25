import { distanza, eData, eOra, giornoSettimana, MOMENTI, piuGiorni, type Attivita, type Momento } from "./calendario";
import { CATEGORIE, eCategoria, type Categoria } from "./immagini";
import { problemaParola } from "./regole";

/** Un'attività pronta da salvare. Dal telefono al server viaggia così, e il server la ricontrolla. */
export type Dati = {
  data: string;
  inizio: string | null;
  fine: string | null;
  momento: Momento | null;
  ripeti: boolean;
  finoAl: string | null;
  voci: { parola: string; categoria: Categoria }[];
};

export type Quando = "ora" | Momento | "libero";

/** Ciò che si vede nel modulo mentre lo si compila. */
export type Bozza = {
  data: string;
  quando: Quando;
  inizio: string;
  fine: string;
  ripeti: boolean;
  finoAl: string;
  parole: Record<Categoria, string[]>;
  /** Scritte ma non ancora aggiunte: contano lo stesso quando si salva. */
  scritte: Record<Categoria, string>;
  /** Altri giorni della settimana in cui creare la stessa attività. */
  altri: number[];
};

export const MASSIMO_VOCI = 20;
export const MASSIMO_ATTIVITA = 60;

export const bozzaVuota = (data: string, inizio = "", fine = ""): Bozza => ({
  data, quando: "ora", inizio, fine, ripeti: false, finoAl: "",
  parole: { cosa: [], dove: [], chi: [] }, scritte: { cosa: "", dove: "", chi: "" }, altri: [],
});

export function bozzaDa(a: Omit<Attivita, "id" | "versione" | "eccezioni">): Bozza {
  const parole: Bozza["parole"] = { cosa: [], dove: [], chi: [] };
  for (const v of a.voci) parole[v.categoria].push(v.parola);
  return {
    ...bozzaVuota(a.data, a.inizio ?? "", a.fine ?? ""),
    quando: a.inizio ? "ora" : a.momento ?? "libero", ripeti: a.ripeti, finoAl: a.finoAl ?? "", parole,
  };
}

const pulita = (parola: string) => parola.replace(/\s+/g, " ").trim();
const maiuscola = (parola: string) => parola.charAt(0).toUpperCase() + parola.slice(1);

/** Aggiunge una o più parole separate da virgole, senza doppioni. */
export function aggiungiParole(presenti: string[], scritte: string): string[] {
  const nuove = [...presenti];
  for (const pezzo of scritte.split(/[,;\n]/)) {
    const parola = maiuscola(pulita(pezzo));
    if (parola && !nuove.some((p) => p.toLowerCase() === parola.toLowerCase())) nuove.push(parola);
  }
  return nuove;
}

/** Il giorno in cui cade la copia: il primo a partire dalla data scelta. */
export const giornoDellaCopia = (data: string, giorno: number) =>
  piuGiorni(data, (giorno - giornoSettimana(data) + 7) % 7);

/** Dalla bozza alle attività da salvare, una per ogni giorno scelto, oppure la frase che dice cosa manca. */
export function preparaDati(b: Bozza): { errore: string } | { attivita: Dati[] } {
  const voci = CATEGORIE.flatMap((categoria) =>
    aggiungiParole(b.parole[categoria], b.scritte[categoria]).map((parola) => ({ parola, categoria })));
  if (voci.length === 0) return { errore: "Scrivi almeno che cosa si fa, per esempio “calcio”." };
  if (!eData(b.data)) return { errore: "Scegli il giorno." };
  const conOra = b.quando === "ora";
  if (conOra && !b.inizio) {
    return { errore: "Scegli a che ora comincia. Se non la sai, tocca “Mattina”, “Pomeriggio”, “Sera” o “Non so”." };
  }
  const dati: Dati = {
    data: b.data,
    inizio: conOra ? b.inizio : null,
    fine: conOra && b.fine ? b.fine : null,
    momento: b.quando === "ora" || b.quando === "libero" ? null : b.quando,
    ripeti: b.ripeti,
    finoAl: b.ripeti && b.finoAl ? b.finoAl : null,
    voci,
  };
  const giorni = [b.data, ...b.altri.filter((g) => g !== giornoSettimana(b.data)).map((g) => giornoDellaCopia(b.data, g))];
  const attivita = giorni.map((data) => ({ ...dati, data })).sort((x, y) => distanza(y.data, x.data));
  for (const a of attivita) {
    const problema = problemaDati(a);
    if (problema) return { errore: problema };
  }
  return { attivita };
}

export function problemaDati(d: Dati): string | null {
  if (d.voci.length > MASSIMO_VOCI) return `Usa al massimo ${MASSIMO_VOCI} parole per attività.`;
  for (const v of d.voci) {
    const problema = problemaParola(v.parola);
    if (problema) return `“${v.parola.slice(0, 20)}…” è troppo lunga. ${problema}`;
  }
  if (d.fine && d.inizio && d.fine <= d.inizio) return "L'ora di fine deve venire dopo quella di inizio.";
  if (d.finoAl && d.finoAl < d.data) return "L'ultimo giorno della ripetizione deve venire dopo il primo.";
  return null;
}

/** Ricontrolla sul server ciò che arriva dal telefono. Null se non ha la forma giusta. */
export function leggiDati(v: unknown): Dati | null {
  if (!v || typeof v !== "object") return null;
  const d = v as Record<string, unknown>;
  const orario = (o: unknown) => o === null || eOra(o);
  if (!eData(d.data) || !orario(d.inizio) || !orario(d.fine) || (d.fine && !d.inizio)) return null;
  if (d.momento !== null && (!MOMENTI.includes(d.momento as Momento) || d.inizio)) return null;
  if (typeof d.ripeti !== "boolean" || !(d.finoAl === null || (d.ripeti && eData(d.finoAl)))) return null;
  if (!Array.isArray(d.voci) || d.voci.length === 0) return null;
  const voci: Dati["voci"] = [];
  for (const voce of d.voci as unknown[]) {
    const { parola, categoria } = (voce ?? {}) as Record<string, unknown>;
    if (typeof parola !== "string" || !pulita(parola) || !eCategoria(categoria)) return null;
    voci.push({ parola: pulita(parola), categoria });
  }
  return {
    data: d.data, inizio: d.inizio as string | null, fine: d.fine as string | null,
    momento: d.momento as Momento | null, ripeti: d.ripeti, finoAl: d.finoAl as string | null, voci,
  };
}
