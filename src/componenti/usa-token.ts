"use client";

import { useSyncExternalStore } from "react";

function ascolta(avvisa: () => void) {
  window.addEventListener("hashchange", avvisa);
  return () => window.removeEventListener("hashchange", avvisa);
}

/** Il codice dopo # nell'indirizzo. Null finché la pagina non è pronta. */
export function useToken(): string | null {
  return useSyncExternalStore(ascolta, () => window.location.hash.slice(1), () => null);
}
