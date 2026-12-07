import type { Metadata, Viewport } from "next";
import { Install } from "../components/install";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sortlight",
  description: "The price for the work, said in the room.",
  applicationName: "Sortlight",
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    title: "Sortlight",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FBF7EE",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Install />
      </body>
    </html>
  );
}
