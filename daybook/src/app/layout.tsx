import type { Metadata, Viewport } from "next";
import { Install } from "../components/install";
import "./globals.css";

export const metadata: Metadata = {
  title: "Daybook · Neatly Nash",
  description: "Quotes and the job book for Neatly Nash.",
  applicationName: "Daybook",
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    title: "Daybook",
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
