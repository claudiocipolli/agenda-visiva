"use client";

import { useId } from "react";
import { aggiungiParole, giornoDellaCopia, type Bozza, type Quando } from "@/lib/bozza";
import { dataEstesa, eData, eOra, GIORNI, giornoSettimana, minuti, numeroGiorno, oraDaMinuti } from "@/lib/calendario";
import { CATEGORIE, NOME_CATEGORIA, type Categoria, type Voce } from "@/lib/immagini";

/** Parole pronte da toccare finché il bambino non ha le sue. */
const COMUNI: Record<Categoria, string[]> = {
  cosa: ["Colazione", "Scuola", "Pranzo", "Compiti", "Merenda", "Giocare", "Logopedia", "Doccia", "Cena", "Nanna"],
  dove: ["Casa", "Scuola", "Parco", "Palestra", "Piscina"],
  chi: ["Mamma", "Papà", "Nonna", "Nonno", "Maestra", "Amici"],
};
const ESEMPIO: Record<Categoria, string> = { cosa: "Per esempio: calcio", dove: "Per esempio: parco", chi: "Per esempio: papà" };
const QUANDO: [Quando, string][] = [
  ["ora", "A un'ora"], ["mattina", "Mattina"], ["pomeriggio", "Pomeriggio"], ["sera", "Sera"], ["libero", "Non so"],
];

function CampoParole({ categoria, scelte, scritta, vocabolario, cambia }: {
  categoria: Categoria;
  scelte: string[];
  scritta: string;
  vocabolario: Voce[];
  cambia: (scelte: string[], scritta: string) => void;
}) {
  const id = useId();
  const uguale = (a: string) => (b: string) => a.toLowerCase() === b.toLowerCase();
  const sue = vocabolario.filter((v) => v.categoria === categoria);
  const cercata = scritta.trim().toLowerCase();
  const proposte = [...sue.map((v) => v.parola), ...COMUNI[categoria].filter((p) => !sue.some((v) => uguale(p)(v.parola)))]
    .filter((p) => !scelte.some(uguale(p)) && p.toLowerCase().includes(cercata)).slice(0, 14);
  const immagine = (parola: string) => sue.find((v) => uguale(parola)(v.parola))?.immagine;
  const figura = (parola: string) => {
    const i = immagine(parola);
    // eslint-disable-next-line @next/next/no-img-element
    return i && <img className={i.tipo} src={i.src} alt="" loading="lazy" />;
  };

  return (
    <div className={`parole ${categoria}`} role="group" aria-labelledby={id}>
      <label id={id} htmlFor={`${id}-testo`}>
        {NOME_CATEGORIA[categoria]}{categoria !== "cosa" && <small> facoltativo</small>}
      </label>
      {scelte.length > 0 && (
        <ul className="elenco">
          {scelte.map((p) => (
            <li key={p}>
              {figura(p)}{p}
              <button type="button" aria-label={`Togli ${p}`} onClick={() => cambia(scelte.filter((s) => s !== p), scritta)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" /></svg>
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        id={`${id}-testo`} type="text" value={scritta} maxLength={200} autoComplete="off" enterKeyHint="done"
        placeholder={scelte.length > 0 ? "Aggiungi un'altra parola" : ESEMPIO[categoria]}
        onChange={(e) => {
          const testo = e.target.value;
          if (testo.includes(",")) cambia(aggiungiParole(scelte, testo), "");
          else cambia(scelte, testo);
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          if (scritta.trim()) cambia(aggiungiParole(scelte, scritta), "");
        }}
      />
      {proposte.length > 0 && (
        <div className="proposte">
          {proposte.map((p) => (
            <button key={p} type="button" onClick={() => cambia(aggiungiParole(scelte, p), "")}>{figura(p)}{p}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/** I campi di un'attività: che cosa, quando, dove, con chi, ripetizione. */
export function CampiAttivita({ bozza: b, cambia, vocabolario, copie = false, serie = false, ripetibile = true }: {
  bozza: Bozza;
  cambia: (bozza: Bozza) => void;
  vocabolario: Voce[];
  /** Permette di creare la stessa attività anche in altri giorni. */
  copie?: boolean;
  /** Si sta cambiando un'intera serie: la data è quella da cui comincia. */
  serie?: boolean;
  ripetibile?: boolean;
}) {
  const gruppo = useId();
  const parole = (categoria: Categoria) => (
    <CampoParole
      key={categoria} categoria={categoria} vocabolario={vocabolario}
      scelte={b.parole[categoria]} scritta={b.scritte[categoria]}
      cambia={(scelte, scritta) => cambia({
        ...b, parole: { ...b.parole, [categoria]: scelte }, scritte: { ...b.scritte, [categoria]: scritta },
      })}
    />
  );
  // Spostando l'inizio la durata resta la stessa.
  function cambiaInizio(inizio: string) {
    const fine = eOra(b.inizio) && eOra(b.fine) && eOra(inizio) ? minuti(inizio) + minuti(b.fine) - minuti(b.inizio) : null;
    cambia({ ...b, inizio, fine: fine === null ? b.fine : fine < 24 * 60 ? oraDaMinuti(fine) : "" });
  }
  const suo = eData(b.data) ? giornoSettimana(b.data) : null;

  return (
    <>
      {parole("cosa")}

      <fieldset className="quando">
        <legend>Quando</legend>
        <label className="campo">
          {serie ? "A partire da" : "Giorno"}
          <input type="date" value={b.data} min="2020-01-01" max="2099-12-31" onChange={(e) => cambia({ ...b, data: e.target.value })} />
          {suo !== null && <small>{b.ripeti ? `Ogni ${GIORNI[suo]}` : dataEstesa(b.data)}</small>}
        </label>
        <div className="scelte" role="radiogroup" aria-label="Momento della giornata">
          {QUANDO.map(([valore, nome]) => (
            <label key={valore}>
              <input type="radio" name={`${gruppo}-quando`} checked={b.quando === valore} onChange={() => cambia({ ...b, quando: valore })} />
              {nome}
            </label>
          ))}
        </div>
        {b.quando === "ora" && (
          <div className="orari">
            <label className="campo">Dalle<input type="time" value={b.inizio} onChange={(e) => cambiaInizio(e.target.value)} /></label>
            <label className="campo">
              Alle <small>facoltativo</small>
              <input type="time" value={b.fine} onChange={(e) => cambia({ ...b, fine: e.target.value })} />
            </label>
          </div>
        )}
      </fieldset>

      {(ripetibile || copie) && (
        <fieldset className="quando">
          <legend className="nascosto">Ripetizione</legend>
          {ripetibile && (
            <label className="interruttore">
              <input type="checkbox" role="switch" checked={b.ripeti} onChange={(e) => cambia({ ...b, ripeti: e.target.checked })} />
              Ripeti ogni settimana
            </label>
          )}
          {ripetibile && b.ripeti && (
            <label className="campo">
              Fino al <small>facoltativo: vuoto vuol dire sempre</small>
              <input type="date" value={b.finoAl} min={b.data} max="2099-12-31" onChange={(e) => cambia({ ...b, finoAl: e.target.value })} />
            </label>
          )}
          {copie && suo !== null && (
            <div role="group" aria-label="Anche in altri giorni">
              <p className="etichetta">Anche in altri giorni?</p>
              <div className="copie">
                {GIORNI.map((nome, i) => {
                  const g = giornoDellaCopia(b.data, i);
                  return (
                    <label key={nome}>
                      <input
                        type="checkbox" aria-label={dataEstesa(g)} disabled={i === suo} checked={i === suo || b.altri.includes(i)}
                        onChange={(e) => cambia({ ...b, altri: e.target.checked ? [...b.altri, i] : b.altri.filter((a) => a !== i) })}
                      />
                      {nome.slice(0, 3)}<b>{numeroGiorno(g)}</b>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </fieldset>
      )}

      {CATEGORIE.slice(1).map(parole)}
    </>
  );
}
