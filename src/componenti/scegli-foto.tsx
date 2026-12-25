"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { salvaFoto } from "@/lib/azioni-immagini";
import { LATO_FOTO, PESO_MASSIMO_FOTO, pulisciJpeg } from "@/lib/immagini";
import type { Esito } from "@/lib/regole";
import { Avviso } from "./modulo";

const ZOOM_MASSIMO = 4;
const PASSO = 0.04;

/** Il quadrato scelto: centro (da 0 a 1) e ingrandimento. */
type Ritaglio = { x: number; y: number; zoom: number };
type Misure = { larghezza: number; altezza: number };

const lato = (m: Misure, zoom: number) => Math.min(m.larghezza, m.altezza) / zoom;

function dentro(m: Misure, r: Ritaglio): Ritaglio {
  const zoom = Math.min(ZOOM_MASSIMO, Math.max(1, r.zoom));
  const limita = (v: number, misura: number) => {
    const margine = lato(m, zoom) / 2 / misura;
    return Math.min(1 - margine, Math.max(margine, v));
  };
  return { x: limita(r.x, m.larghezza), y: limita(r.y, m.altezza), zoom };
}

/**
 * Ritaglia e rimpicciolisce sul telefono. Ridisegnando l'immagine si applica l'orientamento e si
 * perdono i metadati; pulisciJpeg toglie anche quelli che Safari aggiunge di suo.
 */
async function prepara(immagine: HTMLImageElement, r: Ritaglio): Promise<Blob | null> {
  const m = { larghezza: immagine.naturalWidth, altezza: immagine.naturalHeight };
  const l = lato(m, r.zoom);
  const tela = document.createElement("canvas");
  tela.width = tela.height = LATO_FOTO;
  const disegno = tela.getContext("2d");
  if (!disegno) return null;
  disegno.fillStyle = "#fff";
  disegno.fillRect(0, 0, LATO_FOTO, LATO_FOTO);
  disegno.imageSmoothingQuality = "high";
  disegno.drawImage(immagine, r.x * m.larghezza - l / 2, r.y * m.altezza - l / 2, l, l, 0, 0, LATO_FOTO, LATO_FOTO);
  for (const qualita of [0.82, 0.6, 0.4]) {
    const blob = await new Promise<Blob | null>((fatto) => tela.toBlob(fatto, "image/jpeg", qualita));
    const pulita = blob && pulisciJpeg(new Uint8Array(await blob.arrayBuffer()));
    if (!pulita) return null;
    if (pulita.length <= PESO_MASSIMO_FOTO) return new Blob([pulita], { type: "image/jpeg" });
  }
  return null;
}

function Ritaglia({ src, onUsa, onAnnulla, inCorso }: {
  src: string; onUsa: (foto: Blob | null) => void; onAnnulla: () => void; inCorso: boolean;
}) {
  const immagine = useRef<HTMLImageElement>(null);
  const [misure, setMisure] = useState<Misure | null>(null);
  const [illeggibile, setIlleggibile] = useState(false);
  const [ritaglio, setRitaglio] = useState<Ritaglio>({ x: 0.5, y: 0.5, zoom: 1 });
  const dita = useRef(new Map<number, { x: number; y: number }>());

  const cambia = (f: (r: Ritaglio) => Ritaglio) => {
    if (misure) setRitaglio((r) => dentro(misure, f(r)));
  };

  function muovi(evento: React.PointerEvent<HTMLDivElement>) {
    const prima = dita.current.get(evento.pointerId);
    if (!prima || !misure) return;
    const adesso = { x: evento.clientX, y: evento.clientY };
    const altro = [...dita.current].find(([id]) => id !== evento.pointerId)?.[1];
    dita.current.set(evento.pointerId, adesso);
    const riquadro = evento.currentTarget.clientWidth;
    const distanza = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
    const ingrandimento = altro ? distanza(adesso, altro) / Math.max(1, distanza(prima, altro)) : 1;
    // Con due dita ognuna sposta per metà: insieme fanno il movimento intero.
    const peso = altro ? 0.5 : 1;
    cambia((r) => {
      const scala = (lato(misure, r.zoom) / riquadro) * peso;
      return {
        x: r.x - ((adesso.x - prima.x) * scala) / misure.larghezza,
        y: r.y - ((adesso.y - prima.y) * scala) / misure.altezza,
        zoom: r.zoom * ingrandimento,
      };
    });
  }

  function tasto(evento: React.KeyboardEvent) {
    const [dx, dy] = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as
      Record<string, [number, number]>)[evento.key] ?? [0, 0];
    if (!dx && !dy) return;
    evento.preventDefault();
    cambia((r) => ({ ...r, x: r.x + (dx * PASSO) / r.zoom, y: r.y + (dy * PASSO) / r.zoom }));
  }

  if (illeggibile) {
    return (
      <>
        <p className="avviso errore" role="alert">
          Questo telefono non riesce ad aprire la foto. Scattane una nuova da qui, oppure scegline un&apos;altra.
        </p>
        <button type="button" onClick={onAnnulla}>Scegli un&apos;altra foto</button>
      </>
    );
  }
  const l = misure && lato(misure, ritaglio.zoom);
  const lascia = (e: React.PointerEvent) => dita.current.delete(e.pointerId);
  return (
    <div className="ritaglia">
      <p id="come-ritagliare">Trascina la foto per centrarla. Resta quello che vedi nel quadrato.</p>
      <div
        className="riquadro" tabIndex={0} role="group" aria-label="Ritaglio della foto: spostala con le frecce" aria-describedby="come-ritagliare"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          dita.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={muovi} onPointerUp={lascia} onPointerCancel={lascia} onKeyDown={tasto}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={immagine} src={src} alt="La foto da ritagliare" draggable={false}
          onLoad={(e) => setMisure({ larghezza: e.currentTarget.naturalWidth, altezza: e.currentTarget.naturalHeight })}
          onError={() => setIlleggibile(true)}
          style={misure && l ? {
            width: `${(misure.larghezza / l) * 100}%`,
            left: `${(0.5 - (ritaglio.x * misure.larghezza) / l) * 100}%`,
            top: `${(0.5 - (ritaglio.y * misure.altezza) / l) * 100}%`,
          } : { visibility: "hidden" }}
        />
      </div>
      <label className="campo">
        Ingrandisci
        <input
          type="range" min={1} max={ZOOM_MASSIMO} step={0.05} value={ritaglio.zoom}
          onChange={(e) => { const zoom = Number(e.target.value); cambia((r) => ({ ...r, zoom })); }}
        />
      </label>
      <div className="pila">
        <button
          type="button" className="principale" disabled={!misure || inCorso}
          onClick={async () => onUsa(await prepara(immagine.current!, ritaglio).catch(() => null))}
        >
          {inCorso ? "Salvo la foto…" : "Usa questa foto"}
        </button>
        <button type="button" disabled={inCorso} onClick={onAnnulla}>Annulla</button>
      </div>
    </div>
  );
}

export function ScegliFoto({ bambino, voce, partenza }: {
  bambino: string;
  voce: string;
  /** L'attività a cui tornare dopo la scelta. */
  partenza?: Record<"attivita" | "giorno", string>;
}) {
  const [esito, invia, inCorso] = useActionState(salvaFoto, {});
  const [src, setSrc] = useState<string | null>(null);
  const [problema, setProblema] = useState<Esito>({});
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);

  function apri(evento: React.ChangeEvent<HTMLInputElement>) {
    const file = evento.target.files?.[0];
    evento.target.value = ""; // Così si può riscegliere la stessa foto.
    if (!file) return;
    setProblema({});
    setSrc(URL.createObjectURL(file));
  }

  function usa(foto: Blob | null) {
    if (!foto) return setProblema({ errore: "Non sono riuscito a preparare la foto. Prova con un'altra." });
    setProblema({});
    const dati = new FormData();
    dati.set("bambino", bambino);
    dati.set("voce", voce);
    for (const [nome, valore] of Object.entries(partenza ?? {})) dati.set(nome, valore);
    dati.set("foto", foto, "foto.jpg");
    startTransition(() => invia(dati));
  }

  return (
    <>
      <Avviso esito={problema.errore ? problema : inCorso ? {} : esito} />
      {src ? (
        <Ritaglia key={src} src={src} inCorso={inCorso} onUsa={usa} onAnnulla={() => { setProblema({}); setSrc(null); }} />
      ) : (
        <div className="fila">
          <label className="pulsante foto">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4Z" /><circle cx="12" cy="13" r="3.500" /></svg>
            Scatta una foto
            <input type="file" accept="image/*" capture="environment" onChange={apri} />
          </label>
          <label className="pulsante foto">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4Z" /><path d="m4 16 5-5 4 4 3-3 4 4" /><circle cx="15.500" cy="8.500" r="1" /></svg>
            Scegli dalla galleria
            <input type="file" accept="image/*" onChange={apri} />
          </label>
        </div>
      )}
    </>
  );
}
