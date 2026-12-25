import type { Metadata } from "next";
import { AvvisoGoogle } from "@/componenti/avviso-google";
import { googleAttivo } from "@/lib/google";
import { leggiUtente } from "@/lib/utente";
import { Invito } from "./invito";

export const metadata: Metadata = { title: "Invito" };

export default async function PaginaInvito({ searchParams }: PageProps<"/invito">) {
  const utente = await leggiUtente();
  return (
    <main className="accesso">
      <AvvisoGoogle esito={(await searchParams).google} />
      <Invito google={googleAttivo()} entratoCome={utente ? { nome: utente.nome, email: utente.email } : null} />
    </main>
  );
}
