import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { creaPersona, PASSWORD, valore } from "../tests/supabase-locale";
import { sql } from "../tests/sql";
import { avviaFintoGoogle } from "./finto-google";

const persona = (nome: string) => ({
  sub: randomUUID(), email: `${nome.toLowerCase()}-${randomUUID()}@example.com`, given_name: nome,
});

test("accesso con Google: solo su invito, senza prendersi gli account altrui", async ({ page, browser }) => {
  test.setTimeout(60_000);
  const google = await avviaFintoGoogle();
  try {
    const anna = await creaPersona("Anna");
    sql(`update public.profiles set ruolo_base = 'terapista' where id = '${anna.id}'`);
    const leo = valore(await anna.api.rpc("crea_bambino", { p_sigla: "Leo" }));
    const invito = async () => valore(await anna.api.rpc("crea_invito", { p_child: leo, p_ruolo: "genitore" }));
    const conGoogle = page.getByRole("button", { name: "Continua con Google" });

    // Annullato.
    await page.goto("/entra");
    await conGoogle.click();
    await expect(page.getByText("Accesso con Google non completato")).toBeVisible();

    // Senza invito nessun account.
    const carla = persona("Carla");
    google.stato.identita = carla;
    await conGoogle.click();
    await expect(page.getByText("non ha ancora un profilo")).toBeVisible();
    expect(sql(`select count(*) from auth.users where email = '${carla.email}'`)).toBe("0");

    // Con l'invito l'account nasce e arriva sul bambino.
    const primo = await invito();
    await page.goto(`/invito#${primo}`);
    await conGoogle.click();
    await expect(page.getByRole("heading", { name: "Leo", exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Persone" }).click();
    await expect(page.getByText("Carla (tu)")).toBeVisible();

    // Chi entra solo con Google non ha una password da cambiare.
    await page.goto("/account");
    await expect(page.getByText("Il tuo account Google è collegato.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Cambia password" })).toHaveCount(0);

    // Rientra senza invito.
    await page.getByRole("button", { name: "Esci" }).click();
    await conGoogle.click();
    await expect(page.getByRole("heading", { name: "Ciao Carla" })).toBeVisible();

    // Invito già usato: niente account.
    const altro = await (await browser.newContext()).newPage();
    const ugo = persona("Ugo");
    google.stato.identita = ugo;
    await altro.goto(`/invito#${await invito()}`);
    await expect(altro.getByRole("button", { name: "Continua con Google" })).toBeVisible();
    sql(`update public.invites set usato_il = now() where child_id = '${leo}' and usato_il is null`);
    await altro.getByRole("button", { name: "Continua con Google" }).click();
    await expect(altro.getByText("Questo invito è scaduto o è già stato usato")).toBeVisible();
    expect(sql(`select count(*) from auth.users where email = '${ugo.email}'`)).toBe("0");

    // Stessa email di un account con password: non si collega da solo, neppure con un invito.
    google.stato.identita = { ...persona("Anna"), email: anna.email };
    await altro.goto("about:blank");
    await altro.goto(`/invito#${await invito()}`);
    await altro.getByRole("button", { name: "Continua con Google" }).click();
    await expect(altro.getByText("hai già un account con password")).toBeVisible();

    // Lo collega il proprietario, dopo essere entrato.
    await altro.getByLabel("Email").fill(anna.email);
    await altro.getByLabel("Password").fill(PASSWORD);
    await altro.getByRole("button", { name: "Entra", exact: true }).click();
    await expect(altro.getByRole("heading", { name: "Ciao Anna" })).toBeVisible();
    await altro.goto("/account");
    await altro.getByRole("button", { name: "Collega il tuo account Google" }).click();
    await expect(altro.getByText("Google collegato")).toBeVisible();
    await altro.getByRole("button", { name: "Esci" }).click();
    await altro.getByRole("button", { name: "Continua con Google" }).click();
    await expect(altro.getByRole("heading", { name: "Ciao Anna" })).toBeVisible();

    // Risposte non affidabili rifiutate.
    const terzo = await (await browser.newContext()).newPage();
    for (const guasto of [{ email_verified: false }, { aud: "altra-app" }, { exp: 1 }]) {
      google.stato.identita = { ...carla, ...guasto };
      await terzo.goto("/entra");
      await terzo.getByRole("button", { name: "Continua con Google" }).click();
      await expect(terzo.getByText("non è riuscito")).toBeVisible();
    }
    google.stato.identita = carla;
    google.stato.nonceSbagliato = true;
    await terzo.goto("/entra");
    await terzo.getByRole("button", { name: "Continua con Google" }).click();
    await expect(terzo.getByText("non è riuscito")).toBeVisible();
    await terzo.goto("/auth/google/ritorno?code=x&state=inventato");
    await expect(terzo.getByText("non è riuscito")).toBeVisible();
  } finally {
    await google.chiudi();
  }
});

test("dal link uguale per tutti ognuno crea il proprio profilo", async ({ page, browser }) => {
  const google = await avviaFintoGoogle();
  try {
    const conGoogle = (p: typeof page) => p.getByRole("button", { name: "Continua con Google" });
    await page.goto("/entra");
    await page.getByRole("link", { name: "Crea il tuo profilo da terapista" }).click();
    await expect(page).toHaveURL("/registrati");
    if (process.env.SCHERMATE) await page.screenshot({ path: `${process.env.SCHERMATE}/registrati.png`, fullPage: true, animations: "disabled" });
    await conGoogle(page).click();
    await expect(page.getByText("Accesso con Google non completato")).toBeVisible();
    await expect(page).toHaveURL(/\/registrati/);

    const crea = async (p: typeof page, nome: string, bambino: string) => {
      google.stato.identita = persona(nome);
      await p.goto("/registrati");
      await conGoogle(p).click();
      await expect(p.getByRole("heading", { name: `Ciao ${nome}` })).toBeVisible();
      await expect(p.getByRole("link", { name: "Invita una logopedista" })).toHaveCount(0);
      await p.getByRole("link", { name: "Aggiungi un bambino" }).click();
      await p.getByLabel("Iniziali o soprannome").fill(bambino);
      await p.getByRole("button", { name: "Aggiungi" }).click();
      await expect(p.getByRole("heading", { name: bambino, exact: true })).toBeVisible();
      return google.stato.identita;
    };
    const altro = await (await browser.newContext()).newPage();
    const olga = await crea(page, "Olga", "Zoe");
    await crea(altro, "Rita", "Teo");
    expect((await altro.goto(page.url()))!.status()).toBe(404);

    // Lo stesso link fa rientrare chi ha già un profilo, senza crearne un altro.
    await page.goto("/account");
    await page.getByRole("button", { name: "Esci" }).click();
    google.stato.identita = olga;
    await page.goto("/registrati");
    await conGoogle(page).click();
    await expect(page.getByRole("link", { name: /Zoe/ })).toBeVisible();
    await expect(page.getByText("Teo")).toHaveCount(0);
    expect(sql(`select count(*) from auth.users where email = '${olga.email}'`)).toBe("1");

    // L'email di un account con password non si prende neppure da qui.
    const anna = await creaPersona("Anna");
    google.stato.identita = { ...persona("Anna"), email: anna.email };
    const terzo = await (await browser.newContext()).newPage();
    await terzo.goto("/registrati");
    await conGoogle(terzo).click();
    await expect(terzo.getByText("hai già un account con password")).toBeVisible();
  } finally {
    await google.chiudi();
  }
});

test("l'invito non si perde tornando indietro o annullando Google", async ({ page }) => {
  const google = await avviaFintoGoogle();
  try {
    const anna = await creaPersona("Anna");
    sql(`update public.profiles set ruolo_base = 'terapista' where id = '${anna.id}'`);
    const leo = valore(await anna.api.rpc("crea_bambino", { p_sigla: "Leo" }));
    const token = valore(await anna.api.rpc("crea_invito", { p_child: leo, p_ruolo: "genitore" }));
    const benvenuto = page.getByRole("heading", { name: "Ti hanno invitato su Agenda visiva" });

    // Senza codice non si dice che è scaduto.
    await page.goto("/invito");
    await expect(page.getByText("Il link non è completo")).toBeVisible();

    await page.goto("about:blank");
    await page.goto(`/invito#${token}`);
    await expect(benvenuto).toBeVisible();
    await page.getByRole("button", { name: "Continua con Google" }).click();
    await expect(page.getByText("Accesso con Google non completato")).toBeVisible();
    await expect(benvenuto).toBeVisible();
    await page.goBack();
    await expect(benvenuto).toBeVisible();
    await page.goto("/entra");
    await page.goto("/invito");
    await expect(benvenuto).toBeVisible();

    google.stato.identita = persona("Carla");
    await page.getByRole("button", { name: "Continua con Google" }).click();
    await expect(page.getByRole("heading", { name: "Leo", exact: true })).toBeVisible();
  } finally {
    await google.chiudi();
  }
});

test("il primo account nasce dal suo link", async ({ page }) => {
  sql("update public.profiles set amministratore = false where amministratore");
  const token = sql("select private.crea_invito_amministratore()");
  await page.goto(`/invito#${token}`);
  await expect(page.getByText("Questo è il primo account")).toBeVisible();
  await page.getByLabel("Il tuo nome").fill("Primo");
  await page.getByLabel("Email").fill(`primo-${randomUUID()}@example.com`);
  await page.getByLabel("Scegli una password").fill(PASSWORD);
  await page.getByLabel("Ripeti la password").fill(PASSWORD);
  await page.getByRole("button", { name: "Crea il mio account" }).click();
  await expect(page.getByRole("heading", { name: "Ciao Primo" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Aggiungi un bambino" })).toBeVisible();
  await page.goto("/amministrazione");
  await expect(page.getByRole("heading", { name: "Gestisci gli account" })).toBeVisible();
});
