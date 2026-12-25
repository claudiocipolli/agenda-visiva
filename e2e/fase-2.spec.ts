import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { creaPersona, PASSWORD, valore, type Persona } from "../tests/supabase-locale";
import { sql } from "../tests/sql";
import { avviaFintoArasaac } from "./finto-arasaac";

const cartella = process.env.SCHERMATE;
async function schermata(page: Page, nome: string) {
  if (!cartella) return;
  mkdirSync(cartella, { recursive: true });
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${cartella}/${nome}.png`, fullPage: true, animations: "disabled" });
}

async function entra(page: Page, chi: Persona) {
  await page.goto("/entra");
  await page.getByLabel("Email").fill(chi.email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Entra", exact: true }).click();
  await expect(page).toHaveURL("/");
}

async function conBambino(nome: string, sigla: string) {
  const persona = await creaPersona(nome);
  sql(`update public.profiles set ruolo_base = 'terapista' where id = '${persona.id}'`);
  const bambino = valore(await persona.api.rpc("crea_bambino", { p_sigla: sigla }));
  return { persona, bambino };
}

/** Come una foto del telefono: orizzontale nel file, da girare a destra, con la posizione GPS. */
async function fotoDelTelefono(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const tela = document.createElement("canvas");
    tela.width = 1200;
    tela.height = 900;
    const d = tela.getContext("2d")!;
    d.fillStyle = "#f00";
    d.fillRect(0, 0, 600, 900);
    d.fillStyle = "#00f";
    d.fillRect(600, 0, 600, 900);
    return tela.toDataURL("image/jpeg", 0.9).split(",")[1];
  });
  const exif = Buffer.from([
    ...Buffer.from("Exif\0\0MM"), 0, 0x2a, 0, 0, 0, 8,
    0, 2, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0x88, 0x25, 0, 4, 0, 0, 0, 1, 0, 0, 0, 38, 0, 0, 0, 0,
    0, 1, 0, 1, 0, 2, 0, 0, 0, 2, 0x4e, 0, 0, 0, 0, 0, 0, 0,
  ]);
  const jpeg = Buffer.from(base64, "base64");
  const lunghezza = Buffer.from([(exif.length + 2) >> 8, (exif.length + 2) & 255]);
  return Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xe1]), lunghezza, exif, jpeg.subarray(2)]);
}

const arasaac = { finto: null as unknown as Awaited<ReturnType<typeof avviaFintoArasaac>> };
test.beforeAll(async () => { arasaac.finto = await avviaFintoArasaac(); });
test.afterAll(async () => { await arasaac.finto.chiudi(); });
test.beforeEach(() => { arasaac.finto.stato.spento = false; arasaac.finto.stato.cercate = []; });

async function aggiungi(page: Page, bambino: string, categoria: string, parola: string) {
  await page.goto(`/bambini/${bambino}/immagini/nuova?categoria=${categoria}`);
  await page.getByLabel("Parola").fill(parola);
  await page.getByRole("button", { name: "Continua" }).click();
  await expect(page.getByRole("heading", { name: parola, level: 1 })).toBeVisible();
}

test("simboli: proposta, precedenza del dizionario, ricerca, interruzione", async ({ page }) => {
  test.setTimeout(90_000);
  const { stato } = arasaac.finto;
  const { persona, bambino } = await conBambino("Anna", "Leo");
  await entra(page, persona);
  await page.getByRole("link", { name: /Leo/ }).click();
  await page.getByRole("link", { name: /Le immagini di Leo/ }).click();
  await schermata(page, "immagini-vuote");
  await page.getByRole("link", { name: "Aggiungi una parola" }).click();
  await schermata(page, "nuova-parola");

  // "calcio" usa il simbolo scelto a mano, non il minerale.
  await page.getByLabel("Parola").fill("Calcio");
  await page.getByRole("button", { name: "Continua" }).click();
  await expect(page.getByRole("img", { name: "Immagine di Calcio" })).toHaveAttribute("src", "/simboli/16743");
  await expect(page.locator(".simboli li")).toHaveCount(2);
  await expect(page.locator(".simboli img").first()).toHaveAttribute("src", "/simboli/16743");
  await schermata(page, "voce");
  await page.getByRole("link", { name: "Sì, va bene" }).click();
  await expect(page.getByRole("link", { name: "Calcio" })).toBeVisible();

  // Una parola nuova viene cercata dal vivo; i risultati violenti non compaiono.
  await aggiungi(page, bambino, "cosa", "Trampolino");
  await expect(page.getByRole("img", { name: "Immagine di Trampolino" })).toHaveAttribute("src", "/simboli/502");
  await expect(page.getByRole("button", { name: "arma" })).toHaveCount(0);
  await page.getByRole("button", { name: "tuffo" }).click();
  await expect(page).toHaveURL(/categoria=cosa/);
  await expect(page.getByRole("link", { name: "Trampolino" }).locator("img")).toHaveAttribute("src", "/simboli/503");
  expect(sql(`select count(*) from public.images where child_id = '${bambino}'`)).toBe("2");
  expect(sql(`select scelta_manuale from public.vocabulary where child_id = '${bambino}' and parola = 'Trampolino'`)).toBe("t");

  // La stessa parola non si può aggiungere due volte.
  await page.goto(`/bambini/${bambino}/immagini/nuova`);
  await page.getByLabel("Parola").fill("calcio");
  await page.getByRole("button", { name: "Continua" }).click();
  await expect(page.getByText("Questa parola c'è già")).toBeVisible();

  // Nessun risultato è un caso normale. Il nome del bambino e quelli di persona non partono mai.
  stato.cercate = [];
  await aggiungi(page, bambino, "cosa", "Zufolo di Leo");
  await expect(page.getByText("Nessun simbolo trovato")).toBeVisible();
  await expect(page.getByText("Scegli una foto o un simbolo.")).toBeVisible();
  await aggiungi(page, bambino, "chi", "Marta");
  await expect(page.getByText("Per una persona l'ideale è una foto.")).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveValue("");
  expect(stato.cercate.length).toBeGreaterThan(0);
  expect(stato.cercate.join(" ")).not.toMatch(/leo|marta/i);

  expect((await page.request.get("/simboli/4695")).status()).toBe(200);
  // ARASAAC interrotto: la parola si salva lo stesso, i simboli già visti restano.
  stato.spento = true;
  await aggiungi(page, bambino, "cosa", "Aquilone");
  await expect(page.getByText("L'archivio dei simboli non risponde")).toBeVisible();
  expect((await page.request.get("/simboli/503")).status()).toBe(200);
  expect((await page.request.get("/simboli/999")).status()).toBe(502);
  stato.spento = false;
  await page.getByRole("searchbox").fill("trampolino");
  await page.getByRole("button", { name: "Cerca" }).click();
  await page.getByRole("button", { name: "trampolino" }).click();
  await expect(page.getByRole("link", { name: "Aquilone" }).locator("img")).toHaveAttribute("src", "/simboli/502");

  // Con le proposte disattivate l'immagine si sceglie solo a mano.
  await page.getByRole("button", { name: "Disattiva le proposte" }).click();
  await expect(page.getByRole("button", { name: "Attiva le proposte" })).toBeVisible();
  await aggiungi(page, bambino, "dove", "Scuola");
  await expect(page.getByText("Scegli una foto o un simbolo.")).toBeVisible();
  await expect(page.getByRole("img", { name: "Immagine di Scuola" })).toHaveCount(0);

  await page.context().clearCookies();
  expect((await page.request.get("/simboli/503", { maxRedirects: 0 })).status()).toBe(307);
});

test("foto: scatto, ritaglio, privacy, sostituzione, dati ed eliminazione", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const { persona, bambino } = await conBambino("Bianca", "Mia");
  await entra(page, persona);
  await aggiungi(page, bambino, "chi", "Marta");
  const paginaVoce = page.url();
  const foto = await fotoDelTelefono(page);

  // Un file che il telefono non sa aprire riceve una spiegazione.
  const scatta = page.getByLabel("Scatta una foto");
  await expect(scatta).toHaveAttribute("capture", "environment");
  await scatta.setInputFiles({ name: "x.heic", mimeType: "image/heic", buffer: Buffer.from("non è una foto") });
  await expect(page.getByText("non riesce ad aprire la foto")).toBeVisible();
  await page.getByRole("button", { name: "Scegli un'altra foto" }).click();

  await scatta.setInputFiles({ name: "IMG_1.jpg", mimeType: "image/jpeg", buffer: foto });
  const riquadro = page.getByRole("group", { name: /Ritaglio/ });
  await expect(page.getByRole("button", { name: "Usa questa foto" })).toBeEnabled();
  await schermata(page, "ritaglio");
  const immagine = riquadro.locator("img");
  const dove = () => immagine.evaluate((i: HTMLElement) => [i.style.left, i.style.top]);
  const centrata = await dove();
  const r = (await riquadro.boundingBox())!;
  await page.mouse.move(r.x + 150, r.y + 150);
  await page.mouse.down();
  await page.mouse.move(r.x + 150, r.y + 100);
  await page.mouse.up();
  const spostata = await dove();
  expect(spostata[0]).toBe(centrata[0]); // La foto verticale non si muove di lato: non resta bordo vuoto.
  expect(spostata[1]).not.toBe(centrata[1]);
  await page.getByRole("slider", { name: "Ingrandisci" }).fill("1");
  await riquadro.focus();
  for (let i = 0; i < 12; i++) await page.keyboard.press("ArrowUp"); // In cima: due terzi rossi, un terzo blu.
  await page.getByRole("button", { name: "Usa questa foto" }).click();
  await expect(page).toHaveURL(/categoria=chi/);
  const carta = page.getByRole("link", { name: "Marta" }).locator("img");
  await expect(carta).toHaveAttribute("src", /token=/);
  await expect.poll(() => carta.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(800);

  // Nell'archivio: quadrata, girata nel verso giusto, senza posizione.
  const percorso = sql(`select percorso_foto from public.images where child_id = '${bambino}'`);
  const salvata = Buffer.from(await valore(await persona.api.storage.from("foto").download(percorso)).arrayBuffer());
  expect(salvata.includes("Exif")).toBe(false);
  expect(salvata.length).toBeLessThan(900_000);
  const colori = await page.evaluate(async (base64) => {
    const i = new Image();
    i.src = `data:image/jpeg;base64,${base64}`;
    await i.decode();
    const tela = document.createElement("canvas");
    tela.width = tela.height = 800;
    const d = tela.getContext("2d")!;
    d.drawImage(i, 0, 0);
    return [i.naturalWidth, i.naturalHeight, ...[20, 500, 780].map((y) => {
      const [rosso, , blu] = d.getImageData(400, y, 1, 1).data;
      return rosso > blu ? "rosso" : "blu";
    })];
  }, salvata.toString("base64"));
  expect(colori).toEqual([800, 800, "rosso", "rosso", "blu"]);

  // Chi non è collegato non apre né la pagina né la foto.
  const estraneo = await conBambino("Ciro", "Tea");
  const altra = await (await browser.newContext()).newPage();
  await entra(altra, estraneo.persona);
  await altra.goto(paginaVoce);
  await expect(altra.getByRole("heading", { name: "Questa pagina non c'è" })).toBeVisible();

  // I dati scaricati comprendono la foto.
  const zip = unzipSync(await (await page.request.get(`/bambini/${bambino}/dati`)).body());
  expect(JSON.parse(strFromU8(zip["dati.json"])).vocabolario[0].parola).toBe("Marta");
  expect(Buffer.from(zip[`foto/${percorso.split("/")[1]}`]).equals(salvata)).toBe(true);

  // Cambiando foto la vecchia sparisce dall'archivio; togliendo la parola sparisce tutto.
  await page.goto(paginaVoce);
  await page.getByLabel("Scegli dalla galleria").setInputFiles({ name: "IMG_2.jpg", mimeType: "image/jpeg", buffer: foto });
  await page.getByRole("button", { name: "Usa questa foto" }).click();
  await expect(page).toHaveURL(/categoria=chi/);
  const file = () => sql(`select string_agg(name, ',') from storage.objects where name like '${bambino}/%'`);
  expect(file()).not.toBe("");
  expect(file()).not.toContain(percorso);
  expect(file()).not.toContain(",");
  await page.goto(paginaVoce);
  await page.locator("summary").click();
  await page.getByRole("button", { name: "Togli Marta" }).click();
  await expect(page.getByText("Aggiungi le persone")).toBeVisible();
  expect(file()).toBe("");
  expect(sql(`select count(*) from public.images where child_id = '${bambino}'`)).toBe("0");
});
