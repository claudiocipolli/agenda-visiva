"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type CSSProperties, type MouseEvent, type TouchEvent } from "react";
import {
  adesso, colore, dataEstesa, dettagli, disponi, durata, eventiDei, GIORNI, giornoSettimana, minuti, nomeMese, numeroGiorno,
  oraDaMinuti, orario, piuGiorni, settimanaDi, titolo, vociPrincipali, type Attivita, type Evento, type Vista,
} from "@/lib/calendario";
import { TestataBambino } from "./testata";

const ORA_PX = 60;
const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function ricordaVista(vista: Vista) {
  document.cookie = `vista=${vista}; path=/; max-age=31536000; samesite=lax`;
}

/** "Gennaio 2026", oppure "Dic 2026 – gen 2027" quando la settimana è a cavallo. */
function periodo(giorni: string[]): string {
  const primo = giorni[0], ultimo = giorni.at(-1)!;
  if (primo.slice(0, 7) === ultimo.slice(0, 7)) return `${maiuscola(nomeMese(primo))} ${primo.slice(0, 4)}`;
  const breve = (g: string) => nomeMese(g).slice(0, 3);
  return `${maiuscola(breve(primo))} – ${breve(ultimo)} ${ultimo.slice(0, 4)}`;
}

function Immagini({ evento, quante }: { evento: Evento; quante: number }) {
  const conImmagine = vociPrincipali(evento).filter((v) => v.immagine).slice(0, quante);
  if (conImmagine.length === 0) return null;
  return (
    <span className="figure">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {conImmagine.map((v) => <img key={v.id} className={v.immagine!.tipo} src={v.immagine!.src} alt="" />)}
    </span>
  );
}

export function Calendario({ bambino, sigla, attivita, giornoIniziale, vistaIniziale, oggi, salvata }: {
  bambino: string;
  sigla: string;
  attivita: Attivita[];
  giornoIniziale: string;
  vistaIniziale: Vista;
  oggi: string;
  /** L'attività appena salvata, da mettere in evidenza. */
  salvata?: string;
}) {
  const router = useRouter();
  const [giorno, setGiorno] = useState(giornoIniziale);
  const [vista, setVista] = useState(vistaIniziale);
  const [ora, setOra] = useState<string | null>(null);
  const [carico, avvia] = useTransition();
  const griglia = useRef<HTMLDivElement>(null);
  const tocco = useRef<{ x: number; y: number } | null>(null);

  const settimana = settimanaDi(giorno);
  const giorni = vista === "giorno" ? [giorno] : settimana;
  const eventi = eventiDei(giorni, attivita);
  const senzaOra = eventi.filter((e) => !e.inizio);
  const pagina = `/bambini/${bambino}`;

  function vai(nuovo: string, nuovaVista = vista) {
    setGiorno(nuovo);
    if (nuovaVista !== vista) {
      setVista(nuovaVista);
      ricordaVista(nuovaVista);
    }
    const indirizzo = `${pagina}?g=${nuovo}`;
    // Nella stessa settimana i dati ci sono già. Nelle altre si vedono subito quelli caricati, poi si aggiornano.
    if (settimana.includes(nuovo)) window.history.replaceState(null, "", indirizzo);
    else avvia(() => router.replace(indirizzo, { scroll: false }));
  }
  const passo = vista === "giorno" ? 1 : 7;

  useEffect(() => {
    const segna = () => setOra(adesso().ora);
    const primo = setTimeout(segna);
    const ogniMinuto = setInterval(segna, 60_000);
    // Tornando all'app si vedono le modifiche fatte nel frattempo dagli altri.
    const torna = () => { if (document.visibilityState === "visible") { segna(); router.refresh(); } };
    document.addEventListener("visibilitychange", torna);
    return () => {
      clearTimeout(primo);
      clearInterval(ogniMinuto);
      document.removeEventListener("visibilitychange", torna);
    };
  }, [router]);

  // Dopo il salvataggio i simboli arrivano da soli: si ricarica un paio di volte per mostrarli.
  const attesaSimboli = Boolean(salvata) && attivita.some((a) => a.voci.some((v) => !v.immagine));
  useEffect(() => {
    if (!attesaSimboli) return;
    const tentativi = [1200, 3500, 8000].map((ms) => setTimeout(() => router.refresh(), ms));
    return () => tentativi.forEach(clearTimeout);
  }, [attesaSimboli, router]);

  // All'apertura si va all'ora che interessa: l'attività appena salvata, adesso, oppure la prima della giornata.
  useEffect(() => {
    const visibili = eventiDei(settimanaDi(giornoIniziale), attivita).filter((e) => e.inizio);
    const nuova = visibili.find((e) => e.id === salvata);
    const prime = visibili.map((e) => minuti(e.inizio!));
    const da = nuova ? minuti(nuova.inizio!) - 90
      : giornoIniziale === oggi ? minuti(adesso().ora) - 120
      : Math.min(8 * 60, ...prime) - 30;
    griglia.current?.scrollTo({ top: Math.max(0, da / 60 * ORA_PX) });
    // Solo all'apertura: poi decide chi scorre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function creaQui(evento: MouseEvent<HTMLDivElement>, g: string) {
    if (evento.target !== evento.currentTarget) return;
    const y = evento.clientY - evento.currentTarget.getBoundingClientRect().top;
    const inizio = Math.max(0, Math.min(Math.floor(y / ORA_PX * 2) * 30, 23 * 60));
    router.push(`${pagina}/attivita/nuova?g=${g}&ora=${oraDaMinuti(inizio)}`);
  }

  const gesti = {
    onTouchStart: (e: TouchEvent) => { tocco.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; },
    onTouchEnd: (e: TouchEvent) => {
      if (!tocco.current) return;
      const dx = e.changedTouches[0].clientX - tocco.current.x, dy = e.changedTouches[0].clientY - tocco.current.y;
      tocco.current = null;
      if (Math.abs(dx) > 60 && Math.abs(dy) < 45) vai(piuGiorni(giorno, dx < 0 ? passo : -passo));
    },
  };

  const collegamento = (e: Evento) => ({
    href: `${pagina}/attivita/${e.id}?g=${e.giorno}`,
    "aria-label": [titolo(e), dataEstesa(e.giorno), orario(e), dettagli(e).replaceAll(" · ", ", ")].filter(Boolean).join(", "),
  });

  return (
    <>
      <TestataBambino sigla={sigla} titolo>
        <div className="viste" role="group" aria-label="Vista">
          {(["giorno", "settimana"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={vista === v} onClick={() => vai(giorno, v)}>{maiuscola(v)}</button>
          ))}
        </div>
      </TestataBambino>
      <main className={`calendario ${vista}`} aria-busy={carico}>
        <div className="comandi">
          <h2 aria-live="polite">{periodo(settimana)}</h2>
          {giorno !== oggi && <button type="button" className="oggi" onClick={() => vai(oggi)}>Oggi</button>}
          {[-1, 1].map((verso) => (
            <button
              key={verso} type="button" className="sfoglia" onClick={() => vai(piuGiorni(giorno, verso * passo))}
              aria-label={`${maiuscola(vista)} ${verso < 0 ? "precedente" : "successiv"}${verso < 0 ? "" : vista === "giorno" ? "o" : "a"}`}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={verso < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} /></svg>
            </button>
          ))}
        </div>

        <div className="giorni">
          {settimana.map((g) => (
            <button
              key={g} type="button" onClick={() => vai(g, "giorno")} aria-label={dataEstesa(g)}
              className={g === oggi ? "corrente" : undefined}
              aria-current={g === oggi ? "date" : undefined} aria-pressed={vista === "giorno" && g === giorno}
            >
              <span>{GIORNI[giornoSettimana(g)].slice(0, 3)}</span>
              <b>{numeroGiorno(g)}</b>
            </button>
          ))}
        </div>

        {senzaOra.length > 0 && (
          <div className="senza-ora">
            {giorni.map((g) => (
              <div key={g}>
                {senzaOra.filter((e) => e.giorno === g).map((e) => (
                  <Link key={e.id} {...collegamento(e)} className={`evento tono${colore(e)}${e.id === salvata ? " nuova" : ""}`}>
                    <Immagini evento={e} quante={vista === "giorno" ? 3 : 1} />
                    <span className="testi">
                      <strong>{titolo(e)}</strong>
                      <small>{vista === "giorno" ? [maiuscola(orario(e)), dettagli(e)].filter(Boolean).join(" · ") : e.momento?.slice(0, 4)}</small>
                    </span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        )}

        <div className="griglia" ref={griglia} {...gesti} style={{ "--ora": `${ORA_PX}px` } as CSSProperties}>
          <div className="ore" aria-hidden="true">
            {Array.from({ length: 23 }, (_, i) => <span key={i} style={{ top: (i + 1) * ORA_PX }}>{i + 1}</span>)}
          </div>
          {giorni.map((g) => (
            <div key={g} className={`colonna${g === oggi ? " corrente" : ""}`} data-giorno={g} onClick={(e) => creaQui(e, g)}>
              {disponi(eventi.filter((e) => e.giorno === g)).map(({ evento: e, colonna, colonne }) => {
                const { da, a } = durata(e);
                const alto = Math.max(a - da, 30) / 60 * ORA_PX;
                return (
                  <Link
                    key={e.id} {...collegamento(e)}
                    className={`evento tono${colore(e)}${alto < 50 ? " basso" : ""}${colonne > 1 ? " stretto" : ""}${e.id === salvata ? " nuova" : ""}`}
                    style={{
                      top: da / 60 * ORA_PX, height: alto - 2,
                      left: `${colonna / colonne * 100}%`, width: `calc(${100 / colonne}% - ${vista === "giorno" ? 7 : 2}px)`,
                    }}
                  >
                    {(vista === "giorno" ? alto >= 50 : alto >= 58) && <Immagini evento={e} quante={vista === "giorno" ? 3 : 1} />}
                    <span className="testi">
                      <strong>{titolo(e)}</strong>
                      {vista === "giorno" && <small>{[orario(e), dettagli(e)].filter(Boolean).join(" · ")}</small>}
                    </span>
                  </Link>
                );
              })}
              {g === oggi && ora && <i className="adesso" style={{ top: minuti(ora) / 60 * ORA_PX }} />}
            </div>
          ))}
        </div>

        {eventi.length === 0 && (
          <p className="suggerimento">{vista === "giorno" ? "Giornata libera." : "Settimana libera."} Tocca un orario per aggiungere un&apos;attività.</p>
        )}
        <Link className="piu" href={`${pagina}/attivita/nuova?g=${giorno}`} aria-label="Aggiungi un'attività">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.500v15M4.500 12h15" /></svg>
        </Link>
      </main>
    </>
  );
}
