"use client";

import { CampoPassword } from "@/componenti/campi";
import { Modulo } from "@/componenti/modulo";
import { useToken } from "@/componenti/usa-token";
import { reimpostaPassword } from "@/lib/azioni-accesso";

export function Reimposta() {
  const token = useToken();
  if (token === "") {
    return (
      <>
        <h1>Il link non è completo</h1>
        <p>Aprilo di nuovo dal messaggio che hai ricevuto, oppure chiedine uno nuovo a chi amministra l&apos;app.</p>
      </>
    );
  }
  return (
    <>
      <h1>Scegli una nuova password</h1>
      <Modulo
        azione={reimpostaPassword} nascosti={{ token: token ?? "" }} pulsante="Salva la password" attesa="Salvo…" svuota
        seguito={<a className="pulsante principale" href="/entra">Entra</a>}
      >
        <CampoPassword titolo="Nuova password" nuova />
      </Modulo>
    </>
  );
}
