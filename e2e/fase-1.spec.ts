import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { creaPersona, PASSWORD, server } from "../tests/supabase-locale";
import { sql } from "../tests/sql";

// Con SCHERMATE=cartella salva le immagini delle pagine.
const cartella = process.env.SCHERMATE;
async function schermata(page: Page, nome: string) {
  if (!cartella) return;
  mkdirSync(cartella, { recursive: true });
  await page.screenshot({ path: `${cartella}/${nome}.png`, fullPage: true, animations: "disabled" });
}

async function entra(page: Page, email: string, password = PASSWORD) {
  await page.goto("/entra");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Entra", exact: true }).click();
}

test("dal terapista al genitore: invito, permessi, password, eliminazione", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const anna = await creaPersona("Anna");
  sql(`update public.profiles set ruolo_base = 'terapista', amministratore = true where id = '${anna.id}'`);

  await page.goto("/");
  await expect(page).toHaveURL("/entra");
  await schermata(page, "entra");
  await entra(page, anna.email, "sbagliata");
  await expect(page.getByText("Email o password non corrette")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue(anna.email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Entra", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ciao Anna" })).toBeVisible();

  const cookie = (await page.context().cookies()).filter((c) => c.name.startsWith("sb-"));
  expect(cookie.length).toBeGreaterThan(0);
  expect(cookie.every((c) => c.httpOnly)).toBe(true);

  for (const nome of ["Leo", "Mia"]) {
    await page.goto("/");
    await page.getByRole("link", { name: "Aggiungi un bambino" }).click();
    await page.getByLabel("Iniziali o soprannome").fill(nome);
    await page.getByRole("button", { name: "Aggiungi" }).click();
    await expect(page.getByRole("heading", { name: nome, exact: true })).toBeVisible();
  }
  const indirizzoMia = page.url();
  await page.goto("/");
  await schermata(page, "bambini");

  await page.getByRole("link", { name: /Leo/ }).click();
  await page.getByRole("link", { name: "Persone" }).click();
  await page.getByRole("link", { name: "Invita una persona" }).click();
  await page.getByText("Un genitore", { exact: true }).click();
  await page.getByRole("button", { name: "Crea il link" }).click();
  const link = (await page.locator(".link").textContent())!;
  expect(link).toMatch(/^http:\/\/127\.0\.0\.1:3000\/invito#[0-9a-f]{64}$/);
  await schermata(page, "invita");

  // Il genitore apre il link dal suo telefono e crea l'account.
  const telefono = await browser.newContext();
  const genitore = await telefono.newPage();
  const email = `carlo-${randomUUID()}@example.com`;
  await genitore.goto(link);
  await expect(genitore.getByRole("heading", { name: "Ti hanno invitato su Agenda visiva" })).toBeVisible();
  await schermata(genitore, "invito");
  await genitore.getByLabel("Il tuo nome").fill("Carlo");
  await genitore.getByLabel("Email").fill(email);
  await genitore.getByLabel("Scegli una password").fill(PASSWORD);
  await genitore.getByLabel("Ripeti la password").fill("un-altra-password");
  await genitore.getByRole("button", { name: "Crea il mio account" }).click();
  await expect(genitore.getByText("Le due password non sono uguali")).toBeVisible();
  await genitore.getByLabel("Ripeti la password").fill(PASSWORD);
  await genitore.getByRole("button", { name: "Crea il mio account" }).click();
  await expect(genitore.getByRole("heading", { name: "Leo", exact: true })).toBeVisible();
  await genitore.getByRole("link", { name: "Persone" }).click();
  await expect(genitore.getByRole("heading", { name: "Chi segue Leo" })).toBeVisible();
  await expect(genitore.getByRole("link", { name: "Invita una persona" })).toHaveCount(0);

  // Vede solo Leo: Mia non compare e il suo indirizzo non si apre.
  await genitore.goto("/");
  await expect(genitore.getByRole("link", { name: /Leo/ })).toBeVisible();
  await expect(genitore.getByText("Mia")).toHaveCount(0);
  await genitore.goto(indirizzoMia);
  await expect(genitore.getByRole("heading", { name: "Questa pagina non c'è" })).toBeVisible();
  expect((await genitore.request.get(`${indirizzoMia}/dati`)).status()).toBe(404);
  await genitore.goto("/amministrazione");
  await expect(genitore.getByRole("heading", { name: "Questa pagina non c'è" })).toBeVisible();

  // Il link non funziona una seconda volta.
  const altro = await (await browser.newContext()).newPage();
  await altro.goto(link);
  await expect(altro.getByRole("heading", { name: "L'invito non funziona" })).toBeVisible();

  // Un genitore già registrato accetta un secondo invito con il suo account.
  await page.goto(`${indirizzoMia}/invita`);
  await page.getByText("Un genitore", { exact: true }).click();
  await page.getByRole("button", { name: "Crea il link" }).click();
  const secondo = (await page.locator(".link").textContent())!;
  await altro.goto("/entra");
  await altro.goto(secondo);
  await altro.getByText("Ho già un account").click();
  await altro.getByLabel("Email").fill(email);
  await altro.getByLabel("Password").fill(PASSWORD);
  await altro.getByRole("button", { name: "Entra e accetta l'invito" }).click();
  await expect(altro.getByRole("heading", { name: "Mia", exact: true })).toBeVisible();

  // Anna toglie Carlo da Mia.
  await page.goto(`${indirizzoMia}/persone`);
  await schermata(page, "bambino");
  const riga = page.getByRole("listitem").filter({ hasText: "Carlo" });
  await riga.locator("summary").click();
  await riga.getByRole("button", { name: "Togli Carlo" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Carlo" })).toHaveCount(0);
  await altro.reload();
  await expect(altro.getByRole("heading", { name: "Questa pagina non c'è" })).toBeVisible();

  // Password dimenticata.
  await page.goto("/amministrazione");
  const carlo = page.getByRole("listitem").filter({ hasText: email });
  await carlo.getByRole("button").click();
  const reimposta = (await carlo.locator(".link").textContent())!;
  await altro.goto(reimposta);
  await altro.getByLabel("Nuova password").fill("una-password-nuova");
  await altro.getByRole("button", { name: "Salva la password" }).click();
  await expect(altro.getByText("Password cambiata")).toBeVisible();
  await altro.context().clearCookies();
  await entra(altro, email, "una-password-nuova");
  await expect(altro.getByRole("heading", { name: "Ciao Carlo" })).toBeVisible();

  // Cambio della propria password e uscita.
  await altro.goto("/account");
  await altro.getByLabel("Password attuale").fill("una-password-nuova");
  await altro.getByLabel("Nuova password").fill(PASSWORD);
  await altro.getByRole("button", { name: "Cambia password" }).click();
  await expect(altro.getByText("Password cambiata")).toBeVisible();
  await altro.reload();
  await expect(altro.getByRole("heading", { name: "Il mio account" })).toBeVisible();
  await altro.getByRole("button", { name: "Esci" }).click();
  await expect(altro).toHaveURL("/entra");

  // Eliminazione, foto comprese.
  const mia = indirizzoMia.split("/").pop()!;
  const foto = await server.storage.from("foto").upload(`${mia}/prova.jpg`, new Blob(["x"], { type: "image/jpeg" }));
  expect(foto.error).toBeNull();
  await page.goto(`${indirizzoMia}/persone`);
  const scaricati = await page.request.get(`${indirizzoMia}/dati`);
  expect(JSON.parse(strFromU8(unzipSync(await scaricati.body())["dati.json"])).bambino.sigla).toBe("Mia");
  await page.getByRole("link", { name: "Elimina" }).click();
  await page.getByLabel(/Per confermare/).fill("no");
  await page.getByRole("button", { name: "Elimina Mia per sempre" }).click();
  await expect(page.getByText("scrivi esattamente: Mia")).toBeVisible();
  await page.getByLabel(/Per confermare/).fill("mia");
  await page.getByRole("button", { name: "Elimina Mia per sempre" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: /Mia/ })).toHaveCount(0);
  expect(sql(`select count(*) from storage.objects where name like '${mia}/%'`)).toBe("0");
});

test("l'amministratore invita una logopedista, che lavora in modo indipendente", async ({ page, browser }) => {
  const dario = await creaPersona("Dario");
  sql(`update public.profiles set ruolo_base = 'terapista', amministratore = true where id = '${dario.id}'`);
  await entra(page, dario.email);
  await page.getByRole("link", { name: "Invita una logopedista" }).click();
  await expect(page.locator(".link").first()).toHaveText(/\/registrati$/);
  await page.getByRole("button", { name: "Crea un link personale" }).click();
  const personale = page.locator(".link").nth(1);
  const link = (await personale.textContent())!;
  await schermata(page, "invita-logopedista");
  if (cartella) await page.screenshot({ path: `${cartella}/invita-alto.png` });

  // Un invito creato per sbaglio si annulla e il suo link smette di funzionare.
  await page.getByRole("button", { name: "Crea un altro link" }).click();
  await expect(personale).not.toHaveText(link);
  const sbagliato = (await personale.textContent())!;
  await page.goto("/amministrazione");
  const inAttesa = page.getByRole("listitem").filter({ hasText: "Annulla invito" });
  const quanti = await inAttesa.count();
  await inAttesa.last().locator("summary").click();
  await inAttesa.last().getByRole("button", { name: "Annulla invito" }).click();
  await expect(inAttesa).toHaveCount(quanti - 1);
  const annullato = await (await browser.newContext()).newPage();
  await annullato.goto(sbagliato);
  await expect(annullato.getByText("Questo invito è scaduto o è già stato usato")).toBeVisible();

  // Chi crea il link e lo apre per sbaglio non lo consuma.
  const prova = await page.context().newPage();
  await prova.goto(link);
  await prova.getByRole("button", { name: "Accetta l'invito" }).click();
  await expect(prova.getByText("Sei già terapista su Agenda visiva")).toBeVisible();

  const olga = await (await browser.newContext()).newPage();
  await olga.goto(link);
  await expect(olga.getByText("Avrai il tuo spazio di lavoro")).toBeVisible();
  await schermata(olga, "invito-logopedista");
  await olga.getByLabel("Il tuo nome").fill("Olga");
  await olga.getByLabel("Email").fill(`olga-${randomUUID()}@example.com`);
  await olga.getByLabel("Scegli una password").fill(PASSWORD);
  await olga.getByLabel("Ripeti la password").fill(PASSWORD);
  await olga.getByRole("button", { name: "Crea il mio account" }).click();
  await expect(olga.getByRole("heading", { name: "Ciao Olga" })).toBeVisible();
  await expect(olga.getByRole("link", { name: "Invita una logopedista" })).toHaveCount(0);
  await olga.getByRole("link", { name: "Aggiungi un bambino" }).click();
  await olga.getByLabel("Iniziali o soprannome").fill("Zoe");
  await olga.getByRole("button", { name: "Aggiungi" }).click();
  await olga.getByRole("link", { name: "Persone" }).click();
  await expect(olga.getByRole("link", { name: "Invita una persona" })).toBeVisible();

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Ciao Dario" })).toBeVisible();
  await expect(page.getByText("Zoe")).toHaveCount(0);
  expect((await page.goto(olga.url()))!.status()).toBe(404);
});

test("l'app è installabile e il pulsante Installa apre la richiesta di Chrome", async ({ page }) => {
  await page.goto("/entra");
  const cdp = await page.context().newCDPSession(page);
  const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
  // Le finestre dei test sono in incognito, dove Chrome non installa mai.
  expect(installabilityErrors.filter((e) => e.errorId !== "in-incognito")).toEqual([]);

  await page.evaluate(() => {
    const evento = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: async () => { document.title = "richiesta aperta"; },
      userChoice: Promise.resolve({ outcome: "accepted" }),
    });
    window.dispatchEvent(evento);
  });
  await page.getByRole("button", { name: "Installa" }).click();
  await expect(page).toHaveTitle("richiesta aperta");
  await expect(page.getByText("App in installazione")).toBeVisible();
});
