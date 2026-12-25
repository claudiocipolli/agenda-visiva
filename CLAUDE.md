@AGENTS.md

# Agenda visiva

Web app con cui logopedisti e genitori preparano l'agenda per immagini di un bambino con disabilità.
Il bambino usa il PDF stampato e non ha accesso. La userà una logopedista nel suo lavoro.

## Come si lavora

- Rispondere sempre in italiano semplice: Claudio non è uno sviluppatore. Guidarlo schermata per schermata nei siti esterni.
- Una fase alla volta (elenco in fondo). A fine fase: test, verifica da 2 minuti per Claudio, commit, poi **fermarsi fino al suo ok**.
- Mai chiedere di incollare chiavi o password in chat: dire in quale schermata inserirle.
- Solo dati inventati in sviluppo e nei test. Mai nomi o foto di bambini veri.
- Solo piani gratuiti per lo sviluppo. Avvisare prima di introdurre qualsiasi costo.
- Fuori dalla prima versione: store, accesso del bambino, notifiche, pagamenti, chat, funzioni di AI, email inviate dall'app.
- Tenere aggiornato questo file.

## Regole di sicurezza (obbligatorie: dati sanitari di minori)

- Row Level Security su **tutte** le tabelle e sull'archivio foto, basata su `child_members`. Ogni tabella nuova: `enable row level security`, `revoke all`, poi `grant` espliciti per colonna.
- Creare bambini, invitare, togliere persone, eliminare: solo tramite le funzioni SQL della migrazione, che controllano il permesso.
- `supabaseServer()` usa la chiave segreta e scavalca le regole: solo dopo aver verificato permesso o link. Mai variabili `NEXT_PUBLIC_`.
- Il browser non parla con Supabase: cookie `httpOnly`, letture nei Server Component, scritture nelle Server Action.
- Link di invito (7 giorni) e di password (24 ore): monouso, nel database solo l'hash, codice dopo `#` così non finisce nei registri.
- Le foto stanno in `foto/<id bambino>/<file>.jpg`, archivio privato, solo link temporanei. Via i metadati GPS prima dell'invio.
- "Elimina bambino" cancella anche le foto. "Scarica i dati" è uno zip con `dati.json` e la cartella `foto`.
- Nessun tracciamento di terzi, nessun dato personale nei log o negli errori.
- Ogni permesso nuovo ha un test in `tests/permessi.test.ts` che chiama direttamente l'API.
- Gli inviti a un bambino li crea solo un suo terapista. L'amministratore invita i terapisti **senza alcun bambino** (`crea_invito_terapista`): la logopedista è indipendente, aggiunge i suoi bambini e invita lei i genitori. Regola voluta da Claudio.
- Solo l'amministratore crea i link per la password. Non vede i bambini a cui non è collegato.
- **Link unico per tutti** `/registrati`, voluto da Claudio: chiunque crea un profilo da terapista senza bambini, mai amministratore (`registra_terapista`). Solo con Google, perché l'email è già verificata e l'app non invia email. Con email e password serve ancora un invito.
- I genitori entrano solo con l'invito al singolo bambino.
- "Continua con Google" (`src/lib/google.ts`) non usa il provider di Supabase: un account nasce da un invito valido o da `/registrati`. Si riconosce dall'identificativo Google, mai dall'email: chi ha già una password collega Google da "Il mio account".
- Il database rifiuta gli account senza `app_metadata.creato_da_invito` o `registrato_con_google`, quindi anche quelli creati dal pannello. Il primo account nasce da `select private.crea_invito_amministratore();`, link `/invito#<codice>`.
- L'ultimo terapista di un bambino non si può togliere.

## Immagini e ARASAAC

- Claudio vuole il collegamento **dal vivo**: ogni ricerca interroga l'API aggiornata, `https://api.arasaac.org/api/pictograms/it/bestsearch/{parola}` e poi `/search/`. La cache serve solo a velocità e interruzioni e va rinfrescata periodicamente.
- 404 = nessun risultato, caso normale. Escludere `violence` e `sex`. Il dizionario scelto a mano del prototipo ha la precedenza.
- La ricerca (`src/lib/arasaac.ts`) è sempre dal vivo e passa dal server, con una Server Action: la parola non finisce negli indirizzi registrati. I disegni passano da `/simboli/<id>`, con copia rinnovata ogni settimana.
- Il nome del bambino si toglie sempre prima di cercare (`senzaNomeBambino`). Nella scelta automatica si tolgono anche i probabili nomi propri, e per "Con chi" si usa solo il dizionario (`src/lib/dizionario.ts`).
- Ogni voce ha una sua riga in `images`; quando cambia, la vecchia immagine e il suo file si cancellano (`togliInutilizzate`).
- Le foto si ritagliano a 800 px sul telefono. `pulisciJpeg` toglie i metadati lì e di nuovo sul server.
- `children.impostazioni.simboli_automatici = false` spegne le proposte: lo cambia solo un terapista.
- Mandare solo la parola dell'attività, mai nomi o dati personali.
- Crediti obbligatori a piè di pagina nel PDF: "Pittogrammi: Sergio Palao. Origine: ARASAAC (arasaac.org). Licenza: CC BY-NC-SA. Proprietà: Governo di Aragona (Spagna)."

## Calendario e attività

- Regola di Claudio: prima si crea l'attività scrivendo le parole, le immagini si scelgono dopo e **non bloccano mai il salvataggio**. Aprendo un bambino si vede il calendario, in stile Google Calendar (è solo l'aspetto: nessuna sincronizzazione).
- `/bambini/<id>` è il calendario; immagini e persone stanno nella barra in basso (`BarraBambino`).
- Si scrive solo con `crea_attivita`, `modifica_attivita`, `elimina_attivita` (security invoker, in un'operazione sola). `versione` cresce a ogni modifica: chi salva per secondo viene avvisato e sceglie.
- Modificare una sola data di una serie crea un'attività sostitutiva, collegata in `activity_exceptions`. Eliminandola la data resta saltata.
- Date e ore viaggiano come testo ("2026-01-31", "17:30"); "oggi" è quello italiano (`adesso`). Logica in `src/lib/calendario.ts`, controlli in `bozza.ts`, frasi in `testo-libero.ts` (tutto sul telefono, senza AI, sempre con conferma).
- I simboli si propongono dopo la risposta (`after`), e solo per le parole senza immagine.

## Stile

- Prima il telefono. Un'azione principale per schermata, pulsanti di almeno 48 px, contrasto alto, uso da tastiera.
- Grafica curata: viola, carte colorate come quelle appese al muro, carattere Atkinson Hyperlegible. Marchio e icona nascono da `src/componenti/marchio.tsx`.
- Errori in parole chiare, con cosa fare (`src/lib/regole.ts`).

## Comandi

```
npx supabase start     # database locale (serve Docker); i valori vanno in .env.local
npm run dev
npm run typecheck && npm run lint
npm test               # permessi, attività, calendario e immagini, sul database locale
npm run build && npm run test:e2e
npm run db:reset       # riapplica le migrazioni
npm run db:tipi        # rigenera src/lib/database.types.ts
```

Online: Supabase `agenda-visiva` (Irlanda, eu-west-1) e Vercel `agenda-visiva-s6ti` (funzioni a Dublino, dub1).
Una migrazione già applicata online non si modifica: se ne aggiunge un'altra in `supabase/migrations/`.
Le migrazioni online le applica l'integrazione GitHub di Supabase quando una PR viene unita in `main` ("Deploy to production", attivata da Claudio). **Non usare più `apply_migration`** né modificare lo schema con `execute_sql`: la cronologia online non corrisponderebbe più ai file. Il connettore serve solo per leggere e controllare.
Ogni nuova migrazione ha un numero più alto dell'ultima (`npx supabase migration new <nome>`). Prima di unire: `npm run db:reset` e i test. Dopo: controllare con `list_migrations` che risulti applicata.
"Automatic branching" resta spento: crea ambienti a pagamento.
Ogni migrazione deve funzionare anche con la versione dell'app già online, perché database e sito non si aggiornano nello stesso istante.
Claudio non vuole incollare SQL né confermare richieste di Supabase. Lavorare solo sul progetto dell'agenda, mai sugli altri del suo account.

## Fasi

1. **Base**: accesso, inviti, permessi, app installabile (anticipata). *In prova.*
2. **Immagini**: vocabolario, ricerca ARASAAC, foto dal telefono. *In prova.*
3. **Attività**: modulo guidato, testo libero con conferma, ripetizioni, viste giorno e settimana. *In prova.*
4. **Aspetto e PDF**: livelli, impostazioni, anteprima, esportazione (predefinita: solo immagini).
5. **Pubblicazione**: prova completa su Android e iPhone con due account; piani a pagamento prima dei dati veri.
6. **Rifinitura**: `.ics`, copia di una settimana, duplicazione delle impostazioni.
