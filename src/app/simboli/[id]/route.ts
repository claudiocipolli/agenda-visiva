import { scaricaDisegno } from "@/lib/arasaac";
import { leggiUtente } from "@/lib/utente";

/** I simboli passano dall'app: ARASAAC non vede chi li guarda, e restano disponibili se si interrompe. */
export async function GET(_: Request, { params }: RouteContext<"/simboli/[id]">) {
  const { id } = await params;
  if (!/^\d{1,7}$/.test(id) || !(await leggiUtente())) return new Response(null, { status: 404 });
  const disegno = await scaricaDisegno(Number(id)).catch(() => null);
  if (!disegno?.ok || !disegno.headers.get("content-type")?.startsWith("image/png")) {
    return new Response(null, { status: disegno?.status === 404 ? 404 : 502, headers: { "Cache-Control": "no-store" } });
  }
  return new Response(await disegno.arrayBuffer(), {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=604800" },
  });
}
