import type { Metadata } from "next";
import Link from "next/link";
import { CampoPassword } from "@/componenti/campi";
import { Modulo } from "@/componenti/modulo";
import { Testata } from "@/componenti/testata";
import { cambiaNome, cambiaPassword, esci } from "@/lib/azioni-accesso";
import { richiediUtente } from "@/lib/utente";

export const metadata: Metadata = { title: "Il mio account" };

export default async function Account() {
  const utente = await richiediUtente();
  return (
    <>
      <Testata />
      <main>
        <Link className="indietro" href="/">Torna ai bambini</Link>
        <h1>Il mio account</h1>
        <p>{utente.email}</p>
        <div className="fila">
          {utente.amministratore && <Link className="pulsante" href="/amministrazione">Gestisci gli account</Link>}
          <form action={esci} style={{ display: "grid" }}><button>Esci</button></form>
        </div>

        <section className="sezione">
          <h2>Il tuo nome</h2>
          <Modulo azione={cambiaNome} pulsante="Salva il nome" attesa="Salvo…" classe="">
            <label className="campo">
              Come ti vedono gli altri
              <input name="nome" type="text" maxLength={60} autoComplete="given-name" defaultValue={utente.nome} required />
            </label>
          </Modulo>
        </section>

        <section className="sezione">
          <h2>Cambia password</h2>
          <Modulo azione={cambiaPassword} pulsante="Cambia password" attesa="Cambio…" classe="" svuota>
            <CampoPassword nome="attuale" titolo="Password attuale" />
            <CampoPassword nome="nuova" titolo="Nuova password" nuova />
          </Modulo>
        </section>
      </main>
    </>
  );
}
