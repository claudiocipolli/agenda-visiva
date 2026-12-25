import type { Metadata } from "next";
import Link from "next/link";
import { CampoSigla } from "@/componenti/campi";
import { InvitiInAttesa } from "@/componenti/inviti-in-attesa";
import { Modulo } from "@/componenti/modulo";
import { BarraBambino, TestataBambino } from "@/componenti/testata";
import { rinominaBambino, togliPersona } from "@/lib/azioni-bambini";
import { richiediBambino } from "@/lib/bambino";
import { NOME_RUOLO } from "@/lib/regole";
import { contaSenzaImmagine } from "@/lib/vocabolario";

export const metadata: Metadata = { title: "Persone e dati" };

export default async function Persone({ params }: PageProps<"/bambini/[id]/persone">) {
  const { id, sigla, persone, terapista, utente } = await richiediBambino((await params).id);
  const mancanti = await contaSenzaImmagine(id);
  const terapisti = persone.filter((p) => p.ruolo === "terapista").length;

  return (
    <>
      <TestataBambino sigla={sigla} />
      <main className="con-barra">
        <h1>Chi segue {sigla}</h1>
        <section>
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
      <BarraBambino id={id} attiva="persone" mancanti={mancanti} />
    </>
  );
}
