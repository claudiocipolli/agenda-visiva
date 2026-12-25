import { bozzaVuota, aggiungiParole, type Bozza } from "./bozza";
import {
  eData, GIORNI, lunediDi, MESI, MOMENTI, oraDaMinuti, piuGiorni, type Momento,
} from "./calendario";
import { categoriaNota, normalizza } from "./dizionario";
import type { Categoria } from "./immagini";

// Legge frasi come "ogni martedì alle 17 calcio al parco con papà". Logica del prototipo,
// tutta sul telefono e senza servizi di AI: la persona controlla sempre prima di salvare.

type Parole = Record<Categoria, string[]>;

const RIEMPITIVI = /^(ah|eh|ok|okay|allora|senti|poi|e|ho|abbiamo|ha|hanno|devo|deve|c'è|ci sono|vado|va|vai|andiamo|si va|faccio|fa|facciamo|a|ad|al|allo|alla|all'|ai|in|nel|nella|da|dal|dallo|dalla|dall'|di|il|lo|la|l'|i|gli|le|un|uno|una|un'|mio|mia|suo|sua|miei)(?:\s+|(?<='))/i;

function spoglia(testo: string): string {
  let s = testo.trim().replace(/^[.,;:\-–\s]+|[.,;:\-–!\s]+$/g, "");
  for (;;) {
    if (categoriaNota(s)) return s;
    const inizio = s.match(RIEMPITIVI);
    if (!inizio) return s;
    s = s.slice(inizio[0].length).trim();
  }
}

/** Divide le parole rimaste, tolti giorni e ore, fra che cosa, dove e con chi. */
function trovaParole(testo: string): Parole {
  const trovate: Parole = { cosa: [], dove: [], chi: [] };
  const metti = (categoria: Categoria, grezza: string) => {
    const parola = spoglia(grezza);
    if (parola && !/^(ah|ok|okay|allora|poi|e|ho)$/i.test(parola)) {
      trovate[categoria] = aggiungiParole(trovate[categoria], parola);
    }
  };
  const leggi = (grezzo: string) => {
    const pezzo = spoglia(grezzo);
    if (!pezzo) return;
    const nota = categoriaNota(pezzo);
    if (nota) return metti(nota, pezzo);
    const conLuogo = pezzo.match(/^(.+)\s+(?:(?:a|al|allo|alla|in|nel|nella|dal|dalla|da)\s+|all'|dall'|nell')(.+)$/i);
    if (conLuogo && categoriaNota(spoglia(conLuogo[2])) === "dove") {
      leggi(conLuogo[1]);
      return metti("dove", conLuogo[2]);
    }
    metti("cosa", pezzo);
  };

  let resto = testo.replace(
    /\bcon\s+(.+?)(?=\s+(?:a|al|allo|alla|in|nel|nella|dal|dalla)\s+|[;.:]|$)/gi,
    (_, persone: string) => {
      for (const p of persone.split(/\s*[,+&]\s*|\s+e\s+/i)) metti("chi", p);
      return " ";
    },
  );
  const titolo = resto.match(/^([^:]+):(.*)$/);
  if (titolo) {
    metti(categoriaNota(spoglia(titolo[1])) ?? "dove", titolo[1]);
    resto = titolo[2];
  }
  resto.split(/[,;+]|\.\s|\s+e\s+(?:poi\s+)?|\s+poi\s+/i).forEach(leggi);
  return trovate;
}

const ORA = "(\\d{1,2})(?:[:.](\\d{2}))?";
const GIORNO = "(luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabato|domenica)";
const quale = (nome: string) => GIORNI.findIndex((g) => normalizza(g) === normalizza(nome));
const orario = (h: string, m?: string) =>
  Number(h) < 24 && Number(m ?? 0) < 60 ? oraDaMinuti(Number(h) * 60 + Number(m ?? 0)) : "";

type Riga = { giorni: string[]; ripeti: boolean; inizio: string; fine: string; momento: Momento | ""; parole: Parole };

function leggiRiga(testo: string, settimana: string, oggi: string): Riga {
  let resto = testo;
  const giorni: string[] = [];
  let ripeti = false, inizio = "", fine = "";
  let momento: Momento | "" = "";
  const prendi = (cosa: RegExp, fai: (...parti: string[]) => void) => {
    resto = resto.replace(cosa, (...parti) => { fai(...(parti as string[])); return " "; });
  };
  // Un giorno della settimana mostrata; se è già passato, quello della settimana dopo.
  const prossimo = (i: number) => {
    const giorno = piuGiorni(lunediDi(settimana), i);
    return giorno < oggi && lunediDi(settimana) === lunediDi(oggi) ? piuGiorni(giorno, 7) : giorno;
  };
  const conMese = (giorno: string, mese: number, anno?: string) => {
    const scrivi = (a: number) => `${a}-${String(mese).padStart(2, "0")}-${giorno.padStart(2, "0")}`;
    const a = anno ? Number(anno) + (anno.length === 2 ? 2000 : 0) : Number(oggi.slice(0, 4));
    // "3 febbraio" detto a dicembre è quello dell'anno dopo.
    const data = !anno && scrivi(a) < piuGiorni(oggi, -180) ? scrivi(a + 1) : scrivi(a);
    if (eData(data)) giorni.push(data);
  };

  prendi(new RegExp(`\\b(ogni\\s+settimana\\s+)?dal?\\s+${GIORNO}\\s+al?\\s+${GIORNO}(?![\\wì])`, "i"), (_, ogni, da, a) => {
    if (ogni) ripeti = true;
    const primo = quale(da), quanti = (quale(a) - primo + 7) % 7;
    // I giorni restano di fila; se si ripetono, ognuno comincia dalla prima volta che capita.
    for (let i = 0; i <= quanti; i++) giorni.push(ripeti ? prossimo((primo + i) % 7) : piuGiorni(prossimo(primo), i));
  });
  prendi(/\b(ogni giorno|tutti i giorni)(?!\w)/i, () => {
    ripeti = true;
    for (let i = 0; i < 7; i++) giorni.push(prossimo(i));
  });
  prendi(/\b(ogni|tutti i|tutte le)\s+(?=(luned|marted|mercoled|gioved|venerd|sabat|domenic))/i, () => { ripeti = true; });
  prendi(/\b(ogni settimana|tutte le settimane)\b/i, () => { ripeti = true; });
  prendi(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/, (_, g, m, a) => conMese(g, Number(m), a));
  prendi(new RegExp(`\\b(?:il\\s+)?(\\d{1,2})\\s+(${MESI.join("|")})(?:\\s+(\\d{4}))?\\b`, "i"),
    (_, g, m, a) => conMese(g, MESI.indexOf(m.toLowerCase()) + 1, a));
  const esplicita = giorni.length > 0;
  prendi(new RegExp(`(?:\\s+e\\s+|,\\s*)?\\b(?:il\\s+|la\\s+|di\\s+)?${GIORNO}(?![\\wì])`, "gi"), (_, g) => {
    if (!esplicita) giorni.push(prossimo(quale(g)));
  });
  prendi(/\bdopodomani\b/i, () => giorni.push(piuGiorni(oggi, 2)));
  prendi(/\bdomani\b/i, () => giorni.push(piuGiorni(oggi, 1)));
  prendi(/\boggi\b/i, () => giorni.push(oggi));
  prendi(/\bsta(mattina|sera)\b/i, (_, m) => { giorni.push(oggi); momento = m.toLowerCase() as Momento; });
  prendi(/\b(?:di |la |nel |alla |al )?(mattina|mattino|pomeriggio|sera)\b/i, (_, m) => {
    momento = m.toLowerCase() === "mattino" ? "mattina" : (m.toLowerCase() as Momento);
  });
  prendi(/\b(?:a )?mezzogiorno\b/i, () => { inizio = "12:00"; });
  prendi(new RegExp(`(?:\\b(?:dalle|alle|ore|h)\\s*(?:ore\\s*)?)?\\b${ORA}\\s*(?:-|–|\\balle\\b|\\ba\\b)\\s*(?:ore\\s*)?${ORA}\\b`, "i"),
    (_, a, b, c, d) => { inizio = orario(a, b); fine = orario(c, d); });
  if (!inizio) {
    prendi(new RegExp(`\\b(?:alle|dalle|ore|h)\\s*(?:ore\\s*)?${ORA}(\\s+e\\s+(?:mezza|mezzo|un quarto))?\\b`, "i"),
      (_, a, b, mezza) => { inizio = orario(a, b ?? (mezza ? (/quarto/i.test(mezza) ? "15" : "30") : undefined)); });
  }
  if (!inizio) prendi(/\ball'una\b/i, () => { inizio = "13:00"; });
  if (!inizio) prendi(/\b(\d{1,2})[:.](\d{2})\b/, (_, a, b) => { inizio = orario(a, b); });
  if (!inizio) prendi(/^[\s:,\-]*(\d{1,2})(?=\s)/, (_, a) => { inizio = orario(a); });
  // "Alle 5 del pomeriggio" sono le 17.
  if (momento && momento !== "mattina" && inizio && Number(inizio.slice(0, 2)) < 12) {
    const dopo = (o: string) => (o && Number(o.slice(0, 2)) < 12 ? `${Number(o.slice(0, 2)) + 12}${o.slice(2)}` : o);
    inizio = dopo(inizio);
    fine = dopo(fine);
  }
  if (fine && fine <= inizio) fine = "";
  resto = resto.replace(/\b(?:del|della|dell')\s*(?=\s|$)/gi, " ").replace(/^[\s:,.\-–]+/, "").replace(/\s+/g, " ").trim();
  return { giorni: [...new Set(giorni)].sort(), ripeti, inizio, fine, momento, parole: trovaParole(resto) };
}

const TEMPO = new RegExp(
  `\\b(?:(?:alle|dalle|ore)\\s*\\d|all'una\\b|mezzogiorno\\b|ogni\\b|tutti i giorni\\b|oggi\\b|domani\\b|dopodomani\\b|stamattina\\b|stasera\\b|(?:${MOMENTI.join("|")})\\b|${GIORNO}|\\d{1,2}[:.]\\d{2})`, "i");
const haParole = (r: Riga) => Object.values(r.parole).some((p) => p.length > 0);

/** Più attività dette di seguito: "alle 8 scuola e alle 17 calcio" diventano due frasi. */
function dividi(riga: string, leggi: (t: string) => Riga): string[] {
  const pezzi = riga.split(/(\s*[,;]\s*|\.\s+|\s+e\s+(?:poi\s+)?|\s+poi\s+)/i);
  const frasi = [pezzi[0]];
  for (let i = 1; i < pezzi.length; i += 2) {
    const ultima = frasi.at(-1)!;
    const nuova = TEMPO.test(pezzi[i + 1]) && TEMPO.test(ultima) && haParole(leggi(pezzi[i + 1])) && haParole(leggi(ultima));
    if (nuova) frasi.push(pezzi[i + 1]);
    else frasi[frasi.length - 1] += pezzi[i] + pezzi[i + 1];
  }
  return frasi;
}

/** Una bozza per ogni attività e per ogni giorno. "giorno" è quello che si stava guardando. */
export function leggiTesto(testo: string, giorno: string, oggi: string): Bozza[] {
  const leggi = (t: string) => leggiRiga(t, giorno, oggi);
  const bozze: Bozza[] = [];
  let ultimi: { giorni: string[]; ripeti: boolean } | null = null;
  for (const grezza of testo.split(/\n+/)) {
    const riga = grezza.replace(/[’`]/g, "'").trim().replace(/^[-•*]\s*/, "");
    for (const frase of riga ? dividi(riga, leggi) : []) {
      const r = leggi(frase);
      if (r.giorni.length > 0) ultimi = { giorni: r.giorni, ripeti: r.ripeti };
      if (!haParole(r)) continue;
      // Senza un giorno vale quello detto prima, altrimenti quello che si stava guardando.
      const { giorni, ripeti } = ultimi ?? { giorni: [giorno], ripeti: r.ripeti };
      for (const data of giorni) {
        bozze.push({
          ...bozzaVuota(data, r.inizio, r.fine), quando: r.inizio ? "ora" : r.momento || "libero",
          ripeti: ripeti || r.ripeti, parole: r.parole,
        });
      }
    }
  }
  return bozze.sort((a, b) => a.data.localeCompare(b.data) || a.inizio.localeCompare(b.inizio));
}

