"use client";

import { useState, useSyncExternalStore } from "react";
import { Marchio } from "./marchio";

type EventoInstalla = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
declare global {
  interface Window { eventoInstalla?: EventoInstalla }
}

type Modo = "nascosto" | "pulsante" | "iphone" | "android";

function modo(): Modo {
  const giaInstallata =
    matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (giaInstallata) return "nascosto";
  if (window.eventoInstalla) return "pulsante";
  if (/iPhone|iPad/.test(navigator.userAgent)) return "iphone";
  if (/Android/.test(navigator.userAgent)) return "android";
  return "nascosto";
}
function ascolta(avvisa: () => void) {
  window.addEventListener("installa", avvisa);
  return () => window.removeEventListener("installa", avvisa);
}

export function Installa() {
  const come = useSyncExternalStore<Modo>(ascolta, modo, () => "nascosto");
  const [installata, setInstallata] = useState(false);

  async function installa() {
    const evento = window.eventoInstalla;
    if (!evento) return;
    await evento.prompt();
    const { outcome } = await evento.userChoice;
    // L'offerta vale una volta sola: Chrome ne manda un'altra se serve.
    window.eventoInstalla = undefined;
    if (outcome === "accepted") setInstallata(true);
    window.dispatchEvent(new Event("installa"));
  }

  if (installata) {
    return <p className="avviso fatto" role="status">App in installazione. Tra poco trovi l&apos;icona tra le tue app.</p>;
  }
  if (come === "nascosto") return null;
  return (
    <aside className="installa">
      <span className="icona"><Marchio /></span>
      <div>
        <strong>Tienila sul telefono</strong>
        {come === "pulsante" && <p>Si apre con un tocco, come le altre app.</p>}
        {come === "iphone" && <p>In Safari tocca Condividi, poi “Aggiungi alla schermata Home”.</p>}
        {come === "android" && <p>Apri il menu ⋮ di Chrome, poi “Aggiungi a schermata Home” e “Installa”.</p>}
      </div>
      {come === "pulsante" && <button type="button" onClick={installa}>Installa</button>}
    </aside>
  );
}
