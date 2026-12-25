"use client";

import { unstable_rethrow } from "next/navigation";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { creaAttivita, eliminaAttivita, modificaAttivita, rimettiData, type EsitoAttivita } from "@/lib/azioni-attivita";
import { bozzaDa, preparaDati, type Bozza, type Dati } from "@/lib/bozza";
import { dataEstesa, giornoSettimana, numeroGiorno, GIORNI, type Attivita } from "@/lib/calendario";
import { CATEGORIE, type Voce } from "@/lib/immagini";
import { fraseErrore } from "@/lib/regole";
import { leggiTesto } from "@/lib/testo-libero";
import { CampiAttivita } from "./campi-attivita";

type Lavoro = () => Promise<EsitoAttivita>;

/** Esegue un salvataggio. Se cade la connessione, ciò che è stato scritto resta nel modulo. */
function useSalvataggio() {
  const [esito, avvia, inCorso] = useActionState(async (_: EsitoAttivita | null, lavoro: Lavoro) => {
    try {
      return await lavoro();
    } catch (errore) {
      unstable_rethrow(errore); // Il passaggio al calendario dopo il salvataggio.
      return { errore: fraseErrore(null) };
    }
  }, null);
  return { esito, inCorso, esegui: (lavoro: Lavoro) => startTransition(() => avvia(lavoro)) };
}

function Errore({ esito }: { esito: EsitoAttivita | null }) {
  return <div aria-live="polite">{esito && <p className="avviso errore">{esito.errore}</p>}</div>;
}

function riassunto(b: Bozza): string {
  const quando = b.quando === "ora" ? `${b.inizio}${b.fine ? `–${b.fine}` : ""}` : b.quando === "libero" ? "senza orario" : b.quando;
  return `${b.ripeti ? `Ogni ${GIORNI[giornoSettimana(b.data)]}, dal ${numeroGiorno(b.data)}/${Number(b.data.slice(5, 7))}` : dataEstesa(b.data)}, ${quando}`;
}

/** Crea una o più attività: compilando i campi oppure scrivendo una frase. */
export function NuovaAttivita({ bambino, vocabolario, iniziale, oggi }: {
  bambino: string;
  vocabolario: Voce[];
  iniziale: Bozza;
  oggi: string;
}) {
  const [aParole, setAParole] = useState(false);
  const [bozza, setBozza] = useState(iniziale);
  const [frase, setFrase] = useState("");
  const [capite, setCapite] = useState<Bozza[] | null>(null);
  const [aperta, setAperta] = useState<number | null>(null);
  const { esito, inCorso, esegui } = useSalvataggio();

  function salva(bozze: Bozza[]) {
    const attivita: Dati[] = [];
    for (const [i, b] of bozze.entries()) {
      const pronta = preparaDati(b);
      if ("errore" in pronta) {
        if (aParole) setAperta(i);
        return esegui(async () => pronta);
      }
      attivita.push(...pronta.attivita);
    }
    esegui(() => creaAttivita(bambino, attivita));
  }
  const invia = (evento: FormEvent) => {
    evento.preventDefault();
    salva(aParole ? capite ?? [] : [bozza]);
  };

  return (
    <>
      <div className="viste modi" role="group" aria-label="Come vuoi aggiungerla?">
        <button type="button" aria-pressed={!aParole} onClick={() => setAParole(false)}>Passo passo</button>
        <button type="button" aria-pressed={aParole} onClick={() => setAParole(true)}>Con una frase</button>
      </div>

      {aParole && (
        <form
          onSubmit={(evento) => {
            evento.preventDefault();
            setAperta(null);
            setCapite(leggiTesto(frase, iniziale.data, oggi));
          }}
        >
          <label className="campo">
            Scrivi o detta che cosa si fa
            <small>Per esempio: “ogni martedì alle 17 calcio al parco con papà”. Puoi scriverne più di una, una per riga.</small>
            <textarea rows={4} value={frase} maxLength={4000} onChange={(e) => setFrase(e.target.value)} />
          </label>
          <button className={capite ? "" : "principale"} disabled={!frase.trim()}>{capite ? "Rileggi la frase" : "Continua"}</button>
        </form>
      )}

      {(!aParole || capite) && (
        <form className="attivita" onSubmit={invia} noValidate>
          {!aParole ? <CampiAttivita bozza={bozza} cambia={setBozza} vocabolario={vocabolario} copie />
            : capite!.length === 0 ? <p className="avviso errore">Non ho trovato attività. Prova così: “domani alle 10 piscina”.</p>
            : (
              <>
                <h2 className="capito">Ho capito così. È giusto?</h2>
                <ul className="elenco capite">
                  {capite!.map((b, i) => (
                    <li key={i}>
                      <div>
                        <strong>{CATEGORIE.flatMap((c) => b.parole[c]).join(" · ") || "Nessuna parola"}</strong>
                        <span className="tenue">{riassunto(b)}</span>
                      </div>
                      <div className="fila">
                        <button type="button" className="piccolo" aria-expanded={aperta === i} onClick={() => setAperta(aperta === i ? null : i)}>
                          {aperta === i ? "Chiudi" : "Correggi"}
                        </button>
                        <button type="button" className="piccolo pericolo" onClick={() => { setCapite(capite!.filter((_, j) => j !== i)); setAperta(null); }}>
                          Togli
                        </button>
                      </div>
                      {aperta === i && (
                        <CampiAttivita bozza={b} vocabolario={vocabolario} cambia={(n) => setCapite(capite!.map((x, j) => (j === i ? n : x)))} />
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          {(!aParole || capite!.length > 0) && (
            <div className="salva">
              <Errore esito={esito} />
              <button className="principale" disabled={inCorso}>
                {inCorso ? "Salvo…" : !aParole || capite!.length === 1 ? "Salva" : `Salva ${capite!.length} attività`}
              </button>
            </div>
          )}
        </form>
      )}
    </>
  );
}

/** Modifica un'attività. Se si ripete, si sceglie prima se cambiare una sola data o tutte. */
export function ModificaAttivita({ bambino, attivita, giorno, vocabolario, sostituisce }: {
  bambino: string;
  attivita: Attivita;
  /** La data toccata nel calendario, o null se non è della serie. */
  giorno: string | null;
  vocabolario: Voce[];
  /** È la versione cambiata di una sola data di una serie. */
  sostituisce: boolean;
}) {
  const sceglie = attivita.ripeti && giorno !== null;
  const [sola, setSola] = useState(sceglie);
  const [bozza, setBozza] = useState(() => {
    const b = bozzaDa(attivita);
    return sceglie ? { ...b, data: giorno, ripeti: false } : b;
  });
  const { esito, inCorso, esegui } = useSalvataggio();
  const soloData = sola ? giorno : null;
  const ritorno = giorno ?? attivita.data;

  function cambiaAmbito(una: boolean) {
    setSola(una);
    setBozza({ ...bozza, data: una ? giorno! : attivita.data, ripeti: !una });
  }
  function salva(versione: number) {
    esegui(async () => {
      const pronta = preparaDati(bozza);
      if ("errore" in pronta) return pronta;
      return modificaAttivita(bambino, attivita.id, versione, pronta.attivita[0], soloData);
    });
  }
  const saltate = attivita.eccezioni.filter((e) => !e.sostitutiva);

  return (
    <>
      <form className="attivita" noValidate onSubmit={(e) => { e.preventDefault(); salva(attivita.versione); }}>
        {sceglie && (
          <fieldset className="scelta">
            <legend>Che cosa vuoi cambiare?</legend>
            <label><input type="radio" name="ambito" checked={sola} onChange={() => cambiaAmbito(true)} />Solo {dataEstesa(giorno)}</label>
            <label><input type="radio" name="ambito" checked={!sola} onChange={() => cambiaAmbito(false)} />Tutte le settimane</label>
          </fieldset>
        )}
        <CampiAttivita
          bozza={bozza} cambia={setBozza} vocabolario={vocabolario} serie={attivita.ripeti && !sola} ripetibile={!sola && !sostituisce}
        />
        <div className="salva">
          <Errore esito={esito} />
          {esito?.conflitto && (
            <div className="fila conflitto">
              <button type="button" onClick={() => window.location.reload()}>Vedi com&apos;è adesso</button>
              {esito.versione !== undefined && (
                <button type="button" className="pericolo" disabled={inCorso} onClick={() => salva(esito.versione!)}>Salva lo stesso la mia</button>
              )}
            </div>
          )}
          <button className="principale" disabled={inCorso}>{inCorso ? "Salvo…" : "Salva"}</button>
        </div>
      </form>

      <section className="sezione">
        <details className="conferma">
          <summary>{sola ? "Salta solo questa data" : attivita.ripeti ? "Elimina tutte le date" : "Elimina questa attività"}</summary>
          <p>
            {sola ? `${dataEstesa(giorno!)}: l'attività sparisce solo da questo giorno. Le altre settimane restano.`
              : attivita.ripeti ? "Spariscono tutte le settimane, passate e future. Non si può annullare."
              : "Non si può annullare. Le parole e le immagini restano."}
          </p>
          <button
            type="button" className="pericolo" disabled={inCorso}
            onClick={() => esegui(() => eliminaAttivita(bambino, attivita.id, attivita.versione, soloData, ritorno))}
          >
            {inCorso ? "Un momento…" : sola ? "Sì, salta questa data" : "Sì, elimina"}
          </button>
        </details>
      </section>

      {attivita.ripeti && !sola && saltate.length > 0 && (
        <section className="sezione">
          <h2>Date saltate</h2>
          <ul className="elenco persone">
            {saltate.map(({ data }) => (
              <li key={data} className="riga">
                <span>{dataEstesa(data)}</span>
                <button
                  type="button" className="piccolo" disabled={inCorso} aria-label={`Rimetti ${dataEstesa(data)}`}
                  onClick={() => esegui(() => rimettiData(bambino, attivita.id, data))}
                >
                  Rimetti
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
