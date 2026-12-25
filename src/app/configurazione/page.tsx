import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { valoriMancanti } from "@/lib/configurazione";

export const metadata: Metadata = { title: "Configurazione" };

export default async function Configurazione() {
  await connection();
  const mancanti = valoriMancanti();
  if (mancanti.length === 0) redirect("/");
  return (
    <main className="accesso">
      <h1>Manca ancora un passo</h1>
      <p>L&apos;app è online ma non è collegata a Supabase. In Vercel, alla voce Environment Variables, mancano:</p>
      <ul>{mancanti.map((nome) => <li key={nome}><strong>{nome}</strong></li>)}</ul>
      <p>Dopo averli inseriti, apri Deployments e scegli Redeploy sull&apos;ultima versione.</p>
    </main>
  );
}
