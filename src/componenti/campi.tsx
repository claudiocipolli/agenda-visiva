import { PASSWORD_MINIMA } from "@/lib/regole";

export function CampoEmail() {
  return (
    <label className="campo">
      Email
      <input name="email" type="email" autoComplete="username" autoCapitalize="none" required />
    </label>
  );
}

export function CampoPassword({ nome = "password", titolo = "Password", nuova = false }: {
  nome?: string; titolo?: string; nuova?: boolean;
}) {
  return (
    <label className="campo">
      {titolo}
      {nuova && <small>Almeno {PASSWORD_MINIMA} caratteri. Tre parole a caso vanno benissimo.</small>}
      <input
        name={nome} type="password" required
        autoComplete={nuova ? "new-password" : "current-password"}
        minLength={nuova ? PASSWORD_MINIMA : undefined}
      />
    </label>
  );
}

export function CampoSigla({ valore }: { valore?: string }) {
  return (
    <label className="campo">
      Iniziali o soprannome
      <small>Non scrivere il cognome. Per esempio: “Leo” oppure “M. R.”</small>
      <input name="sigla" type="text" maxLength={30} autoComplete="off" defaultValue={valore} required />
    </label>
  );
}
