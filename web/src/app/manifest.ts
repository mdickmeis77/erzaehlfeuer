import type { MetadataRoute } from "next";

// Macht Erzählfeuer installierbar (PWA). Auf iPhones ist das die Voraussetzung für Push-Benachrichtigungen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Erzählfeuer",
    short_name: "Erzählfeuer",
    description: "Pen & Paper online – wo die Geschichte im Mittelpunkt steht.",
    lang: "de",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#1b1412",
    theme_color: "#1b1412",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
