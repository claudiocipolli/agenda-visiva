import type { Metadata } from "next";
import Link from "next/link";
import { NuovaAttivita } from "@/componenti/modulo-attivita";
import { Testata } from "@/componenti/testata";
import { richiediBambino } from "@/lib/bambino";
import { bozzaVuota } from "@/lib/bozza";
import { adesso, eData, eOra, minuti, oraDaMinuti } from "@/lib/calendario";
import { leggiVocabolario } from "@/lib/vocabolario";

export const metadata: Metadata = { title: "Nuova attività" };

export default async function PaginaNuova({ params, searchParams }: PageProps<"/bambini/[id]/attivita/nuova">) {
  const { id } = await richiediBambino((await params).id);
  const { g, ora } = await searchParams;
  const oggi = adesso().data;
  const giorno = eData(g) ? g : oggi;
  const inizio = eOra(ora) ? ora : "";
  const fine = inizio && minuti(inizio) < 23 * 60 ? oraDaMinuti(minuti(inizio) + 60) : "";
  return (
    <>
      <Testata />
      <main>
        <Link className="indietro" href={`/bambini/${id}?g=${giorno}`}>Torna al calendario</Link>
        <h1>Nuova attività</h1>
        <NuovaAttivita bambino={id} vocabolario={await leggiVocabolario(id)} iniziale={bozzaVuota(giorno, inizio, fine)} oggi={oggi} />
      </main>
    </>
  );
}
