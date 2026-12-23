import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "OSM Tactical Hub",
    short_name: "OSM Hub",
    description:
      "Ferramenta tática pessoal para gestão de slots e contra-táticas no Online Soccer Manager.",
    start_url: "/slots",
    display: "standalone",
    background_color: "#090D12",
    theme_color: "#090D12",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icons/icon-192.svg",
        sizes: "192x192",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
