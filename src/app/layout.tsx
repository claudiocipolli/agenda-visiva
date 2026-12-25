import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible } from "next/font/google";
import { ASCOLTA_INSTALLA } from "@/componenti/installa-script";
import "./globals.css";

// Carattere pensato per chi ha difficoltà di lettura. Viene servito dall'app, non da Google.
const carattere = Atkinson_Hyperlegible({ weight: ["400", "700"], subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Agenda visiva", template: "%s | Agenda visiva" },
  description: "L'agenda per immagini, preparata da terapisti e genitori.",
  applicationName: "Agenda visiva",
  appleWebApp: { capable: true, title: "Agenda visiva" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#54308f" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body className={carattere.className}>
        <script dangerouslySetInnerHTML={{ __html: ASCOLTA_INSTALLA }} />
        {children}
      </body>
    </html>
  );
}
