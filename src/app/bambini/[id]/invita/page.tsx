import type { Metadata } from "next";
import Link from "next/link";
import { Modulo } from "@/componenti/modulo";
import { Testata } from "@/componenti/testata";
import { creaInvito } from "@/lib/azioni-bambini";
import { richiediBambinoDaTerapista } from "@/lib/bambino";

export const metadata: Metadata = { title: "Invita una persona" };

export default async function Invita({ params }: PageProps<"/bambini/[id]/invita">) {
  const { id, sigla } = await richiediBambinoDaTerapista((await params).id);
  return (
    <>
      <Testata />
      <main>
        <Link className="indietro" href={`/bambini/${id}/persone`}>Torna a {sigla}</Link>
        <h1>Invita una persona</h1>
        <p>Crea un link e mandalo come preferisci, per esempio con WhatsApp. Vale 7 giorni e per una sola persona.</p>
        <Modulo
          azione={creaInvito} nascosti={{ bambino: id }} pulsante="Crea il link" attesa="Creo il link…"
          classe="principale" messaggioLink="Ti invito su Agenda visiva. Apri questo link per entrare, vale 7 giorni:"
        >
          <fieldset className="scelta">
            <legend>Chi vuoi invitare?</legend>
            <label><input type="radio" name="ruolo" value="genitore" required />Un genitore</label>
            <label><input type="radio" name="ruolo" value="terapista" required />Un terapista</label>
          </fieldset>
          <p className="tenue">
            Un genitore vede e modifica l&apos;agenda. Un terapista può anche invitare, togliere persone ed eliminare {sigla}.
          </p>
        </Modulo>
      </main>
    </>
  );
}
