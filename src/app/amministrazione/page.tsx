import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InvitiInAttesa } from "@/componenti/inviti-in-attesa";
import { LinkDaInviare } from "@/componenti/link-da-inviare";
import { Modulo } from "@/componenti/modulo";
import { Testata } from "@/componenti/testata";
import { creaInvitoTerapista, creaLinkPassword } from "@/lib/azioni-bambini";
import { indirizzoApp } from "@/lib/indirizzo";
import { NOME_RUOLO, type Ruolo } from "@/lib/regole";
import { supabaseUtente } from "@/lib/supabase";
import { richiediUtente } from "@/lib/utente";

export const metadata: Metadata = { title: "Account" };

export default async function Amministrazione() {
  const utente = await richiediUtente();
  if (!utente.amministratore) notFound();
  const supabase = await supabaseUtente();
  const { data: persone, error } = await supabase.rpc("elenco_utenti");
  if (error) throw new Error(`Lettura degli account non riuscita (${error.code})`);

  return (
    <>
      <Testata />
      <main>
        <Link className="indietro" href="/account">Torna al mio account</Link>
        <h1>Gestisci gli account</h1>

        <h2>Invita una logopedista</h2>
        <p>
          Questo link è uguale per tutti e non scade. Chi lo apre crea il proprio profilo con Google, aggiunge i suoi
          bambini e invita i genitori. Tu non vedrai i suoi bambini.
        </p>
        <LinkDaInviare
          link={`${await indirizzoApp()}/registrati`}
          messaggio="Ti invito su Agenda visiva. Apri questo link per creare il tuo profilo:"
        />
        <h3>Se non ha un account Google</h3>
        <p>Crea un link personale: potrà scegliere email e password. Vale 7 giorni e per una sola persona.</p>
        <Modulo
          azione={creaInvitoTerapista} classe="" pulsante="Crea un link personale" attesa="Creo il link…"
          messaggioLink="Ti invito su Agenda visiva. Apri questo link per creare il tuo account, vale 7 giorni:"
        />
        <InvitiInAttesa />

        <section className="sezione">
          <h2>Persone con un account</h2>
          <p>
            Se una persona dimentica la password, crea un link e mandaglielo. Vale 24 ore e una sola volta.
            Prima assicurati che la richiesta arrivi davvero da lei.
          </p>
          <ul className="elenco persone">
            {persone.map((p) => (
              <li key={p.id}>
                <strong>{p.nome || "Senza nome"}{p.id === utente.id && " (tu)"}</strong>
                <span>{p.email}</span>
                <span className="tenue">{NOME_RUOLO[p.ruolo_base as Ruolo]}{p.amministratore && ", amministratore"}</span>
                {p.id !== utente.id && (
                  <div style={{ marginTop: "0.6rem" }}>
                    <Modulo
                      azione={creaLinkPassword} nascosti={{ persona: p.id }} classe="piccolo"
                      pulsante="Crea link per nuova password" attesa="Creo il link…"
                      etichetta={`Crea link per nuova password per ${p.nome || p.email}`}
                      messaggioLink="Con questo link puoi scegliere una nuova password per Agenda visiva. Vale 24 ore:"
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
