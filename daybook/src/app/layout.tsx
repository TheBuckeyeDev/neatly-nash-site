import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Daybook",
  description: "Flat prices and a job book for a home organizer.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
