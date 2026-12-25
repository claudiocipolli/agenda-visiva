import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { indirizzoApp } from "./indirizzo";
import { opzioniCookie } from "./supabase";

// L'app parla direttamente con Google invece di usare il provider di Supabase:
// così Supabase resta chiuso e un account nasce solo da un invito o dalla pagina /registrati.

const COOKIE = "accesso-google";
const RITORNO = "/auth/google/ritorno";

export type Richiesta = {
  /** entra: account esistente. invito: anche account nuovo. registrati: anche terapista nuovo. collega: aggiunge Google a chi è già entrato. */
  modo: "entra" | "invito" | "registrati" | "collega";
  token?: string;
};
type Attesa = Richiesta & { stato: string; nonce: string; verifica: string };
export type IdentitaGoogle = { id: string; email: string; nome: string };

function credenziali() {
  const id = process.env.GOOGLE_CLIENT_ID?.trim();
  const segreto = process.env.GOOGLE_CLIENT_SECRET?.trim();
  return id && segreto ? { id, segreto } : null;
}
export const googleAttivo = () => credenziali() !== null;

function indirizzi() {
  // Solo nei test locali: un finto Google. Online viene ignorato.
  const prova = process.env.VERCEL ? undefined : process.env.GOOGLE_DI_PROVA;
  return prova
    ? { consenso: `${prova}/consenso`, scambio: `${prova}/scambio` }
    : { consenso: "https://accounts.google.com/o/oauth2/v2/auth", scambio: "https://oauth2.googleapis.com/token" };
}

const casuale = () => randomBytes(32).toString("base64url");
const opzioni = { ...opzioniCookie, path: "/auth/google", maxAge: 600 };

/** Prepara la richiesta e restituisce la pagina di Google da aprire. */
export async function iniziaGoogle(richiesta: Richiesta): Promise<string> {
  const chi = credenziali();
  if (!chi) throw new Error("Accesso con Google non configurato");
  const attesa: Attesa = { ...richiesta, stato: casuale(), nonce: casuale(), verifica: casuale() };
  (await cookies()).set(COOKIE, JSON.stringify(attesa), opzioni);
  const url = new URL(indirizzi().consenso);
  url.search = new URLSearchParams({
    client_id: chi.id,
    redirect_uri: (await indirizzoApp()) + RITORNO,
    response_type: "code",
    scope: "openid email profile",
    state: attesa.stato,
    nonce: attesa.nonce,
    code_challenge: createHash("sha256").update(attesa.verifica).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return url.toString();
}

function uguali(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** La richiesta in attesa vale una volta sola. */
export async function riprendiRichiesta(stato: string | null): Promise<Attesa | null> {
  const archivio = await cookies();
  const valore = archivio.get(COOKIE)?.value;
  archivio.set(COOKIE, "", { ...opzioni, maxAge: 0 });
  if (!valore || !stato) return null;
  try {
    const attesa = JSON.parse(valore) as Attesa;
    return uguali(attesa.stato, stato) ? attesa : null;
  } catch {
    return null;
  }
}

/** Scambia il codice con Google e restituisce l'identità confermata. */
export async function identitaGoogle(codice: string, attesa: Attesa): Promise<IdentitaGoogle | null> {
  const chi = credenziali();
  if (!chi) return null;
  const risposta = await fetch(indirizzi().scambio, {
    method: "POST",
    body: new URLSearchParams({
      client_id: chi.id,
      client_secret: chi.segreto,
      code: codice,
      code_verifier: attesa.verifica,
      grant_type: "authorization_code",
      redirect_uri: (await indirizzoApp()) + RITORNO,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!risposta.ok) return null;
  const { id_token } = (await risposta.json()) as { id_token?: string };
  if (!id_token) return null;
  // Il documento arriva direttamente da Google su connessione cifrata: in questo caso
  // le regole OpenID non richiedono di ricontrollare la firma, ma tutti i campi sì.
  const c = JSON.parse(Buffer.from(id_token.split(".")[1], "base64url").toString("utf8")) as Record<string, unknown>;
  const valido =
    (c.iss === "https://accounts.google.com" || c.iss === "accounts.google.com") &&
    c.aud === chi.id &&
    c.nonce === attesa.nonce &&
    typeof c.exp === "number" && c.exp * 1000 > Date.now() &&
    c.email_verified === true &&
    typeof c.sub === "string" && typeof c.email === "string";
  if (!valido) return null;
  const nome = [c.given_name, c.name].find((n): n is string => typeof n === "string" && n.trim() !== "");
  return { id: c.sub as string, email: c.email as string, nome: (nome ?? "").trim().slice(0, 60) };
}
