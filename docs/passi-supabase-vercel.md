# Come è messa online Agenda visiva

Non copiare mai chiavi o password in chat.

- **Supabase**: le tabelle si creano con i file in `supabase/migrations/`, applicati in ordine.
- **Vercel**: servono `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY`, in **Settings**, **Environment Variables**. Ogni modifica vale dalla pubblicazione successiva.
- **Primo account**: nasce da un link di invito speciale, creato una volta sola dal database.

## Attivare "Continua con Google"

Il pulsante compare quando i due valori di Google sono in Vercel.

1. Apri [Google Cloud, Google Auth Platform](https://console.cloud.google.com/auth/overview) e crea un progetto, per esempio "Agenda visiva". Premi **Get started**: nome dell'app "Agenda visiva", la tua email, pubblico **External**.
2. In **Audience** premi **Publish app**. Senza questo passo entrano solo gli utenti di prova.
3. In **Clients** premi **Create client**, tipo **Web application**. Sotto **Authorized redirect URIs** aggiungi esattamente:

   ```
   https://agenda-visiva-s6ti.vercel.app/auth/google/ritorno
   ```

4. Copia i due valori in Vercel, solo lì: **Client ID** in `GOOGLE_CLIENT_ID`, **Client secret** in `GOOGLE_CLIENT_SECRET`.
5. In Vercel apri **Deployments**, menu dell'ultima versione, **Redeploy**.

## Installare su Android

Apri l'indirizzo con **Chrome**. Nel riquadro giallo tocca **Installa** e conferma. Se il pulsante non c'è: menu di Chrome, **Aggiungi a schermata Home**, **Installa**.

## Verifica in 2 minuti

1. Entra e aggiungi due bambini inventati, per esempio Leo e Mia.
2. Apri Leo, **Invita una persona**, **Un genitore**, **Crea il link**.
3. Apri quel link in una finestra in incognito e crea un account finto.
4. Il genitore finto deve vedere Leo e non Mia.

## Prima dei dati veri

- Verificare le copie di sicurezza di Supabase e il piano.
- Il piano Hobby di Vercel è solo per uso personale, non professionale.
- Fino ad allora usare solo nomi inventati.
