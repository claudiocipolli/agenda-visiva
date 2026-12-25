import Link from "next/link";
import type { ReactNode } from "react";
import { Marchio } from "./marchio";

export function Testata() {
  return (
    <header className="testata">
      <div>
        <Link className="marchio" href="/"><Marchio />Agenda visiva</Link>
        <Link href="/account">Il mio account</Link>
      </div>
    </header>
  );
}

/** La testata dentro le pagine di un bambino: indietro, il suo nome e, a destra, i comandi della pagina. */
export function TestataBambino({ sigla, titolo = false, children }: {
  sigla: string;
  /** Il nome è il titolo della pagina. */
  titolo?: boolean;
  children?: ReactNode;
}) {
  const Nome = titolo ? "h1" : "strong";
  return (
    <header className="testata bambino">
      <div>
        <Link className="freccia" href="/" aria-label="Tutti i bambini">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
        <Nome>{sigla}</Nome>
        {children}
      </div>
    </header>
  );
}

const DISEGNI = {
  calendario: "M4 6.500h16v13.500H4zM4 11h16M8.500 3.500v5M15.500 3.500v5",
  immagini: "M4 4.500h16v15H4zM4 16l4.500-4.500 4 4 2.500-2.500 5 5M15.500 9v.1",
  persone: "M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-4 2.500-6 6.500-6s6.500 2 6.500 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2.300.7 3.500 2.500 3.500 5.500",
};

/** Le tre parti di un bambino, sempre a portata di pollice. */
export function BarraBambino({ id, attiva, mancanti }: {
  id: string;
  attiva: keyof typeof DISEGNI;
  /** Quante parole non hanno ancora un'immagine. */
  mancanti: number;
}) {
  const voci = [
    ["calendario", "Calendario", ""], ["immagini", "Immagini", "/immagini"], ["persone", "Persone", "/persone"],
  ] as const;
  return (
    <nav className="barra" aria-label="Parti dell'agenda">
      {voci.map(([chiave, nome, percorso]) => (
        <Link
          key={chiave} href={`/bambini/${id}${percorso}`} aria-current={chiave === attiva ? "page" : undefined}
          aria-label={chiave === "immagini" && mancanti > 0 ? `Immagini, ${mancanti} da scegliere` : undefined}
        >
          <span className="segno">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={DISEGNI[chiave]} /></svg>
            {chiave === "immagini" && mancanti > 0 && (
              <b>{mancanti > 99 ? "99+" : mancanti}</b>
            )}
          </span>
          {nome}
        </Link>
      ))}
    </nav>
  );
}
