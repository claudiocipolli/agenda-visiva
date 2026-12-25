"use server";

import { redirect } from "next/navigation";
import { iniziaGoogle, type Richiesta } from "./google";
import { testo } from "./regole";
import { richiediUtente } from "./utente";

export async function continuaConGoogle(dati: FormData) {
  const modo = testo(dati, "modo");
  let richiesta: Richiesta = { modo: "entra" };
  if (modo === "collega") {
    await richiediUtente();
    richiesta = { modo };
  } else if (modo === "invito") {
    richiesta = { modo, token: testo(dati, "token").slice(0, 100) };
  } else if (modo === "registrati") {
    richiesta = { modo };
  }
  redirect(await iniziaGoogle(richiesta));
}
