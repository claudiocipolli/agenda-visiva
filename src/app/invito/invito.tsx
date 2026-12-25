"use client";

import { useEffect, useState } from "react";
import { CampoEmail, CampoPassword } from "@/componenti/campi";
import { ConGoogle } from "@/componenti/google";
import { Modulo } from "@/componenti/modulo";
import { Palco } from "@/componenti/palco";
import { useToken } from "@/componenti/usa-token";
import { accettaDaEntrato, accettaEntrando, accettaRegistrandosi, leggiInvito } from "@/lib/azioni-accesso";
import { fraseErrore, type RuoloInvito } from "@/lib/regole";

const PRESENTAZIONE: Record<RuoloInvito, string> = {
  genitore: "Come genitore potrai preparare l'agenda per immagini insieme al terapista.",
  terapista: "Come terapista potrai preparare l'agenda per immagini e invitare altre persone.",
  terapista_indipendente: "Avrai il tuo spazio di lavoro: aggiungi i bambini che segui e inviti tu i genitori. Li vedi solo tu, con le persone che inviti.",
  amministratore: "Questo è il primo account: potrai aggiungere bambini, invitare persone e gestire gli account.",
};

type Lettura = { token: string; ruolo: RuoloInvito | null; errore?: string };

export function Invito({ google, entratoCome }: { google: boolean; entratoCome: { nome: string; email: string } | null }) {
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
    return token === "" ? <Incompleto /> : <p role="status">Controllo l&apos;invito…</p>;
  }
  if (!lettura.ruolo) {
    return <NonValido testo={lettura.errore ?? fraseErrore({ message: "invito_non_valido" })} />;
  }

  const nascosti = { token };
  const testata = (
    <>
      <Palco titolo="Ti hanno invitato su Agenda visiva" />
      <p>
        {PRESENTAZIONE[lettura.ruolo]}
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
      {google && (
        <>
          <ConGoogle modo="invito" token={token} />
          <p className="oppure">oppure con email e password</p>
        </>
      )}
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
          <CampoPassword nome="ripeti" titolo="Ripeti la password" nuova />
        </Modulo>
      )}
    </>
  );
}

function Incompleto() {
  return (
    <>
      <h1>Il link non è completo</h1>
      <p>Torna al messaggio che hai ricevuto, per esempio su WhatsApp, e tocca di nuovo il link di invito.</p>
      <p>Se hai già un account, entra da qui.</p>
      <a className="pulsante principale" href="/entra">Entra</a>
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
