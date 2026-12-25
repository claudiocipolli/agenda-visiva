import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { identitaGoogle, riprendiRichiesta, type IdentitaGoogle, type Richiesta } from "@/lib/google";
import { supabaseServer, supabaseUtente } from "@/lib/supabase";
import { leggiUtente } from "@/lib/utente";

/** Apre l'accesso a un account la cui identità è già stata confermata da Google. */
async function apriAccesso(email: string): Promise<boolean> {
  const { data, error } = await supabaseServer().auth.admin.generateLink({ type: "magiclink", email });
  if (error) return false;
  const supabase = await supabaseUtente();
  const esito = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: data.properties.hashed_token });
  return !esito.error;
}

async function accetta(token: string): Promise<{ pagina: string } | { errore: string }> {
  const supabase = await supabaseUtente();
  const { data, error } = await supabase.rpc("accetta_invito", { p_token: token });
  return error ? { errore: error.message } : { pagina: data ? `/bambini/${data}` : "/" };
}

async function esci() {
  const supabase = await supabaseUtente();
  await supabase.auth.signOut({ scope: "local" });
}

async function entra(google: IdentitaGoogle, { modo, token }: Richiesta): Promise<string> {
  const server = supabaseServer();
  const { data: trovati, error } = await server.rpc("utente_di_google", { p_google_id: google.id });
  if (error) return "/entra?google=google_non_riuscito";

  if (trovati.length > 0) {
    if (!(await apriAccesso(trovati[0].email))) return "/entra?google=google_non_riuscito";
    if (!token) return "/";
    const esito = await accetta(token);
    return "pagina" in esito ? esito.pagina : `/?google=${esito.errore}`;
  }

  // Account nuovo: con un invito ancora valido, oppure un terapista dalla pagina di registrazione.
  const registrazione = modo === "registrati";
  const invito = token ? await server.rpc("leggi_invito", { p_token: token }) : null;
  const nuovo = invito?.data || registrazione
    ? await server.auth.admin.createUser({
        email: google.email,
        email_confirm: true,
        user_metadata: { nome: google.nome },
        app_metadata: { [registrazione ? "registrato_con_google" : "creato_da_invito"]: true, solo_google: true },
      })
    : null;
  if (!nuovo) return token ? "/entra?google=invito_non_valido" : "/registrati?google=google_senza_account";
  if (nuovo.error) {
    // Non si collega da solo: chi ha creato quell'account con password potrebbe
    // non essere il proprietario dell'email.
    return `/entra?google=${nuovo.error.code === "email_exists" ? "google_da_collegare" : "google_non_riuscito"}`;
  }

  const id = nuovo.data.user.id;
  const collegato = await server.rpc(registrazione ? "registra_terapista" : "collega_google", { p_user: id, p_google_id: google.id });
  const esito =
    !collegato.error && (await apriAccesso(google.email))
      ? registrazione ? { pagina: "/" } : await accetta(token!)
      : { errore: "google_non_riuscito" };
  if ("pagina" in esito) return esito.pagina;
  await esci();
  await server.auth.admin.deleteUser(id);
  return `/entra?google=${esito.errore}`;
}

async function collega(google: IdentitaGoogle): Promise<string> {
  const utente = await leggiUtente();
  if (!utente) return "/entra";
  const { error } = await supabaseServer().rpc("collega_google", { p_user: utente.id, p_google_id: google.id });
  if (!error) return "/account?google=collegato";
  return `/account?google=${error.code === "23505" ? "google_gia_usato" : "google_non_riuscito"}`;
}

/** Dove si torna se Google non conferma l'accesso. La pagina dell'invito ricorda il suo codice. */
const PARTENZA = { entra: "/entra", invito: "/invito", registrati: "/registrati", collega: "/account" };

export async function GET(richiesta: NextRequest) {
  const parametri = richiesta.nextUrl.searchParams;
  const attesa = await riprendiRichiesta(parametri.get("state"));
  const partenza = attesa ? PARTENZA[attesa.modo] : "/entra";
  const codice = parametri.get("code");
  if (!attesa || !codice) {
    redirect(`${partenza}?google=${parametri.get("error") === "access_denied" ? "google_annullato" : "google_non_riuscito"}`);
  }
  const google = await identitaGoogle(codice, attesa).catch(() => null);
  if (!google) redirect(`${partenza}?google=google_non_riuscito`);
  redirect(attesa.modo === "collega" ? await collega(google) : await entra(google, attesa));
}
