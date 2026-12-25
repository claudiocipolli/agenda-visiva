import type { Metadata } from "next";
import { Reimposta } from "./reimposta";

export const metadata: Metadata = { title: "Nuova password" };

export default function PaginaReimposta() {
  return <main className="accesso"><Reimposta /></main>;
}
