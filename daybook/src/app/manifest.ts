import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Neatly Nash Daybook",
    short_name: "Daybook",
    description: "Quotes and the job book for Neatly Nash.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#FBF7EE",
    theme_color: "#FBF7EE",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
