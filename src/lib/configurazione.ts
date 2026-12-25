import "server-only";

export function configurazione() {
  const url = process.env.SUPABASE_URL?.trim();
  const chiavePubblica = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  const chiaveSegreta = process.env.SUPABASE_SECRET_KEY?.trim();
  return { url, chiavePubblica, chiaveSegreta };
}

/** Nomi dei valori non ancora inseriti in Vercel (o in .env.local). */
export function valoriMancanti(): string[] {
  const c = configurazione();
  return [
    !c.url && "SUPABASE_URL",
    !c.chiavePubblica && "SUPABASE_PUBLISHABLE_KEY",
    !c.chiaveSegreta && "SUPABASE_SECRET_KEY",
  ].filter((v): v is string => Boolean(v));
}
