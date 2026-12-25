import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AvvisoGoogle } from "@/componenti/avviso-google";
import { ConGoogle } from "@/componenti/google";
import { Installa } from "@/componenti/installa";
import { Palco } from "@/componenti/palco";
import { googleAttivo } from "@/lib/google";
import { leggiUtente } from "@/lib/utente";

export const metadata: Metadata = { title: "Crea il tuo profilo" };

export default async function Registrati({ searchParams }: PageProps<"/registrati">) {
  if (await leggiUtente()) redirect("/");
  return (
    <main className="accesso">
      <Palco titolo="Crea il tuo profilo">
        <p>Per logopedisti e terapisti.</p>
      </Palco>
      <AvvisoGoogle esito={(await searchParams).google} />
      <p>
        Avrai uno spazio tutto tuo: aggiungi i bambini che segui e inviti tu i genitori.
        Li vedono solo le persone che inviti.
      </p>
      {googleAttivo()
        ? <ConGoogle modo="registrati" />
        : <p className="avviso errore">In questo momento non si possono creare profili. Riprova più tardi.</p>}
      <p style={{ marginTop: "1.75rem" }}>
        <strong>Sei un genitore?</strong> Apri il link di invito che ti ha mandato il terapista.
      </p>
      <p><Link href="/entra">Ho già un profilo: entra</Link></p>
      <Installa />
    </main>
  );
}
