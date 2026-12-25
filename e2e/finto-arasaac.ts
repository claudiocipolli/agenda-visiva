import { createServer } from "node:http";
import { deflateSync, crc32 } from "node:zlib";

/** Un PNG 300x300 di un solo colore, diverso per ogni simbolo. */
function disegno(id: number) {
  const pezzo = (tipo: string, dati: Buffer) => {
    const corpo = Buffer.concat([Buffer.from(tipo), dati]);
    const lunghezza = Buffer.alloc(4), somma = Buffer.alloc(4);
    lunghezza.writeUInt32BE(dati.length);
    somma.writeUInt32BE(crc32(corpo));
    return Buffer.concat([lunghezza, corpo, somma]);
  };
  const testa = Buffer.alloc(13);
  testa.writeUInt32BE(300, 0);
  testa.writeUInt32BE(300, 4);
  testa.set([8, 2], 8);
  const riga = Buffer.concat([Buffer.from([0]), Buffer.alloc(900, Buffer.from([(id * 37) % 256, (id * 91) % 256, 180]))]);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pezzo("IHDR", testa), pezzo("IDAT", deflateSync(Buffer.concat(Array(300).fill(riga)))), pezzo("IEND", Buffer.alloc(0)),
  ]);
}

const simbolo = (_id: number, keyword: string, altro = {}) => ({ _id, keywords: [{ keyword }], violence: false, sex: false, ...altro });

/** Risponde come ARASAAC: 404 quando non trova nulla. Ricorda le parole ricevute. */
export async function avviaFintoArasaac() {
  const stato = { spento: false, cercate: [] as string[] };
  const archivio: Record<string, object[]> = {
    trampolino: [simbolo(501, "arma", { violence: true }), simbolo(502, "trampolino"), simbolo(503, "tuffo")],
    calcio: [simbolo(601, "calcio (minerale)")],
  };
  const server = createServer((richiesta, risposta) => {
    if (stato.spento) return void risposta.writeHead(503).end();
    const percorso = decodeURIComponent(richiesta.url!);
    const disegnato = percorso.match(/^\/pictograms\/(\d+)\/\1_(300|500)\.png$/);
    // Come nell'archivio vero, a "merenda" manca la misura da 300.
    if (disegnato?.[1] === "4695" && disegnato[2] === "300") return void risposta.writeHead(404).end();
    if (disegnato) return void risposta.writeHead(200, { "content-type": "image/png" }).end(disegno(Number(disegnato[1])));
    const parola = percorso.match(/^\/api\/pictograms\/it\/(?:bestsearch|search)\/([^/]+)$/)?.[1];
    if (parola) stato.cercate.push(parola);
    const trovati = parola && archivio[parola];
    risposta.writeHead(trovati ? 200 : 404, { "content-type": "application/json" }).end(JSON.stringify(trovati ?? []));
  });
  await new Promise<void>((pronto) => server.listen(3998, "127.0.0.1", pronto));
  return { stato, chiudi: () => new Promise((fatto) => { server.closeAllConnections(); server.close(fatto); }) };
}
