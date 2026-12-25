import type { Metadata } from "next";
import Link from "next/link";
import { AvvisoGoogle } from "@/componenti/avviso-google";
import { CampoPassword } from "@/componenti/campi";
import { ConGoogle } from "@/componenti/google";
import { Modulo } from "@/componenti/modulo";
import { Testata } from "@/componenti/testata";
import { cambiaNome, cambiaPassword, esci } from "@/lib/azioni-accesso";
import { googleAttivo } from "@/lib/google";
import { supabaseUtente } from "@/lib/supabase";
import { richiediUtente } from "@/lib/utente";

export const metadata: Metadata = { title: "Il mio account" };

export default async function Account({ searchParams }: PageProps<"/account">) {
  const utente = await richiediUtente();
  const supabase = await supabaseUtente();
  const { data: modi, error } = await supabase.rpc("modi_di_accesso").single();
  if (error) throw new Error(`Lettura dell'account non riuscita (${error.code})`);
  return (
    <>
      <Testata />
      <main>
        <Link className="indietro" href="/">Torna ai bambini</Link>
        <h1>Il mio account</h1>
        <AvvisoGoogle esito={(await searchParams).google} />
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

        {(modi.ha_google || googleAttivo()) && (
          <section className="sezione">
            <h2>Accesso con Google</h2>
            {modi.ha_google
              ? <p>Il tuo account Google è collegato.</p>
              : <ConGoogle modo="collega" testo="Collega il tuo account Google" />}
          </section>
        )}

        {modi.ha_password && <section className="sezione">
          <h2>Cambia password</h2>
          <Modulo azione={cambiaPassword} pulsante="Cambia password" attesa="Cambio…" classe="" svuota>
            <CampoPassword nome="attuale" titolo="Password attuale" />
            <CampoPassword nome="nuova" titolo="Nuova password" nuova />
          </Modulo>
        </section>}
      </main>
    </>
  );
}
