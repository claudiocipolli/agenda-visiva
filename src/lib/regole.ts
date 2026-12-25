export type Ruolo = "terapista" | "genitore";
/** Gli ultimi due inviti non riguardano un bambino. */
export type RuoloInvito = Ruolo | "terapista_indipendente" | "amministratore";
export const NOME_RUOLO: Record<Ruolo, string> = { terapista: "Terapista", genitore: "Genitore" };
export const PASSWORD_MINIMA = 10;

export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Esito di un'operazione, mostrato accanto al pulsante. */
export type Esito = { errore?: string; fatto?: string; link?: string };

const FRASI: Record<string, string> = {
  non_permesso: "Non hai il permesso di farlo. Se pensi sia un errore, chiedi a un terapista del bambino.",
  invito_non_valido: "Questo invito è scaduto o è già stato usato. Chiedi un nuovo link a chi te l'ha mandato.",
  gia_collegato: "Sei già collegato a questo bambino: lo trovi nella pagina iniziale.",
  gia_terapista: "Sei già terapista su Agenda visiva: non ti serve questo invito. Il link resta valido per la persona a cui vuoi mandarlo.",
  google_annullato: "Accesso con Google non completato. Puoi riprovare quando vuoi.",
  google_non_riuscito: "L'accesso con Google non è riuscito. Riprova dall'inizio.",
  google_senza_account: "Questo account Google non ha ancora un profilo. Se sei un terapista, crealo qui sotto con “Continua con Google”. Se sei un genitore, apri il link di invito che hai ricevuto.",
  google_da_collegare: "Con questa email hai già un account con password. Entra con la password, poi collega Google dalla pagina “Il mio account”.",
  google_gia_usato: "Questo account Google è già collegato a un'altra persona.",
  attivita_vuota: "Scrivi almeno che cosa si fa, per esempio “calcio”.",
  attivita_non_trovata: "Questa attività non c'è più: forse l'ha eliminata un'altra persona. Torna al calendario per vedere com'è adesso.",
  modificata_da_altri: "Nel frattempo un'altra persona ha cambiato questa attività, quindi non ho salvato.",
  ultimo_terapista: "Non puoi togliere l'ultimo terapista. Prima invitane un altro.",
};

/** Traduce gli errori previsti del database; gli altri diventano un messaggio generico. */
export function fraseErrore(errore: { message: string; code?: string } | null | undefined): string {
  return (
    (errore && FRASI[errore.code === "42501" ? "non_permesso" : errore.message]) ??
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

export function problemaParola(valore: string): string | null {
  if (!valore) return "Scrivi una parola, per esempio “piscina”.";
  if (valore.length > 60) return "Usa al massimo 60 caratteri.";
  return null;
}
