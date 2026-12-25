"use client";

import { useSyncExternalStore } from "react";

function ascolta(avvisa: () => void) {
  window.addEventListener("hashchange", avvisa);
  return () => window.removeEventListener("hashchange", avvisa);
}

/**
 * Il codice resta in questa scheda finché non si chiude: tornando indietro, o annullando
 * l'accesso con Google, l'indirizzo può restare senza la parte dopo #.
 */
function leggi(): string {
  const codice = window.location.hash.slice(1);
  const chiave = `codice:${window.location.pathname}`;
  try {
    if (codice) window.sessionStorage.setItem(chiave, codice);
    else return window.sessionStorage.getItem(chiave) ?? "";
  } catch {
    // Archivio bloccato dal browser: vale solo l'indirizzo.
  }
  return codice;
}

/** Il codice dopo # nell'indirizzo. Null finché la pagina non è pronta, vuoto se manca. */
export function useToken(): string | null {
  return useSyncExternalStore(ascolta, leggi, () => null);
}
