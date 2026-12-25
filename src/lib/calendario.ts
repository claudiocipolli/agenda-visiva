import { CATEGORIE, type Categoria, type Voce } from "./immagini";

// Le date viaggiano come testo "2026-01-31" e gli orari come "17:30": nessun fuso orario di mezzo.

export const GIORNI = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"];
export const MESI = [
  "gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno",
  "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre",
];
export const MOMENTI = ["mattina", "pomeriggio", "sera"] as const;
export type Momento = (typeof MOMENTI)[number];
export type Vista = "giorno" | "settimana";

const GIORNO_MS = 86_400_000;
const numero = (data: string) => Date.parse(`${data}T00:00:00Z`) / GIORNO_MS;
const testoData = (n: number) => new Date(n * GIORNO_MS).toISOString().slice(0, 10);

export function eData(v: unknown): v is string {
  return typeof v === "string" && /^20\d\d-\d\d-\d\d$/.test(v) && !Number.isNaN(numero(v)) && testoData(numero(v)) === v;
}
export const eOra = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

export const piuGiorni = (data: string, giorni: number) => testoData(numero(data) + giorni);
export const distanza = (da: string, a: string) => numero(a) - numero(da);
/** 0 = lunedì, 6 = domenica. */
export const giornoSettimana = (data: string) => (numero(data) + 3) % 7;
export const lunediDi = (data: string) => piuGiorni(data, -giornoSettimana(data));
export const settimanaDi = (data: string) => Array.from({ length: 7 }, (_, i) => piuGiorni(lunediDi(data), i));

export const numeroGiorno = (data: string) => Number(data.slice(8));
export const nomeMese = (data: string) => MESI[Number(data.slice(5, 7)) - 1];
/** "martedì 20 gennaio" */
export const dataEstesa = (data: string) => `${GIORNI[giornoSettimana(data)]} ${numeroGiorno(data)} ${nomeMese(data)}`;

export const minuti = (ora: string) => Number(ora.slice(0, 2)) * 60 + Number(ora.slice(3, 5));
export const oraDaMinuti = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

const ROMA = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome", dateStyle: "short", timeStyle: "short" });
/** Data e ora in Italia, anche quando il server sta altrove. */
export function adesso(): { data: string; ora: string } {
  const [data, ora] = ROMA.format(new Date()).split(" ");
  return { data, ora };
}

export type Attivita = {
  id: string;
  versione: number;
  data: string;
  inizio: string | null;
  fine: string | null;
  momento: Momento | null;
  ripeti: boolean;
  finoAl: string | null;
  voci: Voce[];
  /** Date della serie saltate, oppure sostituite da un'altra attività. */
  eccezioni: { data: string; sostitutiva: string | null }[];
};

export type Evento = Attivita & { giorno: string };

/** Se la serie, senza contare le eccezioni, cade in quel giorno. */
export function cadeIl(a: Attivita, giorno: string): boolean {
  if (!a.ripeti) return a.data === giorno;
  const passati = distanza(a.data, giorno);
  return passati >= 0 && passati % 7 === 0 && (!a.finoAl || giorno <= a.finoAl);
}

const ORDINE_MOMENTO: Record<Momento, string> = { mattina: "08:59", pomeriggio: "14:59", sera: "19:59" };
const ordine = (a: Attivita) => a.inizio ?? (a.momento ? ORDINE_MOMENTO[a.momento] : "");

/** Le attività dei giorni chiesti, in ordine: prima quelle senza alcun orario. */
export function eventiDei(giorni: string[], attivita: Attivita[]): Evento[] {
  return giorni.flatMap((giorno) => attivita
    .filter((a) => cadeIl(a, giorno) && !(a.ripeti && a.eccezioni.some((e) => e.data === giorno)))
    .map((a) => ({ ...a, giorno }))
    .sort((a, b) => ordine(a).localeCompare(ordine(b))));
}

const parole = (a: { voci: Voce[] }, categoria: Categoria) => a.voci.filter((v) => v.categoria === categoria);
/** Le voci che danno il titolo: che cosa, altrimenti dove, altrimenti con chi. */
export function vociPrincipali(a: { voci: Voce[] }): Voce[] {
  for (const c of CATEGORIE) if (parole(a, c).length > 0) return parole(a, c);
  return [];
}
export const titolo = (a: { voci: Voce[] }) =>
  vociPrincipali(a).map((v) => v.parola).join(", ") || "Attività senza parole";
/** Le altre voci: "Parco · Papà". */
export function dettagli(a: { voci: Voce[] }): string {
  const principali = vociPrincipali(a);
  return a.voci.filter((v) => !principali.includes(v)).map((v) => v.parola).join(" · ");
}
export const orario = (a: Pick<Attivita, "inizio" | "fine" | "momento">) =>
  a.inizio ? `${a.inizio}${a.fine ? `–${a.fine}` : ""}` : a.momento ?? "senza orario";

const DURATA = 60;
/** Quanto occupa nella griglia: senza ora di fine si disegna un'ora. */
export function durata(a: { inizio: string | null; fine: string | null }): { da: number; a: number } {
  const da = minuti(a.inizio!);
  return { da, a: a.fine ? minuti(a.fine) : Math.min(da + DURATA, 24 * 60) };
}

export type Posto = { evento: Evento; da: number; a: number; colonna: number; colonne: number };

/** Affianca le attività di un giorno che si sovrappongono. */
export function disponi(eventi: Evento[], minimo = 30): Posto[] {
  const posti = eventi.filter((e) => e.inizio)
    .map((evento): Posto => ({ evento, ...durata(evento), colonna: 0, colonne: 1 }))
    .sort((x, y) => x.da - y.da || y.a - x.a);
  let gruppo: Posto[] = [];
  let fine = -1;
  const fineVisibile = (p: Posto) => Math.max(p.a, p.da + minimo);
  const chiudi = () => {
    const colonne = Math.max(0, ...gruppo.map((p) => p.colonna)) + 1;
    for (const p of gruppo) p.colonne = colonne;
    gruppo = [];
  };
  for (const p of posti) {
    if (p.da >= fine) chiudi();
    const occupate = new Set(gruppo.filter((q) => fineVisibile(q) > p.da).map((q) => q.colonna));
    while (occupate.has(p.colonna)) p.colonna++;
    gruppo.push(p);
    fine = Math.max(gruppo.length === 1 ? 0 : fine, fineVisibile(p));
  }
  chiudi();
  return posti;
}

/** Il colore di un'attività: la stessa parola ha sempre lo stesso. */
export function colore(a: { voci: Voce[] }): number {
  let somma = 0;
  for (const lettera of titolo(a).toLowerCase()) somma = (somma * 31 + lettera.codePointAt(0)!) % 9973;
  return somma % 6;
}
