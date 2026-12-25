import Link from "next/link";
import { CampoSigla } from "@/componenti/campi";
import { Carta } from "@/componenti/carta";
import { InvitiInAttesa } from "@/componenti/inviti-in-attesa";
import { Modulo } from "@/componenti/modulo";
import { Testata } from "@/componenti/testata";
import { rinominaBambino, togliPersona } from "@/lib/azioni-bambini";
import { richiediBambino } from "@/lib/bambino";
import { NOME_RUOLO } from "@/lib/regole";
import { leggiVocabolario } from "@/lib/vocabolario";

export default async function Bambino({ params }: PageProps<"/bambini/[id]">) {
  const { id, sigla, persone, terapista, utente } = await richiediBambino((await params).id);
  const voci = await leggiVocabolario(id);
  const conImmagine = voci.filter((v) => v.immagine).slice(0, 4);
  const terapisti = persone.filter((p) => p.ruolo === "terapista").length;

  return (
    <>
      <Testata />
      <main>
        <Link className="indietro" href="/">Torna ai bambini</Link>
        <h1>{sigla}</h1>
        <Link className="mazzo" href={`/bambini/${id}/immagini`}>
          <span>
            <strong>Le immagini di {sigla}</strong>
            <span className="tenue">
              {voci.length === 0 ? "Aggiungi le prime parole" : voci.length === 1 ? "1 parola" : `${voci.length} parole`}
            </span>
          </span>
          {conImmagine.length > 0 && (
            <span className="mano" aria-hidden="true">
              {conImmagine.map((v) => <Carta key={v.id} voce={v} decorativa />)}
            </span>
          )}
        </Link>
        <p className="tenue">L&apos;agenda con le attività arriva nella prossima versione.</p>

        <section className="sezione">
          <h2>Chi segue {sigla}</h2>
          <ul className="elenco persone">
            {persone.map((p) => (
              <li key={p.id}>
                <strong>{p.nome}{p.id === utente.id && " (tu)"}</strong>
                <span className="tenue">{NOME_RUOLO[p.ruolo]}</span>
                {terapista && (p.ruolo === "genitore" || terapisti > 1) && (
                  <Modulo
                    azione={togliPersona} nascosti={{ bambino: id, persona: p.id }}
                    pulsante="Togli" attesa="Tolgo…" classe="pericolo piccolo"
                    etichetta={`Togli ${p.nome}`}
                    conferma={p.id === utente.id
                      ? `Non vedrai più ${sigla} e potrai rientrare solo con un nuovo invito.`
                      : `${p.nome} non vedrà più ${sigla}.`}
                  />
                )}
              </li>
            ))}
          </ul>
          {terapista && (
            <Link className="pulsante principale" href={`/bambini/${id}/invita`}>Invita una persona</Link>
          )}
        </section>

        {terapista && <InvitiInAttesa bambino={id} />}

        {terapista && (
          <section className="sezione">
            <h2>Dati di {sigla}</h2>
            <Modulo azione={rinominaBambino} nascosti={{ bambino: id }} pulsante="Salva il nome" attesa="Salvo…" classe="">
              <CampoSigla valore={sigla} />
            </Modulo>
            <div className="fila" style={{ marginTop: "1.5rem" }}>
              <a className="pulsante" href={`/bambini/${id}/dati`} download>Scarica i dati</a>
              <Link className="pulsante pericolo" href={`/bambini/${id}/elimina`}>Elimina</Link>
            </div>
          </section>
        )}
      </main>
    </>
  );
}
