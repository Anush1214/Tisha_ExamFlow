import type { Metadata } from "next";
import "./globals.css";
import { DEFAULT_INSTITUTION } from "@/lib/constants";

export const metadata: Metadata = {
  title: {
    default: `${DEFAULT_INSTITUTION.portalTitle} — ${DEFAULT_INSTITUTION.name}`,
    template: `%s | ${DEFAULT_INSTITUTION.portalTitle}`,
  },
  description:
    "Multi-exam registration, instant Email & WhatsApp confirmation, Hall Ticket PDF generation, and PIN-protected gate attendance portal for Trisha Group of Institutions.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Playfair+Display:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-canvas font-sans text-navy antialiased">
        {children}
      </body>
    </html>
  );
}
