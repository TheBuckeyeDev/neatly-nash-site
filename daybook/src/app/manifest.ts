import type { MetadataRoute } from "next";
import { PRODUCT_NAME } from "../lib/product";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: PRODUCT_NAME,
    short_name: PRODUCT_NAME,
    description: "The price for the work, said in the room.",
    start_url: "/",
    scope: "/",
    id: "/",
    display: "standalone",
    background_color: "#FBF7EE",
    theme_color: "#FBF7EE",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
