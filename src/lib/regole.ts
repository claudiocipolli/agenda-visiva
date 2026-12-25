export type Ruolo = "terapista" | "genitore";
export const NOME_RUOLO: Record<Ruolo, string> = { terapista: "Terapista", genitore: "Genitore" };
export const PASSWORD_MINIMA = 10;

/** Esito di un'operazione, mostrato accanto al pulsante. */
export type Esito = { errore?: string; fatto?: string; link?: string };

const FRASI: Record<string, string> = {
  non_permesso: "Non hai il permesso di farlo. Se pensi sia un errore, chiedi a un terapista del bambino.",
  invito_non_valido: "Questo invito è scaduto o è già stato usato. Chiedi al terapista un nuovo link.",
  gia_collegato: "Sei già collegato a questo bambino: lo trovi nella pagina iniziale.",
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
