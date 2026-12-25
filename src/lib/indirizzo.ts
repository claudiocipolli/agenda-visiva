import "server-only";
import { headers } from "next/headers";

/**
 * Indirizzo con cui comporre i link da inviare. Online usa quello di produzione
 * dichiarato da Vercel, non quello scritto dal browser nella richiesta.
 */
export async function indirizzoApp(): Promise<string> {
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  const h = await headers();
  const host = h.get("host");
  return `${process.env.VERCEL ? "https" : "http"}://${host}`;
}
