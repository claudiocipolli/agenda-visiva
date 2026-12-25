import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AvvisoGoogle } from "@/componenti/avviso-google";
import { CampoEmail, CampoPassword } from "@/componenti/campi";
import { ConGoogle } from "@/componenti/google";
import { Installa } from "@/componenti/installa";
import { Modulo } from "@/componenti/modulo";
import { Palco } from "@/componenti/palco";
import { entra } from "@/lib/azioni-accesso";
import { googleAttivo } from "@/lib/google";
import { leggiUtente } from "@/lib/utente";

export const metadata: Metadata = { title: "Entra" };

export default async function Entra({ searchParams }: PageProps<"/entra">) {
  if (await leggiUtente()) redirect("/");
  return (
    <main className="accesso">
      <Palco titolo="Agenda visiva">
        <p>La giornata, un&apos;immagine alla volta.</p>
      </Palco>
      <AvvisoGoogle esito={(await searchParams).google} />
      <h2>Hai già un profilo? Entra</h2>
      {googleAttivo() && (
        <>
          <ConGoogle modo="entra" />
          <p className="oppure">oppure</p>
        </>
      )}
      <Modulo azione={entra} pulsante="Entra" attesa="Un momento…">
        <CampoEmail />
        <CampoPassword />
      </Modulo>
      <h2 style={{ marginTop: "1.75rem" }}>È la prima volta?</h2>
      <Link className="pulsante" href="/registrati">Crea il tuo profilo da terapista</Link>
      <p style={{ marginTop: "0.75rem" }}>Se sei un genitore, apri il link di invito che ti ha mandato il terapista.</p>
      <p className="tenue">
        Password dimenticata? Chiedi un link nuovo a chi amministra l&apos;app.
      </p>
      <Installa />
    </main>
  );
}
