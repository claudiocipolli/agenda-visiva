import { CATEGORIE, NOME_CATEGORIA, type Categoria } from "@/lib/immagini";

const ESEMPIO: Record<Categoria, string> = { cosa: "nuoto, cena", dove: "scuola, parco", chi: "mamma, Anna" };

export function CampiVoce({ parola, categoria }: { parola?: string; categoria: Categoria }) {
  return (
    <>
      <fieldset className="scelta tre">
        <legend>Che tipo di parola è?</legend>
        {CATEGORIE.map((c) => (
          <label key={c} className={c}>
            <input type="radio" name="categoria" value={c} defaultChecked={c === categoria} />
            <span>{NOME_CATEGORIA[c]}<small>{ESEMPIO[c]}</small></span>
          </label>
        ))}
      </fieldset>
      <label className="campo">
        Parola
        <input name="parola" type="text" maxLength={60} autoComplete="off" defaultValue={parola} required />
      </label>
    </>
  );
}
