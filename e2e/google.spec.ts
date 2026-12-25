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
    await expect(page.getByText("non è ancora su Agenda visiva")).toBeVisible();
    expect(sql(`select count(*) from auth.users where email = '${carla.email}'`)).toBe("0");

    // Con l'invito l'account nasce e arriva sul bambino.
    const primo = await invito();
    await page.goto(`/invito#${primo}`);
    await conGoogle.click();
    await expect(page.getByRole("heading", { name: "Leo", exact: true })).toBeVisible();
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

test("il primo account nasce dal suo link", async ({ page }) => {
  sql("update public.profiles set amministratore = false where amministratore");
  const token = sql("select private.crea_invito_amministratore()");
  await page.goto(`/invito#${token}`);
  await expect(page.getByText("Questo è il primo account")).toBeVisible();
  await page.getByLabel("Il tuo nome").fill("Primo");
  await page.getByLabel("Email").fill(`primo-${randomUUID()}@example.com`);
  await page.getByLabel("Scegli una password").fill(PASSWORD);
  await page.getByRole("button", { name: "Crea il mio account" }).click();
  await expect(page.getByRole("heading", { name: "Ciao Primo" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Aggiungi un bambino" })).toBeVisible();
  await page.goto("/amministrazione");
  await expect(page.getByRole("heading", { name: "Gestisci gli account" })).toBeVisible();
});
