import type { Metadata } from "next";
import { googleAttivo } from "@/lib/google";
import { leggiUtente } from "@/lib/utente";
import { Invito } from "./invito";

export const metadata: Metadata = { title: "Invito" };

export default async function PaginaInvito() {
  const utente = await leggiUtente();
  return (
    <main className="accesso">
      <Invito google={googleAttivo()} entratoCome={utente ? { nome: utente.nome, email: utente.email } : null} />
    </main>
  );
}
