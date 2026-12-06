import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Daybook · Neatly Nash",
  description: "Quotes and the job book for Neatly Nash.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
