import { createHash, randomUUID } from "node:crypto";
import { createServer } from "node:http";

export type Identita = { sub: string; email: string; given_name: string; email_verified?: boolean };

/** Risponde come Google: consenso immediato, poi scambio del codice con controllo PKCE. */
export async function avviaFintoGoogle() {
  const stato = { identita: null as Identita | null, nonceSbagliato: false };
  const codici = new Map<string, { nonce: string; sfida: string; ritorno: string }>();
  const server = createServer(async (richiesta, risposta) => {
    const url = new URL(richiesta.url!, "http://127.0.0.1:3999");
    if (url.pathname === "/consenso") {
      const p = url.searchParams;
      const ritorno = new URL(p.get("redirect_uri")!);
      ritorno.searchParams.set("state", p.get("state")!);
      if (stato.identita) {
        const codice = randomUUID();
        codici.set(codice, { nonce: p.get("nonce")!, sfida: p.get("code_challenge")!, ritorno: p.get("redirect_uri")! });
        ritorno.searchParams.set("code", codice);
      } else {
        ritorno.searchParams.set("error", "access_denied");
      }
      risposta.writeHead(302, { location: ritorno.toString() }).end();
      return;
    }
    let corpo = "";
    for await (const parte of richiesta) corpo += parte;
    const p = new URLSearchParams(corpo);
    const atteso = codici.get(p.get("code") ?? "");
    const sfida = createHash("sha256").update(p.get("code_verifier") ?? "").digest("base64url");
    if (!atteso || atteso.sfida !== sfida || atteso.ritorno !== p.get("redirect_uri") || p.get("client_secret") !== "non-segreto") {
      risposta.writeHead(400).end();
      return;
    }
    codici.delete(p.get("code")!);
    const dati = {
      iss: "https://accounts.google.com", aud: "app-di-prova", exp: Math.floor(Date.now() / 1000) + 3600,
      nonce: stato.nonceSbagliato ? "altro" : atteso.nonce, email_verified: true, ...stato.identita,
    };
    const parte = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");
    risposta.writeHead(200, { "content-type": "application/json" })
      .end(JSON.stringify({ id_token: `${parte({ alg: "none" })}.${parte(dati)}.x` }));
  });
  await new Promise<void>((pronto) => server.listen(3999, "127.0.0.1", pronto));
  return { stato, chiudi: () => new Promise((fatto) => server.close(fatto)) };
}
