"use server";

import { redirect } from "next/navigation";
import { fraseErrore, password, problemaPassword, testo, type Esito, type RuoloInvito } from "./regole";
import { supabaseAnonimo, supabaseServer, supabaseUtente } from "./supabase";
import { richiediUtente } from "./utente";

const TROPPI_TENTATIVI = "Troppi tentativi ravvicinati. Aspetta qualche minuto e riprova.";

async function apriAccesso(email: string, pass: string): Promise<string | null> {
  const supabase = await supabaseUtente();
  const { error } = await supabase.auth.signInWithPassword({ email, password: pass });
  if (!error) return null;
  if (error.status === 429) return TROPPI_TENTATIVI;
  if (error.code === "invalid_credentials" || error.code === "validation_failed") {
    return "Email o password non corrette. Se è la prima volta che entri, crea prima il tuo profilo oppure apri il link di invito che hai ricevuto.";
  }
  return "Accesso non riuscito. Controlla la connessione e riprova.";
}

export async function entra(_: Esito, dati: FormData): Promise<Esito> {
  const errore = await apriAccesso(testo(dati, "email"), password(dati));
  if (errore) return { errore };
  redirect("/");
}

export async function esci() {
  const supabase = await supabaseUtente();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/entra");
}

export async function leggiInvito(token: string): Promise<{ ruolo: RuoloInvito | null; errore?: string }> {
  const { data, error } = await supabaseServer().rpc("leggi_invito", { p_token: String(token) });
  if (error) return { ruolo: null, errore: fraseErrore(null) };
  return { ruolo: data as RuoloInvito | null };
}

/** Collega al bambino chi ha già fatto l'accesso. */
async function collega(token: string): Promise<{ errore: string } | { pagina: string }> {
  const supabase = await supabaseUtente();
  const { data, error } = await supabase.rpc("accetta_invito", { p_token: token });
  return error ? { errore: fraseErrore(error) } : { pagina: data ? `/bambini/${data}` : "/" };
}

export async function accettaDaEntrato(_: Esito, dati: FormData): Promise<Esito> {
  await richiediUtente();
  const esito = await collega(testo(dati, "token"));
  if ("errore" in esito) return esito;
  redirect(esito.pagina);
}

export async function accettaEntrando(_: Esito, dati: FormData): Promise<Esito> {
  const errore = await apriAccesso(testo(dati, "email"), password(dati));
  if (errore) return { errore };
  const esito = await collega(testo(dati, "token"));
  if ("errore" in esito) return esito;
  redirect(esito.pagina);
}

/** Con email e password un account nasce solo da un invito ancora valido. */
export async function accettaRegistrandosi(_: Esito, dati: FormData): Promise<Esito> {
  const token = testo(dati, "token");
  const nome = testo(dati, "nome");
  const email = testo(dati, "email");
  const pass = password(dati);
  if (!nome || nome.length > 60) return { errore: "Scrivi il tuo nome (al massimo 60 caratteri)." };
  const problema = problemaPassword(pass);
  if (problema) return { errore: problema };
  if (password(dati, "ripeti") !== pass) return { errore: "Le due password non sono uguali. Riscrivile." };

  const invito = await leggiInvito(token);
  if (invito.errore) return { errore: invito.errore };
  if (!invito.ruolo) return { errore: fraseErrore({ message: "invito_non_valido" }) };

  const server = supabaseServer();
  const { data, error } = await server.auth.admin.createUser({
    email,
    password: pass,
    email_confirm: true,
    user_metadata: { nome },
    app_metadata: { creato_da_invito: true },
  });
  if (error) {
    if (error.code === "email_exists") {
      return { errore: "Con questa email esiste già un account. Scegli “Ho già un account” qui sopra, oppure “Continua con Google” se di solito entri così." };
    }
    if (error.code === "weak_password") {
      return { errore: "Questa password è troppo facile da indovinare. Scegline un'altra." };
    }
    if (error.code === "validation_failed" || error.code === "email_address_invalid") {
      return { errore: "Questa email non sembra valida. Controllala e riprova." };
    }
    return { errore: "Non è stato possibile creare l'account. Riprova tra poco." };
  }

  // Se nel frattempo l'invito è stato usato da altri, l'account appena creato non deve restare.
  const accesso = await apriAccesso(email, pass);
  const esito = accesso ? { errore: accesso } : await collega(token);
  if ("errore" in esito) {
    const supabase = await supabaseUtente();
    await supabase.auth.signOut({ scope: "local" });
    await server.auth.admin.deleteUser(data.user.id);
    return { errore: esito.errore };
  }
  redirect(esito.pagina);
}

export async function reimpostaPassword(_: Esito, dati: FormData): Promise<Esito> {
  const token = testo(dati, "token");
  const pass = password(dati);
  const problema = problemaPassword(pass);
  if (problema) return { errore: problema };

  const server = supabaseServer();
  const { data: utente, error } = await server.rpc("usa_link_password", { p_token: token });
  if (error) return { errore: fraseErrore(null) };
  if (!utente) {
    return { errore: "Questo link è scaduto o è già stato usato. Chiedi un nuovo link all'amministratore." };
  }
  const { error: erroreCambio } = await server.auth.admin.updateUserById(utente, {
    password: pass,
    app_metadata: { solo_google: false },
  });
  if (erroreCambio) {
    await server.rpc("ripristina_link_password", { p_token: token });
    return {
      errore:
        erroreCambio.code === "weak_password"
          ? "Questa password è troppo facile da indovinare. Scegline un'altra."
          : fraseErrore(null),
    };
  }
  return { fatto: "Password cambiata. Ora puoi entrare con quella nuova." };
}

export async function cambiaNome(_: Esito, dati: FormData): Promise<Esito> {
  const utente = await richiediUtente();
  const nome = testo(dati, "nome");
  if (!nome || nome.length > 60) return { errore: "Scrivi il tuo nome (al massimo 60 caratteri)." };
  const supabase = await supabaseUtente();
  const { error } = await supabase.from("profiles").update({ nome }).eq("id", utente.id);
  return error ? { errore: fraseErrore(null) } : { fatto: "Nome salvato." };
}

export async function cambiaPassword(_: Esito, dati: FormData): Promise<Esito> {
  const utente = await richiediUtente();
  const nuova = password(dati, "nuova");
  const problema = problemaPassword(nuova);
  if (problema) return { errore: problema };

  const prova = supabaseAnonimo();
  const { error: sbagliata } = await prova.auth.signInWithPassword({
    email: utente.email,
    password: password(dati, "attuale"),
  });
  if (sbagliata) {
    return { errore: sbagliata.status === 429 ? TROPPI_TENTATIVI : "La password attuale non è corretta." };
  }
  // Questo accesso, appena verificato, cambia la password e chiude tutti gli altri tranne quello in uso.
  const { error } = await prova.auth.updateUser({ password: nuova });
  await prova.auth.signOut({ scope: "local" });
  if (error) {
    if (error.code === "same_password") return { errore: "La nuova password è uguale a quella attuale." };
    if (error.code === "weak_password") return { errore: "Questa password è troppo facile da indovinare. Scegline un'altra." };
    return { errore: fraseErrore(null) };
  }
  const supabase = await supabaseUtente();
  await supabase.auth.signOut({ scope: "others" });
  return { fatto: "Password cambiata. Gli altri dispositivi dovranno entrare di nuovo." };
}
