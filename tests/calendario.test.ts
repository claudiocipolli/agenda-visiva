import { describe, expect, test } from "vitest";
import { bozzaVuota, leggiDati, preparaDati } from "../src/lib/bozza";
import {
  cadeIl, dataEstesa, disponi, eData, eventiDei, giornoSettimana, settimanaDi, type Attivita, type Evento,
} from "../src/lib/calendario";
import { leggiTesto } from "../src/lib/testo-libero";

const attivita = (altro: Partial<Attivita> = {}): Attivita => ({
  id: "a", versione: 1, data: "2026-01-13", inizio: "17:00", fine: null, momento: null,
  ripeti: false, finoAl: null, voci: [], eccezioni: [], ...altro,
});

describe("calendario", () => {
  test("date e settimane, anche a cavallo d'anno e con l'ora legale", () => {
    expect(settimanaDi("2027-01-01")).toEqual([
      "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
    expect(settimanaDi("2026-03-29")[6]).toBe("2026-03-29");
    expect(giornoSettimana("2026-12-25")).toBe(4);
    expect(dataEstesa("2026-01-13")).toBe("martedì 13 gennaio");
    expect(eData("2026-02-30")).toBe(false);
  });

  test("ripetizione, ultimo giorno ed eccezioni", () => {
    const serie = attivita({ ripeti: true, finoAl: "2026-02-03", eccezioni: [{ data: "2026-01-20", sostitutiva: null }] });
    expect(["2026-01-06", "2026-01-13", "2026-01-14", "2026-02-03", "2026-02-10"].map((g) => cadeIl(serie, g)))
      .toEqual([false, true, false, true, false]);
    expect(eventiDei(settimanaDi("2026-01-20"), [serie])).toEqual([]);
    expect(eventiDei(settimanaDi("2026-01-27"), [serie]).map((e) => e.giorno)).toEqual(["2026-01-27"]);
  });

  test("ordine della giornata e attività affiancate", () => {
    const e = (id: string, inizio: string | null, fine: string | null = null, momento: Evento["momento"] = null): Attivita =>
      attivita({ id, inizio, fine, momento });
    const eventi = eventiDei(["2026-01-13"], [
      e("sera", null, null, "sera"), e("a", "09:00", "11:00"), e("b", "10:00", "10:30"), e("c", "10:30"), e("d", "11:30", "12:00"),
      e("mattina", null, null, "mattina"), e("nulla", null)]);
    expect(eventi.map((x) => x.id)).toEqual(["nulla", "mattina", "a", "b", "c", "d", "sera"]);
    expect(disponi(eventi).map((p) => [p.evento.id, p.colonna, p.colonne]))
      .toEqual([["a", 0, 2], ["b", 1, 2], ["c", 1, 2], ["d", 0, 1]]);
    expect(disponi(eventiDei(["2026-01-13"], [e("x", "08:00", "09:00"), e("y", "09:00", "10:00")])).map((p) => p.colonne)).toEqual([1, 1]);
  });
});

describe("modulo", () => {
  test("una per ogni giorno scelto, con le parole scritte ma non aggiunte", () => {
    const esito = preparaDati({ ...bozzaVuota("2026-01-14", "08:00", "13:00"), scritte: { cosa: "scuola, mensa", dove: "", chi: "" }, altri: [0, 4] });
    expect("attivita" in esito && esito.attivita.map((a) => a.data)).toEqual(["2026-01-14", "2026-01-16", "2026-01-19"]);
    expect("attivita" in esito && esito.attivita[0].voci.map((v) => v.parola)).toEqual(["Scuola", "Mensa"]);
  });

  test("dice cosa manca", () => {
    const b = { ...bozzaVuota("2026-01-14", "10:00", "09:00"), parole: { cosa: ["Calcio"], dove: [], chi: [] } };
    expect(preparaDati(bozzaVuota("2026-01-14"))).toHaveProperty("errore", expect.stringContaining("che cosa"));
    expect(preparaDati(b)).toHaveProperty("errore", expect.stringContaining("fine"));
    expect(preparaDati({ ...b, inizio: "", fine: "" })).toHaveProperty("errore", expect.stringContaining("comincia"));
    expect(preparaDati({ ...b, quando: "sera" })).toHaveProperty("attivita.0.momento", "sera");
  });

  test("il server rifiuta dati con una forma sbagliata", () => {
    const buoni = { data: "2026-01-14", inizio: null, fine: null, momento: "sera", ripeti: false, finoAl: null, voci: [{ parola: " a  b ", categoria: "cosa" }] };
    expect(leggiDati(buoni)?.voci).toEqual([{ parola: "a b", categoria: "cosa" }]);
    for (const altro of [{ data: "2026-13-01" }, { inizio: "25:00" }, { momento: "notte" }, { finoAl: "2026-02-01" }, { voci: [] },
      { voci: [{ parola: "x", categoria: "y" }] }, { voci: [null] }, { inizio: "10:00" }]) {
      expect(leggiDati({ ...buoni, ...altro }), JSON.stringify(altro)).toBeNull();
    }
    expect(leggiDati(null)).toBeNull();
  });
});

describe("testo libero", () => {
  // Mercoledì 14 gennaio 2026.
  const oggi = "2026-01-14";
  const leggi = (t: string, giorno = oggi) => leggiTesto(t, giorno, oggi).map((b) => [
    b.data.slice(5), b.quando === "ora" ? `${b.inizio}${b.fine && `-${b.fine}`}` : b.quando, b.ripeti ? "ogni" : "",
    b.parole.cosa.join("+"), b.parole.dove.join("+"), b.parole.chi.join("+")].join("|"));

  test.each([
    ["ogni martedì alle 17 calcio al parco con papà", ["01-20|17:00|ogni|Calcio|Parco|Papà"]],
    ["giovedì dalle 15.30 alle 16.30 nuoto in piscina con mamma e Marta", ["01-15|15:30-16:30||Nuoto|Piscina|Mamma+Marta"]],
    ["dal lunedì al venerdì alle 8 scuola", ["01-19|08:00|||Scuola|", "01-20|08:00|||Scuola|", "01-21|08:00|||Scuola|", "01-22|08:00|||Scuola|", "01-23|08:00|||Scuola|"]],
    ["ogni settimana da mercoledì a giovedì alle 8 scuola", ["01-14|08:00|ogni||Scuola|", "01-15|08:00|ogni||Scuola|"]],
    ["venerdì alle 8 scuola e alle 17 calcio", ["01-16|08:00|||Scuola|", "01-16|17:00||Calcio||"]],
    ["giovedì e venerdì alle 17 logopedia", ["01-15|17:00||Logopedia||", "01-16|17:00||Logopedia||"]],
    ["calcio il giovedì e il venerdì", ["01-15|libero||Calcio||", "01-16|libero||Calcio||"]],
    ["domani mattina dentista, sabato pomeriggio compleanno di Luca", ["01-15|mattina||Dentista||", "01-17|pomeriggio||Compleanno di Luca||"]],
    ["il 3 febbraio alle 5 del pomeriggio pizza con i nonni", ["02-03|17:00||Pizza||Nonni"]],
    ["alle 9 e mezza logopedia", ["01-14|09:30||Logopedia||"]],
    ["stasera cinema", ["01-14|sera|||Cinema|"]],
    ["ciao", ["01-14|libero||Ciao||"]],
    ["alle 17", []],
  ])("%s", (frase, attese) => {
    expect(leggi(frase)).toEqual(attese);
  });

  test("i giorni sono quelli della settimana che si guarda", () => {
    expect(leggi("lunedì alle 10 judo", "2026-02-05")).toEqual(["02-02|10:00||Judo||"]);
  });
});
