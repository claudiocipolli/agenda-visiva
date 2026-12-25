import { Modulo } from "@/componenti/modulo";
import { annullaInvito } from "@/lib/azioni-bambini";
import { NOME_RUOLO, type Ruolo } from "@/lib/regole";
import { supabaseUtente } from "@/lib/supabase";

const giorno = new Intl.DateTimeFormat("it-IT", {
  weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Rome",
});

/** Gli inviti ancora validi di un bambino, oppure quelli senza bambino creati per i terapisti. */
export async function InvitiInAttesa({ bambino }: { bambino?: string }) {
  const supabase = await supabaseUtente();
  const inviti = supabase
    .from("invites")
    .select("id, ruolo, scade_il")
    .is("usato_il", null)
    .gt("scade_il", new Date().toISOString())
    .order("scade_il");
  const { data, error } = await (bambino
    ? inviti.eq("child_id", bambino)
    : inviti.is("child_id", null).eq("ruolo", "terapista"));
  if (error) throw new Error(`Lettura degli inviti non riuscita (${error.code})`);
  if (data.length === 0) return null;

  return (
    <section className="sezione">
      <h2>Inviti in attesa</h2>
      <ul className="elenco persone">
        {data.map((i) => (
          <li key={i.id}>
            <strong>{NOME_RUOLO[i.ruolo as Ruolo]}</strong>
            <span className="tenue">Vale fino a {giorno.format(new Date(i.scade_il))}</span>
            <Modulo
              azione={annullaInvito} nascosti={{ bambino: bambino ?? "", invito: i.id }}
              pulsante="Annulla invito" attesa="Annullo…" classe="pericolo piccolo"
              conferma="Il link già inviato smetterà di funzionare."
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
