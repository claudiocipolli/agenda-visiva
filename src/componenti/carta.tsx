import type { Voce } from "@/lib/immagini";

/** La carta di una voce, come quelle appese al muro: il colore dice se è una cosa, un luogo o una persona. */
export function Carta({ voce, decorativa = false }: { voce: Omit<Voce, "id">; decorativa?: boolean }) {
  const { parola, categoria, immagine } = voce;
  return (
    <span className={`carta ${categoria}`}>
      {immagine ? (
        // Le foto hanno link temporanei e i simboli sono già piccoli: next/image non serve.
        // eslint-disable-next-line @next/next/no-img-element
        <img className={immagine.tipo} src={immagine.src} alt={decorativa ? "" : `Immagine di ${parola}`} loading="lazy" />
      ) : (
        <span className="vuota" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 6v12M6 12h12" /></svg>
        </span>
      )}
    </span>
  );
}
