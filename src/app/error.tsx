"use client";

export default function Errore({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="accesso">
      <h1>La pagina non si è caricata</h1>
      <p>Controlla la connessione e riprova. Se succede ancora, avvisa chi amministra l&apos;app.</p>
      <button className="principale" onClick={() => retry()}>Riprova</button>
    </main>
  );
}
