import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CampiVoce } from "@/componenti/campi-voce";
import { Carta } from "@/componenti/carta";
import { Modulo } from "@/componenti/modulo";
import { ScegliFoto } from "@/componenti/scegli-foto";
import { ScegliSimbolo } from "@/componenti/scegli-simbolo";
import { Testata } from "@/componenti/testata";
import { cercaSimboli } from "@/lib/arasaac";
import { cambiaVoce, eliminaVoce } from "@/lib/azioni-immagini";
import { eData } from "@/lib/calendario";
import { richiediBambino } from "@/lib/bambino";
import { simboloScelto } from "@/lib/dizionario";
import { UUID } from "@/lib/regole";
import { leggiVocabolario } from "@/lib/vocabolario";

export const metadata: Metadata = { title: "Scegli l'immagine" };

export default async function PaginaVoce({ params, searchParams }: PageProps<"/bambini/[id]/immagini/[voce]">) {
  const { id: chiesto, voce: chiesta } = await params;
  const { id, sigla } = await richiediBambino(chiesto);
  if (!UUID.test(chiesta)) notFound();
  const [voce] = await leggiVocabolario(id, { voce: chiesta });
  if (!voce) notFound();
  const { parola, categoria, immagine } = voce;
  const { nuova: chiestaNuova, attivita, g } = await searchParams;
  const nuova = chiestaNuova === "1";
  // Se si arriva da un'attività, dopo la scelta si torna lì.
  const partenza = typeof attivita === "string" && UUID.test(attivita) && eData(g) ? { attivita, giorno: g } : undefined;
  const indietro = partenza ? `/bambini/${id}/attivita/${partenza.attivita}?g=${partenza.giorno}`
    : `/bambini/${id}/immagini?categoria=${categoria}`;
  // Il nome di una persona non si manda ad ARASAAC: si cerca da soli solo se è una parola nota, come "mamma".
  const cercaSubito = categoria !== "chi" || simboloScelto(parola) !== null;

  return (
    <>
      <Testata />
      <main>
        <Link className="indietro" href={indietro}>{partenza ? "Torna all'attività" : "Torna alle immagini"}</Link>
        <h1>{parola}</h1>
        <div className="in-mostra">
          <Carta voce={voce} />
          <div>
            {immagine ? (
              <>
                <p>{nuova ? "Ti va bene questo simbolo?" : "Se la cambi, cambia in tutta l'agenda."}</p>
                {nuova && <Link className="pulsante principale" href={indietro}>Sì, va bene</Link>}
              </>
            ) : (
              <p>{categoria === "chi" ? "Per una persona l'ideale è una foto." : "Scegli una foto o un simbolo."}</p>
            )}
          </div>
        </div>

        <section className="sezione">
          <h2>{immagine ? "Usa una foto al suo posto" : "Usa una foto"}</h2>
          <ScegliFoto bambino={id} voce={voce.id} partenza={partenza} />
        </section>

        <section className="sezione">
          <h2>{immagine ? "Scegli un altro simbolo" : "Scegli un simbolo"}</h2>
          {categoria === "chi" && <p className="tenue">Cerca una parola comune, come “maestra” o “zio”, non un nome.</p>}
          <ScegliSimbolo
            bambino={id} voce={voce.id} partenza={partenza} parola={cercaSubito ? parola : ""}
            iniziali={cercaSubito ? cercaSimboli(parola, sigla) : null}
          />
        </section>

        <section className="sezione">
          <h2>Cambia o togli la parola</h2>
          <Modulo azione={cambiaVoce} nascosti={{ bambino: id, voce: voce.id }} pulsante="Salva la parola" attesa="Salvo…" classe="">
            <CampiVoce parola={parola} categoria={categoria} />
          </Modulo>
          <div style={{ marginTop: "1rem" }}>
            <Modulo
              azione={eliminaVoce} nascosti={{ bambino: id, voce: voce.id }}
              pulsante="Togli questa parola" attesa="Tolgo…" classe="pericolo" etichetta={`Togli ${parola}`}
              conferma={`“${parola}” sparisce dalle immagini di ${sigla} e dalle attività in cui l'hai usata. Se ha una foto, viene cancellata.`}
            />
          </div>
        </section>
      </main>
    </>
  );
}
