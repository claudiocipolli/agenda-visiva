import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { adesso, dataEstesa, lunediDi, piuGiorni } from "../src/lib/calendario";
import { creaPersona, PASSWORD, valore, type Persona } from "../tests/supabase-locale";
import { sql } from "../tests/sql";
import { avviaFintoArasaac } from "./finto-arasaac";

const cartella = process.env.SCHERMATE;
async function schermata(page: Page, nome: string) {
  if (!cartella) return;
  mkdirSync(cartella, { recursive: true });
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${cartella}/${nome}.png`, animations: "disabled" });
}

async function entra(page: Page, chi: Persona) {
  await page.goto("/entra");
  await page.getByLabel("Email").fill(chi.email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Entra", exact: true }).click();
  await expect(page).toHaveURL("/");
}

let arasaac: Awaited<ReturnType<typeof avviaFintoArasaac>>;
test.beforeAll(async () => { arasaac = await avviaFintoArasaac(); });
test.afterAll(async () => { await arasaac.chiudi(); });

// La settimana prossima: nessun giorno è già passato.
const lunedi = piuGiorni(lunediDi(adesso().data), 7);
const martedi = piuGiorni(lunedi, 1), mercoledi = piuGiorni(lunedi, 2);

async function prepara(nome: string) {
  const persona = await creaPersona(nome);
  sql(`update public.profiles set ruolo_base = 'terapista' where id = '${persona.id}'`);
  const bambino = valore(await persona.api.rpc("crea_bambino", { p_sigla: "Leo" }));
  return { persona, pagina: `/bambini/${bambino}`, bambino };
}
const attivita = (page: Page, nome: RegExp) => page.getByRole("main").getByRole("link", { name: nome });

test("calendario: crea con le parole, ripete, salta una data, sceglie dopo le immagini", async ({ page }) => {
  test.setTimeout(90_000);
  const { persona, pagina, bambino } = await prepara("Anna");
  await entra(page, persona);
  await page.getByRole("link", { name: /Leo/ }).click();
  await expect(page.getByText("Settimana libera")).toBeVisible();

  // Tocco su uno spazio vuoto: si apre il modulo con giorno e ora già scritti.
  await page.goto(`${pagina}?g=${lunedi}`);
  const colonna = page.locator(`[data-giorno="${martedi}"]`);
  const largo = (await colonna.boundingBox())!.width;
  await colonna.click({ position: { x: largo / 2, y: 9.75 * 60 } });
  await expect(page.getByLabel(/^Giorno/)).toHaveValue(martedi);
  await expect(page.getByLabel("Dalle")).toHaveValue("09:30");
  await expect(page.getByLabel(/^Alle/)).toHaveValue("10:30");
  await page.getByLabel("Dalle").fill("17:00");
  await expect(page.getByLabel(/^Alle/)).toHaveValue("18:00");
  await page.getByRole("button", { name: "Salva" }).click();
  await expect(page.getByText("Scrivi almeno che cosa si fa")).toBeVisible();

  // Senza toccare immagini. La parola scritta conta anche se non si preme Invio.
  arasaac.stato.cercate = [];
  await page.getByRole("textbox", { name: "Che cosa" }).fill("trampolino");
  await page.getByRole("button", { name: "Parco" }).click();
  await page.getByRole("textbox", { name: /Con chi/ }).fill("Marta");
  await page.getByLabel("Ripeti ogni settimana").check();
  await schermata(page, "modulo");
  await page.getByRole("button", { name: "Salva" }).click();
  const serie = attivita(page, /^Trampolino/);
  await expect(serie).toHaveAccessibleName(`Trampolino, ${dataEstesa(martedi)}, 17:00–18:00, Parco, Marta`);
  // Il simbolo arriva da solo, dopo; il nome della persona non parte mai.
  await expect(serie.locator("img")).toHaveAttribute("src", "/simboli/502", { timeout: 15_000 });
  expect(arasaac.stato.cercate.join(" ")).not.toMatch(/marta/i);
  await expect(page.getByRole("link", { name: "Immagini, 1 da scegliere" })).toBeVisible();
  await schermata(page, "settimana");

  // Settimana dopo: c'è ancora. Si salta solo quella data.
  await page.getByRole("button", { name: "Settimana successiva" }).click();
  const dopo = piuGiorni(martedi, 7);
  await expect(serie).toHaveAccessibleName(new RegExp(dataEstesa(dopo)));
  await serie.click();
  await expect(page.getByLabel(`Solo ${dataEstesa(dopo)}`)).toBeChecked();
  await page.getByText("Salta solo questa data").click();
  await page.getByRole("button", { name: "Sì, salta questa data" }).click();
  await expect(page.getByText("Settimana libera")).toBeVisible();
  await page.getByRole("button", { name: "Settimana successiva" }).click();
  await expect(serie).toBeVisible();

  // Si cambia una sola data, poi si rimette quella saltata.
  await serie.click();
  await page.getByLabel("Dalle").fill("10:00");
  await page.getByRole("button", { name: "Salva" }).click();
  await expect(serie).toHaveAccessibleName(/10:00–11:00/);
  await page.goto(`${pagina}?g=${martedi}`);
  await expect(serie).toHaveAccessibleName(/17:00–18:00/);
  await serie.click();
  await page.getByText("Tutte le settimane").click();
  await expect(page.getByLabel("A partire da")).toHaveValue(martedi);
  await page.getByRole("button", { name: `Rimetti ${dataEstesa(dopo)}` }).click();
  await expect(page).toHaveURL(new RegExp(dopo));
  await expect(serie).toHaveAccessibleName(new RegExp(dataEstesa(dopo)));

  // L'immagine si sceglie dall'attività e poi si torna lì.
  await serie.click();
  await page.getByRole("link", { name: "Cambia l'immagine di Trampolino" }).click();
  await page.getByRole("button", { name: "tuffo" }).click();
  await expect(page).toHaveURL(new RegExp(`/attivita/.*g=${dopo}`));
  await expect(page.getByRole("link", { name: "Cambia l'immagine di Trampolino" }).locator("img")).toHaveAttribute("src", "/simboli/503");

  // Eliminando la serie spariscono tutte le date, anche quella modificata.
  await page.getByText("Tutte le settimane").click();
  await page.getByText("Elimina tutte le date").click();
  await page.getByRole("button", { name: "Sì, elimina" }).click();
  await expect(page.getByText("Settimana libera")).toBeVisible();
  expect(sql(`select count(*) from public.activities where child_id = '${bambino}'`)).toBe("0");
});

test("una frase diventa più attività, dopo la conferma; vista giorno", async ({ page }) => {
  const { persona, pagina, bambino } = await prepara("Bianca");
  await entra(page, persona);
  await page.goto(`${pagina}/attivita/nuova?g=${lunedi}`);
  await page.getByRole("button", { name: "Con una frase" }).click();
  await page.getByLabel(/Scrivi o detta/).fill("mercoledì alle 8 scuola e alle 17 calcio al parco con papà\nmercoledì sera cinema");
  await page.getByRole("button", { name: "Continua" }).click();
  await expect(page.getByText("Ho capito così")).toBeVisible();
  await expect(page.getByText("Calcio · Parco · Papà")).toBeVisible();
  expect(sql(`select count(*) from public.activities where child_id = '${bambino}'`)).toBe("0");
  await page.getByRole("button", { name: "Correggi" }).nth(2).click();
  await page.getByLabel("Dalle").fill("18:00");
  await schermata(page, "frase");
  await page.getByRole("button", { name: "Salva 3 attività" }).click();
  await expect(attivita(page, /^Calcio/)).toHaveAccessibleName(`Calcio, ${dataEstesa(mercoledi)}, 18:00, Parco, Papà`);
  await expect(attivita(page, /^Cinema/)).toHaveAccessibleName(/sera/);

  await page.getByRole("button", { name: dataEstesa(mercoledi) }).click();
  await expect(page.getByRole("button", { name: "Giorno", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(attivita(page, /^Scuola/)).toBeVisible();
  await schermata(page, "giorno");
  await page.getByRole("button", { name: "Giorno successivo" }).click();
  await expect(page.getByText("Giornata libera")).toBeVisible();
  // La vista scelta resta anche la volta dopo.
  await page.goto(`${pagina}?g=${mercoledi}`);
  await expect(page.getByRole("button", { name: "Giorno", exact: true })).toHaveAttribute("aria-pressed", "true");

  // La stessa attività in più giorni.
  await page.goto(`${pagina}/attivita/nuova?g=${lunedi}&ora=16:00`);
  await page.getByRole("textbox", { name: "Che cosa" }).fill("Merenda");
  await page.getByLabel(dataEstesa(mercoledi)).check();
  await page.getByRole("button", { name: "Salva" }).click();
  await expect(page).toHaveURL(/salvata/);
  expect(sql(`select string_agg(a.data::text, ',' order by a.data) from public.activities a join public.activity_items i on i.activity_id = a.id
    join public.vocabulary v on v.id = i.vocabulary_id where v.parola = 'Merenda' and a.child_id = '${bambino}'`)).toBe(`${lunedi},${mercoledi}`);
});

test("due persone sulla stessa attività: la seconda viene avvisata", async ({ page, browser }) => {
  const { persona, pagina, bambino } = await prepara("Carla");
  const padre = await creaPersona("Dino");
  valore(await padre.api.rpc("accetta_invito", {
    p_token: valore(await persona.api.rpc("crea_invito", { p_child: bambino, p_ruolo: "genitore" })) }));
  const [id] = valore(await persona.api.rpc("crea_attivita", { p_child: bambino, p_attivita: [{
    data: martedi, inizio: "17:00", fine: null, momento: null, ripeti: false, fino_al: null, voci: [{ parola: "Judo", categoria: "cosa" }] }] }));
  const altra = await (await browser.newContext()).newPage();
  await entra(page, persona);
  await entra(altra, padre);
  for (const p of [page, altra]) await p.goto(`${pagina}/attivita/${id}?g=${martedi}`);

  await altra.getByLabel("Dalle").fill("18:00");
  await altra.getByRole("button", { name: "Salva" }).click();
  await expect(attivita(altra, /^Judo/)).toHaveAccessibleName(/18:00/);

  await page.getByLabel("Dalle").fill("19:00");
  await page.getByRole("button", { name: "Salva", exact: true }).click();
  await expect(page.getByText("un'altra persona ha cambiato questa attività")).toBeVisible();
  await expect(page.getByLabel("Dalle")).toHaveValue("19:00");
  expect(sql(`select inizio from public.activities where id = '${id}'`)).toBe("18:00:00");
  await schermata(page, "conflitto");
  await page.getByRole("button", { name: "Salva lo stesso la mia" }).click();
  await expect(attivita(page, /^Judo/)).toHaveAccessibleName(/19:00/);

  // Chi apre un'attività eliminata trova una spiegazione.
  sql(`delete from public.activities where id = '${id}'`);
  await altra.goto(`${pagina}/attivita/${id}?g=${martedi}`);
  await expect(altra.getByRole("heading", { name: "Questa attività non c'è più" })).toBeVisible();
});
