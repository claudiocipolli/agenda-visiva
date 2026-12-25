export type Ruolo = "terapista" | "genitore";
/** L'invito del primo account non riguarda un bambino. */
export type RuoloInvito = Ruolo | "amministratore";
export const NOME_RUOLO: Record<Ruolo, string> = { terapista: "Terapista", genitore: "Genitore" };
export const PASSWORD_MINIMA = 10;

/** Esito di un'operazione, mostrato accanto al pulsante. */
export type Esito = { errore?: string; fatto?: string; link?: string };

const FRASI: Record<string, string> = {
  non_permesso: "Non hai il permesso di farlo. Se pensi sia un errore, chiedi a un terapista del bambino.",
  invito_non_valido: "Questo invito è scaduto o è già stato usato. Chiedi al terapista un nuovo link.",
  gia_collegato: "Sei già collegato a questo bambino: lo trovi nella pagina iniziale.",
  google_annullato: "Accesso con Google non completato. Puoi riprovare quando vuoi.",
  google_non_riuscito: "L'accesso con Google non è riuscito. Riprova dall'inizio.",
  google_senza_account: "Questo account Google non è ancora su Agenda visiva. Apri il link di invito del terapista e da lì scegli “Continua con Google”.",
  google_da_collegare: "Con questa email hai già un account con password. Entra con la password, poi collega Google dalla pagina “Il mio account”.",
  google_gia_usato: "Questo account Google è già collegato a un'altra persona.",
  ultimo_terapista: "Non puoi togliere l'ultimo terapista. Prima invitane un altro.",
};

/** Traduce gli errori previsti del database; gli altri diventano un messaggio generico. */
export function fraseErrore(errore: { message: string } | null | undefined): string {
  return (
    (errore && FRASI[errore.message]) ??
    "Qualcosa non ha funzionato e non è stato salvato nulla. Controlla la connessione e riprova."
  );
}

export function testo(dati: FormData, campo: string): string {
  const valore = dati.get(campo);
  return typeof valore === "string" ? valore.trim() : "";
}

/** Le password non si ritoccano: gli spazi possono essere voluti. */
export function password(dati: FormData, campo = "password"): string {
  const valore = dati.get(campo);
  return typeof valore === "string" ? valore : "";
}

export function problemaPassword(valore: string): string | null {
  if (valore.length < PASSWORD_MINIMA) return `La password deve avere almeno ${PASSWORD_MINIMA} caratteri.`;
  if (new TextEncoder().encode(valore).length > 72) return "La password è troppo lunga: usa al massimo 72 caratteri.";
  return null;
}

export function problemaSigla(valore: string): string | null {
  if (!valore) return "Scrivi le iniziali o un soprannome.";
  if (valore.length > 30) return "Usa al massimo 30 caratteri.";
  return null;
}
