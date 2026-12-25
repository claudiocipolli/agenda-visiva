import type { Metadata } from "next";
import Link from "next/link";
import { Modulo } from "@/componenti/modulo";
import { Testata } from "@/componenti/testata";
import { eliminaBambino } from "@/lib/azioni-bambini";
import { richiediBambinoDaTerapista } from "@/lib/bambino";

export const metadata: Metadata = { title: "Elimina" };

export default async function Elimina({ params }: PageProps<"/bambini/[id]/elimina">) {
  const { id, sigla } = await richiediBambinoDaTerapista((await params).id);
  return (
    <>
      <Testata />
      <main>
        <Link className="indietro" href={`/bambini/${id}/persone`}>Torna a {sigla}</Link>
        <h1>Eliminare {sigla}?</h1>
        <p>
          Cancelli agenda, vocabolario e foto per tutte le persone collegate. Non si può annullare.
          Se vuoi conservarne una copia, prima <a href={`/bambini/${id}/dati`} download>scarica i dati</a>.
        </p>
        <Modulo azione={eliminaBambino} nascosti={{ bambino: id }} pulsante={`Elimina ${sigla} per sempre`} attesa="Elimino…" classe="pericolo">
          <label className="campo">
            Per confermare scrivi: {sigla}
            <input name="conferma" type="text" autoComplete="off" required />
          </label>
        </Modulo>
      </main>
    </>
  );
}
