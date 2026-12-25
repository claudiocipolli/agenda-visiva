import { fraseErrore } from "@/lib/regole";

/** Esito dell'accesso con Google, letto dall'indirizzo della pagina. */
export function AvvisoGoogle({ esito }: { esito: string | string[] | undefined }) {
  if (typeof esito !== "string") return null;
  return esito === "collegato"
    ? <p className="avviso fatto" role="status">Google collegato. Da ora puoi entrare anche così.</p>
    : <p className="avviso errore" role="alert">{fraseErrore({ message: esito })}</p>;
}
