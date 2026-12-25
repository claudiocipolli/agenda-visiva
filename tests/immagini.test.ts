import { describe, expect, test } from "vitest";
import { simboloScelto } from "../src/lib/dizionario";
import { parolaDaCercare, pulisciJpeg, sceltaAutomaticaAttiva, senzaNomeBambino } from "../src/lib/immagini";

describe("dizionario scelto a mano", () => {
  test("ha la precedenza e non distingue maiuscole, accenti e apostrofi", () => {
    expect(simboloScelto("calcio")).toBe(16743);
    expect(simboloScelto(" Papà ")).toBe(31146);
    expect(simboloScelto("Scuola dell’infanzia")).toBe(29853);
    expect(simboloScelto("xilofono")).toBeNull();
  });

  test("riconosce una parola nota dentro una frase, prima della stessa categoria", () => {
    expect(simboloScelto("casa della nonna", "dove")).toBe(6964);
    expect(simboloScelto("nonna Pina", "chi")).toBe(2243);
    expect(simboloScelto("nonna Pina")).toBeNull();
    expect(simboloScelto("Anna", "chi")).toBeNull();
  });
});

describe("che cosa arriva ad ARASAAC", () => {
  test("mai il nome del bambino", () => {
    expect(senzaNomeBambino("festa di Leo", "Leo")).toBe("festa di");
    expect(senzaNomeBambino("leo", "Leo")).toBe("");
    expect(senzaNomeBambino("M.R.", "M. R.")).toBe("");
    expect(senzaNomeBambino("gioco di Mario, al parco", "Mario Bi")).toBe("gioco di al parco");
    expect(senzaNomeBambino("leone", "Leo")).toBe("leone");
  });

  test("nella scelta automatica neppure gli altri nomi propri", () => {
    expect(parolaDaCercare("Pizza da Marco", "Leo")).toBe("Pizza");
    expect(parolaDaCercare("La Befana", "Leo")).toBe("");
    expect(parolaDaCercare("festa di Leo", "Leo")).toBe("festa");
    expect(parolaDaCercare("salto con la corda", "Leo")).toBe("salto con la corda");
  });
});

test("la scelta automatica è attiva finché il terapista non la spegne", () => {
  expect(sceltaAutomaticaAttiva({})).toBe(true);
  expect(sceltaAutomaticaAttiva(null)).toBe(true);
  expect(sceltaAutomaticaAttiva({ simboli_automatici: false })).toBe(false);
});

describe("pulizia dei JPEG", () => {
  const segmento = (segno: number, dati: number[] | string) => {
    const corpo = typeof dati === "string" ? [...Buffer.from(dati, "latin1")] : dati;
    return [0xff, segno, (corpo.length + 2) >> 8, (corpo.length + 2) & 255, ...corpo];
  };
  const misure = (l: number, a: number) => segmento(0xc0, [8, a >> 8, a & 255, l >> 8, l & 255, 1, 1, 0x11, 0]);
  const punti = [...segmento(0xda, [1, 1, 0, 0, 63, 0]), 1, 2, 0xff, 0, 3, 0xff, 0xd0, 4];
  const jpeg = (...parti: number[][]) => new Uint8Array([0xff, 0xd8, ...parti.flat()]);
  const FINE = [0xff, 0xd9];

  test("toglie posizione, commenti e ciò che segue la fine, e tiene il resto", () => {
    const profilo = segmento(0xe2, "ICC_PROFILE\0colori");
    const sporca = jpeg(
      segmento(0xe0, "JFIF\0"), segmento(0xe1, "Exif\0\0GPS 45.1"), segmento(0xe1, "http://ns.adobe.com/xap/1.0/"),
      profilo, segmento(0xe2, "MPF\0altre foto"), segmento(0xed, "Photoshop"), segmento(0xfe, "commento"),
      misure(800, 800), punti, FINE, [...Buffer.from("video nascosto")],
    );
    expect([...pulisciJpeg(sporca)!]).toEqual([...jpeg(segmento(0xe0, "JFIF\0"), profilo, misure(800, 800), punti, FINE)]);
  });

  test("rifiuta ciò che non è un JPEG quadrato intero", () => {
    expect(pulisciJpeg(new Uint8Array())).toBeNull();
    expect(pulisciJpeg(new Uint8Array(Buffer.from("<svg/>")))).toBeNull();
    expect(pulisciJpeg(jpeg(misure(800, 600), punti, FINE))).toBeNull();
    expect(pulisciJpeg(jpeg(misure(4000, 4000), punti, FINE))).toBeNull();
    expect(pulisciJpeg(jpeg(misure(800, 800), punti))).toBeNull();
    expect(pulisciJpeg(jpeg(FINE))).toBeNull();
    expect(pulisciJpeg(jpeg([0xff, 0xe1, 0xff, 0xff, 1]))).toBeNull();
  });
});
