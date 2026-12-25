# Mettere online Agenda visiva

Si fa una volta sola, circa 10 minuti. Non copiare mai chiavi o password in chat.

## 1. Supabase: il database

Apri [supabase.com/dashboard](https://supabase.com/dashboard) e scegli il progetto dell'agenda, non quello di altre app.

1. **Tabelle e permessi.** Apri [questo file](../supabase/migrations/20261225160000_base.sql) e premi l'icona **Copy raw file** in alto a destra. In Supabase apri **SQL Editor**, incolla in una nuova query e premi **Run**. Se Supabase chiede conferma, accetta: il testo crea solo cose nuove. Deve comparire "Success".
2. **Registrazioni chiuse.** Apri **Authentication**, poi **Sign In / Providers**. Spegni **Allow new users to sign up** e salva. Lascia acceso il provider Email.
3. **Il tuo account.** Apri **Authentication**, poi **Users**. Premi **Add user**, poi **Create new user**. Scrivi la tua email e una password di almeno 10 caratteri, lascia attivo **Auto Confirm User** e conferma.
4. **Terapista e amministratore.** Torna in **SQL Editor**, nuova query, incolla questa riga e premi **Run**:

   ```sql
   select private.imposta_primo_amministratore('Claudio');
   ```

   Deve rispondere "Fatto". Se dice che gli account non sono uno, controlla la lista del punto 3.

## 2. Vercel: collegare l'app al database

Nel progetto Vercel apri **Environment Variables** e aggiungi tre righe. I valori sono in Supabase.

| Nome da scrivere in Vercel | Dove trovi il valore in Supabase |
|---|---|
| `SUPABASE_URL` | pulsante **Connect** in alto: è il Project URL, inizia con `https://` e finisce con `.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | **Settings**, **API Keys**: inizia con `sb_publishable_` |
| `SUPABASE_SECRET_KEY` | **Settings**, **API Keys**, Secret keys: inizia con `sb_secret_` (se non c'è, creane una) |

L'ultima apre tutti i dati: incollala solo in Vercel.

## 3. Pubblicare

Nella pagina della proposta su GitHub premi **Merge pull request**, poi **Confirm merge**. Dopo circa due minuti l'app è online.

Se vedi "Manca ancora un passo", uno dei tre valori non è arrivato: correggilo in Vercel, poi **Deployments**, menu dell'ultima versione, **Redeploy**.

## 4. Installare su Android

Apri l'indirizzo con **Chrome**. Nel riquadro giallo tocca **Installa** e conferma. Se il pulsante non c'è: menu di Chrome, **Aggiungi a schermata Home**, **Installa**.

## Verifica in 2 minuti

1. Entra e aggiungi due bambini inventati, per esempio Leo e Mia.
2. Apri Leo, **Invita una persona**, **Un genitore**, **Crea il link**.
3. Apri quel link in una finestra in incognito e crea un account finto.
4. Il genitore finto deve vedere Leo e non Mia.

## Prima dei dati veri

- Supabase gratuito non fa copie di sicurezza e si sospende dopo una settimana senza uso.
- Il piano Hobby di Vercel è solo per uso personale, non professionale.
- Fino ad allora usare solo nomi inventati.
