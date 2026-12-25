import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { configurazione, valoriMancanti } from "./lib/configurazione";
import { opzioniCookie } from "./lib/supabase";

const PAGINE_PUBBLICHE = ["/entra", "/registrati", "/invito", "/reimposta", "/auth/google/ritorno"];

// Rinnova l'accesso e rimanda chi non è entrato alla pagina "Entra".
// Non è la protezione dei dati: quella sta nel database (RLS) e in richiediUtente().
export async function proxy(request: NextRequest) {
  const percorso = request.nextUrl.pathname;
  if (valoriMancanti().length > 0) {
    return percorso === "/configurazione"
      ? NextResponse.next()
      : NextResponse.redirect(new URL("/configurazione", request.url));
  }

  let risposta = NextResponse.next({ request });
  const { url, chiavePubblica } = configurazione();
  const supabase = createServerClient(url!, chiavePubblica!, {
    cookieOptions: opzioniCookie,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(daSalvare, intestazioni) {
        for (const { name, value } of daSalvare) request.cookies.set(name, value);
        risposta = NextResponse.next({ request });
        for (const { name, value, options } of daSalvare) risposta.cookies.set(name, value, options);
        for (const [nome, valore] of Object.entries(intestazioni ?? {})) {
          risposta.headers.set(nome, valore);
        }
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  if (!data && !PAGINE_PUBBLICHE.includes(percorso)) {
    const rimando = NextResponse.redirect(new URL("/entra", request.url));
    for (const cookie of risposta.cookies.getAll()) rimando.cookies.set(cookie);
    return rimando;
  }
  return risposta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|manifest.webmanifest|.*\\.(?:png|svg|ico)$).*)"],
};
