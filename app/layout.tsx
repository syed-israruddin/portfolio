import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { googleSansFlex } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Syed Israruddin - Product Designer",
  description: "Portfolio of Syed Israruddin, a product designer and design engineer.",
};

export const viewport: Viewport = { themeColor: "#270000" }; // --hh-bg

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={googleSansFlex.variable}>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
