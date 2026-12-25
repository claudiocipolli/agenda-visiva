import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CampoSigla } from "@/componenti/campi";
import { Modulo } from "@/componenti/modulo";
import { Testata } from "@/componenti/testata";
import { creaBambino } from "@/lib/azioni-bambini";
import { richiediUtente } from "@/lib/utente";

export const metadata: Metadata = { title: "Aggiungi un bambino" };

export default async function NuovoBambino() {
  const utente = await richiediUtente();
  if (!utente.terapista) redirect("/");
  return (
    <>
      <Testata />
      <main>
        <Link className="indietro" href="/">Torna ai bambini</Link>
        <h1>Aggiungi un bambino</h1>
        <Modulo azione={creaBambino} pulsante="Aggiungi" attesa="Aggiungo…">
          <CampoSigla />
        </Modulo>
      </main>
    </>
  );
}
