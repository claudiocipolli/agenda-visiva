import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Agenda visiva",
    short_name: "Agenda",
    description: "L'agenda per immagini, preparata da terapisti e genitori.",
    lang: "it",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#efebf6",
    theme_color: "#54308f",
    icons: [
      { src: "/icona-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icona-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icona-maschera-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
