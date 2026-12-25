import Link from "next/link";

export default function NonTrovata() {
  return (
    <main className="accesso">
      <h1>Questa pagina non c&apos;è</h1>
      <p>Il link può essere sbagliato, oppure non sei più collegato a questo bambino. In quel caso chiedi al terapista un nuovo invito.</p>
      <Link className="pulsante principale" href="/">Vai ai bambini</Link>
    </main>
  );
}
