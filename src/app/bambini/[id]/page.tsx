import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Calendario } from "@/componenti/calendario";
import { BarraBambino } from "@/componenti/testata";
import { leggiAttivita } from "@/lib/attivita";
import { richiediBambino } from "@/lib/bambino";
import { adesso, eData, lunediDi, piuGiorni } from "@/lib/calendario";

export const metadata: Metadata = { title: "Calendario" };

export default async function PaginaCalendario({ params, searchParams }: PageProps<"/bambini/[id]">) {
  const { id, sigla } = await richiediBambino((await params).id);
  const { g, salvata } = await searchParams;
  const oggi = adesso().data;
  const giorno = eData(g) ? g : oggi;
  const lunedi = lunediDi(giorno);
  // Anche le settimane vicine, così sfogliando si vedono subito.
  const { attivita, vocabolario } = await leggiAttivita(id, piuGiorni(lunedi, -14), piuGiorni(lunedi, 20));

  return (
    <div className="schermo">
      <Calendario
        bambino={id} sigla={sigla} attivita={attivita} giornoIniziale={giorno} oggi={oggi}
        vistaIniziale={(await cookies()).get("vista")?.value === "giorno" ? "giorno" : "settimana"}
        salvata={typeof salvata === "string" ? salvata : undefined}
      />
      <BarraBambino id={id} attiva="calendario" mancanti={vocabolario.filter((v) => !v.immagine).length} />
    </div>
  );
}
