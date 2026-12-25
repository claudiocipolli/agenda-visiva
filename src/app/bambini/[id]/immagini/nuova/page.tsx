import type { Metadata } from "next";
import Link from "next/link";
import { CampiVoce } from "@/componenti/campi-voce";
import { Modulo } from "@/componenti/modulo";
import { Testata } from "@/componenti/testata";
import { creaVoce } from "@/lib/azioni-immagini";
import { richiediBambino } from "@/lib/bambino";
import { eCategoria } from "@/lib/immagini";

export const metadata: Metadata = { title: "Aggiungi una parola" };

export default async function NuovaVoce({ params, searchParams }: PageProps<"/bambini/[id]/immagini/nuova">) {
  const { id, automatici } = await richiediBambino((await params).id);
  const { categoria } = await searchParams;
  return (
    <>
      <Testata />
      <main>
        <Link className="indietro" href={`/bambini/${id}/immagini`}>Torna alle immagini</Link>
        <h1>Aggiungi una parola</h1>
        <Modulo azione={creaVoce} nascosti={{ bambino: id }} pulsante="Continua" attesa={automatici ? "Cerco il simbolo…" : "Salvo…"}>
          <CampiVoce categoria={eCategoria(categoria) ? categoria : "cosa"} />
        </Modulo>
      </main>
    </>
  );
}
