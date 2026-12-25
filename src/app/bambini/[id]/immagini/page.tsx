import type { Metadata } from "next";
import Link from "next/link";
import { Carta } from "@/componenti/carta";
import { Modulo } from "@/componenti/modulo";
import { Testata } from "@/componenti/testata";
import { cambiaSceltaAutomatica } from "@/lib/azioni-immagini";
import { richiediBambino } from "@/lib/bambino";
import { CATEGORIE, eCategoria, NOME_CATEGORIA, type Categoria } from "@/lib/immagini";
import { leggiVocabolario } from "@/lib/vocabolario";

export const metadata: Metadata = { title: "Immagini" };

const VUOTO: Record<Categoria, string> = {
  cosa: "Aggiungi le cose che fa, per esempio “colazione”, “nuoto” o “compiti”.",
  dove: "Aggiungi i luoghi, per esempio “scuola”, “casa” o “piscina”.",
  chi: "Aggiungi le persone, per esempio “mamma”. Con una foto si riconoscono meglio.",
};

export default async function Immagini({ params, searchParams }: PageProps<"/bambini/[id]/immagini">) {
  const { id, sigla, terapista, automatici } = await richiediBambino((await params).id);
  const { categoria: chiesta, salvata } = await searchParams;
  const categoria = eCategoria(chiesta) ? chiesta : "cosa";
  const voci = await leggiVocabolario(id);
  const visibili = voci.filter((v) => v.categoria === categoria);

  return (
    <>
      <Testata />
      <main>
        <Link className="indietro" href={`/bambini/${id}`}>Torna a {sigla}</Link>
        <h1>Le immagini di {sigla}</h1>
        <nav className="schede" aria-label="Tipo di immagini">
          {CATEGORIE.map((c) => (
            <Link key={c} className={c} href={`/bambini/${id}/immagini?categoria=${c}`} aria-current={c === categoria ? "page" : undefined} replace>
              {NOME_CATEGORIA[c]}
              <small>{voci.filter((v) => v.categoria === c).length}</small>
            </Link>
          ))}
        </nav>
        {visibili.length > 0 ? (
          <ul className="elenco carte">
            {visibili.map((v) => (
              <li key={v.id} id={`v-${v.id}`} className={v.id === salvata ? "salvata" : undefined}>
                <Link href={`/bambini/${id}/immagini/${v.id}`}>
                  <Carta voce={v} decorativa />
                  <strong>{v.parola}</strong>
                  {!v.immagine && <span className="tenue">Manca l&apos;immagine</span>}
                </Link>
              </li>
            ))}
          </ul>
        ) : <p>{VUOTO[categoria]}</p>}
        <Link className="pulsante principale" href={`/bambini/${id}/immagini/nuova?categoria=${categoria}`}>Aggiungi una parola</Link>

        {terapista && (
          <section className="sezione">
            <h2>Simboli proposti dall&apos;app</h2>
            <p>
              {automatici
                ? `Per ogni parola nuova l'app propone un simbolo. Se ${sigla} ne conosce solo alcuni, puoi disattivare le proposte e sceglierli sempre a mano.`
                : "Le proposte sono disattivate: ogni immagine si sceglie a mano."}
            </p>
            <Modulo
              azione={cambiaSceltaAutomatica} nascosti={{ bambino: id, attiva: automatici ? "no" : "si" }}
              pulsante={automatici ? "Disattiva le proposte" : "Attiva le proposte"} attesa="Salvo…" classe=""
            />
          </section>
        )}
        <Crediti />
      </main>
    </>
  );
}

function Crediti() {
  return (
    <p className="crediti">
      Pittogrammi: Sergio Palao. Origine: <a href="https://arasaac.org" rel="noreferrer" target="_blank">ARASAAC (arasaac.org)</a>.
      Licenza: CC BY-NC-SA. Proprietà: Governo di Aragona (Spagna).
    </p>
  );
}
