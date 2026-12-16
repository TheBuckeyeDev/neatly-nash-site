import type { Metadata, Viewport } from "next";
import { Install } from "../components/install";
import { PRODUCT_NAME, THEME_COLOR, VALUE_LINE, VALUE_SUBHEAD } from "../lib/product";
import "./globals.css";

export const metadata: Metadata = {
  title: PRODUCT_NAME,
  description: `${VALUE_LINE} ${VALUE_SUBHEAD}`,
  applicationName: PRODUCT_NAME,
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    title: PRODUCT_NAME,
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/neatly-os-icon.svg", type: "image/svg+xml" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: [{ url: "/favicon-32.png", sizes: "32x32", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: THEME_COLOR,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Install />
        <script src="/opening.js" defer />
      </body>
    </html>
  );
}
