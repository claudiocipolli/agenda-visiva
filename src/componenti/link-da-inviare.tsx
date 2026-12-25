"use client";

import { useState } from "react";

export function LinkDaInviare({ link, messaggio }: { link: string; messaggio: string }) {
  const [stato, setStato] = useState("");

  async function invia() {
    if (navigator.share) {
      try {
        await navigator.share({ text: `${messaggio}\n${link}` });
      } catch (errore) {
        if ((errore as Error).name !== "AbortError") await copia();
      }
    } else {
      await copia();
    }
  }
  async function copia() {
    try {
      await navigator.clipboard.writeText(link);
      setStato("Link copiato. Ora incollalo nel messaggio.");
    } catch {
      setStato("Copia non riuscita. Tieni premuto sul link qui sopra per copiarlo.");
    }
  }

  return (
    <div>
      <p className="link">{link}</p>
      <div className="fila">
        <button type="button" className="principale" onClick={invia}>Invia il link</button>
        <button type="button" onClick={copia}>Copia il link</button>
      </div>
      <p role="status" className="tenue" style={{ marginTop: "0.75rem" }}>{stato}</p>
    </div>
  );
}
