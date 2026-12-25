import Link from "next/link";
import { CampoSigla } from "@/componenti/campi";
import { Modulo } from "@/componenti/modulo";
import { Testata } from "@/componenti/testata";
import { annullaInvito, rinominaBambino, togliPersona } from "@/lib/azioni-bambini";
import { richiediBambino } from "@/lib/bambino";
import { NOME_RUOLO, type Ruolo } from "@/lib/regole";
import { supabaseUtente } from "@/lib/supabase";

const giorno = new Intl.DateTimeFormat("it-IT", {
  weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Rome",
});

async function invitiAttivi(bambino: string) {
  const supabase = await supabaseUtente();
  const { data, error } = await supabase
    .from("invites")
    .select("id, ruolo, scade_il")
    .eq("child_id", bambino)
    .is("usato_il", null)
    .gt("scade_il", new Date().toISOString())
    .order("scade_il");
  if (error) throw new Error(`Lettura degli inviti non riuscita (${error.code})`);
  return data;
}

export default async function Bambino({ params }: PageProps<"/bambini/[id]">) {
  const { id, sigla, persone, terapista, utente } = await richiediBambino((await params).id);
  const inviti = terapista ? await invitiAttivi(id) : [];
  const terapisti = persone.filter((p) => p.ruolo === "terapista").length;

  return (
    <>
      <Testata />
      <main>
        <Link className="indietro" href="/">Torna ai bambini</Link>
        <h1>{sigla}</h1>
        <p>Qui comparirà l&apos;agenda. Immagini e attività arrivano nelle prossime versioni.</p>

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

        {inviti.length > 0 && (
          <section className="sezione">
            <h2>Inviti in attesa</h2>
            <ul className="elenco persone">
              {inviti.map((i) => (
                <li key={i.id}>
                  <strong>{NOME_RUOLO[i.ruolo as Ruolo]}</strong>
                  <span className="tenue">Vale fino a {giorno.format(new Date(i.scade_il))}</span>
                  <Modulo
                    azione={annullaInvito} nascosti={{ bambino: id, invito: i.id }}
                    pulsante="Annulla invito" attesa="Annullo…" classe="pericolo piccolo"
                    conferma="Il link già inviato smetterà di funzionare."
                  />
                </li>
              ))}
            </ul>
          </section>
        )}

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
