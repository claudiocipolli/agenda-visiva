"use client";

import { useEffect, useState } from "react";
import { CampoEmail, CampoPassword } from "@/componenti/campi";
import { Modulo } from "@/componenti/modulo";
import { Palco } from "@/componenti/palco";
import { useToken } from "@/componenti/usa-token";
import { accettaDaEntrato, accettaEntrando, accettaRegistrandosi, leggiInvito } from "@/lib/azioni-accesso";
import { fraseErrore, type Ruolo } from "@/lib/regole";

type Lettura = { token: string; ruolo: Ruolo | null; errore?: string };

export function Invito({ entratoCome }: { entratoCome: { nome: string; email: string } | null }) {
  const token = useToken();
  const [lettura, setLettura] = useState<Lettura | null>(null);
  const [haAccount, setHaAccount] = useState(false);
  const [altroAccount, setAltroAccount] = useState(false);

  useEffect(() => {
    if (token === null) return;
    let attuale = true;
    leggiInvito(token).then(
      (esito) => attuale && setLettura({ token, ...esito }),
      () => attuale && setLettura({ token, ruolo: null, errore: fraseErrore(null) }),
    );
    return () => { attuale = false; };
  }, [token]);

  if (!token || lettura?.token !== token) {
    return token === "" ? <NonValido testo={fraseErrore({ message: "invito_non_valido" })} /> : <p role="status">Controllo l&apos;invito…</p>;
  }
  if (!lettura.ruolo) {
    return <NonValido testo={lettura.errore ?? fraseErrore({ message: "invito_non_valido" })} />;
  }

  const nascosti = { token };
  const testata = (
    <>
      <Palco titolo="Ti hanno invitato su Agenda visiva" />
      <p>
        {lettura.ruolo === "genitore"
          ? "Come genitore potrai preparare l'agenda per immagini insieme al terapista."
          : "Come terapista potrai preparare l'agenda per immagini e invitare altre persone."}
      </p>
    </>
  );

  if (entratoCome && !altroAccount) {
    return (
      <>
        {testata}
        <p>Sei entrato come <strong>{entratoCome.nome || entratoCome.email}</strong> ({entratoCome.email}).</p>
        <div className="pila">
          <Modulo azione={accettaDaEntrato} nascosti={nascosti} pulsante="Accetta l'invito" attesa="Un momento…" />
          <button type="button" onClick={() => setAltroAccount(true)}>Usa un altro account</button>
        </div>
      </>
    );
  }
  return (
    <>
      {testata}
      <fieldset className="scelta">
        <legend>Hai già un account?</legend>
        <label><input type="radio" name="account" checked={!haAccount} onChange={() => setHaAccount(false)} />No, è la prima volta</label>
        <label><input type="radio" name="account" checked={haAccount} onChange={() => setHaAccount(true)} />Ho già un account</label>
      </fieldset>
      {haAccount ? (
        <Modulo key="entra" azione={accettaEntrando} nascosti={nascosti} pulsante="Entra e accetta l'invito" attesa="Un momento…">
          <CampoEmail />
          <CampoPassword />
        </Modulo>
      ) : (
        <Modulo key="crea" azione={accettaRegistrandosi} nascosti={nascosti} pulsante="Crea il mio account" attesa="Creo l'account…">
          <label className="campo">
            Il tuo nome
            <small>Lo vedranno le altre persone che seguono il bambino.</small>
            <input name="nome" type="text" maxLength={60} autoComplete="given-name" required />
          </label>
          <CampoEmail />
          <CampoPassword titolo="Scegli una password" nuova />
        </Modulo>
      )}
    </>
  );
}

function NonValido({ testo }: { testo: string }) {
  return (
    <>
      <h1>L&apos;invito non funziona</h1>
      <p>{testo}</p>
      <p>Se hai già accettato l&apos;invito, entra con la tua email.</p>
      <a className="pulsante principale" href="/entra">Entra</a>
    </>
  );
}
