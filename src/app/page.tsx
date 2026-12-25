import Link from "next/link";
import { AvvisoGoogle } from "@/componenti/avviso-google";
import { Installa } from "@/componenti/installa";
import { Testata } from "@/componenti/testata";
import { NOME_RUOLO, type Ruolo } from "@/lib/regole";
import { supabaseUtente } from "@/lib/supabase";
import { richiediUtente } from "@/lib/utente";

export default async function Bambini({ searchParams }: PageProps<"/">) {
  const utente = await richiediUtente();
  const supabase = await supabaseUtente();
  const { data, error } = await supabase
    .from("child_members")
    .select("ruolo, children(id, sigla)")
    .eq("user_id", utente.id);
  if (error) throw new Error(`Lettura dei bambini non riuscita (${error.code})`);
  const bambini = data
    .map((m) => ({ ...m.children, ruolo: m.ruolo as Ruolo }))
    .sort((a, b) => a.sigla.localeCompare(b.sigla, "it"));

  return (
    <>
      <Testata />
      <main>
        <AvvisoGoogle esito={(await searchParams).google} />
        <Installa />
        <h1>{utente.nome ? `Ciao ${utente.nome}` : "I bambini"}</h1>
        {bambini.length > 0 ? (
          <ul className="elenco bambini">
            {bambini.map((b, i) => (
              <li key={b.id}>
                <Link href={`/bambini/${b.id}`}>
                  <span className={`lettera tinta${i % 4}`} aria-hidden="true">{[...b.sigla][0].toUpperCase()}</span>
                  <span>
                    <strong>{b.sigla}</strong>
                    <span className="tenue">Sei collegato come {NOME_RUOLO[b.ruolo].toLowerCase()}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p>
            {utente.terapista
              ? "Aggiungi il primo bambino, poi invita i genitori e gli altri terapisti."
              : "Non sei collegato a nessun bambino. Chiedi al terapista un link di invito."}
          </p>
        )}
        {utente.terapista && (
          <Link className="pulsante principale" href="/bambini/nuovo">Aggiungi un bambino</Link>
        )}
        {utente.amministratore && (
          <p style={{ marginTop: "1rem" }}>
            <Link className="pulsante" href="/amministrazione">Invita una logopedista</Link>
          </p>
        )}
      </main>
    </>
  );
}
