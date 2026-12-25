import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Carta } from "@/componenti/carta";
import { ModificaAttivita } from "@/componenti/modulo-attivita";
import { Testata } from "@/componenti/testata";
import { leggiUnaAttivita } from "@/lib/attivita";
import { richiediBambino } from "@/lib/bambino";
import { cadeIl, eData, titolo } from "@/lib/calendario";
import { UUID } from "@/lib/regole";

export const metadata: Metadata = { title: "Attività" };

export default async function PaginaAttivita({ params, searchParams }: PageProps<"/bambini/[id]/attivita/[attivita]">) {
  const { id: chiesto, attivita: chiesta } = await params;
  const { id } = await richiediBambino(chiesto);
  if (!UUID.test(chiesta)) notFound();
  const { attivita, vocabolario, sostituisce } = await leggiUnaAttivita(id, chiesta);
  const { g } = await searchParams;

  if (!attivita) {
    return (
      <>
        <Testata />
        <main>
          <h1>Questa attività non c&apos;è più</h1>
          <p>Forse l&apos;ha eliminata un&apos;altra persona.</p>
          <Link className="pulsante principale" href={`/bambini/${id}${eData(g) ? `?g=${g}` : ""}`}>Torna al calendario</Link>
        </main>
      </>
    );
  }
  const eccezione = eData(g) ? attivita.eccezioni.find((e) => e.data === g) : undefined;
  if (eccezione?.sostitutiva) redirect(`/bambini/${id}/attivita/${eccezione.sostitutiva}`);
  const giorno = eData(g) && !eccezione && cadeIl(attivita, g) ? g : null;
  const ritorno = giorno ?? attivita.data;

  return (
    <>
      <Testata />
      <main>
        <Link className="indietro" href={`/bambini/${id}?g=${ritorno}`}>Torna al calendario</Link>
        <h1>{titolo(attivita)}</h1>
        {attivita.voci.length > 0 && (
          <section className="figure-attivita" aria-label="Le immagini">
            <ul className="elenco">
              {attivita.voci.map((v) => (
                <li key={v.id}>
                  <Link
                    href={`/bambini/${id}/immagini/${v.id}?attivita=${attivita.id}&g=${ritorno}`}
                    aria-label={`${v.immagine ? "Cambia" : "Scegli"} l'immagine di ${v.parola}`}
                  >
                    <Carta voce={v} decorativa />
                    <strong>{v.parola}</strong>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="tenue">Tocca una carta per scegliere o cambiare l&apos;immagine.</p>
          </section>
        )}
        <ModificaAttivita
          key={attivita.versione} bambino={id} attivita={attivita} giorno={giorno} vocabolario={vocabolario} sostituisce={sostituisce}
        />
      </main>
    </>
  );
}
