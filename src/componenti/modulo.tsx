"use client";

import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import type { Esito } from "@/lib/regole";
import { LinkDaInviare } from "./link-da-inviare";

type Azione = (stato: Esito, dati: FormData) => Promise<Esito>;

export function Avviso({ esito }: { esito: Esito }) {
  return (
    <div aria-live="polite">
      {esito.errore && <p className="avviso errore">{esito.errore}</p>}
      {esito.fatto && <p className="avviso fatto">{esito.fatto}</p>}
    </div>
  );
}

/** Un modulo con il suo pulsante, il messaggio di esito e l'eventuale link da inviare. */
export function Modulo({
  azione, nascosti = {}, pulsante, attesa, classe = "principale", etichetta, conferma, messaggioLink, seguito, svuota, children,
}: {
  azione: Azione;
  nascosti?: Record<string, string>;
  pulsante: string;
  attesa: string;
  classe?: string;
  /** Nome completo del pulsante per chi usa un lettore di schermo. */
  etichetta?: string;
  /** Se presente, il primo tocco mostra questa domanda al posto di agire. */
  conferma?: string;
  messaggioLink?: string;
  /** Mostrato al posto del pulsante quando l'operazione è riuscita. */
  seguito?: ReactNode;
  /** Svuota i campi quando l'operazione è riuscita. */
  svuota?: boolean;
  children?: ReactNode;
}) {
  const [esito, invia, inCorso] = useActionState(azione, {});
  const modulo = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (svuota && esito.fatto) modulo.current?.reset();
  }, [svuota, esito]);
  const bottone = (
    <button className={esito.link ? "" : classe} disabled={inCorso} aria-label={inCorso || esito.link ? undefined : etichetta}>
      {inCorso ? attesa : esito.link ? "Crea un altro link" : pulsante}
    </button>
  );
  return (
    <form
      ref={modulo}
      // Con "action" React svuoterebbe i campi anche dopo un errore.
      onSubmit={(evento) => {
        evento.preventDefault();
        const dati = new FormData(evento.currentTarget);
        startTransition(() => invia(dati));
      }}
    >
      {Object.entries(nascosti).map(([nome, valore]) => (
        <input key={nome} type="hidden" name={nome} value={valore} />
      ))}
      {children}
      <Avviso esito={esito} />
      {esito.link && messaggioLink && <LinkDaInviare link={esito.link} messaggio={messaggioLink} />}
      {esito.fatto && seguito ? seguito : conferma ? (
        <details className="conferma">
          <summary>{pulsante}</summary>
          <p>{conferma}</p>
          {bottone}
        </details>
      ) : bottone}
    </form>
  );
}
