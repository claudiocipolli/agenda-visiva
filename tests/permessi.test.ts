import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, test } from "vitest";
import { creaPersona, nuovoCliente, PASSWORD, server, valore, type Persona } from "./supabase-locale";
import { sql } from "./sql";

// Due famiglie separate. "madreA" prova a raggiungere il bambino B chiamando
// direttamente l'API di Supabase, senza passare dall'app.
let terapistaA: Persona, madreA: Persona, terapistaB: Persona, admin: Persona;
let A: string, B: string;
const deiBambini: Record<string, { foto: string; voce: string; attivita: string; file: string }> = {};
const JPEG = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" });

async function terapista(nome: string) {
  const p = await creaPersona(nome);
  sql(`update public.profiles set ruolo_base = 'terapista' where id = '${p.id}'`);
  return p;
}

async function riempi(p: Persona, bambino: string) {
  const file = `${bambino}/${randomUUID()}.jpg`;
  valore(await p.api.storage.from("foto").upload(file, JPEG));
  const foto = valore(await p.api.from("images")
    .insert({ child_id: bambino, tipo: "foto", percorso_foto: file }).select("id").single()).id;
  const voce = valore(await p.api.from("vocabulary")
    .insert({ child_id: bambino, parola: "Piscina", categoria: "cosa", image_id: foto }).select("id").single()).id;
  const attivita = valore(await p.api.from("activities")
    .insert({ child_id: bambino, data: "2026-01-12" }).select("id").single()).id;
  valore(await p.api.from("activity_items")
    .insert({ child_id: bambino, activity_id: attivita, vocabulary_id: voce }).select());
  valore(await p.api.from("activity_exceptions")
    .insert({ child_id: bambino, activity_id: attivita, data: "2026-01-19", tipo: "saltata" }).select());
  deiBambini[bambino] = { foto, voce, attivita, file };
}

beforeAll(async () => {
  [terapistaA, terapistaB, madreA, admin] = await Promise.all([
    terapista("Anna"), terapista("Bruno"), creaPersona("Carla"), creaPersona("Dario"),
  ]);
  sql(`update public.profiles set amministratore = true where id = '${admin.id}'`);
  A = valore(await terapistaA.api.rpc("crea_bambino", { p_sigla: "Bambino A" }));
  B = valore(await terapistaB.api.rpc("crea_bambino", { p_sigla: "Bambino B" }));
  const invito = valore(await terapistaA.api.rpc("crea_invito", { p_child: A, p_ruolo: "genitore" }));
  valore(await madreA.api.rpc("accetta_invito", { p_token: invito }));
  // La madre riempie A: dimostra anche che un genitore collegato può lavorare.
  await Promise.all([riempi(madreA, A), riempi(terapistaB, B)]);
});

const TABELLE = ["images", "vocabulary", "activities", "activity_items", "activity_exceptions"] as const;

describe("un genitore di A davanti ai dati di B", () => {
  test("vede A", async () => {
    expect(valore(await madreA.api.from("children").select("id"))).toEqual([{ id: A }]);
    for (const t of TABELLE) {
      expect(valore(await madreA.api.from(t).select("child_id")), t).toEqual([{ child_id: A }]);
    }
  });

  test("non legge nulla di B, neppure chiedendolo per nome", async () => {
    expect(valore(await madreA.api.from("children").select("id").eq("id", B))).toEqual([]);
    for (const t of [...TABELLE, "child_members", "invites"] as const) {
      expect(valore(await madreA.api.from(t).select("child_id").eq("child_id", B)), t).toEqual([]);
    }
    expect(valore(await madreA.api.from("profiles").select("id").eq("id", terapistaB.id))).toEqual([]);
  });

  test("non aggiunge nulla a B", async () => {
    const b = deiBambini[B];
    const esiti = await Promise.all([
      madreA.api.from("images").insert({ child_id: B, tipo: "arasaac", arasaac_id: 1 }),
      madreA.api.from("vocabulary").insert({ child_id: B, parola: "x", categoria: "cosa" }),
      madreA.api.from("activities").insert({ child_id: B, data: "2026-01-13" }),
      madreA.api.from("activity_items").insert({ child_id: B, activity_id: b.attivita, vocabulary_id: b.voce }),
      madreA.api.from("activity_exceptions").insert({ child_id: B, activity_id: b.attivita, data: "2026-01-26", tipo: "saltata" }),
    ]);
    for (const e of esiti) expect(e.error?.code).toBe("42501");
  });

  test("non modifica e non elimina nulla di B", async () => {
    const b = deiBambini[B];
    await madreA.api.from("children").update({ sigla: "preso" }).eq("id", B);
    await madreA.api.from("vocabulary").update({ parola: "preso" }).eq("id", b.voce);
    await madreA.api.from("activities").update({ data: "2030-01-01" }).eq("id", b.attivita);
    for (const t of TABELLE) await madreA.api.from(t).delete().eq("child_id", B);

    expect(valore(await terapistaB.api.from("children").select("sigla").eq("id", B).single()).sigla).toBe("Bambino B");
    expect(valore(await terapistaB.api.from("vocabulary").select("parola").eq("id", b.voce).single()).parola).toBe("Piscina");
    expect(valore(await terapistaB.api.from("activities").select("data").eq("id", b.attivita).single()).data).toBe("2026-01-12");
    for (const t of TABELLE) {
      expect(valore(await terapistaB.api.from(t).select("child_id").eq("child_id", B)), t).toHaveLength(1);
    }
  });

  test("non usa in A le voci o le foto di B, e non sposta dati da A a B", async () => {
    const a = deiBambini[A], b = deiBambini[B];
    expect((await madreA.api.from("vocabulary").update({ image_id: b.foto }).eq("id", a.voce)).error?.code).toBe("23503");
    expect((await madreA.api.from("activity_items")
      .insert({ child_id: A, activity_id: a.attivita, vocabulary_id: b.voce })).error?.code).toBe("23503");
    expect((await madreA.api.from("images")
      .insert({ child_id: A, tipo: "foto", percorso_foto: b.file })).error?.code).toBe("23514");
    expect((await madreA.api.from("activities").update({ child_id: B }).eq("id", a.attivita)).error?.code).toBe("42501");
  });

  test("non raggiunge le foto di B nell'archivio", async () => {
    const foto = madreA.api.storage.from("foto");
    const { file } = deiBambini[B];
    expect((await foto.download(deiBambini[A].file)).error).toBeNull();
    expect((await foto.download(file)).error).not.toBeNull();
    expect((await foto.createSignedUrl(file, 60)).error).not.toBeNull();
    expect((await foto.list(B)).data).toEqual([]);
    expect((await foto.upload(`${B}/intruso.jpg`, JPEG)).error).not.toBeNull();
    expect((await foto.update(file, JPEG)).error).not.toBeNull();
    expect((await foto.move(deiBambini[A].file, `${B}/spostata.jpg`)).error).not.toBeNull();
    await foto.remove([file]);
    expect((await terapistaB.api.storage.from("foto").download(file)).error).toBeNull();
    const pubblica = foto.getPublicUrl(file).data.publicUrl;
    expect((await fetch(pubblica)).ok).toBe(false);
  });
});

describe("attività", () => {
  let bambino: string;
  const dati = (altro: object = {}) => ({
    data: "2026-01-13", inizio: "17:00", fine: null, momento: null, ripeti: true, fino_al: null,
    voci: [{ parola: "Calcio", categoria: "cosa" }, { parola: "Parco", categoria: "dove" }], ...altro,
  });
  const crea = async (altro: object = {}) =>
    valore(await terapistaA.api.rpc("crea_attivita", { p_child: bambino, p_attivita: [dati(altro)] }))[0];
  const modifica = (id: string, versione: number, altro: object = {}, soloData?: string) =>
    terapistaA.api.rpc("modifica_attivita", {
      p_child: bambino, p_attivita: id, p_versione: versione, p_dati: dati(altro), p_solo_data: soloData });
  const elimina = (id: string, versione: number, soloData?: string) =>
    terapistaA.api.rpc("elimina_attivita", { p_child: bambino, p_attivita: id, p_versione: versione, p_solo_data: soloData });
  const eccezioni = async (id: string) =>
    valore(await terapistaA.api.from("activity_exceptions").select("data, tipo").eq("activity_id", id).order("data"));
  const esiste = async (id: string) =>
    valore(await terapistaA.api.from("activities").select("id").eq("id", id)).length === 1;
  beforeAll(async () => {
    bambino = valore(await terapistaA.api.rpc("crea_bambino", { p_sigla: "Prova attività" }));
  });

  test("chi non è collegato non crea, non modifica e non elimina", async () => {
    const { attivita } = deiBambini[B];
    const p_dati = dati();
    expect((await madreA.api.rpc("crea_attivita", { p_child: B, p_attivita: [p_dati] })).error?.code).toBe("42501");
    for (const p_child of [A, B]) {
      expect((await madreA.api.rpc("modifica_attivita", { p_child, p_attivita: attivita, p_versione: 1, p_dati })).error?.message)
        .toBe("attivita_non_trovata");
      expect((await madreA.api.rpc("elimina_attivita", { p_child, p_attivita: attivita, p_versione: 1 })).error?.message)
        .toBe("attivita_non_trovata");
    }
    const fuori = nuovoCliente();
    expect((await fuori.rpc("crea_attivita", { p_child: B, p_attivita: [p_dati] })).error?.code).toBe("42501");
    expect((await fuori.rpc("modifica_attivita", { p_child: B, p_attivita: attivita, p_versione: 1, p_dati })).error?.code).toBe("42501");
    expect((await fuori.rpc("elimina_attivita", { p_child: B, p_attivita: attivita, p_versione: 1 })).error?.code).toBe("42501");
  });

  test("la stessa parola usa sempre la stessa voce, e un errore non salva nulla", async () => {
    await crea();
    await crea({ voci: [{ parola: " calcio ", categoria: "cosa" }, { parola: "Calcio", categoria: "cosa" }] });
    const voci = () => terapistaA.api.from("vocabulary").select("parola").eq("child_id", bambino).order("parola");
    expect(valore(await voci())).toEqual([{ parola: "Calcio" }, { parola: "Parco" }]);
    const quante = async () => valore(await terapistaA.api.from("activities").select("id").eq("child_id", bambino)).length;
    const prima = await quante();
    const nuova = dati({ voci: [{ parola: "Nuoto", categoria: "cosa" }] });
    expect((await terapistaA.api.rpc("crea_attivita", { p_child: bambino, p_attivita: [nuova, dati({ voci: [] })] })).error?.message)
      .toBe("attivita_vuota");
    expect(await quante()).toBe(prima);
    expect(valore(await voci())).toHaveLength(2);
  });

  test("chi salva per secondo viene fermato", async () => {
    const id = await crea();
    const esiti = await Promise.all([modifica(id, 1, { inizio: "18:00" }), modifica(id, 1, { inizio: "19:00" })]);
    expect(esiti.map((e) => e.error?.message ?? "salvata").sort()).toEqual(["modificata_da_altri", "salvata"]);
    expect((await elimina(id, 1)).error?.message).toBe("modificata_da_altri");
    expect((await terapistaA.api.from("activities").update({ versione: 1 }).eq("id", id)).error?.code).toBe("42501");
    expect((await elimina(id, 2)).error).toBeNull();
    expect((await modifica(id, 2)).error?.message).toBe("attivita_non_trovata");
  });

  test("si salta o si modifica una sola data", async () => {
    const id = await crea();
    expect((await elimina(id, 1, "2026-01-20")).error).toBeNull();
    const sostitutiva = valore(await modifica(id, 1, { data: "2026-01-28", inizio: "10:00" }, "2026-01-27"));
    expect(valore(await terapistaA.api.from("activities").select("data, ripeti_settimanale").eq("id", sostitutiva).single()))
      .toEqual({ data: "2026-01-28", ripeti_settimanale: false });
    const attese = [{ data: "2026-01-20", tipo: "saltata" }, { data: "2026-01-27", tipo: "modificata" }];
    expect(await eccezioni(id)).toEqual(attese);
    // Due persone sulla stessa data: la seconda viene fermata. Una data che non è della serie non vale.
    expect((await modifica(id, 1, {}, "2026-01-27")).error?.message).toBe("modificata_da_altri");
    expect((await elimina(id, 1, "2026-01-20")).error?.message).toBe("modificata_da_altri");
    expect((await modifica(id, 1, {}, "2026-01-29")).error?.message).toBe("attivita_non_trovata");

    // Tolta la versione modificata, l'originale non ricompare.
    expect((await elimina(sostitutiva, 1)).error).toBeNull();
    expect((await eccezioni(id))[1]).toEqual({ data: "2026-01-27", tipo: "saltata" });
  });

  test("cambiando la serie, le date saltate la seguono e quelle fuori spariscono", async () => {
    const id = await crea();
    await elimina(id, 1, "2026-01-20");
    const sostitutiva = valore(await modifica(id, 1, {}, "2026-02-10"));
    expect((await modifica(id, 1, { data: "2026-01-15" })).error).toBeNull(); // Da martedì a giovedì.
    expect((await eccezioni(id)).map((e) => e.data)).toEqual(["2026-01-22", "2026-02-12"]);
    expect((await modifica(id, 2, { data: "2026-01-15", fino_al: "2026-01-29" })).error).toBeNull();
    expect((await eccezioni(id)).map((e) => e.data)).toEqual(["2026-01-22"]);
    expect(await esiste(sostitutiva)).toBe(false);

    const altra = valore(await modifica(id, 3, {}, "2026-01-29"));
    expect((await elimina(id, 3)).error).toBeNull();
    expect([await esiste(id), await esiste(altra)]).toEqual([false, false]);
  });
});

describe("ruoli", () => {
  test("nessuno cambia il proprio ruolo o diventa amministratore", async () => {
    for (const campi of [{ amministratore: true }, { ruolo_base: "terapista" }]) {
      expect((await madreA.api.from("profiles").update(campi).eq("id", madreA.id)).error?.code).toBe("42501");
    }
    expect((await madreA.api.from("child_members").update({ ruolo: "terapista" }).eq("user_id", madreA.id)).error?.code).toBe("42501");
    expect((await madreA.api.from("child_members").insert({ child_id: B, user_id: madreA.id, ruolo: "terapista" })).error?.code).toBe("42501");
    // Neppure passando dai dati personali dell'account.
    await madreA.api.auth.updateUser({ data: { amministratore: true, ruolo_base: "terapista" } });
    expect(valore(await madreA.api.from("profiles").select("amministratore, ruolo_base").eq("id", madreA.id).single()))
      .toEqual({ amministratore: false, ruolo_base: "genitore" });
  });

  test("ognuno cambia solo il proprio nome", async () => {
    valore(await madreA.api.from("profiles").update({ nome: "Carla B." }).eq("id", madreA.id).select());
    expect(valore(await madreA.api.from("profiles").update({ nome: "x" }).eq("id", terapistaA.id).select())).toEqual([]);
  });

  test("un genitore non crea bambini, non invita, non toglie persone, non elimina, non rinomina", async () => {
    const api = madreA.api;
    const esiti = await Promise.all([
      api.rpc("crea_bambino", { p_sigla: "x" }),
      api.rpc("crea_invito", { p_child: A, p_ruolo: "terapista" }),
      api.rpc("togli_persona", { p_child: A, p_user: terapistaA.id }),
      api.rpc("elimina_bambino", { p_child: A }),
    ]);
    for (const e of esiti) expect(e.error?.message).toBe("non_permesso");
    expect(valore(await api.from("children").update({ sigla: "x" }).eq("id", A).select())).toEqual([]);
    expect(valore(await api.from("children").update({ impostazioni: { simboli_automatici: false } }).eq("id", A).select())).toEqual([]);
    expect((await api.from("children").delete().eq("id", A)).error?.code).toBe("42501");
    expect(valore(await api.from("invites").select("id"))).toEqual([]);
  });

  test("un terapista non tocca i bambini degli altri", async () => {
    const api = terapistaA.api;
    const esiti = await Promise.all([
      api.rpc("crea_invito", { p_child: B, p_ruolo: "genitore" }),
      api.rpc("togli_persona", { p_child: B, p_user: terapistaB.id }),
      api.rpc("elimina_bambino", { p_child: B }),
    ]);
    for (const e of esiti) expect(e.error?.message).toBe("non_permesso");
  });

  test("solo l'amministratore elenca gli account e crea link per la password", async () => {
    for (const p of [terapistaA, madreA]) {
      expect((await p.api.rpc("elenco_utenti")).error?.message).toBe("non_permesso");
      expect((await p.api.rpc("crea_link_password", { p_user: terapistaB.id })).error?.message).toBe("non_permesso");
    }
    expect(valore(await admin.api.rpc("elenco_utenti")).map((u) => u.id)).toContain(madreA.id);
    // Ma non vede i bambini a cui non è collegato.
    expect(valore(await admin.api.from("children").select("id"))).toEqual([]);
  });

  test("chi non ha fatto l'accesso non raggiunge nulla", async () => {
    const api = nuovoCliente();
    for (const t of [...TABELLE, "children", "child_members", "profiles", "invites", "password_links", "google_accounts"] as const) {
      expect((await api.from(t).select("*")).error?.code, t).toBe("42501");
    }
    expect((await api.rpc("crea_bambino", { p_sigla: "x" })).error?.code).toBe("42501");
    expect((await api.auth.signUp({ email: `x-${randomUUID()}@example.com`, password: "tre-parole-a-caso" })).error?.code)
      .toBe("signup_disabled");
  });

  test("le funzioni riservate al server non sono raggiungibili da chi ha fatto l'accesso", async () => {
    for (const f of ["leggi_invito", "usa_link_password", "ripristina_link_password"] as const) {
      expect((await terapistaA.api.rpc(f, { p_token: "x" })).error?.code, f).toBe("42501");
    }
    expect((await terapistaA.api.rpc("utente_di_google", { p_google_id: "x" })).error?.code).toBe("42501");
    for (const api of [nuovoCliente(), terapistaA.api]) {
      expect((await api.rpc("registra_terapista", { p_user: madreA.id, p_google_id: "x" })).error?.code).toBe("42501");
    }
    expect((await terapistaA.api.rpc("collega_google", { p_user: madreA.id, p_google_id: "x" })).error?.code).toBe("42501");
    expect((await terapistaA.api.from("google_accounts").select("*")).error?.code).toBe("42501");
    expect((await terapistaA.api.from("password_links").select("*")).error?.code).toBe("42501");
    expect((await terapistaA.api.from("invites").select("token_hash")).error?.code).toBe("42501");
  });

  test("il database rifiuta gli account non creati da un invito", async () => {
    const email = `x-${randomUUID()}@example.com`;
    expect((await server.auth.admin.createUser({ email, password: "tre-parole-a-caso", email_confirm: true })).error).not.toBeNull();
    expect(sql(`select count(*) from auth.users where email = '${email}'`)).toBe("0");
  });

  test("chi si registra con Google è terapista, senza bambini e senza poteri", async () => {
    const email = `x-${randomUUID()}@example.com`;
    const { data, error } = await server.auth.admin.createUser({
      email, password: PASSWORD, email_confirm: true, app_metadata: { registrato_con_google: true },
    });
    expect(error).toBeNull();
    const id = data.user!.id;
    expect((await server.rpc("registra_terapista", { p_user: id, p_google_id: randomUUID() })).error).toBeNull();
    const api = nuovoCliente();
    await api.auth.signInWithPassword({ email, password: PASSWORD });
    expect(valore(await api.from("profiles").select("id, ruolo_base, amministratore")))
      .toEqual([{ id, ruolo_base: "terapista", amministratore: false }]);
    for (const t of [...TABELLE, "child_members", "invites"] as const) {
      expect(valore(await api.from(t).select("child_id")), t).toEqual([]);
    }
    expect((await api.rpc("elenco_utenti")).error?.message).toBe("non_permesso");
    expect((await api.rpc("crea_invito", { p_child: A, p_ruolo: "terapista" })).error?.message).toBe("non_permesso");
    // Supabase resta chiuso a chi prova a dichiararlo da sé.
    expect((await nuovoCliente().auth.signUp({
      email: `y-${randomUUID()}@example.com`, password: PASSWORD, options: { data: { registrato_con_google: true } },
    })).error?.code).toBe("signup_disabled");
  });

  test("ogni tabella ha la Row Level Security attiva", () => {
    expect(sql(`select relname from pg_class where relnamespace = 'public'::regnamespace
      and relkind in ('r','p') and not relrowsecurity`)).toBe("");
  });
});

describe("inviti e collegamenti", () => {
  let bambino: string;
  beforeAll(async () => {
    bambino = valore(await terapistaA.api.rpc("crea_bambino", { p_sigla: "Prova inviti" }));
  });
  const invita = async (p: Persona, ruolo: string) =>
    valore(await p.api.rpc("crea_invito", { p_child: bambino, p_ruolo: ruolo }));
  const accetta = (p: Persona, token: string) => p.api.rpc("accetta_invito", { p_token: token });

  test("un invito vale una volta sola, anche se due persone lo usano insieme", async () => {
    const token = await invita(terapistaA, "genitore");
    const [x, y] = await Promise.all([creaPersona("Elio"), creaPersona("Fabia")]);
    const esiti = await Promise.all([accetta(x, token), accetta(y, token)]);
    expect(esiti.filter((e) => !e.error)).toHaveLength(1);
    expect(esiti.find((e) => e.error)?.error?.message).toBe("invito_non_valido");
  });

  test("un invito scaduto, annullato o inventato non funziona", async () => {
    const x = await creaPersona("Gino");
    const scaduto = await invita(terapistaA, "genitore");
    expect(valore(await server.rpc("leggi_invito", { p_token: scaduto }))).toBe("genitore");
    sql(`update public.invites set scade_il = now() - interval '1 second' where child_id = '${bambino}' and usato_il is null`);
    expect((await server.rpc("leggi_invito", { p_token: scaduto })).data).toBeNull();
    expect((await accetta(x, scaduto)).error?.message).toBe("invito_non_valido");

    const annullato = await invita(terapistaA, "genitore");
    const { id } = valore(await terapistaA.api.from("invites").select("id")
      .eq("child_id", bambino).is("usato_il", null).gt("scade_il", new Date().toISOString()).single());
    expect((await terapistaB.api.rpc("annulla_invito", { p_invito: id })).error?.message).toBe("invito_non_valido");
    valore({ ...(await terapistaA.api.rpc("annulla_invito", { p_invito: id })) });
    expect((await accetta(x, annullato)).error?.message).toBe("invito_non_valido");
    expect((await accetta(x, "inventato")).error?.message).toBe("invito_non_valido");
  });

  test("dura 7 giorni e il database conserva solo l'impronta del codice", async () => {
    const token = await invita(terapistaA, "genitore");
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(sql(`select count(*) from public.invites where token_hash = '${token}'`)).toBe("0");
    expect(sql(`select (scade_il - creato_il) = interval '7 days' from public.invites where child_id = '${bambino}' order by creato_il desc limit 1`)).toBe("t");
  });

  test("chi è già collegato non consuma l'invito", async () => {
    const token = await invita(terapistaA, "genitore");
    expect((await accetta(terapistaA, token)).error?.message).toBe("gia_collegato");
    expect((await accetta(await creaPersona("Ida"), token)).error).toBeNull();
  });

  test("un terapista tolto perde subito l'accesso e i suoi inviti smettono di valere", async () => {
    const collega = await creaPersona("Lia");
    valore(await accetta(collega, await invita(terapistaA, "terapista")));
    const portaSulRetro = await invita(collega, "terapista");
    expect((await terapistaA.api.rpc("togli_persona", { p_child: bambino, p_user: collega.id })).error).toBeNull();
    expect(valore(await collega.api.from("children").select("id"))).toEqual([]);
    expect((await accetta(collega, portaSulRetro)).error?.message).toBe("invito_non_valido");
  });

  test("resta sempre almeno un terapista, anche se due si tolgono a vicenda", async () => {
    expect((await terapistaA.api.rpc("togli_persona", { p_child: bambino, p_user: terapistaA.id })).error?.message)
      .toBe("ultimo_terapista");
    const collega = await creaPersona("Mara");
    valore(await accetta(collega, await invita(terapistaA, "terapista")));
    await Promise.all([
      terapistaA.api.rpc("togli_persona", { p_child: bambino, p_user: collega.id }),
      collega.api.rpc("togli_persona", { p_child: bambino, p_user: terapistaA.id }),
    ]);
    expect(sql(`select count(*) from public.child_members where child_id = '${bambino}' and ruolo = 'terapista'`)).toBe("1");
  });
});

describe("invito per un terapista senza bambino", () => {
  const stato = async (p: Persona) =>
    valore(await p.api.from("profiles").select("ruolo_base, amministratore").eq("id", p.id).single());

  test("lo crea, lo vede e lo annulla solo l'amministratore", async () => {
    for (const p of [terapistaA, madreA]) {
      expect((await p.api.rpc("crea_invito_terapista")).error?.message).toBe("non_permesso");
    }
    expect((await nuovoCliente().rpc("crea_invito_terapista")).error?.code).toBe("42501");

    const token = valore(await admin.api.rpc("crea_invito_terapista"));
    const { id } = valore(await admin.api.from("invites").select("id")
      .is("child_id", null).eq("ruolo", "terapista").is("usato_il", null)
      .order("creato_il", { ascending: false }).limit(1).single());
    expect(valore(await terapistaA.api.from("invites").select("id").eq("id", id))).toEqual([]);
    expect((await terapistaA.api.rpc("annulla_invito", { p_invito: id })).error?.message).toBe("invito_non_valido");
    expect(valore(await server.rpc("leggi_invito", { p_token: token }))).toBe("terapista_indipendente");
    expect((await admin.api.rpc("annulla_invito", { p_invito: id })).error).toBeNull();
    expect((await server.rpc("leggi_invito", { p_token: token })).data).toBeNull();
  });

  test("chi lo accetta è indipendente, e l'amministratore non vede i suoi bambini", async () => {
    const token = valore(await admin.api.rpc("crea_invito_terapista"));
    // Chi è già terapista non lo consuma.
    expect((await terapistaA.api.rpc("accetta_invito", { p_token: token })).error?.message).toBe("gia_terapista");

    const nuova = await creaPersona("Olga");
    const esito = await nuova.api.rpc("accetta_invito", { p_token: token });
    expect([esito.error, esito.data]).toEqual([null, null]);
    expect(await stato(nuova)).toEqual({ ruolo_base: "terapista", amministratore: false });
    expect(valore(await nuova.api.from("children").select("id"))).toEqual([]);
    expect((await (await creaPersona("Pia")).api.rpc("accetta_invito", { p_token: token })).error?.message).toBe("invito_non_valido");

    const bambino = valore(await nuova.api.rpc("crea_bambino", { p_sigla: "Di Olga" }));
    valore(await nuova.api.rpc("crea_invito", { p_child: bambino, p_ruolo: "genitore" }));
    expect(valore(await admin.api.from("children").select("id").eq("id", bambino))).toEqual([]);
    expect(valore(await admin.api.from("child_members").select("user_id").eq("child_id", bambino))).toEqual([]);
    expect(valore(await admin.api.from("invites").select("id").eq("child_id", bambino))).toEqual([]);
    expect((await admin.api.rpc("crea_invito", { p_child: bambino, p_ruolo: "terapista" })).error?.message).toBe("non_permesso");
  });

  test("un invito per genitore senza bambino non può esistere", () => {
    expect(() => sql(`insert into public.invites (ruolo, token_hash, creato_da) values ('genitore', 'x', '${admin.id}')`))
      .toThrow(/invites_bambino_check/);
  });
});

describe("link per la password", () => {
  test("vale una volta, vale solo l'ultimo, e chiude gli accessi aperti", async () => {
    const x = await creaPersona("Nora");
    const primo = valore(await admin.api.rpc("crea_link_password", { p_user: x.id }));
    const secondo = valore(await admin.api.rpc("crea_link_password", { p_user: x.id }));
    expect((await server.rpc("usa_link_password", { p_token: primo })).data).toBeNull();
    expect((await server.rpc("usa_link_password", { p_token: secondo })).data).toBe(x.id);
    expect((await server.rpc("usa_link_password", { p_token: secondo })).data).toBeNull();
    expect((await x.api.auth.refreshSession()).error).not.toBeNull();
  });
});

describe("primo amministratore", () => {
  test("nasce da un solo invito, e solo se non ce n'è già uno", async () => {
    expect(() => sql("select private.crea_invito_amministratore()")).toThrow(/Esiste già un amministratore/);
    sql(`update public.profiles set amministratore = false where id = '${admin.id}'`);
    const altri = sql("select string_agg(id::text, ',') from public.profiles where amministratore").split(",").filter(Boolean);
    sql("update public.profiles set amministratore = false where amministratore");
    try {
      const vecchio = sql("select private.crea_invito_amministratore()");
      const token = sql("select private.crea_invito_amministratore()");
      const x = await creaPersona("Prima");
      expect((await x.api.rpc("accetta_invito", { p_token: vecchio })).error?.message).toBe("invito_non_valido");
      const esito = await x.api.rpc("accetta_invito", { p_token: token });
      expect([esito.error, esito.data]).toEqual([null, null]);
      expect(valore(await x.api.from("profiles").select("ruolo_base, amministratore").eq("id", x.id).single()))
        .toEqual({ ruolo_base: "terapista", amministratore: true });
      expect((await madreA.api.rpc("accetta_invito", { p_token: token })).error?.message).toBe("invito_non_valido");
      sql(`update public.profiles set amministratore = false where id = '${x.id}'`);
    } finally {
      for (const id of [admin.id, ...altri]) sql(`update public.profiles set amministratore = true where id = '${id}'`);
    }
  });
});

describe("eliminare un bambino", () => {
  test("si rifiuta finché restano foto, poi cancella tutto", async () => {
    const id = valore(await terapistaA.api.rpc("crea_bambino", { p_sigla: "Da eliminare" }));
    await riempi(terapistaA, id);
    expect((await terapistaA.api.rpc("elimina_bambino", { p_child: id })).error?.message).toBe("foto_presenti");
    valore(await server.storage.from("foto").remove([deiBambini[id].file]));
    expect((await terapistaA.api.rpc("elimina_bambino", { p_child: id })).error).toBeNull();
    for (const t of [...TABELLE, "child_members", "invites"]) {
      expect(sql(`select count(*) from public.${t} where child_id = '${id}'`), t).toBe("0");
    }
  });
});
