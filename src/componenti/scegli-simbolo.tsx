"use client";

import { startTransition, Suspense, use, useActionState, useState, useTransition } from "react";
import { cerca, scegliSimbolo } from "@/lib/azioni-immagini";
import type { Ricerca } from "@/lib/immagini";
import { Avviso } from "./modulo";

type Scelta = { inCorso: number | null; scegli: (id: number) => void };

function Risultati({ ricerca, inCorso, scegli }: { ricerca: Ricerca } & Scelta) {
  const { simboli, interrotta } = ricerca;
  return (
    <>
      {interrotta && (
        <p className="avviso errore">
          L&apos;archivio dei simboli non risponde. Riprova tra poco, oppure usa una foto.
        </p>
      )}
      {simboli.length > 0 ? (
        <ul className="elenco simboli">
          {simboli.map((s) => (
            <li key={s.id}>
              <button type="button" disabled={inCorso !== null} aria-busy={inCorso === s.id} onClick={() => scegli(s.id)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/simboli/${s.id}`} alt="" loading="lazy" width={300} height={300} />
                <span>{inCorso === s.id ? "Salvo…" : s.nome || "Senza nome"}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : !interrotta && (
        <p>Nessun simbolo trovato. Prova con una parola più semplice, oppure usa una foto.</p>
      )}
    </>
  );
}

function Iniziali({ promessa, ...scelta }: { promessa: Promise<Ricerca> } & Scelta) {
  return <Risultati ricerca={use(promessa)} {...scelta} />;
}

const Attesa = () => <p className="tenue" role="status">Cerco i simboli…</p>;

/** Ricerca nell'archivio ARASAAC. Toccando un simbolo lo si assegna subito alla voce. */
export function ScegliSimbolo({ bambino, voce, partenza, parola, iniziali }: {
  bambino: string;
  voce: string;
  /** L'attività a cui tornare dopo la scelta. */
  partenza?: Record<"attivita" | "giorno", string>;
  /** Già scritta nella casella. */
  parola: string;
  /** I simboli della parola, che arrivano mentre la pagina è già visibile. Null: si aspetta una ricerca. */
  iniziali: Promise<Ricerca> | null;
}) {
  const [esito, invia, salvo] = useActionState(scegliSimbolo, {});
  const [scelto, setScelto] = useState<number | null>(null);
  const [ricerca, setRicerca] = useState<Ricerca | null>(null);
  const [cerco, avvia] = useTransition();
  const scelta: Scelta = {
    inCorso: salvo ? scelto : null,
    scegli(id) {
      setScelto(id);
      const dati = new FormData();
      dati.set("bambino", bambino);
      dati.set("voce", voce);
      for (const [nome, valore] of Object.entries(partenza ?? {})) dati.set(nome, valore);
      dati.set("simbolo", String(id));
      startTransition(() => invia(dati));
    },
  };

  return (
    <>
      <form
        className="cerca" role="search"
        onSubmit={(evento) => {
          evento.preventDefault();
          const cercata = String(new FormData(evento.currentTarget).get("cercata")).trim();
          if (!cercata) return;
          avvia(async () => {
            const trovati = await cerca(bambino, cercata).catch(() => ({ simboli: [], interrotta: true }));
            startTransition(() => setRicerca(trovati));
          });
        }}
      >
        <input name="cercata" type="search" enterKeyHint="search" aria-label="Cerca un simbolo" defaultValue={parola} maxLength={60} autoComplete="off" />
        <button disabled={cerco}>Cerca</button>
      </form>
      <Avviso esito={esito} />
      <div aria-live="polite">
        {cerco ? <Attesa />
          : ricerca ? <Risultati ricerca={ricerca} {...scelta} />
          : iniziali && <Suspense fallback={<Attesa />}><Iniziali promessa={iniziali} {...scelta} /></Suspense>}
      </div>
    </>
  );
}
