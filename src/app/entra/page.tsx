import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CampoEmail, CampoPassword } from "@/componenti/campi";
import { Installa } from "@/componenti/installa";
import { Modulo } from "@/componenti/modulo";
import { Palco } from "@/componenti/palco";
import { entra } from "@/lib/azioni-accesso";
import { leggiUtente } from "@/lib/utente";

export const metadata: Metadata = { title: "Entra" };

export default async function Entra() {
  if (await leggiUtente()) redirect("/");
  return (
    <main className="accesso">
      <Palco titolo="Agenda visiva">
        <p>La giornata, un&apos;immagine alla volta.</p>
      </Palco>
      <Modulo azione={entra} pulsante="Entra" attesa="Un momento…">
        <CampoEmail />
        <CampoPassword />
      </Modulo>
      <p className="tenue" style={{ marginTop: "1.75rem" }}>
        Password dimenticata? Chiedi un link nuovo a chi amministra l&apos;app.
        Non hai un account? Ti serve l&apos;invito di un terapista.
      </p>
      <Installa />
    </main>
  );
}
