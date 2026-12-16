import type { MetadataRoute } from "next";
import { PAGE_COLOR, PRODUCT_NAME, THEME_COLOR, VALUE_LINE, VALUE_SUBHEAD } from "../lib/product";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: PRODUCT_NAME,
    short_name: PRODUCT_NAME,
    description: `${VALUE_LINE} ${VALUE_SUBHEAD}`,
    start_url: "/",
    scope: "/",
    id: "/",
    display: "standalone",
    background_color: PAGE_COLOR,
    theme_color: THEME_COLOR,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
